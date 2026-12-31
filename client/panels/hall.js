import { h, button } from './ui.js';

const OPS = [['+', 'Add'], ['-', 'Subtract'], ['*', 'Multiply'], ['/', 'Divide']];
const LISTS = [['words', 'Words'], ['code', 'Code'], ['sentences', 'Sentences']];
// kept between visits, so the next run is one press away
const setup = { craft: 'math', seconds: 60, ops: ['+', '-', '*', '/'], list: 'words' };
const unit = (craft) => (craft === 'math' ? 'sums' : 'wpm');

// A line chart with the wobble of something drawn by hand.
function chart(runs, craft) {
  const W = 520, H = 170, L = 40, B = 26, T = 10, R = 10;
  const top = Math.ceil(Math.max(...runs.map((r) => r.score), 4) / 4) * 4;
  const x = (i) => L + (runs.length === 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (runs.length - 1));
  const y = (v) => H - B - (v / top) * (H - B - T);
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs, text) => {
    const node = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'chart', role: 'img', 'aria-label': 'Your last ' + runs.length + ' runs, latest ' + runs.at(-1).score + ' ' + unit(craft) });
  for (let i = 0; i <= 4; i++) {
    const v = (top / 4) * i;
    svg.append(el('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'grid-line' }), el('text', { x: L - 6, y: y(v) + 4, 'text-anchor': 'end' }, v));
  }
  svg.append(el('path', { d: 'M' + L + ' ' + T + 'L' + (L - 1) + ' ' + (H - B) + 'L' + (W - R) + ' ' + (H - B + 1), class: 'axis' }),
    el('path', { d: runs.map((r, i) => (i ? 'L' : 'M') + (x(i) + Math.sin(i * 7) * 0.8).toFixed(1) + ' ' + (y(r.score) + Math.cos(i * 5) * 0.8).toFixed(1)).join(''), class: 'trace' }));
  runs.forEach((r, i) => svg.append(el('circle', { cx: x(i), cy: y(r.score), r: i === runs.length - 1 ? 4.5 : 2.2, class: i === runs.length - 1 ? 'last' : 'dot' })));
  svg.append(el('text', { x: (L + W - R) / 2, y: H - 6, 'text-anchor': 'middle' }, 'runs, oldest to newest (' + unit(craft) + ')'));
  return svg;
}

export default function hall(p) {
  const { ctx } = p;
  let result = p.arg?.result ?? null;
  if (result) setup.craft = result.craft;
  p.title('Practice Hall');
  p.size('wide');

  const start = () => {
    ctx.send({ t: 'practice.start', craft: setup.craft, seconds: setup.seconds, ops: setup.ops, list: setup.list });
    p.close();
  };
  const pick = (key, value) => { setup[key] = value; p.refresh(); };
  const toggle = (op) => {
    const next = setup.ops.includes(op) ? setup.ops.filter((o) => o !== op) : [...setup.ops, op];
    if (next.length) pick('ops', next);
    else ctx.toast('Keep at least one kind of sum.', 'info');
  };
  const choice = (label, children) => h('fieldset', null, h('legend', null, label), h('div', { class: 'row' }, children));

  function summary() {
    const change = !result.ranked || result.rating.after === null ? 'Just practice, so your rating stays put.'
      : result.rating.before === null ? 'Your rating starts at ' + result.rating.after + '.'
      : result.rating.after === result.rating.before ? 'Rating unchanged at ' + result.rating.after + '.'
        : 'Rating ' + result.rating.before + ' to ' + result.rating.after + '.';
    return h('section', { class: 'card result', role: 'status' },
      h('p', { class: 'big mono' }, result.score + ' ' + unit(result.craft)),
      h('div', null,
        h('p', null, Math.round(result.accuracy * 100) + '% accurate. ' + change),
        h('p', null, (result.isBest ? 'A new best. ' : result.best ? 'Your best is ' + result.best + '. ' : '') + '+' + result.sparks + ' sparks.')));
  }

  return () => {
    const me = ctx.state.me, record = me.practice[setup.craft];
    const words = setup.craft === 'type';
    const rated = setup.seconds === 60 && (words ? setup.list === 'words' : setup.ops.length === OPS.length);
    const runs = record.history.filter((r) => (r.seconds ?? 60) === setup.seconds);
    return [
      result && summary(),
      h('div', { class: 'tabs', role: 'group', 'aria-label': 'Discipline' },
        button('Sums', () => { result = null; pick('craft', 'math'); }, { pressed: setup.craft === 'math' }),
        button('Typing', () => { result = null; pick('craft', 'type'); }, { pressed: setup.craft === 'type' })),
      h('div', { class: 'row top' },
        setup.craft === 'math'
          ? choice('Sums', OPS.map(([op, label]) => button(label, () => toggle(op), { pressed: setup.ops.includes(op) })))
          : choice('Text', LISTS.map(([id, label]) => button(label, () => pick('list', id), { pressed: setup.list === id, class: id === 'words' ? 'rated' : '' }))),
        choice('Seconds', [15, 30, 60, 120].map((s) => button(String(s), () => pick('seconds', s), { pressed: setup.seconds === s, class: s === 60 ? 'rated' : '' })))),
      h('p', { class: 'small' }, 'Only a 60 second run of ' + (words ? 'plain words' : 'all four sums') + ' moves your rating (underlined). Everything else is just practice.'),
      h('div', { class: 'row' }, button(result ? 'Again' : 'Begin', start, { class: 'primary', 'data-autofocus': true }),
        h('span', { class: 'stamp' }, rated ? 'rated run' : 'practice only'), h('span', { class: 'small' }, 'Nobody else sees these numbers.')),
      h('dl', { class: 'figures' },
        h('div', null, h('dt', null, 'Rating'), h('dd', null, record.rating ?? 'none yet')),
        h('div', null, h('dt', null, 'Best minute'), h('dd', null, record.best || 'none yet')),
        h('div', null, h('dt', null, 'Runs'), h('dd', null, String(record.runs)))),
      runs.length ? chart(runs, setup.craft) : h('p', { class: 'empty' }, 'No ' + setup.seconds + ' second runs yet. The first line of the chart is yours to draw.'),
    ];
  };
}
