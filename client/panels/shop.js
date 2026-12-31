import { h, button } from './ui.js';
import { itemIcon, sparkIcon } from '../icons.js';
import { ITEMS, item } from '../../shared/items.js';
import { valueOf } from '../../shared/species.js';

const SHELVES = [['rod', 'Rods, for sums'], ['net', 'Nets, for typing'], ['bag', 'Bags'], ['hat', 'Hats'], ['familiar', 'Familiars']];

export default function shop(p) {
  const { ctx } = p;
  let shelf = 'rod';
  p.title("Pell's Odds & Ends");
  p.size('wide');
  return () => {
    const me = ctx.state.me, total = me.bag.reduce((sum, c) => sum + valueOf(c), 0);
    return [
      h('div', { class: 'row between' },
        h('span', { class: 'purse' }, sparkIcon(), ' ' + me.sparks + ' sparks'),
        button(total ? 'Sell everything in the bag (' + total + ')' : 'Nothing to sell', () => { ctx.send({ t: 'sell', all: true }); ctx.audio.play('coin'); }, { disabled: !total, k: 'sellall' })),
      h('div', { class: 'tabs', role: 'group', 'aria-label': 'Shelves' }, SHELVES.map(([id, label]) => button(label, () => { shelf = id; p.refresh(); }, { pressed: shelf === id }))),
      h('ul', { class: 'wares' }, ITEMS.filter((q) => q.slot === shelf && !(q.price === 0 && !q.stamps)).map((q) => {
        const key = shelf + ':' + q.id, has = me.owned.includes(key);
        const gear = ['rod', 'net', 'bag'].includes(shelf);
        const worn = gear ? me.gear[shelf] === q.id : me.look[shelf] === q.id;
        const fits = shelf !== 'bag' || q.room >= me.bag.length;
        return h('li', { class: 'card' },
          itemIcon(shelf, q.id, me.look, { size: 64 }),
          h('div', { class: 'grow' }, h('h3', null, q.name), h('p', { class: 'note' }, q.note), q.luck ? h('p', { class: 'small' }, 'Luck +' + Math.round(q.luck * 100) + '%') : null),
          worn ? h('span', { class: 'stamp' }, gear ? 'in use' : 'worn')
            : has ? button(gear ? 'Use' : 'Wear', () => {
              if (gear) ctx.send({ t: 'gear', slot: shelf, id: q.id });
              else ctx.send({ t: 'look', look: { ...me.look, [shelf]: q.id } });
            }, { k: key, disabled: !fits })
              : q.stamps ? h('span', { class: 'small' }, 'Not for sale. ' + me.stamps + ' of ' + q.stamps + ' stamps.')
                : button(q.price + ' sparks', () => { ctx.send({ t: 'buy', slot: shelf, id: q.id }); ctx.audio.play('buy'); }, { k: key, disabled: me.sparks < q.price, 'aria-label': 'Buy ' + q.name + ' for ' + q.price + ' sparks' }));
      })),
      (shelf === 'hat' || shelf === 'familiar') && h('p', { class: 'small' }, 'The plain pointed hat and going bare-headed are free, and live in the wardrobe.'),
    ];
  };
}
