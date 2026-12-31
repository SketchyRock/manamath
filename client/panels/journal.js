import { h, button } from './ui.js';
import { speciesIcon } from '../icons.js';
import { SPECIES, speciesById, RARITIES } from '../../shared/species.js';
import { ZONES } from '../../shared/map.js';
import { TITLES } from '../../shared/items.js';

const WHEN = { any: 'any time', day: 'by day', night: 'at night', rain: 'in the rain' };

export default function journal(p) {
  const { ctx } = p;
  // zone may be an id or a zone
  let tab = ZONES.find((z) => z.id === (ctx.state.zone?.id ?? ctx.state.zone))?.id ?? 'pond';
  let chosen = null;
  p.title('Field journal');
  p.size('wide');
  const choose = (next) => { tab = next; chosen = null; ctx.audio.play('page'); p.refresh(); };

  function creatures(me) {
    const here = SPECIES.filter((s) => s.zone === tab), zone = ZONES.find((z) => z.id === tab);
    if (!here.some((s) => s.id === chosen)) chosen = (here.find((s) => me.journal[s.id]) ?? here[0]).id;
    const s = speciesById[chosen], seen = me.journal[s.id];
    return h('div', { class: 'spread' },
      h('section', { class: 'page' },
        h('h3', null, zone.name),
        h('p', { class: 'small' }, (zone.craft === 'math' ? 'Rod. ' : 'Net. ') + 'Answers to ' + zone.does + '. ' + here.filter((q) => me.journal[q.id]).length + ' of ' + here.length + ' seen here.' + (zone.stage > (ctx.state.village?.stage ?? 0) ? ' Over the broken bridge, for now.' : '')),
        h('div', { class: 'grid sketches' }, here.map((q) => h('button', { type: 'button', class: 'tile', k: q.id, 'aria-pressed': String(q.id === chosen), 'aria-label': me.journal[q.id] ? q.name : 'Not yet seen, ' + q.rarity + ', ' + WHEN[q.when], onClick: () => { chosen = q.id; p.refresh(); } },
          speciesIcon(q.id, { size: 48, silhouette: !me.journal[q.id] }),
          h('span', { class: 'tile-name' }, me.journal[q.id] ? q.name : '???'))))),
      h('section', { class: 'page detail', 'aria-live': 'polite' },
        h('div', { class: 'sketch' }, speciesIcon(s.id, { size: 128, silhouette: !seen })),
        h('h3', null, seen ? s.name : 'Not yet seen'),
        h('p', null, h('span', { class: 'stamp ' + s.rarity }, s.rarity), ' ', h('span', { class: 'small' }, 'Out ' + WHEN[s.when] + '.')),
        seen
          ? [h('p', { class: 'note' }, s.note), h('dl', null, h('dt', null, 'Best'), h('dd', null, seen.best + ' cm'), h('dt', null, 'Caught'), h('dd', null, String(seen.n)))]
          : h('p', { class: 'note' }, 'Something ' + (s.rarity === 'common' ? 'ordinary' : s.rarity) + ' lives ' + (zone.craft === 'math' ? 'in this water' : 'round here') + '. It comes out ' + WHEN[s.when] + '. It takes ' + RARITIES[s.rarity].prompts + ' answers in a row.')));
  }

  const titles = (me) => h('section', { class: 'page' },
    h('h3', null, 'Titles'),
    h('p', { class: 'small' }, 'Earned by doing things. Wear one from the wardrobe.'),
    h('ul', { class: 'list' }, TITLES.map((t) => {
      const got = me.titles.includes(t.id);
      return h('li', { class: got ? 'got' : '' },
        h('span', { class: 'tick', 'aria-label': got ? 'earned' : 'not yet' }, got ? 'x' : ''),
        h('strong', null, t.name), h('span', null, t.how),
        me.title === t.id ? h('em', null, 'worn') : got ? button('Wear', () => ctx.send({ t: 'title', id: t.id }), { k: 'wear' + t.id, class: 'mini' }) : h('span'));
    })));

  return () => {
    const me = ctx.state.me, count = SPECIES.filter((s) => me.journal[s.id]).length;
    return [
      h('div', { class: 'tabs', role: 'group', 'aria-label': 'Pages' },
        ZONES.map((z) => button(z.name, () => choose(z.id), { pressed: tab === z.id, k: 'tab' + z.id })),
        button('Titles', () => choose('titles'), { pressed: tab === 'titles' })),
      h('p', { class: 'small total' }, count + ' of ' + SPECIES.length + ' creatures recorded.'),
      tab === 'titles' ? titles(me) : creatures(me),
    ];
  };
}
