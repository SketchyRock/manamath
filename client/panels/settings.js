import { h, button, copy } from './ui.js';
import { OLD_TOKEN } from '../net.js';

const TOKEN = 'manamath-token';
const read = () => { try { return localStorage.getItem(TOKEN) ?? ''; } catch { return ''; } };

export default function settingsPanel(p) {
  const { ctx } = p;
  let shown = false, restore = '';
  p.title('Settings');
  p.still = true;
  const s = () => p.settings;
  const set = (key, value) => { s()[key] = value; s().save(); };
  const slider = (label, key) => h('label', { class: 'slider' }, h('span', null, label),
    h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: s()[key], k: key, onInput: (e) => set(key, Number(e.target.value)) }));

  return () => [
    slider('Music', 'music'),
    slider('Sounds', 'sfx'),
    h('fieldset', null, h('legend', null, 'Picture quality'),
      h('div', { class: 'row' }, ['Low', 'Medium', 'High'].map((label, i) => button(label, () => { set('quality', i); p.refresh(); }, { pressed: s().quality === i })))),
    h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: s().clean, k: 'clean', onChange: (e) => set('clean', e.target.checked) }), ' Hide names and labels'),
    // the solo island never leaves this browser, so there is nothing to recover from elsewhere
    !ctx.state.solo && h('fieldset', null, h('legend', null, 'Recovery code'),
      h('p', { class: 'small' }, 'This is your whole save on the shared island. Anyone with the code is you, so keep it to yourself.'),
      h('div', { class: 'row' },
        h('code', { class: 'code' }, shown ? read() || 'none yet' : '••••••••-••••-••••'),
        button(shown ? 'Hide' : 'Show', () => { shown = !shown; p.refresh(); }, { k: 'show' }),
        button('Copy', () => copy(read(), ctx.toast))),
      h('form', { class: 'row', onSubmit: (e) => {
        e.preventDefault();
        if (restore.trim().length < 8) return ctx.toast('That does not look like a code.', 'bad');
        if (read()) localStorage.setItem(OLD_TOKEN, read());
        localStorage.setItem(TOKEN, restore.trim());
        location.reload();
      } },
        h('input', { class: 'mono grow', k: 'restore', value: restore, maxLength: 100, autocomplete: 'off', placeholder: 'Paste a code to come back as them', 'aria-label': 'Recovery code to restore', onInput: (e) => { restore = e.target.value; } }),
        h('button', { class: 'btn', type: 'submit' }, 'Restore'))),
    h('div', { class: 'row end' }, button('Help', () => p.open('help')), button('Leave to the title screen', () => location.reload(), { class: 'warn' })),
  ];
}
