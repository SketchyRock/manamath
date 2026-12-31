// The daily numbers round: six numbers, one target, the same for everyone on a given date.
import { rng, int, pick } from './rng.js';
import { parseExpr } from './expr.js';

// Whole-number results only; null when the operation is not allowed or pointless.
function combine(a, op, b) {
  if (op === '+') return a + b;
  if (op === '*') return a * b;
  if (op === '-') return a > b ? a - b : null;
  return b > 1 && a % b === 0 ? a / b : null;
}

const solvableWithTwo = (numbers, target) => numbers.some((a, i) =>
  numbers.some((b, j) => i !== j && [...'+-*/'].some((op) => combine(a, op, b) === target)));

export function numbersFor(date) {
  const r = rng('numbers' + date);
  const large = [25, 50, 75, 100];
  const numbers = [];
  for (let i = 0; i < 2; i++) numbers.push(...large.splice(int(r, 0, large.length - 1), 1));
  while (numbers.length < 6) {
    const n = int(r, 1, 10);
    if (numbers.filter((m) => m === n).length < 2) numbers.push(n);
  }
  // Build the target from four or five of the numbers, so an answer is known to exist.
  for (;;) {
    const bag = [...numbers];
    const take = () => bag.splice(int(r, 0, bag.length - 1), 1)[0];
    let value = take();
    for (let left = int(r, 3, 4); left && value !== null; left--) value = combine(value, pick(r, [...'++**-/']), take());
    if (value !== null && value >= 101 && value <= 999 && !solvableWithTwo(numbers, value)) return { numbers, target: value };
  }
}

export function solve({ numbers, target }) {
  const walk = (items) => {
    for (let i = 0; i < items.length; i++) {
      for (let j = 0; j < items.length; j++) {
        if (i === j) continue;
        const [a, x] = items[i], [b, y] = items[j], rest = items.filter((_, k) => k !== i && k !== j);
        for (const op of '+-*/') {
          if ((op === '+' || op === '*') && j < i) continue;
          const value = combine(a, op, b);
          if (value === null) continue;
          const text = `(${x} ${op} ${y})`;
          if (value === target) return text;
          const found = walk([...rest, [value, text]]);
          if (found) return found;
        }
      }
    }
    return null;
  };
  return walk(numbers.map((n) => [n, String(n)]))?.slice(1, -1) ?? null;
}

// Exact fractions as [top, bottom].
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
function fraction(top, bottom) {
  if (!bottom) throw new Error('Nothing can be divided by zero');
  const g = gcd(top, bottom) * Math.sign(bottom);
  return [top / g, bottom / g];
}
function exact([kind, a, b]) {
  if (kind === 'num') return [a, 1];
  if (kind === 'neg') { const [n, d] = exact(a); return [-n, d]; }
  const [p, q] = exact(a), [s, t] = exact(b);
  if (kind === '+') return fraction(p * t + s * q, q * t);
  if (kind === '-') return fraction(p * t - s * q, q * t);
  if (kind === '*') return fraction(p * s, q * t);
  return fraction(p * t, q * s);
}

export function check(expr, { numbers, target }) {
  const no = (error) => ({ ok: false, error });
  if (typeof expr !== 'string' || !/^[\d\s()+\-*/×÷−]*$/.test(expr)) return no('Only the numbers, + - * / and brackets');
  try {
    const parsed = parseExpr(expr);
    if (parsed.ops.includes('^')) return no('Only the numbers, + - * / and brackets');
    const used = parsed.numbers;
    for (const n of used) {
      const have = numbers.filter((m) => m === n).length;
      if (!have) return no(`There is no ${n} on the stone.`);
      if (used.filter((m) => m === n).length > have) return no(`You only have ${have === 1 ? 'one' : 'two'} ${n}.`);
    }
    const [top, bottom] = exact(parsed.ast);
    const value = top / bottom;
    if (bottom !== 1 || top !== target) return no(`That makes ${bottom === 1 ? top : `${top}/${bottom}`}. The stone wants ${target}.`);
    return { ok: true, value, used };
  } catch (e) {
    return no(e.message.replace(/\.?$/, '.'));
  }
}
