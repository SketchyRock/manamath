// The sheet of paper that every panel is drawn on.
import { h } from './ui.js';
import bag from './bag.js';
import journal from './journal.js';
import wardrobe from './wardrobe.js';
import shop from './shop.js';
import board from './board.js';
import daystone from './daystone.js';
import hall from './hall.js';
import project from './project.js';
import table from './table.js';
import puzzle from './puzzle.js';
import observatory from './observatory.js';
import player from './player.js';
import settingsPanel from './settings.js';
import help from './help.js';

const PANELS = { bag, journal, wardrobe, shop, board, daystone, hall, project, table, puzzle, observatory, player, settings: settingsPanel, help };

export function createPanels(ctx) {
  if (!document.querySelector('link[href*="panels.css"]')) document.head.append(h('link', { rel: 'stylesheet', href: new URL('../panels.css', import.meta.url).href }));
  let settings = { muted: new Set(), music: 0.5, sfx: 0.7, quality: 2, clean: false, save() {} };
  import('../settings.js').then((m) => { settings = m.settings; }).catch(() => {});

  const title = h('h2', { id: 'panel-title' });
  const body = h('div', { class: 'sheet-body' });
  const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'panel-title', tabIndex: -1 },
    h('header', null, title, h('button', { type: 'button', class: 'btn shut', 'aria-label': 'Close (Esc)', onClick: () => close() }, 'Close')), body);
  const root = h('div', { class: 'panels', hidden: true }, sheet);
  document.body.append(root);
  let now = null, back = null;

  const focusables = () => [...sheet.querySelectorAll('button, input, select, textarea, a[href], [tabindex]')].filter((e) => !e.disabled && e.tabIndex >= 0 && e.offsetParent);

  function onKey(e) {
    if (!now) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (!now.escape?.()) close();
    } else if (e.key === 'Tab') {
      const list = focusables(), first = list[0], last = list.at(-1);
      if (!sheet.contains(document.activeElement) || (e.shiftKey && document.activeElement === first) || (!e.shiftKey && document.activeElement === last)) {
        e.preventDefault();
        (e.shiftKey ? last : first)?.focus();
      }
    }
  }
  // Keys pressed inside a panel stay there, so typing never walks the character.
  root.addEventListener('keydown', (e) => { onKey(e); e.stopPropagation(); });
  addEventListener('keydown', (e) => { if (!e.defaultPrevented && (e.key === 'Escape' || e.key === 'Tab')) onKey(e); });
  root.addEventListener('pointerdown', (e) => { if (e.target === root) close(); });
  for (const type of ['wheel', 'touchstart', 'pointerdown', 'click']) root.addEventListener(type, (e) => e.stopPropagation(), { passive: true });

  function refresh() {
    if (!now?.render) return;
    const at = document.activeElement, inside = body.contains(at), key = inside ? at.dataset.k : null;
    const caret = inside && at.selectionStart !== undefined ? [at.selectionStart, at.selectionEnd] : null;
    const scroll = body.scrollTop;
    body.replaceChildren(...[now.render()].flat(9).filter(Boolean));
    body.scrollTop = scroll;
    if (!inside) return;
    const next = at.isConnected && !at.disabled ? at : key && body.querySelector('[data-k="' + CSS.escape(key) + '"]:not(:disabled)');
    if (!next) return sheet.focus();
    next.focus({ preventScroll: true });
    if (caret && caret[0] !== null) next.setSelectionRange?.(...caret);
  }

  function drop() {
    if (!now) return;
    const old = now;
    now = null;
    old.closed = true;
    old.cleanups.forEach((fn) => fn());
    body.replaceChildren();
  }

  function open(name, arg) {
    if (!Object.hasOwn(PANELS, name)) return;
    if (now) drop();
    else back = document.activeElement;
    const p = now = {
      name, arg, ctx, closed: false, cleanups: [], open, close, refresh,
      get settings() { return settings; },
      title: (text) => { title.textContent = text; },
      size: (kind) => { sheet.dataset.size = kind; },
      onClose: (fn) => p.cleanups.push(fn),
      on: (type, fn) => p.onClose(ctx.on(type, fn)),
      every: (ms, fn) => { const id = setInterval(fn, ms); p.onClose(() => clearInterval(id)); },
    };
    sheet.dataset.name = name;
    sheet.dataset.size = '';
    p.render = PANELS[name](p);
    if (!p.still) {
      for (const type of ['me', 'village']) p.on(type, (msg) => { if (msg[type]) ctx.state[type] = msg[type]; refresh(); });
      p.on('table', refresh);
    }
    root.hidden = false;
    refresh();
    body.scrollTop = 0;
    (body.querySelector('[data-autofocus]') ?? sheet).focus({ preventScroll: true });
    ctx.audio.play('open');
  }

  function close() {
    if (!now) return;
    drop();
    root.hidden = true;
    if (back?.isConnected) back.focus({ preventScroll: true });
    ctx.audio.play('close');
  }

  body.addEventListener('click', (e) => { if (e.target.closest('button')) ctx.audio.play('tap'); });
  // A running set takes over the screen; its result comes back to the hall.
  ctx.on('set', () => close());
  ctx.on('practice.result', (result) => open('hall', { result }));

  return { open, close, current: () => now?.name ?? null };
}
