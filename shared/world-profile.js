// Names, chat cleaning, and the saved shape of players and the village. Anything from storage or a client is rebuilt field by field.
import { COLORS, SKINS, ITEMS, TITLES, FREE_LOOK } from './items.js';
import { SPECIES, speciesById } from './species.js';
import { rng, int } from './rng.js';

export const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const num = (v, d = 0) => (Number.isFinite(v) && v >= 0 ? Math.min(v, Number.MAX_SAFE_INTEGER) : d);
const whole = (v, d = 0) => Math.floor(num(v, d));
const str = (v, max, d = '') => (typeof v === 'string' ? v.slice(0, max) : d);
const list = (v, max) => (Array.isArray(v) ? v.slice(-max) : []);

// rot13 so this file is pleasant to read
const BAD = new Set(['avttre', 'avttn', 'snttbg', 'snt', 'ergneq', 'xvxr', 'puvax', 'genaal', 'jrgonpx']
  .map((w) => w.replace(/[a-z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 84) % 26) + 97))));
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' };
// Whole words only, so that Scunthorpe stays on the map.
export const mask = (text) => text.replace(/[\p{L}\p{N}@$!]+/gu, (word) => {
  const trimmed = word.replace(/!+$/, '');
  const plain = trimmed.toLowerCase().replace(/[013457@$!]/g, (c) => LEET[c]);
  return BAD.has(plain) || BAD.has(plain.replace(/s$/, '')) ? '*'.repeat(trimmed.length) + word.slice(trimmed.length) : word;
});

const tidy = (text) => text.replace(/\s+/g, ' ').replace(/\p{C}/gu, '').replace(/ {2,}/g, ' ').trim();
export const cleanChat = (text) => (typeof text === 'string' ? mask([...tidy(text.slice(0, 1000))].slice(0, 140).join('').trim()) : '');
export function cleanName(name) {
  const n = typeof name === 'string' ? tidy(name.slice(0, 100)) : '';
  return n.length >= 2 && n.length <= 16 && /^[\p{L}\p{N} _\-'.]+$/u.test(n) && mask(n) === n ? n : 'Wanderer';
}

export function cleanLook(raw, owned, base = FREE_LOOK) {
  const look = { ...base };
  if (!isObj(raw)) return look;
  for (const slot of ['hat', 'familiar']) if (typeof raw[slot] === 'string' && owned.includes(slot + ':' + raw[slot])) look[slot] = raw[slot];
  for (const [key, colors] of [['hatColor', COLORS], ['robeColor', COLORS], ['skin', SKINS]]) {
    if (Number.isInteger(raw[key]) && raw[key] >= 0 && raw[key] < colors.length) look[key] = raw[key];
  }
  return look;
}

export const FREE = ITEMS.filter((q) => q.price === 0 && !q.stamps).map((q) => q.slot + ':' + q.id);
const KEYS = new Set(ITEMS.map((q) => q.slot + ':' + q.id));
const COUNTS = ['fish', 'bugs', 'games', 'puzzles', 'gifts', 'daystones', 'starfalls', 'skies', 'practice'];

export function loadProfile(raw, id) {
  const d = isObj(raw) ? raw : {};
  const owned = [...new Set([...FREE, ...list(d.owned, 200).filter((k) => KEYS.has(k))])];
  const gear = {};
  for (const slot of ['rod', 'net', 'bag']) {
    const g = d.gear?.[slot];
    gear[slot] = typeof g === 'string' && owned.includes(slot + ':' + g) ? g : slot + '0';
  }
  const journal = {};
  for (const s of SPECIES) {
    const j = isObj(d.journal) && Object.hasOwn(d.journal, s.id) ? d.journal[s.id] : null;
    if (isObj(j)) journal[s.id] = { n: whole(j.n, 1), best: num(j.best) };
  }
  const practice = {};
  for (const craft of ['math', 'type']) {
    const s = d.practice?.[craft] ?? {};
    practice[craft] = {
      rating: Number.isFinite(s.rating) ? s.rating : null, best: whole(s.best), runs: whole(s.runs),
      history: list(s.history, 60).filter(isObj).map((h) => ({ score: num(h.score), at: num(h.at), seconds: num(h.seconds, 60) })),
    };
  }
  const titles = TITLES.map((t) => t.id).filter((t) => t === 'newcomer' || list(d.titles, 50).includes(t));
  return {
    id: str(d.id, 64) || id,
    name: cleanName(d.name),
    look: cleanLook(d.look, owned),
    title: titles.includes(d.title) ? d.title : 'newcomer',
    sparks: whole(d.sparks), xp: whole(d.xp), owned, gear,
    bag: list(d.bag, 100).filter((c) => isObj(c) && typeof c.s === 'string' && Object.hasOwn(speciesById, c.s))
      .map((c) => ({ s: c.s, size: num(c.size), flawless: c.flawless === true })),
    journal,
    counts: Object.fromEntries(COUNTS.map((k) => [k, whole(d.counts?.[k])])),
    titles, practice,
    daily: {
      date: str(d.daily?.date, 10), stamped: d.daily?.stamped === true,
      tasks: list(d.daily?.tasks, 3).filter(isObj).map((t) => ({ id: str(t.id, 20), text: str(t.text, 100), have: whole(t.have), need: whole(t.need, 1), done: t.done === true })),
    },
    stamps: whole(d.stamps),
    craft: { math: whole(d.craft?.math), type: whole(d.craft?.type), chess: whole(d.craft?.chess) },
    puzzleAt: whole(d.puzzleAt),
    daystone: typeof d.daystone?.date === 'string' ? { date: str(d.daystone.date, 10), expr: str(d.daystone.expr, 80) } : null,
    rated: { date: str(d.rated?.date, 10), n: whole(d.rated?.n) },
  };
}

export function loadVillage(raw) {
  const d = isObj(raw) ? raw : {};
  return {
    stage: Math.min(3, whole(d.stage)), have: whole(d.have), festivalUntil: num(d.festivalUntil),
    thanks: list(d.thanks, 12).filter((n) => typeof n === 'string'),
    sky: list(d.sky, 6).filter((s) => isObj(s) && typeof s.expr === 'string'),
    bans: list(d.bans, 1000).filter((k) => typeof k === 'string'),
    wall: { date: str(d.wall?.date, 10), list: list(d.wall?.list, 40).filter(isObj) },
  };
}

const TASKS = [
  ['fish', 'Catch 3 fish', 3], ['bug', 'Catch 3 winged things', 3], ['flawless', 'Make 2 flawless catches', 2],
  ['paced', 'Make a catch against the clock', 1], ['puzzle', 'Solve 3 chess puzzles', 3], ['game', 'Finish a game of chess (the Owl counts)', 1],
  ['practice', 'Finish 2 practice runs', 2], ['daystone', 'Solve the Day Stone', 1], ['sell', 'Sell 5 catches', 5],
  ['donate', 'Give 20 sparks to the village project', 20], ['note', 'Play 12 notes on the lute', 12],
];
// The same three for everyone on a given date.
export function dailyCard(date) {
  const r = rng('daily' + date), pool = [...TASKS];
  const tasks = [0, 1, 2].map(() => {
    const [id, text, need] = pool.splice(int(r, 0, pool.length - 1), 1)[0];
    return { id, text, have: 0, need, done: false };
  });
  return { date, stamped: false, tasks };
}
