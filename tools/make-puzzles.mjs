// Writes shared/puzzles.js from the Owl playing against itself. Run: node tools/make-puzzles.mjs
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { START, parse, toFen, posKey, legalMoves, play, status, botMove, mateMoves, inCheck } from '../shared/chess.js';
import { rng, int, pick } from '../shared/rng.js';

const WANT = { 1: 120, 2: 180 };
const WORTH = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

const lopsided = (board) => Math.abs(board.reduce((s, p) => s + (p ? (p < 'a' ? 1 : -1) * WORTH[p.toLowerCase()] : 0), 0)) > 9;

function puzzleIn(pos, wantOne) {
  if (lopsided(pos.board)) return null;
  const now = mateMoves(pos, 1);
  if (now.length) return wantOne && now.length === 1 && pos.board[now[0].to].toLowerCase() !== 'q' ? { mateIn: 1, key: now[0] } : null;
  // Mate in 2 is the costly question, so only ask when there are pieces near enough to matter.
  const keys = mateMoves(pos, 2);
  return keys.length === 1 && pos.board[keys[0].to].toLowerCase() !== 'q' ? { mateIn: 2, key: keys[0] } : null;
}

// One game, at most one puzzle from it. prefer says which length is scarcer.
function game(seed) {
  const r = rng('puzzle' + seed);
  let pos = parse(START);
  const history = [];
  const opening = int(r, 4, 12), levels = [int(r, 1, 2), int(r, 1, 2)];
  if (r() < 0.25) levels[int(r, 0, 1)] = 3;
  const found = {};
  for (let ply = 0; ply < 160; ply++) {
    history.push(posKey(pos));
    if (status(pos, history) !== 'playing') break;
    if (ply > 16) {
      const p = puzzleIn(pos, !found[1]);
      if (p && !found[p.mateIn]) {
        const hard = p.mateIn * 1000 + (inCheck(play(pos, p.key)) ? 0 : 200) + pos.board.filter(Boolean).length * 4 + legalMoves(pos).length;
        found[p.mateIn] = { fen: toFen(pos), mateIn: p.mateIn, hard };
        if (p.mateIn === 2) break;
      }
    }
    const move = ply < opening || r() < 0.08 ? pick(r, legalMoves(pos)) : botMove(pos, levels[ply % 2], r);
    pos = play(pos, move);
  }
  return found;
}

if (!isMainThread) {
  for (let seed = workerData.from; ; seed += workerData.step) parentPort.postMessage({ seed, found: game(seed) });
} else {
  const threads = Math.max(1, availableParallelism() - 1), started = Date.now();
  const got = { 1: [], 2: [] }, seen = new Set(), done = new Map(), workers = [];
  let next = 0, games = 0;
  const full = () => got[1].length >= WANT[1] && got[2].length >= WANT[2];
  let finished = false;
  const finish = () => {
    finished = true;
    for (const w of workers) w.terminate();
    const all = [...got[1], ...got[2]].sort((a, b) => a.hard - b.hard);
    writeFileSync(new URL('../shared/puzzles.js', import.meta.url),
      '// Made by tools/make-puzzles.mjs from self-play: [fen, mate in n], easier first.\nexport const PUZZLES = [\n' +
      all.map((p) => `  ['${p.fen}', ${p.mateIn}],\n`).join('') + '];\n');
    console.log(`${got[1].length} mate in 1, ${got[2].length} mate in 2, ${games} games, ${Math.round((Date.now() - started) / 1000)} s`);
  };
  // Games are taken in seed order, so the same code writes the same file on any machine.
  const receive = ({ seed, found }) => {
    done.set(seed, found);
    while (!finished && done.has(next)) {
      const f = done.get(next);
      done.delete(next++);
      games++;
      for (const n of [2, 1]) {
        const p = f[n];
        const key = p?.fen.split(' ').slice(0, 2).join(' ');
        if (!p || got[n].length >= WANT[n] || seen.has(key)) continue;
        seen.add(key);
        got[n].push(p);
        break;
      }
      if (games % 100 === 0) console.log(`${games} games: ${got[1].length} / ${got[2].length}`);
      if (full() || Date.now() - started > 13 * 60_000) return finish();
    }
  };
  for (let i = 0; i < threads; i++) {
    const w = new Worker(new URL(import.meta.url), { workerData: { from: i, step: threads } });
    w.on('message', (m) => {
      if (!finished) receive(m);
    });
    w.on('error', (e) => { throw e; });
    workers.push(w);
  }
}
