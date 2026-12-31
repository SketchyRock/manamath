// Everything drawn over the island: names and bubbles, the signs in the corners, toasts and the catch card.
import { settings } from './settings.js';
import { speciesIcon, sparkIcon } from './icons.js';
import { speciesById, valueOf, RARITIES } from '../shared/species.js';
import { TITLES, PROJECTS, EMOTES, levelOf, xpFor } from '../shared/items.js';
import { NPCS } from '../shared/map.js';
import { dayPhase, isRaining, starfallActive, nextStarfall, STARFALL_EVERY, STARFALL_MS } from '../shared/clock.js';

export const LUTE_KEYS = '1234567890qwert';
const el = (tag, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
};
const btn = (props, ...kids) => el('button', { type: 'button', ...props }, ...kids);
const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const set = (node, text) => { if (node.textContent !== text) node.textContent = text; };

export function createHud(ctx, { labels, root, act }) {
  const tags = new Map(); // id -> label over a head
  const sign = el('div', { className: 'sign hud-place', hidden: true });
  const sparks = el('b'), level = el('b'), xp = el('i');
  const purse = btn({ className: 'card hud-purse', onclick: () => act.open('journal') }, sparkIcon(16), sparks, el('span', { textContent: 'sparks' }), level, el('span', { className: 'xp' }, xp));
  const projName = el('span'), projNum = el('span', { className: 'mono' }), projFill = el('i');
  const proj = btn({ className: 'card hud-project', onclick: () => act.open('project') }, projName, el('span', { className: 'meter' }, projFill), projNum);
  const time = el('p', { className: 'hud-clock' });
  const corner = el('div', { className: 'hud-corner' }, purse, proj, time);

  const tool = (label, key, fn) => btn({ onclick: (e) => { fn(); e.currentTarget.blur(); } }, el('span', { textContent: label }), el('kbd', { textContent: key }));
  const bar = el('nav', { className: 'hud-bar' },
    tool('Bag', 'B', () => act.open('bag')), tool('Journal', 'J', () => act.open('journal')), tool('Wardrobe', 'O', () => act.open('wardrobe')),
    tool('Emotes', 'G', () => act.wheel()), tool('Lute', 'L', () => act.lute()), tool('Chat', '⏎', () => act.chat()), tool('Help', 'H', () => act.open('help')),
    tool('Menu', 'M', () => act.open('settings')));
  bar.setAttribute('aria-label', 'Things you can do');

  const promptKey = el('kbd', { textContent: 'E' }), promptText = el('span');
  const promptButton = btn({ className: 'prompt-main', onclick: () => act.interact() }, promptKey, promptText);
  const paceName = el('span');
  const pace = btn({ className: 'prompt-pace', onclick: () => act.pace() }, el('kbd', { textContent: 'P' }), paceName);
  const prompt = el('div', { className: 'hud-prompt', hidden: true }, promptButton, pace);

  const bannerText = el('p');
  const banner = el('div', { className: 'sign hud-banner', hidden: true }, bannerText,
    btn({ onclick: () => act.star('math'), textContent: 'Help with sums (F)' }), btn({ onclick: () => act.star('type'), textContent: 'Help with words' }));
  // the countdown stays out of the announcement, or a screen reader would talk for ninety seconds
  const announce = el('p', { className: 'sr' });
  announce.setAttribute('role', 'status');
  bannerText.setAttribute('aria-hidden', 'true');

  const toasts = el('div', { className: 'toasts' });
  toasts.setAttribute('role', 'status');
  const net = el('p', { className: 'card hud-net', hidden: true });

  const wheel = el('div', { className: 'wheel', hidden: true }, ...EMOTES.map((e, i) => btn({ onclick: () => act.emote(e) }, el('kbd', { textContent: String(i + 1) }), el('span', { textContent: e }))));
  const lute = el('div', { className: 'card hud-lute', hidden: true },
    el('p', { textContent: 'The lute. Any keys sound fine together. L or Esc puts it away.' }),
    el('div', {}, ...[...LUTE_KEYS].map((k, n) => btn({ onpointerdown: () => act.note(n), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') act.note(n); } }, el('kbd', { textContent: k })))));
  const card = el('div', { className: 'catch', hidden: true });
  card.setAttribute('role', 'status');
  root.append(sign, corner, bar, prompt, banner, announce, toasts, net, wheel, lute, card);

  function tag(id) {
    let t = tags.get(id);
    if (!t) {
      const name = el('b'), title = el('small'), bubble = el('p', { hidden: true });
      const node = el('div', { className: 'tag', hidden: true }, bubble, name, title);
      labels.append(node);
      tags.set(id, t = { node, name, title, bubble, timer: 0 });
    }
    return t;
  }
  function say(id, content, ms = 5000, kind = '') {
    const t = tag(id);
    t.bubble.replaceChildren(content);
    t.bubble.className = kind;
    t.bubble.hidden = false;
    clearTimeout(t.timer);
    t.timer = setTimeout(() => { t.bubble.hidden = true; }, ms);
  }
  function forget(id) {
    const t = tags.get(id);
    if (!t) return;
    clearTimeout(t.timer);
    t.node.remove();
    tags.delete(id);
  }

  let cardTimer = 0, cardAt = 0, sparksBefore = null;
  function dismiss() {
    if (card.hidden) return false;
    clearTimeout(cardTimer);
    card.hidden = true;
    return true;
  }

  return {
    say,
    forget,
    clear() { for (const id of [...tags.keys()]) forget(id); },
    // Position every label over its head. who is the player's own {x, z}.
    frame(who) {
      const place = (id, x, z, name, title) => {
        const t = tag(id), far = Math.hypot(x - who.x, z - who.z) > 24;
        const at = ctx.view.screenOf(id);
        t.node.hidden = far || !at.visible;
        if (t.node.hidden) return;
        set(t.name, settings.clean ? '' : name);
        set(t.title, settings.clean ? '' : title);
        t.node.style.transform = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px)`;
      };
      for (const p of ctx.state.players.values()) {
        const title = p.title && p.title !== 'newcomer' ? TITLES.find((t) => t.id === p.title)?.name ?? '' : '';
        place(p.id, p.id === ctx.state.id ? who.x : p.x, p.id === ctx.state.id ? who.z : p.z, p.name, title);
      }
      for (const n of NPCS) place(n.id, n.x, n.z, n.name, '');
    },
    place(name, sub) {
      sign.hidden = !name;
      if (!name || sign.dataset.name === name) return;
      sign.dataset.name = name;
      sign.replaceChildren(el('h1', { textContent: name }), el('p', { textContent: sub }));
      sign.classList.remove('in');
      void sign.offsetWidth; // restart the little drop
      sign.classList.add('in');
    },
    status() {
      const { me, village } = ctx.state;
      if (me) {
        const l = levelOf(me.xp);
        set(sparks, String(me.sparks));
        set(level, 'Lv ' + l);
        xp.style.width = (100 * (me.xp - xpFor(l))) / (xpFor(l + 1) - xpFor(l)) + '%';
        if (sparksBefore !== null && me.sparks > sparksBefore) { purse.classList.remove('bump'); void purse.offsetWidth; purse.classList.add('bump'); }
        sparksBefore = me.sparks;
      }
      if (village) {
        set(projName, PROJECTS[Math.min(village.stage, PROJECTS.length - 1)].name);
        set(projNum, village.festivalUntil > ctx.now() ? 'festival ' + mmss(village.festivalUntil - ctx.now()) : village.have + '/' + village.need);
        projFill.style.width = Math.min(100, (100 * village.have) / village.need) + '%';
      }
    },
    clock() {
      const now = ctx.now(), phase = dayPhase(now);
      const part = phase < 0.1 ? 'Sunrise' : phase < 0.25 ? 'Morning' : phase < 0.4 ? 'Midday' : phase < 0.52 ? 'Afternoon' : phase < 0.6 ? 'Sunset' : 'Night';
      const falling = starfallActive(now);
      set(time, part + (isRaining(now) ? ', rain' : '') + (falling ? '. Stars falling.' : '. Stars in ' + mmss(nextStarfall(now) - now)));
    },
    // left is the time remaining in a starfall you have not joined.
    banner(show) {
      banner.hidden = !show;
      set(announce, show ? 'Stars are falling. Press F to help with sums.' : '');
      if (show) set(bannerText, 'Stars are falling on the plaza. ' + mmss((ctx.now() % STARFALL_EVERY ? STARFALL_MS - (ctx.now() % STARFALL_EVERY) : 0)) + ' left.');
    },
    prompt(text, { key = 'E', paceText } = {}) {
      prompt.hidden = !text;
      if (!text) return;
      set(promptText, text);
      promptKey.hidden = !key;
      set(promptKey, key);
      pace.hidden = !paceText;
      if (paceText) set(paceName, paceText);
    },
    toast(text, kind = 'info') {
      const t = el('p', { className: 'card toast ' + kind, textContent: text });
      toasts.append(t);
      while (toasts.children.length > 3) toasts.firstChild.remove();
      setTimeout(() => t.remove(), 4500 + text.length * 30);
    },
    net(text) { net.hidden = !text; if (text) set(net, text); },

    get cardOpen() { return !card.hidden; },
    get cardAge() { return performance.now() - cardAt; },
    dismiss,
    caught(c, isNew) {
      const s = speciesById[c.s];
      const big = speciesIcon(c.s, { size: 128 });
      const facts = el('p', { className: 'facts mono', textContent: `${c.size} cm, worth ${valueOf(c)} sparks` });
      const marks = el('p', { className: 'marks' });
      marks.append(el('span', { className: 'stamp ' + s.rarity, textContent: s.rarity }));
      if (isNew) marks.append(el('span', { className: 'stamp new', textContent: 'New' }));
      if (c.flawless) marks.append(el('span', { className: 'stamp flawless', textContent: 'Flawless' }));
      const spray = el('div', { className: 'spray' }, ...Array.from({ length: Math.min(40, RARITIES[s.rarity].prompts * 4) }, (_, i) => {
        const bit = el('i');
        bit.style.setProperty('--a', Math.round((i * 137.5) % 360) + 'deg');
        bit.style.setProperty('--d', 90 + ((i * 53) % 110) + 'px');
        return bit;
      }));
      card.className = 'catch ' + s.rarity;
      card.replaceChildren(spray, el('div', { className: 'sheet-card' }, big, el('h2', { textContent: s.name }), marks, facts,
        el('p', { className: 'note', textContent: s.note }), btn({ textContent: 'Cast again (E)', onclick: () => { dismiss(); act.interact(); } })));
      card.hidden = false;
      cardAt = performance.now();
      clearTimeout(cardTimer);
      cardTimer = setTimeout(dismiss, s.rarity === 'legendary' || s.rarity === 'epic' ? 10000 : 6000);
    },
    // Someone else's catch, over their head.
    shout(id, c) {
      const node = el('span', { className: 'haul' }, speciesIcon(c.s, { size: 32 }), el('span', { textContent: speciesById[c.s].name }));
      say(id, node, 4000);
    },

    wheel(open = wheel.hidden) {
      wheel.hidden = !open;
      if (open) wheel.firstElementChild.focus({ preventScroll: true });
    },
    get wheelOpen() { return !wheel.hidden; },
    lute(open = lute.hidden) {
      lute.hidden = !open;
    },
    get luteOpen() { return !lute.hidden; },
    pressed(n) {
      const key = lute.lastElementChild.children[n];
      key.classList.remove('hit');
      void key.offsetWidth;
      key.classList.add('hit');
    },
  };
}
