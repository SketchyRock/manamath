// The front door: a name, a few colours, and which island.
import { COLORS, SKINS, FREE_LOOK } from '../shared/items.js';

const KEY = 'manamath-me';
export const recall = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
export const remember = (patch) => { try { localStorage.setItem(KEY, JSON.stringify({ ...recall(), ...patch })); } catch { /* blocked */ } };

const el = (tag, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
};

export function createTitle(root, { probe, portrait, onPlay }) {
  const saved = recall();
  const look = { ...FREE_LOOK, ...saved.look };
  const face = el('canvas', { className: 'face', width: 250, height: 360 });
  face.setAttribute('role', 'img');
  face.setAttribute('aria-label', 'Your wizard');
  let drawing = null;
  try { drawing = portrait(face); drawing.show(look); } catch { face.hidden = true; }

  const name = el('input', { id: 'name', maxLength: 16, value: saved.name ?? '', placeholder: 'Wanderer', autocomplete: 'nickname', spellcheck: false });

  function swatches(label, key, colors) {
    const group = el('fieldset', {}, el('legend', { textContent: label }));
    colors.forEach((c, i) => {
      const b = el('button', { type: 'button', className: 'swatch', onclick: () => {
        look[key] = i;
        for (const other of group.querySelectorAll('button')) other.setAttribute('aria-pressed', String(other === b));
        drawing?.show(look);
      } });
      b.style.background = c;
      b.setAttribute('aria-label', label + ' ' + (i + 1));
      b.setAttribute('aria-pressed', String(look[key] === i));
      group.append(b);
    });
    return group;
  }

  const shared = el('button', { type: 'button', className: 'go', textContent: 'Looking for the village', disabled: true });
  const solo = el('button', { type: 'button', className: 'go', textContent: 'Solo island' });
  const note = el('p', { className: 'note' });
  let primary = solo;
  const play = (mode) => {
    const chosen = { name: name.value.trim(), look: { ...look }, mode };
    remember(chosen);
    removeEventListener('keydown', enter);
    root.hidden = true;
    onPlay(chosen);
  };
  shared.onclick = () => play('shared');
  solo.onclick = () => play('solo');

  // Enter waits for the answer about the village, or a quick return would land on the wrong island.
  const go = () => checked.then(() => { if (!root.hidden) primary.click(); });
  const form = el('form', { onsubmit: (e) => { e.preventDefault(); go(); } },
    el('label', { htmlFor: 'name', textContent: 'Your name' }), name,
    swatches('Hat', 'hatColor', COLORS), swatches('Robe', 'robeColor', COLORS), swatches('Skin', 'skin', SKINS),
    el('div', { className: 'ways' }, shared, solo), note,
    el('button', { type: 'submit', hidden: true }));
  root.replaceChildren(
    el('div', { className: 'sign logo' }, el('h1', { textContent: 'manamath' }), el('p', { textContent: 'A small island for people who like sums, typing and chess.' })),
    el('div', { className: 'card sheet-title' }, face, form));
  root.hidden = false;

  // Returning players press Enter once, wherever the focus happens to be.
  const enter = (e) => { if (e.key === 'Enter' && e.target === document.body) go(); };
  addEventListener('keydown', enter);
  if (saved.mode) primary.focus(); else name.focus();

  function choose(button) {
    primary = button;
    shared.classList.toggle('first', button === shared);
    solo.classList.toggle('first', button === solo);
    if (saved.mode && (document.activeElement === solo || document.activeElement === shared)) button.focus();
  }
  choose(solo);
  const checked = probe().then((status) => {
    if (!status) {
      shared.hidden = true;
      note.textContent = 'The shared village is not reachable just now, so this is your own island. It has everything but the neighbours.';
      return;
    }
    shared.disabled = false;
    shared.textContent = `Shared village (${status.online} here)`;
    note.textContent = 'Your solo island and your village life are saved separately.';
    if (saved.mode !== 'solo') choose(shared);
  });

  return { frame: (t) => { if (!root.hidden) drawing?.render(t); } };
}
