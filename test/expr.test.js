import test from 'node:test';
import assert from 'node:assert/strict';
import { parseExpr } from '../shared/expr.js';

const value = (text, vars = {}) => parseExpr(text, { vars: Object.keys(vars) }).fn(vars);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);

test('precedence and associativity', () => {
  assert.equal(value('2+3*4'), 14);
  assert.equal(value('10-2-3'), 5);
  assert.equal(value('-2^2'), -4);
  assert.equal(value('2^3^2'), 512);
  assert.equal(value('2^-1'), 0.5);
  assert.equal(value('(1+2)*3'), 9);
  assert.equal(value('6 ÷ 2 × 3 − 1'), 8);
  assert.equal(value('.5 + 1.25'), 1.75);
});

test('implicit multiplication, constants and functions', () => {
  assert.equal(value('2x', { x: 5 }), 10);
  assert.equal(value('(x+1)(x-1)', { x: 4 }), 15);
  near(value('3sin(x)', { x: 1 }), 3 * Math.sin(1));
  near(value('xsin(x)', { x: 2 }), 2 * Math.sin(2));
  near(value('2pi t', { t: 1 }), 2 * Math.PI);
  near(value('tau/2 - π'), 0);
  near(value('ln(e) + log(100)'), 3);
  assert.equal(value('max(1, 7) + min(2, 3) + mod(-1, 5)'), 13);
  assert.equal(value('tan(t)', { t: 0 }), 0);
  near(value('ex', { x: 3 }), 3 * Math.E);
});

test('reports what was written', () => {
  const { numbers, ops } = parseExpr('25*(4+3)-7');
  assert.deepEqual(numbers, [25, 4, 3, 7]);
  assert.deepEqual(ops.sort(), ['*', '+', '-']);
});

test('friendly errors', () => {
  const says = (text, pattern, vars = ['x']) => assert.throws(() => parseExpr(text, { vars }), pattern, text);
  says('foo', /I don't know what "foo" is/);
  says('y+1', /I don't know what "y" is/);
  says('(1+2', /A bracket is still open/);
  says('1+2)', /nothing to close/);
  says('2+', /halfway/);
  says('2 3', /missing/);
  says('sin x', /needs brackets/);
  says('max(1)', /two values/);
  says('', /nothing written/);
  says('1+'.repeat(41) + '1', /too long/);
  says('('.repeat(21) + '1' + ')'.repeat(21), /Too many brackets/);
  says('constructor(1)', /I don't know/);
  says('x;alert(1)', /I don't know what ";" is/);
});
