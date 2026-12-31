// The three stone tables, the Owl, and the puzzle stump.
import { START, parse, toFen, posKey, play, status, san, findMove, botMove, mateMoves, mateReply } from './chess.js';
import { PUZZLES } from './puzzles.js';
import { today } from './clock.js';
import { STATIONS as PLACES } from './map.js';

const STATIONS = [0, 1, 2].map((i) => PLACES.find((s) => s.id === 'table' + i));

const IDLE = 5 * 60_000;
const OWL = { id: 'owl', name: 'The Owl' };
const ENDINGS = { stalemate: 'Stalemate. A draw.', fifty: 'Fifty quiet moves. A draw.', material: 'Too little left to mate with. A draw.', threefold: 'The same position three times. A draw.' };
const COLOR = ['White', 'Black'];
const turnSide = (t) => (t.pos.turn === 'w' ? 0 : 1);
const isSquare = (n) => Number.isInteger(n) && n >= 0 && n < 64;

const methods = {
  freshTable() {
    const pos = parse(START);
    return { seats: [null, null], pos, history: [posKey(pos)], last: null, status: 'waiting', result: null, owl: 0, moves: [], since: this.now(), owlAt: 0 };
  },
  tableView(t, i) {
    return {
      i, seats: t.seats.map((s) => (s === null ? null : s === OWL ? OWL : { id: s.p.id, name: s.p.name })),
      fen: toFen(t.pos), last: t.last, turn: t.pos.turn, status: t.status, result: t.result, owl: t.owl, moves: t.moves,
    };
  },
  // A new board with the same people, then start if both chairs are taken.
  setTable(i, seats, owl) {
    const t = (this.tables[i] = { ...this.freshTable(), seats, owl });
    if (seats[0] && seats[1]) this.startTurn(t, 'playing');
    this.touchTable(i);
  },
  startTurn(t, state) {
    t.status = state;
    t.since = this.now();
    t.owlAt = t.seats[turnSide(t)] === OWL ? this.now() + 600 + this.random() * 1000 : 0;
  },
  applyMove(t, move) {
    t.moves = [...t.moves, san(t.pos, move)];
    t.pos = play(t.pos, move);
    t.history.push(posKey(t.pos));
    t.last = [move.from, move.to];
    this.startTurn(t, 'playing');
    const state = status(t.pos, t.history);
    if (state === 'checkmate') this.endGame(t, 'Checkmate. ' + COLOR[1 - turnSide(t)] + ' wins.');
    else if (state !== 'playing') this.endGame(t, ENDINGS[state]);
    this.touchTable(this.tables.indexOf(t));
  },
  // Both sides get the same, whoever won.
  endGame(t, result) {
    t.status = 'over';
    t.result = result;
    t.since = this.now();
    t.owlAt = 0;
    this.touchTable(this.tables.indexOf(t));
    if (t.moves.length < 10) return;
    const date = today(this.now()), humans = t.seats.filter((s) => s && s !== OWL);
    for (const player of humans) {
      const p = player.p;
      p.counts.games++;
      if (p.rated.date !== date) p.rated = { date, n: 0 };
      if (p.rated.n < 10) {
        p.rated.n++;
        this.earn(player, { sparks: t.owl ? 10 : 15, xp: 20, craft: 'chess' });
        this.mana(5, player);
      }
      this.dirty(player);
      this.did(player, 'game');
    }
  },
  vacate(i, side) {
    const t = this.tables[i];
    t.seats[side] = null;
    if (!t.seats.some((s) => s && s !== OWL)) this.tables[i] = this.freshTable();
    else if (t.status !== 'over') this.setTable(i, t.seats, 0);
    this.touchTable(i);
  },
  leaveTables(player, keep = -1, only) {
    this.tables.forEach((t, i) => {
      const side = t.seats.indexOf(player);
      if (side < 0 || i === keep || i !== (only ?? i)) return;
      if (t.status === 'playing') this.endGame(t, player.p.name + ' left. ' + COLOR[1 - side] + ' wins.');
      this.vacate(i, side);
    });
  },
  tickChess(now) {
    this.tables.forEach((t, i) => {
      if (t.status !== 'playing') {
        if (now - t.since <= IDLE) return;
        // nobody keeps a chair by forgetting about it
        for (const seat of t.seats) if (seat && seat !== OWL) this.toast(seat.conn, 'You drifted off, so your chair is free again.');
        this.tables[i] = this.freshTable();
        if (t.seats.some(Boolean)) this.touchTable(i);
        return;
      }
      const side = turnSide(t), seat = t.seats[side];
      if (seat === OWL) {
        if (now >= t.owlAt) this.applyMove(t, botMove(t.pos, t.owl, this.random));
      } else if (now - t.since > IDLE) {
        this.toast(seat.conn, 'You drifted off, so your chair is free again.');
        this.endGame(t, seat.p.name + ' dozed off. ' + COLOR[1 - side] + ' wins.');
        this.vacate(i, side);
      }
    });
  },
  // Wandering off stands you up, or you would be drawn on the stool wherever you went.
  strayed(player) {
    this.tables.forEach((t, i) => {
      const at = STATIONS[i];
      if (t.seats.includes(player) && Math.hypot(player.x - at.x, player.z - at.z) > at.r + 1.5) this.leaveTables(player, -1, i);
    });
  },
  // The table named by a message, or nothing.
  seated(player, i) {
    const t = this.tables[i === 0 || i === 1 || i === 2 ? i : -1];
    const side = t ? t.seats.indexOf(player) : -1;
    return side < 0 ? null : { t, side };
  },
  sendPuzzle(player) {
    const id = player.p.puzzleAt % PUZZLES.length;
    const [fen, mateIn] = PUZZLES[id];
    player.puzzle ??= { pos: parse(fen), left: mateIn, mateIn };
    this.send(player.conn, { t: 'puzzle', id, fen: toFen(player.puzzle.pos), side: player.puzzle.pos.turn, mateIn: player.puzzle.left, solved: false });
  },
};

const handlers = {
  'table.sit'(player, { i, side }) {
    if ((i !== 0 && i !== 1 && i !== 2) || (side !== 0 && side !== 1)) return;
    const t = this.tables[i], here = t.seats.indexOf(player), seat = t.seats[side];
    if (t.status === 'playing' && (here >= 0 || seat)) return;
    if (seat && seat !== player && seat !== OWL) return this.toast(player.conn, 'That chair is taken.');
    this.leaveTables(player, i);
    const seats = [...this.tables[i].seats];
    if (here >= 0 && here !== side) seats[here] = null;
    // Sitting down again across from the Owl is a rematch; taking its chair sends it home.
    const owl = seats[1 - side] === OWL ? t.owl : 0;
    seats[side] = player;
    this.setTable(i, seats, owl);
  },
  'table.owl'(player, { i, side, level }) {
    if ((i !== 0 && i !== 1 && i !== 2) || (side !== 0 && side !== 1) || ![1, 2, 3].includes(level)) return;
    const t = this.tables[i];
    if (t.status === 'playing' || t.seats.some((s) => s && s !== OWL && s !== player)) return this.toast(player.conn, 'That table is busy.');
    this.leaveTables(player, i);
    const seats = [OWL, OWL];
    seats[side] = player;
    this.setTable(i, seats, level);
  },
  'table.move'(player, { i, from, to, promo }) {
    const at = this.seated(player, i);
    if (!at || at.t.status !== 'playing' || turnSide(at.t) !== at.side || !isSquare(from) || !isSquare(to)) return;
    const move = findMove(at.t.pos, from, to, typeof promo === 'string' ? promo : undefined);
    if (move) this.applyMove(at.t, move);
  },
  'table.resign'(player, { i }) {
    const at = this.seated(player, i);
    if (at?.t.status === 'playing') this.endGame(at.t, player.p.name + ' resigned. ' + COLOR[1 - at.side] + ' wins.');
  },
  'table.leave'(player, { i }) {
    const at = this.seated(player, i);
    if (!at) return;
    if (at.t.status === 'playing') this.endGame(at.t, player.p.name + ' left. ' + COLOR[1 - at.side] + ' wins.');
    this.vacate(i, at.side);
  },
  'puzzle.get'(player) {
    this.sendPuzzle(player);
  },
  'puzzle.move'(player, { from, to, promo }) {
    const puzzle = player.puzzle;
    if (!puzzle || !isSquare(from) || !isSquare(to)) return;
    const move = findMove(puzzle.pos, from, to, typeof promo === 'string' ? promo : undefined);
    const good = move && mateMoves(puzzle.pos, puzzle.left).some((m) => m.from === move.from && m.to === move.to && m.promo === move.promo);
    const answer = (ok, done, sparks, reply) => this.send(player.conn, { t: 'puzzle.reply', ok, fen: toFen(puzzle.pos), done, sparks, reply });
    if (!good) return answer(false, false, 0, null);
    puzzle.pos = play(puzzle.pos, move);
    if (status(puzzle.pos) !== 'checkmate') {
      const reply = mateReply(puzzle.pos, --puzzle.left);
      puzzle.pos = play(puzzle.pos, reply);
      return answer(true, false, 0, [reply.from, reply.to]);
    }
    const sparks = 6 * puzzle.mateIn;
    player.puzzle = null;
    player.p.puzzleAt++;
    player.p.counts.puzzles++;
    answer(true, true, sparks, null);
    this.earn(player, { sparks, xp: 5 * puzzle.mateIn, craft: 'chess' });
    this.did(player, 'puzzle');
    this.mana(5, player);
  },
};

export const chess = { methods, handlers };
