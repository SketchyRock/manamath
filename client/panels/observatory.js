import { h, button } from './ui.js';
import { parseExpr } from '../../shared/expr.js';
import { COLORS } from '../../shared/items.js';

const EXAMPLES = [
  ['y', '3sin(x)'], ['y', 'x^2/10 - 3'], ['y', '5exp(-x^2/8) - 2'], ['y', 'sin(5x) + 2cos(x/2)'],
  ['r', '5cos(3t)'], ['r', '1 + 4cos(t)'], ['r', 't/6'], ['r', '2 + 3sin(5t/2)^2'],
];
const COST = 20;

function plot(canvas, fn, kind, color) {
  const g = canvas.getContext('2d'), W = canvas.width, H = canvas.height, s = H / 13;
  const x = (v) => W / 2 + v * s, y = (v) => H / 2 - v * s;
  g.fillStyle = '#22304a';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = '#3d4d6b';
  g.lineWidth = 1;
  g.beginPath();
  for (let v = -16; v <= 16; v += 2) { g.moveTo(x(v), 0); g.lineTo(x(v), H); g.moveTo(0, y(v)); g.lineTo(W, y(v)); }
  g.stroke();
  g.strokeStyle = '#b9b2a0';
  g.beginPath();
  g.moveTo(0, y(0)); g.lineTo(W, y(0)); g.moveTo(x(0), 0); g.lineTo(x(0), H);
  g.stroke();
  g.fillStyle = '#e9dcc0';
  g.font = '12px "JetBrains Mono", monospace';
  for (const v of [-10, -6, 6, 10]) g.fillText(String(v), x(v) - 8, y(0) + 14);
  for (const v of [-6, 6]) g.fillText(String(v), x(0) + 4, y(v) + (v > 0 ? 12 : -3));
  if (!fn) return;
  g.strokeStyle = color;
  g.lineWidth = 3;
  g.beginPath();
  let pen = false;
  const to = kind === 'y' ? 20 : 12 * Math.PI, from = kind === 'y' ? -10 : 0;
  for (let i = 0; i <= 1600; i++) {
    const t = kind === 'y' ? from + (i / 1600) * to : (i / 1600) * to;
    const v = fn(kind === 'y' ? { x: t } : { t });
    const px = kind === 'y' ? t : v * Math.cos(t), py = kind === 'y' ? v : v * Math.sin(t);
    const inside = Number.isFinite(px) && Number.isFinite(py) && Math.abs(py) <= 6 && Math.abs(px) <= (kind === 'y' ? 10 : 16);
    if (inside) g[pen ? 'lineTo' : 'moveTo'](x(px), y(py));
    pen = inside;
  }
  g.stroke();
}

export default function observatory(p) {
  const { ctx } = p;
  let kind = 'y', expr = '3sin(x)', color = 4;
  p.title('The Observatory');
  p.size('wide');
  const canvas = h('canvas', { class: 'plot', width: 640, height: 384, role: 'img', 'aria-label': 'Preview of your curve' });
  const error = h('p', { class: 'live', 'aria-live': 'polite' });
  let ok = false;
  const draw = () => {
    let fn = null;
    try {
      fn = parseExpr(expr, { vars: [kind === 'y' ? 'x' : 't'] }).fn;
      error.textContent = 'Looks like a curve.';
    } catch (e) { error.textContent = e.message.replace(/\.?$/, '.'); }
    ok = !!fn;
    // pale enough colours to show against the night
    plot(canvas, fn, kind, ['#7fb0e8', '#f08a6f', '#8fd08f', '#c99be0', '#ffd166', '#b9c6ea', '#ffb0c4', '#d8a878', '#f4ecd8', '#6fe0d0'][color]);
  };
  const set = (next) => { ({ kind = kind, expr = expr, color = color } = next); input.value = expr; draw(); p.refresh(); };
  const input = h('input', { class: 'mono grow', k: 'expr', value: expr, maxLength: 80, autocomplete: 'off', spellcheck: false, 'aria-label': 'Equation',
    onInput: () => { expr = input.value; draw(); p.refresh(); } });

  return () => {
    const me = ctx.state.me, built = ctx.state.village.stage >= 2;
    draw();
    return h('div', { class: 'split' },
      h('div', { class: 'grow' }, canvas, error),
      h('div', { class: 'controls' },
        h('div', { class: 'row' }, button('y = f(x)', () => set({ kind: 'y', expr: '3sin(x)' }), { pressed: kind === 'y' }), button('r = f(t)', () => set({ kind: 'r', expr: '5cos(3t)' }), { pressed: kind === 'r' })),
        h('form', { class: 'row', onSubmit: (e) => {
          e.preventDefault();
          if (!ok || !built || me.sparks < COST) return;
          ctx.send({ t: 'sky', kind, expr, color });
          ctx.audio.play('star');
          ctx.toast('Written in the sky for ten minutes.', 'good');
        } },
          h('code', null, kind === 'y' ? 'y =' : 'r ='), input,
          h('button', { class: 'btn primary', type: 'submit', disabled: !ok || !built || me.sparks < COST }, 'Write it, ' + COST + ' sparks')),
        h('p', { class: 'small' }, !built ? 'The Observatory is still being raised. You can sketch, but not write yet.' : me.sparks < COST ? 'You have ' + me.sparks + ' sparks. Writing costs ' + COST + '.' : 'You have ' + me.sparks + ' sparks. Everyone sees it for ten minutes.'),
        h('div', { class: 'swatches', role: 'group', 'aria-label': 'Colour' }, COLORS.map((c, i) => h('button', { type: 'button', class: 'swatch', k: 'c' + i, style: 'background:' + c, 'aria-label': 'Colour ' + (i + 1), 'aria-pressed': String(i === color), onClick: () => set({ color: i }) }))),
        h('h3', null, 'Borrow one'),
        h('div', { class: 'examples' }, EXAMPLES.map(([k, e]) => button((k === 'y' ? 'y = ' : 'r = ') + e, () => set({ kind: k, expr: e }), { class: 'mini mono' })))));
  };
}
