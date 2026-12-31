const test = require('node:test');
const assert = require('node:assert');
const g = require('./logic.js');

test('problems are correct and in range', () => {
  const r = g.rng('seed');
  const ops = { '+': (a, b) => a + b, '−': (a, b) => a - b, '×': (a, b) => a * b, '÷': (a, b) => a / b };
  for (let i = 0; i < 2000; i++) {
    const p = g.problem(r);
    const [a, op, b] = p.text.split(' ');
    assert.strictEqual(ops[op](+a, +b), p.answer);
    assert.ok(Number.isInteger(p.answer) && p.answer >= 2);
  }
});
test('same day gives the same challenge', () => {
  assert.deepStrictEqual(g.problem(g.rng('2026-12-30math')), g.problem(g.rng('2026-12-30math')));
});
test('rating places then moves gradually', () => {
  assert.strictEqual(g.nextRating(null, 1000), 1000);
  assert.strictEqual(g.nextRating(1000, 1500), 1100);
  assert.strictEqual(g.wpm(250, 60), 50);
});
test('bad or tampered saves fall back safely', () => {
  for (const bad of [null, '', 'nope', '5', 'null']) assert.deepStrictEqual(g.loadSave(bad), g.freshSave());
  const s = g.loadSave('{"name":"  Merlin the very very long  ","xp":-4,"math":{"rating":"9"}}');
  assert.strictEqual(s.name.length, 16);
  assert.strictEqual(s.xp, 0);
  assert.strictEqual(s.math.rating, null);
});
