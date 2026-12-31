// Small DOM helpers. Strings only ever become text nodes, so player text is safe.
export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  for (const [key, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2).toLowerCase(), v);
    else if (key === 'class') el.className = v;
    else if (key === 'k') el.dataset.k = v;
    else if (key in el && key !== 'list') el[key] = v;
    else el.setAttribute(key, v === true ? '' : v);
  }
  el.append(...children.flat(9).filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}
export const button = (label, onClick, props = {}) => {
  const { pressed, class: extra = '', ...rest } = props;
  return h('button', { type: 'button', class: 'btn ' + extra, onClick, 'aria-pressed': pressed === undefined ? undefined : String(pressed), k: typeof label === 'string' ? label : undefined, ...rest }, label);
};
export const clock = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
export const meter = (have, need, label) => h('div', { class: 'meter', role: 'progressbar', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': need, 'aria-valuenow': Math.min(have, need) },
  h('i', { style: 'width:' + Math.min(100, (100 * have) / need) + '%' }));
export async function copy(text, toast) {
  try { await navigator.clipboard.writeText(text); toast('Copied.', 'good'); } catch { toast('The clipboard said no. Select it and copy by hand.', 'bad'); }
}

// A turning picture of a character. The 3D portrait is loaded late so panels work without it.
export function portrait(p, look, size = 'big') {
  const canvas = h('canvas', { class: 'portrait ' + size, width: 220, height: 260, role: 'img', 'aria-label': 'Your character' });
  let current = look, drawing, frame = 0;
  const tick = (t) => { drawing?.render(t); frame = requestAnimationFrame(tick); };
  import('../scene/portrait.js').then((m) => {
    if (p.closed) return;
    drawing = m.createPortrait(canvas);
    drawing.show(current);
    frame = requestAnimationFrame(tick);
  }).catch(() => canvas.classList.add('missing'));
  p.onClose(() => cancelAnimationFrame(frame));
  return { el: canvas, show(next) { current = next; drawing?.show(next); } };
}
