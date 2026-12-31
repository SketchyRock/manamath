import { h, button, portrait } from './ui.js';
import { speciesIcon } from '../icons.js';
import { speciesById } from '../../shared/species.js';
import { TITLES } from '../../shared/items.js';

export default function player(p) {
  const { ctx } = p;
  let other = ctx.state.players.get(p.arg), giving = false;
  const face = other && portrait(p, other.look);
  p.title(other?.name ?? 'Gone');
  p.on('view', (msg) => { if (msg.p.id === p.arg) { other = msg.p; face?.show(other.look); p.title(other.name); p.refresh(); } });
  p.on('leave', (msg) => { if (msg.id === p.arg) { other = null; p.refresh(); } });
  return () => {
    if (!other) return h('p', null, 'They have wandered off.');
    const muted = p.settings.muted.has(other.id), bag = ctx.state.me.bag;
    return h('div', { class: 'split' },
      h('div', { class: 'mirror' }, face.el),
      h('div', { class: 'grow' },
        h('p', null, h('strong', { class: 'sign' }, TITLES.find((t) => t.id === other.title)?.name ?? 'Newcomer')),
        h('p', null, 'Level ' + other.level),
        h('div', { class: 'row' },
          button('Wave', () => { ctx.send({ t: 'emote', e: 'wave' }); p.close(); }, { class: 'primary' }),
          button('Give something', () => { giving = !giving; p.refresh(); }, { pressed: giving, disabled: !bag.length }),
          button(muted ? 'Unmute' : 'Mute', () => { p.settings.muted[muted ? 'delete' : 'add'](other.id); p.settings.save(); p.refresh(); }, { k: 'mute' })),
        giving && bag.length > 0 && h('div', { class: 'grid' }, bag.map((c, i) => h('button', { type: 'button', class: 'tile', k: 'give' + i, onClick: () => { ctx.send({ t: 'give', to: other.id, i }); giving = false; p.refresh(); } },
          speciesIcon(c.s, { size: 48 }), h('span', { class: 'tile-name' }, speciesById[c.s].name), h('span', { class: 'mono small' }, c.size + ' cm')))),
        !bag.length && h('p', { class: 'small' }, 'Your bag is empty, so there is nothing to give.')));
  };
}
