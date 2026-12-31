import { h, button, meter, clock } from './ui.js';
import { nextStarfall, starfallActive, isNight, isRaining, dayPhase } from '../../shared/clock.js';
import { project } from '../../shared/items.js';
import { COLORS } from '../../shared/items.js';

const note = (title, ...children) => h('section', { class: 'pin' }, h('h3', null, title), children);

export default function board(p) {
  const { ctx } = p;
  p.title('Notice board');
  p.size('wide');
  const fall = h('p', { class: 'mono big' });
  const tick = () => {
    const now = ctx.now();
    fall.textContent = starfallActive(now) ? 'Stars are falling now' : clock(nextStarfall(now) - now);
  };
  tick();
  p.every(1000, tick);
  return () => {
    const me = ctx.state.me, v = ctx.state.village, now = ctx.now(), goal = project(v.stage);
    const phase = dayPhase(now), sky = isNight(now) ? 'Night' : phase < 0.12 ? 'Sunrise' : phase > 0.5 ? 'Evening' : 'Day';
    const about = [...ctx.state.players.values()].filter((q) => q.id !== ctx.state.id);
    const toStar = 7 - (me.stamps % 7);
    return h('div', { class: 'cork' },
      note("Today's card",
        h('ul', { class: 'tasks' }, me.daily.tasks.map((t) => h('li', { class: t.done ? 'done' : '' },
          h('span', null, t.text), h('span', { class: 'mono' }, t.done ? 'done' : t.have + '/' + t.need)))),
        h('p', { class: 'small' }, '40 sparks each. All three earns a stamp.'),
        h('div', { class: 'stamps', role: 'img', 'aria-label': me.stamps + ' stamps' }, Array.from({ length: 7 }, (_, i) => h('i', { class: i < me.stamps % 7 ? 'on' : '' }))),
        h('p', { class: 'small' }, me.stamps + ' stamps so far. ' + (me.stamps < 7 ? toStar + ' more for the Small star.' : me.stamps < 14 ? 14 - me.stamps + ' more for the Orbiting torus.' : 'Every stamp reward is yours.'))),
      note('The village is building',
        h('p', null, h('strong', null, goal.name)),
        meter(v.have, v.need, goal.name),
        h('p', { class: 'small mono' }, v.have + ' of ' + v.need),
        h('p', { class: 'small' }, v.thanks.length ? 'Lately helped by ' + v.thanks.join(', ') + '.' : 'Nobody has lent a hand yet. Everything you do counts.'),
        button('See the project', () => p.open('project'))),
      note('Next starfall', fall, h('p', { class: 'small' }, 'Ninety seconds. Everyone fills one jar. Press F when it starts.')),
      note('Tonight and today', h('p', null, sky + (isRaining(now) ? ', raining.' : ', dry.')),
        h('p', { class: 'small' }, isRaining(now) ? 'Some things only come out in this.' : isNight(now) ? 'The night creatures are up.' : 'Day creatures are about.'),
        v.festivalUntil > now && h('p', null, 'Festival on. Better luck for ' + clock(v.festivalUntil - now) + '.'),
        v.sky.length > 0 && h('ul', { class: 'curves' }, v.sky.map((s) => h('li', null, h('i', { style: 'background:' + COLORS[s.color] }), h('code', null, (s.kind === 'y' ? 'y = ' : 'r = ') + s.expr), ' by ' + s.name)))),
      note('Who is about',
        about.length ? h('ul', { class: 'who' }, about.map((q) => h('li', null, button(q.name, () => p.open('player', q.id), { k: q.id, class: 'mini' }), ' level ' + q.level)))
          : h('p', null, ctx.state.solo ? 'Just you. This is your own island.' : 'Just you, for now.')));
  };
}
