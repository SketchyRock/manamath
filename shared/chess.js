// Chess rules and the Owl. A position is {board, turn, castle, ep, half, full}; squares run 0 = a8 to 63 = h1.
export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export const name = (i) => 'abcdefgh'[i % 8] + (8 - (i >> 3));
export const sq = (n) => (8 - Number(n[1])) * 8 + n.charCodeAt(0) - 97;
const isWhite = (p) => p < 'a';
const mine = (p, turn) => p !== '' && isWhite(p) === (turn === 'w');

export function parse(fen) {
  const [rows, turn = 'w', castle = '-', ep = '-', half = 0, full = 1] = fen.trim().split(/\s+/);
  const board = [];
  for (const c of rows.replaceAll('/', '')) {
    if (c > '0' && c <= '8') for (let i = 0; i < +c; i++) board.push('');
    else board.push(c);
  }
  return { board, turn, castle: castle === '-' ? '' : castle, ep: ep === '-' ? -1 : sq(ep), half: +half, full: +full };
}

// The part of a FEN that decides whether two positions are the same, used for repetition.
export function posKey({ board, turn, castle, ep }) {
  const rows = [];
  for (let r = 0; r < 64; r += 8) {
    let row = '', gap = 0;
    for (let i = r; i < r + 8; i++) {
      if (!board[i]) gap++;
      else { row += (gap || '') + board[i]; gap = 0; }
    }
    rows.push(row + (gap || ''));
  }
  return `${rows.join('/')} ${turn} ${castle || '-'} ${ep < 0 ? '-' : name(ep)}`;
}
export const toFen = (pos) => `${posKey(pos)} ${pos.half} ${pos.full}`;

const offsets = (deltas) => Array.from({ length: 64 }, (_, i) => deltas.map(([dr, df]) => {
  const ray = [];
  for (let r = (i >> 3) + dr, f = (i % 8) + df; r >= 0 && r < 8 && f >= 0 && f < 8; r += dr, f += df) ray.push(r * 8 + f);
  return ray;
}).filter((ray) => ray.length));
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]], LINE = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const RAYS = { b: offsets(DIAG), r: offsets(LINE), q: offsets([...DIAG, ...LINE]) };
const steps = (deltas) => offsets(deltas).map((rays, i) => rays.map((ray) => ray[0]));
const KING = steps([...DIAG, ...LINE]);
const KNIGHT = steps([[1, 2], [1, -2], [-1, 2], [-1, -2], [2, 1], [2, -1], [-2, 1], [-2, -1]]);

function attacked(board, at, byWhite) {
  const [P, N, B, R, Q, K] = byWhite ? 'PNBRQK' : 'pnbrqk';
  const pawnRow = at + (byWhite ? 8 : -8), file = at % 8;
  if (file > 0 && board[pawnRow - 1] === P) return true;
  if (file < 7 && board[pawnRow + 1] === P) return true;
  for (const t of KNIGHT[at]) if (board[t] === N) return true;
  for (const t of KING[at]) if (board[t] === K) return true;
  for (const [rays, slider] of [[RAYS.b, B], [RAYS.r, R]]) {
    for (const ray of rays[at]) {
      for (const t of ray) {
        const p = board[t];
        if (!p) continue;
        if (p === slider || p === Q) return true;
        break;
      }
    }
  }
  return false;
}
export const inCheck = (pos) => attacked(pos.board, pos.board.indexOf(pos.turn === 'w' ? 'K' : 'k'), pos.turn !== 'w');
// True when the side that just moved left its own king hanging.
const illegal = (pos) => attacked(pos.board, pos.board.indexOf(pos.turn === 'w' ? 'k' : 'K'), pos.turn === 'w');

function pseudoMoves(pos) {
  const { board, turn, ep, castle } = pos, white = turn === 'w', out = [];
  const add = (from, to) => out.push({ from, to });
  for (let from = 0; from < 64; from++) {
    const piece = board[from];
    if (!mine(piece, turn)) continue;
    const kind = piece.toLowerCase();
    if (kind === 'p') {
      const dir = white ? -8 : 8, one = from + dir, row = one >> 3;
      const push = (to, extra) => {
        if (row === 0 || row === 7) for (const promo of 'qrbn') out.push({ from, to, promo });
        else out.push({ from, to, ...extra });
      };
      if (!board[one]) {
        push(one);
        if ((from >> 3) === (white ? 6 : 1) && !board[one + dir]) add(from, one + dir);
      }
      for (const df of [-1, 1]) {
        const to = one + df;
        if ((from % 8) + df < 0 || (from % 8) + df > 7) continue;
        if (board[to] && !mine(board[to], turn)) push(to);
        else if (to === ep) push(to, { ep: true });
      }
    } else if (kind === 'n' || kind === 'k') {
      for (const to of (kind === 'n' ? KNIGHT : KING)[from]) if (!mine(board[to], turn)) add(from, to);
    } else {
      for (const ray of RAYS[kind][from]) {
        for (const to of ray) {
          if (mine(board[to], turn)) break;
          add(from, to);
          if (board[to]) break;
        }
      }
    }
  }
  const home = white ? 60 : 4, them = !white;
  if (board[home] === (white ? 'K' : 'k') && !attacked(board, home, them)) {
    const rook = white ? 'R' : 'r';
    if (castle.includes(white ? 'K' : 'k') && board[home + 3] === rook && !board[home + 1] && !board[home + 2] && !attacked(board, home + 1, them)) {
      out.push({ from: home, to: home + 2, castle: true });
    }
    if (castle.includes(white ? 'Q' : 'q') && board[home - 4] === rook && !board[home - 1] && !board[home - 2] && !board[home - 3] && !attacked(board, home - 1, them)) {
      out.push({ from: home, to: home - 2, castle: true });
    }
  }
  return out;
}

const RIGHTS = { 0: 'q', 4: 'kq', 7: 'k', 56: 'Q', 60: 'KQ', 63: 'K' };

export function play(pos, move) {
  const board = pos.board.slice(), white = pos.turn === 'w', { from, to } = move;
  const piece = board[from], pawn = piece === 'P' || piece === 'p', capture = board[to] !== '' || move.ep;
  board[to] = move.promo ? (white ? move.promo.toUpperCase() : move.promo) : piece;
  board[from] = '';
  if (move.ep) board[to + (white ? 8 : -8)] = '';
  if (move.castle) {
    const [rookFrom, rookTo] = to > from ? [from + 3, from + 1] : [from - 4, from - 1];
    board[rookTo] = board[rookFrom];
    board[rookFrom] = '';
  }
  let castle = pos.castle;
  for (const c of (RIGHTS[from] ?? '') + (RIGHTS[to] ?? '')) castle = castle.replace(c, '');
  // The en passant square is only recorded when a pawn is there to use it, so repeated positions compare equal.
  const enemy = white ? 'p' : 'P';
  const ep = pawn && Math.abs(to - from) === 16 && ((to % 8 > 0 && board[to - 1] === enemy) || (to % 8 < 7 && board[to + 1] === enemy)) ? (from + to) / 2 : -1;
  return { board, turn: white ? 'b' : 'w', castle, ep, half: pawn || capture ? 0 : pos.half + 1, full: pos.full + (white ? 0 : 1) };
}

export const legalMoves = (pos) => pseudoMoves(pos).filter((m) => !illegal(play(pos, m)));
const canMove = (pos) => pseudoMoves(pos).some((m) => !illegal(play(pos, m)));
export const findMove = (pos, from, to, promo) =>
  legalMoves(pos).find((m) => m.from === from && m.to === to && (!m.promo || m.promo === (promo || 'q').toLowerCase()));

function deadPosition(board) {
  const rest = [];
  for (let i = 0; i < 64; i++) if (board[i] && board[i].toLowerCase() !== 'k') rest.push([board[i].toLowerCase(), ((i >> 3) + i) % 2]);
  if (!rest.length) return true;
  if (rest.length === 1) return 'bn'.includes(rest[0][0]);
  return rest.every(([p, shade]) => p === 'b' && shade === rest[0][1]);
}

// history is every posKey() the game has passed through, the current position included.
export function status(pos, history = []) {
  if (!canMove(pos)) return inCheck(pos) ? 'checkmate' : 'stalemate';
  if (deadPosition(pos.board)) return 'material';
  if (pos.half >= 100) return 'fifty';
  const key = posKey(pos);
  return history.filter((k) => k === key).length >= 3 ? 'threefold' : 'playing';
}

export function san(pos, move) {
  const piece = pos.board[move.from].toUpperCase(), capture = pos.board[move.to] !== '' || move.ep;
  let text;
  if (move.castle) text = move.to > move.from ? 'O-O' : 'O-O-O';
  else if (piece === 'P') text = (capture ? name(move.from)[0] + 'x' : '') + name(move.to) + (move.promo ? '=' + move.promo.toUpperCase() : '');
  else {
    const rivals = legalMoves(pos).filter((m) => m.to === move.to && m.from !== move.from && pos.board[m.from] === pos.board[move.from]);
    const [file, rank] = name(move.from);
    let from = '';
    if (rivals.length) {
      if (!rivals.some((m) => name(m.from)[0] === file)) from = file;
      else if (!rivals.some((m) => name(m.from)[1] === rank)) from = rank;
      else from = file + rank;
    }
    text = piece + from + (capture ? 'x' : '') + name(move.to);
  }
  const next = play(pos, move);
  return inCheck(next) ? text + (canMove(next) ? '+' : '#') : text;
}

// ---- forced mates, for the puzzles ----
function isMate(pos, move) {
  const next = play(pos, move);
  return !illegal(next) && inCheck(next) && !canMove(next);
}
function forces(pos, move, n) {
  if (n === 1) return isMate(pos, move);
  const next = play(pos, move);
  if (illegal(next)) return false;
  const replies = legalMoves(next);
  if (!replies.length) return inCheck(next);
  return replies.every((r) => {
    const after = play(next, r), tries = pseudoMoves(after);
    return tries.some((m) => isMate(after, m)) || (n > 2 && tries.some((m) => forces(after, m, n - 1)));
  });
}
export const mateMoves = (pos, n) => pseudoMoves(pos).filter((m) => forces(pos, m, n));

// pos has the defender to move; picks the reply that holds out longest against a mate in n.
export function mateReply(pos, n) {
  let best, longest = 0;
  for (const reply of legalMoves(pos)) {
    const after = play(pos, reply);
    let k = 1;
    while (k <= n && !pseudoMoves(after).some((m) => forces(after, m, k))) k++;
    if (k > longest) [best, longest] = [reply, k];
  }
  return best;
}

// ---- the Owl ----
const VALUE = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
const MATE = 100000;
const STOP = Symbol('out of nodes');

function square(kind, i, white, endgame) {
  const row = white ? i >> 3 : 7 - (i >> 3), file = i % 8;
  const centre = 6 - Math.abs(3.5 - row) - Math.abs(3.5 - file);
  if (kind === 'p') return (6 - row) * (endgame ? 14 : 5) + (file === 3 || file === 4 ? (row < 6 ? 15 : -10) : 0);
  if (kind === 'n') return centre * 9 - 20;
  if (kind === 'b') return centre * 5 - 10 - (row === 7 ? 10 : 0);
  if (kind === 'r') return row === 1 ? 20 : 0;
  if (kind === 'q') return centre * 2;
  return endgame ? centre * 10 : (row - 6) * 25 + (file < 3 || file > 5 ? 20 : -10);
}
function evaluate(pos) {
  let material = 0;
  for (const p of pos.board) if (p) material += VALUE[p.toLowerCase()];
  const endgame = material < 2800;
  let score = 0;
  for (let i = 0; i < 64; i++) {
    const p = pos.board[i];
    if (!p) continue;
    const white = isWhite(p), kind = p.toLowerCase(), v = VALUE[kind] + square(kind, i, white, endgame);
    score += white ? v : -v;
  }
  return pos.turn === 'w' ? score : -score;
}

const gain = (pos, m) => (pos.board[m.to] ? 10 * VALUE[pos.board[m.to].toLowerCase()] - VALUE[pos.board[m.from].toLowerCase()] / 10 + 1000 : 0) + (m.promo === 'q' ? 8000 : 0);
const ordered = (pos, moves) => moves.map((m) => [gain(pos, m), m]).sort((a, b) => b[0] - a[0]).map((x) => x[1]);

function quiesce(pos, alpha, beta, budget) {
  if (--budget.nodes < 0) throw STOP;
  const stand = evaluate(pos);
  if (stand >= beta) return stand;
  if (stand > alpha) alpha = stand;
  for (const m of ordered(pos, pseudoMoves(pos).filter((m) => pos.board[m.to] || m.promo === 'q'))) {
    const next = play(pos, m);
    if (illegal(next)) continue;
    const score = -quiesce(next, -beta, -alpha, budget);
    if (score >= beta) return score;
    if (score > alpha) alpha = score;
  }
  return alpha;
}
function search(pos, depth, alpha, beta, ply, budget) {
  if (depth === 0) return quiesce(pos, alpha, beta, budget);
  if (--budget.nodes < 0) throw STOP;
  let any = false;
  for (const m of ordered(pos, pseudoMoves(pos))) {
    const next = play(pos, m);
    if (illegal(next)) continue;
    any = true;
    const score = -search(next, depth - 1, -beta, -alpha, ply + 1, budget);
    if (score >= beta) return score;
    if (score > alpha) alpha = score;
  }
  if (!any) return inCheck(pos) ? ply - MATE : 0;
  return pos.half >= 100 ? 0 : alpha;
}

// level 1 to 3. Returns a legal move, or undefined only when there is none.
export function botMove(pos, level = 2, random = Math.random) {
  let moves = ordered(pos, legalMoves(pos));
  if (moves.length < 2) return moves[0];
  if (level <= 1) {
    const scored = moves.map((m) => [-evaluate(play(pos, m)), m]);
    const top = Math.max(...scored.map((x) => x[0]));
    const fine = random() < 0.6 ? scored.filter((x) => x[0] >= top - 250) : scored.filter((x) => x[0] >= top - 10);
    return fine[Math.floor(random() * fine.length)][1];
  }
  const mate = moves.find((m) => isMate(pos, m));
  if (mate) return mate;
  const budget = { nodes: level >= 3 ? 40000 : 8000 };
  let best = moves[0];
  try {
    for (let depth = 1; depth <= Math.min(level, 3); depth++) {
      const scored = [];
      let alpha = -Infinity;
      for (const m of moves) {
        // The window is a shade wider than the best so near ties keep real scores for the random nudge.
        const score = -search(play(pos, m), depth - 1, -Infinity, -alpha + 12, 1, budget);
        alpha = Math.max(alpha, score);
        scored.push([score + random() * 10, m]);
      }
      scored.sort((a, b) => b[0] - a[0]);
      moves = scored.map((x) => x[1]);
      best = moves[0];
    }
  } catch (e) {
    if (e !== STOP) throw e;
  }
  return best;
}
