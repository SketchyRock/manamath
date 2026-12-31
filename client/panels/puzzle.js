import { h, button } from './ui.js';
import { createBoard } from './board-view.js';
import { parse, play, findMove, toFen } from '../../shared/chess.js';

const WRONG = ['Not that one. The king slips out.', 'A fine move for some other day. Try again.', 'The stump creaks politely. Try another.'];

export default function puzzle(p) {
  const { ctx } = p;
  let now = null, fen = null, last = null, side = 'w', done = false, waiting = false, message = '', misses = 0, sent = null;
  p.title('Puzzle Stump');
  p.size('chess');
  p.still = true;
  const board = createBoard((from, to, promo) => {
    sent = [from, to];
    waiting = true;
    const pos = parse(fen);
    ctx.send({ t: 'puzzle.move', from, to, promo });
    ctx.audio.play(pos.board[to] ? 'capture' : 'piece');
    p.refresh();
  });
  p.on('puzzle', (msg) => { now = msg; fen = msg.fen; side = msg.side; last = null; done = false; waiting = false; message = ''; p.refresh(); });
  p.on('puzzle.reply', (msg) => {
    waiting = false;
    if (msg.ok) {
      fen = msg.fen;
      last = msg.reply ?? sent;
      done = msg.done;
      message = msg.done ? 'Mate. Nicely done. +' + msg.sparks + ' sparks.' : 'Yes. They reply. Carry on.';
      ctx.audio.play(msg.done ? 'good' : 'piece');
    } else {
      message = WRONG[misses++ % WRONG.length];
      ctx.audio.play('bad');
    }
    p.refresh();
  });
  p.on('me', (msg) => { ctx.state.me = msg.me; p.refresh(); });
  ctx.send({ t: 'puzzle.get' });

  return () => {
    if (!now) return h('p', null, 'Setting out the pieces...');
    board.update({ fen, last, flip: side === 'b', movable: done || waiting ? null : side });
    return h('div', { class: 'chess' },
      board.el,
      h('div', { class: 'chess-side' },
        h('p', { class: 'headline' }, (side === 'w' ? 'White' : 'Black') + ' to move, mate in ' + now.mateIn + '.'),
        h('p', { class: 'reply', role: 'status' }, message),
        done && button('Next puzzle', () => ctx.send({ t: 'puzzle.get' }), { class: 'primary' }),
        h('p', { class: 'small' }, 'Solved so far: ' + ctx.state.me.counts.puzzles + '. No clock, and a wrong try costs nothing.')));
  };
}
