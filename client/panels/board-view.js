// The chess board used by the tables and the puzzle stump. Click, drag or keyboard.
import { parse, legalMoves, inCheck, name } from '../../shared/chess.js';
import { h, button } from './ui.js';

// Solid shapes on a 45 by 45 square.
const PIECES = {
  p: 'M22.5 9a6 6 0 0 1 4 10.5l2.5 2.5v3h-3c.5 5 3 8 6 10v4h-19v-4c3-2 5.500-5 6-10h-3v-3l2.500-2.500a6 6 0 0 1 4-10.500z',
  r: 'M11 9h5v4h4V9h5v4h4V9h5v9l-4 3v11l4 3v4H11v-4l4-3V21l-4-3z',
  n: 'M13 39v-4c0-5 3-8 8-12l-5 2-5 3-4-4 7-9 5-4 1-6 4 4c9 1 13 9 13 18v12z',
  b: 'M22.5 5a3 3 0 0 1 2 5c5 3 8 7.500 8 12 0 3-1.500 5-3.500 7l1 4 4 2v4h-23v-4l4-2 1-4c-2-2-3.500-4-3.500-7 0-4.500 3-9 8-12a3 3 0 0 1 2-5zm-1.500 11v4h-4v3h4v5h3v-5h4v-3h-4v-4z',
  q: 'M9 39v-4l4-3-6-19 8 8 2-13 5.500 12 5.500-12 2 13 8-8-6 19 4 3v4z',
  k: 'M21 3h3v4h4v3h-4v4c3-4 12-5 13 3 .5 6-4 9-6 13l1 5 3 1v4H10v-4l3-1 1-5c-2-4-6.500-7-6-13 1-8 10-7 13-3v-4h-4V7h4z',
};
const NAMES = { p: 'pawn', r: 'rook', n: 'knight', b: 'bishop', q: 'queen', k: 'king' };

export function pieceSvg(piece) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path');
  svg.setAttribute('viewBox', '0 0 45 45');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'piece ' + (piece < 'a' ? 'white' : 'black'));
  path.setAttribute('d', PIECES[piece.toLowerCase()]);
  svg.append(path);
  return svg;
}

// onMove(from, to, promo). update() takes what to show; movable is the colour you may move, or null.
export function createBoard(onMove) {
  const squares = [], grid = h('div', { class: 'board', role: 'grid', 'aria-label': 'Chess board' });
  const promo = h('div', { class: 'promo', role: 'group', 'aria-label': 'Promote to', hidden: true });
  const el = h('div', { class: 'board-wrap' }, grid, promo);
  let state = { fen: '8/8/8/8/8/8/8/8 w - - 0 1', last: null, flip: false, movable: null };
  let pos = parse(state.fen), legal = [], picked = null, cursor = null, dragFrom = null;

  const view = (square) => (state.flip ? 63 - square : square); // the same both ways round

  function move(from, to) {
    const choices = legal.filter((m) => m.from === from && m.to === to);
    if (!choices.length) return false;
    picked = null;
    if (choices[0].promo) {
      promo.replaceChildren(...['q', 'r', 'b', 'n'].map((k) => button(pieceSvg(pos.turn === 'w' ? k.toUpperCase() : k), () => { promo.hidden = true; onMove(from, to, k); squares[view(to)].focus(); }, { class: 'choose', 'aria-label': NAMES[k] })));
      promo.hidden = false;
      promo.firstChild.focus();
    } else onMove(from, to);
    draw();
    return true;
  }
  function tap(square) {
    if (picked !== null && move(picked, square)) return;
    picked = square !== picked && legal.some((m) => m.from === square) ? square : null;
    draw();
  }

  for (let i = 0; i < 64; i++) {
    const cell = h('button', { type: 'button', class: 'square', role: 'gridcell',
      onClick: (e) => { if (e.detail === 0) tap(view(i)); },
      onPointerdown: (e) => {
        if (e.button) return;
        const square = view(i);
        cursor = i;
        e.target.releasePointerCapture?.(e.pointerId);
        const own = legal.some((m) => m.from === square);
        dragFrom = own ? square : null;
        if (own && picked === square) return;
        tap(square);
      },
      onPointerup: () => { const square = view(i); if (dragFrom !== null && dragFrom !== square) move(dragFrom, square); dragFrom = null; },
      onKeydown: (e) => {
        const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8 }[e.key];
        if (!step) return;
        e.preventDefault();
        const next = i + step;
        if (next < 0 || next > 63 || (Math.abs(step) === 1 && (next >> 3) !== (i >> 3))) return;
        cursor = next;
        draw();
        squares[next].focus();
      } });
    squares.push(cell);
  }
  for (let r = 0; r < 8; r++) grid.append(h('div', { role: 'row', class: 'board-row' }, squares.slice(r * 8, r * 8 + 8)));

  function draw() {
    const check = inCheck(pos) ? pos.board.indexOf(pos.turn === 'w' ? 'K' : 'k') : -1;
    cursor ??= legal.length ? view(legal[0].from) : 60;
    squares.forEach((cell, i) => {
      const square = view(i), piece = pos.board[square];
      const target = picked !== null && legal.some((m) => m.from === picked && m.to === square);
      cell.className = 'square' + (((square >> 3) + square) % 2 ? ' dark' : '') + (state.last?.includes(square) ? ' last' : '') + (square === picked ? ' picked' : '') + (square === check ? ' check' : '') + (target ? (piece ? ' take' : ' dot') : '');
      cell.tabIndex = i === cursor ? 0 : -1;
      cell.setAttribute('aria-label', name(square) + (piece ? ' ' + (piece < 'a' ? 'white ' : 'black ') + NAMES[piece.toLowerCase()] : '') + (target ? ', can move here' : '') + (square === check ? ', in check' : ''));
      cell.setAttribute('aria-selected', String(square === picked));
      cell.replaceChildren();
      if (piece) cell.append(pieceSvg(piece));
      if (i % 8 === 0) cell.append(h('span', { class: 'rank', 'aria-hidden': 'true' }, name(square)[1]));
      if (i >= 56) cell.append(h('span', { class: 'file', 'aria-hidden': 'true' }, name(square)[0]));
    });
  }

  return {
    el,
    update(next) {
      const changed = next.fen !== state.fen || next.movable !== state.movable || next.flip !== state.flip;
      state = next;
      pos = parse(state.fen);
      legal = state.movable === pos.turn ? legalMoves(pos) : [];
      if (changed) { picked = null; promo.hidden = true; }
      draw();
    },
  };
}
