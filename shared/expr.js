// A small expression reader with no eval. parseExpr gives a function of the named variables.
const FUNCS = {
  sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan,
  sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs,
  exp: Math.exp, ln: Math.log, log: Math.log10, floor: Math.floor, ceil: Math.ceil, round: Math.round,
  sign: Math.sign, min: Math.min, max: Math.max, mod: (a, b) => ((a % b) + b) % b,
};
const PAIRS = ['min', 'max', 'mod'];
const CONSTS = { pi: Math.PI, e: Math.E, tau: 2 * Math.PI };
const OPS = { '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b, '/': (a, b) => a / b, '^': (a, b) => a ** b };
const ALIAS = { '×': '*', '÷': '/', '−': '-', 'π': 'pi', 'τ': 'tau' };
export const MAX_LENGTH = 80;
const MAX_DEPTH = 20;

const fail = (message) => { throw new Error(message); };

function tokenize(text, vars) {
  // Longest first, so "exp" wins over "e" and "tau" over "t".
  const names = [...Object.keys(FUNCS), ...Object.keys(CONSTS), ...vars].sort((a, b) => b.length - a.length);
  const source = text.replace(/[×÷−πτ]/g, (c) => ALIAS[c]).toLowerCase();
  const tokens = [];
  const re = /\s*(?:(\d+(?:\.\d*)?|\.\d+)|([a-z]+)|(\S))/y;
  let m;
  while ((m = re.exec(source))) {
    const [, num, word, symbol] = m;
    if (num) tokens.push({ num: Number(num) });
    else if (symbol) {
      if (!'+-*/^(),'.includes(symbol)) fail(`I don't know what "${symbol}" is`);
      tokens.push({ sym: symbol });
    } else {
      for (let i = 0; i < word.length;) {
        const found = names.find((n) => word.startsWith(n, i));
        if (!found) fail(`I don't know what "${word}" is`);
        tokens.push({ name: found });
        i += found.length;
      }
    }
  }
  return tokens;
}

// ast is ['num', v] | ['var', name] | ['neg', a] | [op, a, b] | ['call', name, ...args]
export function parseExpr(text, { vars = [] } = {}) {
  if (typeof text !== 'string' || !text.trim()) fail('There is nothing written yet');
  if (text.length > MAX_LENGTH) fail(`That is too long, keep it under ${MAX_LENGTH} characters`);
  const tokens = tokenize(text, vars), numbers = [], ops = [];
  let at = 0, depth = 0;
  const peek = () => tokens[at]?.sym;
  const eat = (s) => peek() === s && (at++, true);

  const sum = () => {
    let a = product();
    while (peek() === '+' || peek() === '-') {
      const op = tokens[at++].sym;
      ops.push(op);
      a = [op, a, product()];
    }
    return a;
  };
  const product = () => {
    let a = unary();
    for (;;) {
      const t = tokens[at];
      let op, b;
      if (t?.sym === '*' || t?.sym === '/') { at++; op = t.sym; ops.push(op); b = unary(); }
      else if (t?.sym === '(' || t?.name) { op = '*'; ops.push(op); b = power(); }
      else return a;
      a = [op, a, b];
    }
  };
  const unary = () => {
    if (eat('-')) { ops.push('neg'); return ['neg', unary()]; }
    if (eat('+')) return unary();
    return power();
  };
  const power = () => {
    const a = primary();
    if (!eat('^')) return a;
    ops.push('^');
    return ['^', a, unary()];
  };
  const bracketed = (count) => {
    if (++depth > MAX_DEPTH) fail('Too many brackets inside brackets');
    const args = [sum()];
    while (eat(',')) args.push(sum());
    if (!eat(')')) fail(at >= tokens.length ? 'A bracket is still open' : 'Something is out of place inside a bracket');
    if (args.length !== count) fail(count === 1 ? 'That takes one value' : 'That takes two values, like max(1, 2)');
    depth--;
    return args;
  };
  const primary = () => {
    const t = tokens[at++];
    if (!t) fail('It stops halfway through');
    if (t.num !== undefined) { numbers.push(t.num); return ['num', t.num]; }
    if (t.sym === '(') return bracketed(1)[0];
    if (t.sym) fail(t.sym === ')' ? 'There is a bracket with nothing to close' : `I did not expect "${t.sym}" there`);
    if (Object.hasOwn(FUNCS, t.name)) {
      if (!eat('(')) fail(`${t.name} needs brackets, like ${t.name}(2)`);
      ops.push(t.name);
      return ['call', t.name, ...bracketed(PAIRS.includes(t.name) ? 2 : 1)];
    }
    return Object.hasOwn(CONSTS, t.name) ? ['num', CONSTS[t.name]] : ['var', t.name];
  };

  const ast = sum();
  if (at < tokens.length) fail(peek() === ')' ? 'There is a bracket with nothing to close' : 'Something is missing between two parts');
  const build = ([kind, a, ...rest]) => {
    if (kind === 'num') return () => a;
    if (kind === 'var') return (v) => v[a];
    if (kind === 'neg') { const f = build(a); return (v) => -f(v); }
    if (kind === 'call') { const fs = rest.map(build); return (v) => FUNCS[a](...fs.map((f) => f(v))); }
    const f = build(a), g = build(rest[0]);
    return (v) => OPS[kind](f(v), g(v));
  };
  const fn = build(ast);
  return { fn: (v = {}) => fn(v), numbers, ops, ast };
}
