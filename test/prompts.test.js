import test from 'node:test';
import assert from 'node:assert';
import { makePrompts, WORDS, CODE, SENTENCES } from '../shared/prompts.js';
import { rng } from '../shared/rng.js';

const value = (q) => {
  let m;
  if ((m = /^(\d+)²$/.exec(q))) return m[1] ** 2;
  if ((m = /^(\d+)³$/.exec(q))) return m[1] ** 3;
  if ((m = /^(\d+)[^](\d+)$/.exec(q)) && q.includes('^')) return m[1] ** m[2];
  if ((m = /^√(\d+)$/.exec(q))) return Math.sqrt(m[1]);
  if ((m = /^(\d+)% of (\d+)$/.exec(q))) return (m[1] * m[2]) / 100;
  const js = q.replaceAll('×', '*').replaceAll('÷', '/').replaceAll('−', '-');
  assert.match(js, /^\d+ [-+*/] \d+( [-+] \d+)?$/);
  return Function('return ' + js)();
};

test('every sum has its own whole, non-negative answer', () => {
  const random = rng('sums');
  const sources = [...['pond', 'tide', 'moonwell'].flatMap((zone) => [0, 1, 2, 3, 4].map((tier) => ({ zone, tier }))), { ops: ['+', '-', '*', '/'] }];
  for (const source of sources) {
    let last;
    for (const p of makePrompts({ ...source, count: 2000, random })) {
      assert.strictEqual(p.a, String(value(p.q)), p.q);
      assert.match(p.a, /^\d+$/);
      assert.notStrictEqual(p.q, last);
      last = p.q;
    }
  }
});

test('typing prompts answer themselves and stay on the keyboard', () => {
  const random = rng('words');
  for (const source of [{ zone: 'meadow' }, { zone: 'stacks' }, { zone: 'garden' }, { list: 'words' }]) {
    for (const p of makePrompts({ ...source, count: 500, random })) {
      assert.strictEqual(p.q, p.a);
      assert.match(p.q, /^[ -~]+$/);
    }
  }
  for (const p of makePrompts({ zone: 'meadow', count: 100, random })) assert.ok(p.q.split(' ').length >= 3 && p.q.split(' ').length <= 6);
  assert.ok(WORDS.length >= 350);
  for (const s of CODE) assert.ok(s.length >= 12 && s.length <= 45, s);
  for (const s of SENTENCES) assert.ok(s.length >= 40 && s.length <= 90, s);
});

test('a random source that never changes cannot hang it', () => {
  assert.strictEqual(makePrompts({ zone: 'pond', count: 5, random: () => 0 }).length, 5);
});
