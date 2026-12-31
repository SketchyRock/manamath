import test from 'node:test';
import assert from 'node:assert/strict';
import { numbersFor, check, solve } from '../shared/numbers.js';

const day = (i) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);

test('400 days are well formed, solvable and quick to make', () => {
  for (let i = 0; i < 400; i++) {
    const started = performance.now(), puzzle = numbersFor(day(i));
    assert.ok(performance.now() - started < 50);
    const { numbers, target } = puzzle;
    assert.deepEqual(numbersFor(day(i)), puzzle);
    assert.equal(numbers.length, 6);
    const large = numbers.filter((n) => n >= 25);
    assert.equal(new Set(large).size, 2);
    assert.ok(numbers.every((n) => [25, 50, 75, 100].includes(n) || (n >= 1 && n <= 10 && numbers.filter((m) => m === n).length <= 2)));
    assert.ok(target >= 101 && target <= 999);
    for (const [a, p] of numbers.entries()) {
      for (const [b, q] of numbers.entries()) if (a !== b) assert.ok(![p + q, p - q, p * q, p / q].includes(target), day(i));
    }
    const answer = solve(puzzle);
    assert.ok(check(answer, puzzle).ok, `${day(i)}: ${answer}`);
  }
});

test('checking an answer', () => {
  const puzzle = { numbers: [25, 100, 3, 3, 7, 2], target: 407 };
  assert.deepEqual(check('100*(7-3)+7', puzzle), { ok: false, error: 'You only have one 7.' });
  assert.deepEqual(check('(100+3)×(7−3) − 25/(3-2)', puzzle).ok, false);
  assert.deepEqual(check('100*(2+2)', puzzle), { ok: false, error: 'You only have one 2.' });
  assert.deepEqual(check('100*3+100', puzzle), { ok: false, error: 'You only have one 100.' });
  assert.deepEqual(check('9+1', puzzle), { ok: false, error: 'There is no 9 on the stone.' });
  assert.deepEqual(check('100*3+25', puzzle), { ok: false, error: 'That makes 325. The stone wants 407.' });
  assert.deepEqual(check('25/2', puzzle), { ok: false, error: 'That makes 25/2. The stone wants 407.' });
  assert.deepEqual(check('100*(3+2)-3*(25+7)+3', { numbers: [25, 100, 3, 3, 7, 2], target: 407 }).ok, false);
  assert.deepEqual(check('100*(7-3)+2+3+2', puzzle).ok, false);
  assert.deepEqual(check('(7-3)*100+2+3', { ...puzzle, target: 405 }), { ok: true, value: 405, used: [7, 3, 100, 2, 3] });
  assert.equal(check('3/(7-3-2-2)', puzzle).ok, false);
  assert.match(check('2^7', puzzle).error, /Only the numbers/);
  assert.match(check('alert(1)', puzzle).error, /Only the numbers/);
  assert.match(check('(100+3', puzzle).error, /bracket/i);
  // Exact thirds: a float would miss this.
  assert.equal(check('7/(1/3)', { numbers: [7, 1, 3], target: 21 }).ok, true);
});
