import test from 'node:test';
import assert from 'node:assert/strict';
import { START, parse, toFen, posKey, legalMoves, play, status, san, findMove, sq, inCheck, botMove, mateMoves, mateReply } from '../shared/chess.js';
import { PUZZLES } from '../shared/puzzles.js';
import { rng } from '../shared/rng.js';

const perft = (pos, depth) => (depth === 1 ? legalMoves(pos).length : legalMoves(pos).reduce((n, m) => n + perft(play(pos, m), depth - 1), 0));
const move = (pos, from, to, promo) => {
  const m = findMove(pos, sq(from), sq(to), promo);
  assert.ok(m, `${from}${to} should be legal in ${toFen(pos)}`);
  return m;
};
const named = (fen, from, to, promo) => san(parse(fen), move(parse(fen), from, to, promo));

test('perft', () => {
  for (const [fen, depth, nodes] of [
    [START, 4, 197281],
    ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 3, 97862],
    ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 4, 43238],
    ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 3, 9467],
    ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 3, 62379],
  ]) assert.equal(perft(parse(fen), depth), nodes, fen);
});

test('fen round trip and squares', () => {
  assert.equal(toFen(parse(START)), START);
  assert.equal(sq('a8'), 0);
  assert.equal(sq('h1'), 63);
});

test('play does not mutate', () => {
  const pos = parse(START);
  play(pos, move(pos, 'e2', 'e4'));
  assert.equal(toFen(pos), START);
});

test('san', () => {
  assert.equal(named(START, 'g1', 'f3'), 'Nf3');
  assert.equal(named('4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1', 'e1', 'g1'), 'O-O');
  assert.equal(named('4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1', 'e1', 'c1'), 'O-O-O');
  assert.equal(named('4k3/8/8/8/8/8/8/1N2KN2 w - - 0 1', 'b1', 'd2'), 'Nbd2');
  assert.equal(named('4k3/8/8/1N6/8/8/8/1N2K3 w - - 0 1', 'b1', 'c3'), 'N1c3');
  assert.equal(named('6k1/8/8/8/Q6Q/8/8/Q3K3 w - - 0 1', 'a4', 'd4'), 'Qa4d4');
  assert.equal(named('6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1', 'a1', 'a8'), 'Ra8#');
});

test('promotion defaults to a queen', () => {
  const fen = '8/P6k/8/8/8/8/8/4K3 w - - 0 1';
  assert.equal(named(fen, 'a7', 'a8'), 'a8=Q');
  assert.equal(named(fen, 'a7', 'a8', 'n'), 'a8=N');
});

test('en passant', () => {
  let pos = parse('4k3/3p4/8/4P3/8/8/8/4K3 b - - 0 1');
  pos = play(pos, move(pos, 'd7', 'd5'));
  assert.equal(pos.ep, sq('d6'));
  const capture = move(pos, 'e5', 'd6');
  assert.equal(san(pos, capture), 'exd6');
  assert.equal(play(pos, capture).board[sq('d5')], '');
});

test('no castling through or out of check', () => {
  assert.equal(findMove(parse('4kr2/8/8/8/8/8/8/4K2R w K - 0 1'), sq('e1'), sq('g1')), undefined);
  assert.equal(findMove(parse('4r1k1/8/8/8/8/8/8/4K2R w K - 0 1'), sq('e1'), sq('g1')), undefined);
});

test('how games end', () => {
  assert.equal(status(parse(START)), 'playing');
  assert.equal(status(parse('R5k1/5ppp/8/8/8/8/8/4K3 b - - 0 1')), 'checkmate');
  assert.equal(status(parse('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')), 'stalemate');
  assert.equal(status(parse('4k3/8/8/8/8/8/8/4KB2 w - - 0 1')), 'material');
  assert.equal(status(parse('2b1k3/8/8/8/8/8/8/4KB2 w - - 0 1')), 'material');
  assert.equal(status(parse('4k3/8/8/8/8/8/8/4KR2 w - - 100 80')), 'fifty');
});

test('threefold repetition', () => {
  let pos = parse(START);
  const history = [posKey(pos)];
  for (const [from, to] of Array(2).fill([['g1', 'f3'], ['g8', 'f6'], ['f3', 'g1'], ['f6', 'g8']]).flat()) {
    assert.equal(status(pos, history), 'playing');
    pos = play(pos, move(pos, from, to));
    history.push(posKey(pos));
  }
  assert.equal(status(pos, history), 'threefold');
});

test('the owl finds mate in one', () => {
  const pos = parse('6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1');
  for (const level of [2, 3]) assert.equal(san(pos, botMove(pos, level, rng(1))), 'Ra8#');
});

test('the owl always plays a legal move and only none when the game is over', () => {
  for (const level of [1, 2, 3]) {
    const random = rng('owl' + level);
    let pos = parse(START);
    for (let ply = 0; ply < 60 && status(pos) === 'playing'; ply++) {
      const m = botMove(pos, level, random);
      assert.ok(findMove(pos, m.from, m.to, m.promo));
      pos = play(pos, m);
    }
  }
  assert.equal(botMove(parse('R5k1/5ppp/8/8/8/8/8/4K3 b - - 0 1'), 3), undefined);
});

test('mateReply holds out', () => {
  // Kb8 allows Rh8 mate at once, Kd8 lasts longer.
  const pos = parse('2k5/7R/2K5/8/8/8/8/8 b - - 0 1');
  assert.equal(san(pos, mateReply(pos, 1)), 'Kd8');
});

test('every puzzle has one key and mates in exactly that many', () => {
  assert.ok(PUZZLES.filter((p) => p[1] === 1).length >= 100);
  assert.ok(PUZZLES.filter((p) => p[1] === 2).length >= 150);
  assert.equal(new Set(PUZZLES.map((p) => p[0])).size, PUZZLES.length);
  for (const [fen, n] of PUZZLES) {
    const pos = parse(fen);
    assert.equal(toFen(pos), fen);
    assert.equal(inCheck({ ...pos, turn: pos.turn === 'w' ? 'b' : 'w' }), false, fen);
    if (n === 2) assert.equal(mateMoves(pos, 1).length, 0, fen);
    const keys = mateMoves(pos, n);
    assert.equal(keys.length, 1, fen);
    if (n === 2) {
      const after = play(pos, keys[0]);
      const reply = mateReply(after, 1);
      if (reply) assert.ok(mateMoves(play(after, reply), 1).length, fen);
    }
  }
});
