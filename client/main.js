// Joins the pieces: the island (view), the rules (over net), and the things you read and press.
import { createView } from './scene/view.js';
import { createPortrait } from './scene/portrait.js';
import { createPanels } from './panels/index.js';
import { connect, probe } from './net.js';
import { settings } from './settings.js';
import { createInput, typingIn } from './input.js';
import { createHud, LUTE_KEYS } from './hud.js';
import { createChat } from './chat.js';
import { createDrill } from './drill.js';
import { createAudio } from './audio.js';
import { createTitle, remember } from './title.js';
import { step, zoneAt, stationAt, NPCS, SPAWN } from '../shared/map.js';
import { PACES, EMOTES, levelOf } from '../shared/items.js';
import { speciesById } from '../shared/species.js';
import { starfallActive } from '../shared/clock.js';

const LINES = {
  pell: ['Everything here is priced fairly. I did the sums twice.', 'Sell me your catches. I do not ask where the decimal points came from.', 'A better rod means rarer fish. So does good company at the water.', 'No refunds. Some rounding.', 'The Golden Ratio rod costs exactly what you would think.', 'Press J and see what you have not caught yet. Then blame me for the bait.', 'I keep the receipts in order. Partial order.', 'Bag full? I can help with that. It is my whole personality.'],
  ada: ['The books up here prefer to be typed out. It keeps them calm.', 'Code in the Stacks, common words in the meadow, sentences in the garden over the bridge.', 'I filed the whole library by size. Never again.', 'Some creatures only come out at night. So do some librarians.', 'A clicky net is allowed. I have not said welcome.', 'Press P to change your pace. Calm has no clock and no shame.', 'Overdue: one bishop. It left diagonally.', 'The Practice Hall keeps your numbers to itself. Very discreet building.'],
  tam: ['That bridge will be mended when enough people do enough of anything.', 'Catch a fish, solve a puzzle, play a game. It all goes into the Lantern.', 'Over there is the Moonwell. I have seen it in a drawing.', 'I have been waiting so long I can count to it.', 'You can also just give sparks. Press E at the Lantern.', 'Someone said the Moon Garden has whole sentences growing in it.', 'I would swim across, but I am mostly robe.', 'No rush. Obviously some rush.'],
  wick: ['Sit a while. G, then sit. Nobody is keeping score.', 'L gets the lute out. It only knows the good notes.', 'Stars fall every quarter of an hour. Everyone fills the one jar.', 'More people fishing together means better luck. Also more noise.', 'I let the fire do the arithmetic.', 'The Day Stone changes at midnight, Greenwich. Six numbers, one target.', 'You can hand a catch to a friend. Click them.', 'The cat approves of you. This is not legally binding.'],
};
const CAISSA = ['Hoo. Sit at any table. I will play if nobody else will.', 'Develop your knights. I develop a nap.', 'The stump by the big tree has mates in one and two.', 'A draw is just two winners being polite.'];
const GROVE = { x: 27, z: 11 };
const TOUCH = matchMedia('(pointer: coarse)').matches;
const NEW_HERE = 'Plus Pond is west of the plaza. Walk over and ' + (TOUCH ? 'tap the sign that appears.' : 'press E.');

const $ = (id) => document.getElementById(id);
const canvas = $('world');
const view = createView(canvas);
const audio = createAudio();
view.quality(settings.quality);
settings.onChange(() => view.quality(settings.quality));
addEventListener('resize', () => view.resize());
view.showcase?.(true); // the title screen's slow drift

const state = { id: null, me: null, players: new Map(), village: null, solo: false, zone: null };
const self = { x: SPAWN.x, z: SPAWN.z, r: 0, sent: 0, unsent: false };
const handlers = new Map();
let net = null, skew = 0, waiting = null, star = null, lastPractice = null;
let panels, drill, chat, hud;

const ctx = {
  state,
  view,
  audio,
  now: () => Date.now() + skew,
  send(msg) {
    if (msg.t === 'practice.start') lastPractice = msg;
    net?.send(msg);
  },
  on(type, fn) {
    if (!handlers.has(type)) handlers.set(type, new Set());
    handlers.get(type).add(fn);
    return () => handlers.get(type).delete(fn);
  },
  toast: (text, kind) => hud.toast(text, kind),
};
const dispatch = (msg) => { for (const fn of [...(handlers.get(msg.t) ?? [])]) fn(msg); };
const stage = () => state.village?.stage ?? 0;
const busy = () => !!(panels.current() || drill.active || chat.isTyping);

// ---- state first, so that panels and labels always read something current ----
ctx.on('welcome', (msg) => {
  skew = msg.now - Date.now();
  for (const id of state.players.keys()) view.removePlayer(id);
  hud.clear();
  Object.assign(state, { id: msg.id, me: msg.me, solo: msg.solo, village: msg.village, players: new Map(msg.players.map((p) => [p.id, p])) });
  const me = state.players.get(msg.id);
  Object.assign(self, { x: me.x, z: me.z, r: me.r });
  view.setSelf(msg.id);
  for (const p of msg.players) view.addPlayer(p);
  view.setVillage(msg.village);
  view.setTables(msg.village.tables);
});
ctx.on('me', ({ me }) => {
  const before = state.me && levelOf(state.me.xp);
  state.me = me;
  remember({ name: me.name, look: me.look });
  if (before && levelOf(me.xp) > before) {
    audio.play('levelup');
    view.burst('levelup', self.x, self.z);
    hud.toast('You are now level ' + levelOf(me.xp) + '.', 'good');
  }
});
ctx.on('village', ({ village }) => {
  village.tables ??= state.village.tables; // only the welcome carries them
  if (state.village && village.stage > state.village.stage) audio.play('levelup');
  state.village = village;
  view.setVillage(village);
});
ctx.on('table', ({ table }) => {
  state.village.tables[table.i] = table;
  view.setTables(state.village.tables);
});
ctx.on('join', ({ p }) => {
  state.players.set(p.id, p);
  view.addPlayer(p);
  chat.note(p.name + ' has arrived.');
});
ctx.on('leave', ({ id }) => {
  const gone = state.players.get(id);
  if (gone) chat.note(gone.name + ' has gone home.');
  state.players.delete(id);
  view.removePlayer(id);
  hud.forget(id);
});
ctx.on('view', ({ p }) => {
  const q = state.players.get(p.id);
  if (!q) return;
  Object.assign(q, { name: p.name, look: p.look, title: p.title, level: p.level });
  view.updatePlayer(q);
});
ctx.on('moves', ({ m }) => {
  for (const [id, x, z, r] of m) {
    const q = state.players.get(id);
    if (!q) continue;
    Object.assign(q, { x, z, r });
    if (id === state.id) Object.assign(self, { x, z, r }); // the island disagreed with where we thought we were
    view.movePlayer(id, x, z, r);
  }
});

// ---- the interface ----
panels = createPanels(ctx);
const keySound = (craft) => {
  const net = state.me?.gear[craft === 'math' ? 'rod' : 'net'];
  audio.play(net === 'net2' ? 'key-clicky' : net === 'net3' ? 'key-thock' : 'key');
};
drill = createDrill(ctx, {
  root: $('drill'),
  keySound,
  onRestart: () => lastPractice && ctx.send(lastPractice),
  onLeave: () => { if (!panels.current()) canvas.focus({ preventScroll: true }); },
});

function interact() {
  if (!state.me || busy()) return;
  hud.dismiss();
  const station = stationAt(self.x, self.z, stage());
  if (station) {
    const table = /^table(\d)$/.exec(station.id);
    input.drop();
    return panels.open(table ? 'table' : station.id, table ? Number(table[1]) : undefined);
  }
  if (zoneAt(self.x, self.z, stage()) && !waiting) {
    if (self.unsent) report(performance.now()); // the island must know we got here
    audio.play('cast');
    ctx.send({ t: 'cast', pace: settings.pace });
  }
}
const act = {
  interact,
  open(name) { input.drop(); hud.wheel(false); panels.open(name); },
  wheel: () => hud.wheel(),
  lute() { input.drop(); hud.lute(); },
  chat: (text) => { input.drop(); chat.open(text); },
  emote(e) { hud.wheel(false); ctx.send({ t: 'emote', e }); },
  note(n) {
    audio.lute(n);
    hud.pressed(n);
    view.emote(state.id, 'dance');
    ctx.send({ t: 'note', n });
  },
  pace() {
    const names = Object.keys(PACES);
    settings.pace = names[(names.indexOf(settings.pace) + 1) % names.length];
    settings.save();
    hud.toast(PACES[settings.pace].name + ' pace. ' + PACES[settings.pace].note);
    slow();
  },
  star(craft) {
    if (!starfallActive(ctx.now()) || busy()) return;
    hud.dismiss();
    ctx.send({ t: 'star.join', craft });
  },
};
hud = createHud(ctx, { labels: $('labels'), root: $('hud'), act });
chat = createChat(ctx, { root: $('chat'), say: (id, text) => hud.say(id, text, 3000 + text.length * 60) });

const input = createInput(canvas, {
  stick: $('stick'),
  blocked: () => !state.me || busy() || hud.luteOpen,
  onOrbit: (dx, dy) => view.orbit(dx, dy),
  onZoom: (d) => view.zoom(d),
  onTap(x, y) {
    hud.wheel(false);
    if (hud.dismiss() || !state.me) return;
    const hit = (id) => { const at = view.screenOf(id); return at.visible && Math.abs(x - at.x) < 32 && y > at.y - 24 && y < at.y + 72; };
    const other = [...state.players.keys()].find((id) => id !== state.id && hit(id));
    if (other) return panels.open('player', other);
    const npc = NPCS.find((n) => hit(n.id));
    if (npc) talk(npc.id);
  },
});

// ---- what the island tells us ----
ctx.on('waiting', ({ zone }) => { waiting = zone; });
ctx.on('act', ({ id, act: doing, zone }) => {
  const q = state.players.get(id);
  if (q) q.act = doing;
  view.setAct(id, doing, zone);
  if (id === state.id && !doing) waiting = null;
});
ctx.on('set', (msg) => {
  waiting = null;
  hud.dismiss();
  hud.wheel(false);
  hud.lute(false);
  input.drop();
  if (msg.kind === 'catch') {
    audio.play('bite');
    hud.say(state.id, '!', 900, 'alert');
  }
  drill.start(msg);
});
ctx.on('slipped', ({ id }) => {
  if (id !== state.id) return;
  waiting = null;
  drill.slipped();
});
ctx.on('caught', ({ id, c, isNew }) => {
  const q = state.players.get(id);
  if (!q) return;
  if (id !== state.id) return hud.shout(id, c);
  drill.end();
  const rarity = speciesById[c.s].rarity;
  const fancy = rarity === 'rare' || rarity === 'epic' || rarity === 'legendary';
  view.burst(fancy ? 'rare' : 'catch', self.x, self.z);
  audio.play(rarity === 'legendary' ? 'legendary' : fancy ? 'rare' : 'catch');
  if (isNew) setTimeout(() => audio.play('stamp'), 500);
  hud.caught(c, isNew);
});
ctx.on('star', (msg) => {
  if (star && msg.jar > star.jar) audio.play('star');
  star = msg;
  drill.star(msg);
});
ctx.on('star.done', (msg) => {
  if (drill.kind === 'star') drill.starDone(msg);
  else if (msg.reward) hud.toast('The starfall is over. ' + msg.reward + ' sparks for your help.', 'good');
  star = null;
});
ctx.on('practice.result', () => drill.end());
ctx.on('emote', ({ id, e }) => { if (!settings.muted.has(id)) view.emote(id, e); });
ctx.on('note', ({ id, n }) => {
  const q = state.players.get(id);
  if (!q || id === state.id || settings.muted.has(id)) return;
  audio.lute(n, Math.hypot(q.x - self.x, q.z - self.z));
  view.emote(id, 'dance');
});
ctx.on('toast', ({ text, kind }) => {
  if (kind === 'good' && /stamp/.test(text)) audio.play('stamp');
  hud.toast(text, kind);
});
ctx.on('net', ({ status, reason }) => {
  if (status !== 'open') { drill.end(); waiting = null; }
  hud.net(status === 'open' || status === 'connecting' ? '' : status === 'reconnecting' ? 'Lost the village. Trying again.' : (reason || 'The village has closed this window.') + ' Reload to come back.');
});

// ---- keys ----
addEventListener('keydown', (e) => {
  if (!state.me || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || typingIn(e.target) || panels.current()) return;
  if (drill.active) {
    if (e.key === 'Escape') drill.leave();
    else drill.focus();
    return;
  }
  if (e.repeat) return;
  if (hud.cardOpen) {
    // the last letters of a catch are often still on their way
    if (hud.cardAge < 500) return;
    hud.dismiss();
    if (e.code === 'KeyE') { e.preventDefault(); interact(); }
    if (e.code === 'KeyE' || e.key === 'Escape' || e.key === 'Enter') return;
  }
  if (e.key === 'Escape') { hud.wheel(false); hud.lute(false); return; }
  if (hud.luteOpen) {
    const n = LUTE_KEYS.indexOf(e.key.toLowerCase());
    if (n >= 0) return act.note(n);
  }
  if (hud.wheelOpen && /^[1-6]$/.test(e.key)) return act.emote(EMOTES[e.key - 1]);
  const run = {
    KeyE: interact, KeyB: () => act.open('bag'), KeyJ: () => act.open('journal'), KeyO: () => act.open('wardrobe'),
    KeyG: act.wheel, KeyL: act.lute, KeyH: () => act.open('help'), KeyM: () => act.open('settings'),
    KeyP: act.pace, KeyF: () => act.star('math'), Slash: () => act.chat('/'),
    // Enter on a focused button already does that button's job
    Enter: e.target.closest?.('button') ? null : () => act.chat(),
  }[e.code];
  if (!run) return;
  e.preventDefault();
  run();
});

// ---- villagers ----
const heard = new Map();
let near = null;
function talk(id) {
  const n = heard.get(id) ?? Math.floor(Math.random() * 8);
  heard.set(id, n + 1);
  hud.say(id, LINES[id][n % LINES[id].length], 6000);
}
function villagers() {
  const npc = NPCS.find((n) => Math.hypot(n.x - self.x, n.z - self.z) < 4);
  const here = npc?.id ?? (Math.hypot(GROVE.x - self.x, GROVE.z - self.z) < 7 ? 'caissa' : null);
  if (here === near) return;
  near = here;
  if (npc) talk(npc.id);
  else if (here && !heard.has('caissa')) {
    heard.set('caissa', 1);
    hud.toast('Caissa the owl: ' + CAISSA[Math.floor(Math.random() * CAISSA.length)]);
  }
}

function placeAt() {
  const zone = zoneAt(self.x, self.z, stage());
  if (zone) return [zone.name, 'For ' + zone.does];
  if (Math.hypot(self.x, self.z) < 13) return ['The Plaza', 'Where the Lantern stands'];
  if (Math.hypot(self.x - GROVE.x, self.z - GROVE.z) < 12) return ['Chess Grove', 'Three tables and an owl'];
  if (Math.hypot(self.x + 9, self.z - 25) < 8) return ['The Campfire', 'No sums here'];
  if (self.x > 55) return ['Lantern Isle', 'Across the bridge'];
  return ['', ''];
}

// Things that only need looking at a few times a second.
function slow() {
  if (!state.me) return;
  state.zone = zoneAt(self.x, self.z, stage()) ?? null;
  hud.status();
  hud.clock();
  hud.place(...placeAt());
  const now = ctx.now(), falling = starfallActive(now);
  view.setStarfall(falling, falling && star && star.ends > now ? Math.min(1, star.jar / star.target) : 0);
  hud.banner(falling && !busy());
  audio.update(self.x, self.z, now);
  villagers();

  if (busy() || hud.cardOpen || hud.luteOpen || hud.wheelOpen) return hud.prompt('');
  if (waiting) return hud.prompt(state.zone?.craft === 'type' ? 'Net ready. Walk off to stop.' : 'Line is out. Walk off to stop.', { key: '' });
  const station = stationAt(self.x, self.z, stage());
  if (station) return hud.prompt(station.verb + ' ' + station.name);
  if (state.zone) return hud.prompt(state.zone.craft === 'math' ? 'Fish at ' + state.zone.name : 'Swing your net in ' + state.zone.name, { paceText: PACES[settings.pace].name });
  hud.prompt('');
}
setInterval(slow, 200);

function walk(dt, time) {
  if (!state.me) return;
  if (input.turn && !busy()) view.orbit(input.turn * dt * 280, 0);
  const m = busy() || hud.luteOpen ? { x: 0, y: 0 } : input.move();
  if (m.x || m.y) {
    const speed = (m.slow ? 2.5 : 6) * dt, sin = Math.sin(view.yaw), cos = Math.cos(view.yaw);
    const dx = (cos * m.x + sin * m.y) * speed, dz = (cos * m.y - sin * m.x) * speed;
    const [x, z] = step(self.x, self.z, dx, dz, stage());
    self.r = Math.atan2(dx, dz);
    if (x !== self.x || z !== self.z) {
      if (waiting) { ctx.send({ t: 'cancel' }); waiting = null; }
      hud.wheel(false);
      hud.dismiss();
      self.x = x;
      self.z = z;
      self.unsent = true;
    }
    // five a second is smooth once interpolated; with nobody watching, one is plenty
    if (self.unsent && time - self.sent >= (state.players.size > 1 ? 200 : 1000)) report(time);
  } else if (self.unsent) report(time);
  const me = state.players.get(state.id);
  Object.assign(me, { x: self.x, z: self.z, r: self.r });
  view.movePlayer(state.id, self.x, self.z, self.r);
}
function report(time) {
  self.sent = time;
  self.unsent = false;
  ctx.send({ t: 'move', x: Math.round(self.x * 100) / 100, z: Math.round(self.z * 100) / 100, r: Math.round(self.r * 100) / 100 });
}

const title = createTitle($('title'), {
  probe,
  portrait: createPortrait,
  onPlay({ name, look, mode }) {
    audio.unlock();
    view.showcase?.(false);
    document.body.classList.add('playing');
    net = connect({ mode, hello: () => ({ name: state.me?.name ?? name, look: state.me?.look ?? look }) });
    net.on(dispatch);
    canvas.focus({ preventScroll: true });
    const first = ctx.on('welcome', ({ me }) => {
      first();
      if (!me.xp) {
        hud.toast('Welcome, ' + me.name + '. ' + NEW_HERE, 'good');
        hud.toast((TOUCH ? 'Help' : 'H') + ' shows everything else.');
      }
    });
  },
});

let last = performance.now();
function frame(time) {
  const dt = Math.min(0.05, (time - last) / 1000);
  last = time;
  walk(dt, time);
  view.render(dt, ctx.now());
  title.frame(time / 1000);
  drill.frame();
  if (state.me) hud.frame(self);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__game = { ctx, view, panels, self, dispatch };
