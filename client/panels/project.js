import { h, button, meter, clock } from './ui.js';
import { PROJECTS, project } from '../../shared/items.js';
import { sparkIcon } from '../icons.js';

export default function projectPanel(p) {
  const { ctx } = p;
  p.title('The Great Lantern');
  return () => {
    const me = ctx.state.me, v = ctx.state.village, goal = project(v.stage);
    const give = (n, label) => button(label, () => { ctx.send({ t: 'donate', n }); ctx.audio.play('coin'); }, { k: label, disabled: me.sparks < n || n < 2 });
    const all = me.sparks - (me.sparks % 2);
    return [
      h('h3', null, goal.name),
      h('p', null, goal.why),
      meter(v.have, v.need, goal.name),
      h('p', { class: 'mono' }, v.have + ' of ' + v.need),
      v.festivalUntil > ctx.now() && h('p', null, 'A festival is on for another ' + clock(v.festivalUntil - ctx.now()) + '.'),
      h('p', { class: 'small' }, 'Catches, puzzles, chess, practice and gifts all add to this. So do sparks, two for one.'),
      h('div', { class: 'row' }, h('span', { class: 'purse' }, sparkIcon(), ' ' + me.sparks), give(20, 'Give 20'), give(100, 'Give 100'), give(all, 'Give all of it')),
      h('h3', null, 'Lately helped by'),
      h('p', null, v.thanks.length ? v.thanks.join(', ') : 'No one yet.'),
      h('h3', null, 'The plan'),
      h('ol', { class: 'plan' }, PROJECTS.map((q, i) => h('li', { class: i < v.stage ? 'done' : i === v.stage ? 'now' : '' },
        h('strong', null, q.name), h('span', { class: 'small' }, i < v.stage ? q.done : i === v.stage ? 'Building now.' : 'Later.')))),
    ];
  };
}
