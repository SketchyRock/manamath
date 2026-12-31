import { h, button } from './ui.js';
import { speciesIcon, sparkIcon } from '../icons.js';
import { speciesById, valueOf } from '../../shared/species.js';
import { item } from '../../shared/items.js';

export default function bag(p) {
  const { ctx } = p;
  let picked = null, sure = false;
  p.title('Your bag');
  return () => {
    const me = ctx.state.me, room = item('bag', me.gear.bag).room;
    const near = [...ctx.state.players.values()].filter((q) => q.id !== ctx.state.id);
    const total = me.bag.reduce((sum, c) => sum + valueOf(c), 0);
    if (picked !== null && picked >= me.bag.length) picked = null;
    const c = me.bag[picked];
    const spec = c && speciesById[c.s];
    return [
      h('p', { class: 'row between' },
        h('span', null, me.bag.length + ' of ' + room + ' places used'),
        h('span', { class: 'purse' }, sparkIcon(), ' ' + me.sparks + ' sparks')),
      !me.bag.length && h('p', { class: 'empty' }, 'Nothing in here but lint. Stand by the water or in the meadow and see what turns up.'),
      me.bag.length > 0 && h('div', { class: 'grid' }, me.bag.map((c, i) => {
        const q = speciesById[c.s];
        return h('button', { type: 'button', class: 'tile ' + q.rarity, k: 'catch' + i, 'aria-pressed': String(i === picked), 'aria-label': q.name + ', ' + c.size + ' centimetres, worth ' + valueOf(c), onClick: () => { picked = i === picked ? null : i; p.refresh(); } },
          speciesIcon(c.s, { size: 48 }),
          h('span', { class: 'tile-name' }, q.name),
          h('span', { class: 'mono small' }, c.size + ' cm · ' + valueOf(c) + (c.flawless ? ' *' : '')));
      })),
      c && h('div', { class: 'card picked' },
        speciesIcon(c.s, { size: 64 }),
        h('div', { class: 'grow' },
          h('h3', null, spec.name),
          h('p', { class: 'small' }, spec.rarity + ', ' + c.size + ' cm' + (c.flawless ? ', flawless' : '')),
          h('p', { class: 'note' }, spec.note),
          h('div', { class: 'row' },
            button('Sell for ' + valueOf(c), () => { ctx.send({ t: 'sell', i: picked }); ctx.audio.play('coin'); picked = null; }, { k: 'sell' }),
            near.map((q) => button('Give to ' + q.name, () => { ctx.send({ t: 'give', to: q.id, i: picked }); picked = null; }, { k: 'give' + q.id }))),
          !near.length && h('p', { class: 'small' }, 'Nobody else is about to give it to.'))),
      me.bag.length > 0 && h('div', { class: 'row end' },
        sure
          ? [h('span', null, 'Sell all ' + me.bag.length + '?'),
            button('Yes, all of them', () => { ctx.send({ t: 'sell', all: true }); ctx.audio.play('coin'); sure = false; picked = null; }, { class: 'warn' }),
            button('Keep them', () => { sure = false; p.refresh(); })]
          : button('Sell everything (' + total + ')', () => { sure = true; p.refresh(); })),
      me.bag.some((c) => c.flawless) && h('p', { class: 'small' }, '* flawless, worth half as much again.'),
    ];
  };
}
