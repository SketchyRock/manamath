import { h, button, portrait } from './ui.js';
import { itemIcon } from '../icons.js';
import { ITEMS, COLORS, SKINS, TITLES, item } from '../../shared/items.js';

const COLOR_NAMES = ['blue', 'brick', 'green', 'plum', 'mustard', 'slate', 'rose', 'bark', 'linen', 'teal'];

export default function wardrobe(p) {
  const { ctx } = p;
  const face = portrait(p, ctx.state.me.look);
  let name = null; // what is being typed, if anything
  p.title('Wardrobe');
  p.size('wide');

  const wear = (change) => {
    const look = { ...ctx.state.me.look, ...change };
    ctx.state.me.look = look;
    ctx.send({ t: 'look', look });
    p.refresh();
  };
  const swatches = (label, key, colors, names) => h('fieldset', null, h('legend', null, label),
    h('div', { class: 'swatches' }, colors.map((c, i) => h('button', { type: 'button', class: 'swatch', k: key + i, style: 'background:' + c, 'aria-label': label + ': ' + (names?.[i] ?? i + 1), 'aria-pressed': String(ctx.state.me.look[key] === i), onClick: () => wear({ [key]: i }) }))));
  const things = (label, slot) => h('fieldset', null, h('legend', null, label),
    h('div', { class: 'grid' }, ITEMS.filter((q) => q.slot === slot).map((q) => {
      const me = ctx.state.me, has = me.owned.includes(slot + ':' + q.id);
      const need = q.stamps ? q.stamps + ' stamps' : q.price + ' sparks';
      return h('button', { type: 'button', class: 'tile' + (has ? '' : ' locked'), k: slot + q.id, 'aria-pressed': String(me.look[slot] === q.id), title: q.note,
        onClick: () => has ? wear({ [slot]: q.id }) : ctx.toast(q.stamps ? 'Earned with ' + q.stamps + ' stamps on the daily card. You have ' + me.stamps + '.' : "Pell sells it at Odds & Ends for " + q.price + ' sparks.', 'info') },
        itemIcon(slot, q.id, me.look), h('span', { class: 'tile-name' }, q.name), !has && h('span', { class: 'mono small' }, need));
    })));

  return () => {
    const me = ctx.state.me;
    face.show(me.look);
    const rename = () => {
      const next = (name ?? '').trim();
      if (next && next !== me.name) ctx.send({ t: 'name', name: next });
      name = null;
    };
    return h('div', { class: 'split' },
      h('div', { class: 'mirror' }, face.el,
        h('strong', { class: 'sign' }, me.name),
        h('span', { class: 'small' }, TITLES.find((t) => t.id === me.title)?.name)),
      h('div', { class: 'grow' },
        things('Hat', 'hat'),
        swatches('Hat colour', 'hatColor', COLORS, COLOR_NAMES),
        swatches('Robe colour', 'robeColor', COLORS, COLOR_NAMES),
        swatches('Skin', 'skin', SKINS),
        things('Familiar', 'familiar'),
        h('form', { class: 'row', onSubmit: (e) => { e.preventDefault(); rename(); ctx.toast('Name sent.', 'info'); } },
          h('label', null, 'Name ', h('input', { k: 'name', maxLength: 16, value: name ?? me.name, onInput: (e) => { name = e.target.value; } })),
          h('button', { class: 'btn', type: 'submit' }, 'Rename')),
        h('label', { class: 'row' }, 'Title ',
          h('select', { k: 'title', onChange: (e) => ctx.send({ t: 'title', id: e.target.value }) },
            TITLES.filter((t) => me.titles.includes(t.id)).map((t) => h('option', { value: t.id, selected: t.id === me.title }, t.name))))));
  };
}
