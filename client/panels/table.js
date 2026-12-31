import { h, button } from './ui.js';
import { createBoard } from './board-view.js';
import { parse, play, findMove, toFen, inCheck } from '../../shared/chess.js';

const COLOR = ['White', 'Black'];
const LEVELS = ['Sleepy', 'Awake', 'Hunting'];

export default function table(p) {
  const { ctx } = p, i = p.arg ?? 0;
  let owlSide = 0, shown = null, ahead = null, moves = 0;
  const get = () => ctx.state.village.tables[i];
  const board = createBoard((from, to, promo) => {
    ctx.send({ t: 'table.move', i, from, to, promo });
    // show the move at once; the table catches up a moment later
    const pos = parse(get().fen);
    ahead = { from: get().fen, fen: toFen(play(pos, findMove(pos, from, to, promo))), last: [from, to] };
    ctx.audio.play(pos.board[to] ? 'capture' : 'piece');
    p.refresh();
  });
  p.title('Chess table ' + (i + 1));
  p.size('chess');
  moves = get().moves.length;
  p.on('village', () => {
    const t = get();
    const mine = t.seats.findIndex((s) => s?.id === ctx.state.id);
    if (t.moves.length > moves && (mine < 0 || (t.turn === 'w') === (mine === 0))) ctx.audio.play(inCheck(parse(t.fen)) ? 'check' : t.moves.at(-1).includes('x') ? 'capture' : 'piece');
    moves = t.moves.length;
  });
  // Standing up from a game that is not running frees the chair.
  p.onClose(() => { const t = get(); if (t.status !== 'playing' && t.seats.some((s) => s?.id === ctx.state.id)) ctx.send({ t: 'table.leave', i }); });
  const list = h('ol', { class: 'moves mono', 'aria-label': 'Moves' });

  function headline(t, mine) {
    if (t.status === 'over') return t.result;
    if (t.status === 'waiting') return mine < 0 ? 'Take a chair, or play the Owl.' : 'Waiting for someone to sit opposite. The Owl is free.';
    const side = t.turn === 'w' ? 0 : 1;
    const check = inCheck(parse(t.fen)) ? ' Check.' : '';
    if (mine === side) return 'Your turn (' + COLOR[side] + ').' + check;
    return (t.seats[side]?.name ?? COLOR[side]) + ' to move (' + COLOR[side] + ').' + check;
  }

  return () => {
    const t = get(), mine = t.seats.findIndex((s) => s?.id === ctx.state.id), playing = t.status === 'playing';
    if (ahead && ahead.from !== t.fen) ahead = null;
    board.update({ fen: ahead?.fen ?? t.fen, last: ahead?.last ?? t.last, flip: mine === 1, movable: playing && !ahead && mine >= 0 ? (mine === 0 ? 'w' : 'b') : null });
    const seat = (side) => {
      const who = t.seats[side], me = who?.id === ctx.state.id;
      return h('div', { class: 'seat' + (playing && (t.turn === 'w') === (side === 0) ? ' turn' : '') },
        h('i', { class: 'chip ' + COLOR[side].toLowerCase() }),
        h('span', { class: 'grow' }, who ? who.name + (me ? ' (you)' : '') + (who.id === 'owl' && t.owl ? ', ' + LEVELS[t.owl - 1] : '') : COLOR[side] + ' chair, empty'),
        !me && (!who || who.id === 'owl') && !playing && button('Sit ' + COLOR[side].toLowerCase(), () => ctx.send({ t: 'table.sit', i, side }), { class: 'mini' }));
    };
    const busy = playing && (mine < 0 || t.seats.some((s) => s && s.id !== ctx.state.id && s.id !== 'owl'));
    const others = t.seats.some((s) => s && s.id !== ctx.state.id && s.id !== 'owl');
    const nodes = Array.from({ length: Math.ceil(t.moves.length / 2) }, (_, n) => h('li', null, h('span', null, t.moves[n * 2]), h('span', null, t.moves[n * 2 + 1] ?? '')));
    const now = t.moves.join();
    if (now !== shown) { shown = now; list.replaceChildren(...nodes); requestAnimationFrame(() => { list.scrollTop = list.scrollHeight; }); }
    return h('div', { class: 'chess' },
      board.el,
      h('div', { class: 'chess-side' },
        h('p', { class: 'headline', role: 'status' }, headline(t, mine)),
        mine < 0 && playing && h('p', { class: 'small' }, 'You are watching.'),
        seat(mine === 1 ? 0 : 1), seat(mine === 1 ? 1 : 0),
        !playing && !busy && !others && h('fieldset', null, h('legend', null, 'Play the Owl'),
          h('div', { class: 'row' }, ['White', 'Black'].map((label, side) => button('As ' + label.toLowerCase(), () => { owlSide = side; p.refresh(); }, { pressed: owlSide === side, class: 'mini' }))),
          h('div', { class: 'row' }, LEVELS.map((label, l) => button(label, () => ctx.send({ t: 'table.owl', i, side: owlSide, level: l + 1 }), { class: 'mini' })))),
        list,
        mine >= 0 && h('div', { class: 'row' },
          playing && button('Resign', () => ctx.send({ t: 'table.resign', i })),
          t.status === 'over' && button('Another game', () => ctx.send({ t: 'table.sit', i, side: mine }), { class: 'primary' }),
          button('Leave the chair', () => { ctx.send({ t: 'table.leave', i }); p.close(); })),
        h('p', { class: 'small' }, 'Both players get the same, whoever wins. After ten moves it counts.')));
  };
}
