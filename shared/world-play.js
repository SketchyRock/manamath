// Catching, practice, starfall, the Day Stone and writing in the sky.
import { today, isNight, isRaining, starfallActive, starfallIndex, STARFALL_EVERY, STARFALL_MS } from './clock.js';
import { PACES, COLORS, item, levelOf } from './items.js';
import { zoneAt } from './map.js';
import { RARITIES, rollSpecies } from './species.js';
import { makePrompts } from './prompts.js';
import { numbersFor, check } from './numbers.js';
import { parseExpr } from './expr.js';
import { loadProfile } from './world-profile.js';

const GRACE = 1500;
const tierOf = (xp) => { const l = levelOf(xp); return l >= 16 ? 4 : l >= 11 ? 3 : l >= 7 ? 2 : l >= 4 ? 1 : 0; };
// Under 120 ms a sum, or over 260 words a minute, is not a person.
const tooFast = (craft, sums, chars, ms) => (craft === 'math' ? ms < 120 * sums : chars / 5 > (260 * ms) / 60_000);
const answered = (job, v) => typeof v === 'string' && v === job.prompts[job.k]?.a;

const performanceRating = (craft, score) => 400 + score * (craft === 'math' ? 20 : 16);
// The first run places you; later runs move a fifth of the way to how you just played.
const nextRating = (old, perf) => (old === null ? perf : Math.round(old + (perf - old) * 0.2));

function starView(star) {
  return { jar: star.jar, target: 12 * Math.max(1, star.helpers.size), helpers: star.helpers.size, ends: star.ends };
}

const methods = {
  stop(player) {
    const kind = player.job?.kind;
    player.job = null;
    if (kind === 'wait' || kind === 'catch') this.setAct(player, null);
  },
  slip(player) {
    this.stop(player);
    this.all({ t: 'slipped', id: player.p.id });
  },

  bite(player) {
    const { zone, pace } = player.job, now = this.now(), p = player.p;
    const craft = zone === 'pond' || zone === 'tide' || zone === 'moonwell' ? 'math' : 'type';
    const gear = craft === 'math' ? 'rod' : 'net';
    const others = [...this.players.values()].filter((q) => q !== player && zoneAt(q.x, q.z, this.village.stage)?.id === zone).length;
    const luck = PACES[pace].luck + item(gear, p.gear[gear]).luck + 0.08 * Math.min(5, others)
      + (this.village.stage >= 3 ? 0.15 : 0) + (this.village.festivalUntil > now ? 0.5 : 0);
    const species = rollSpecies(zone, { night: isNight(now), rain: isRaining(now), luck, random: this.random });
    const rarity = RARITIES[species.rarity];
    const prompts = makePrompts({ zone, craft, tier: tierOf(p.craft[craft]), count: rarity.prompts, rarity: species.rarity, random: this.random });
    const chars = prompts.reduce((n, q) => n + q.a.length, 0);
    const seconds = craft === 'math' ? PACES[pace].math * prompts.length : PACES[pace].wpm && (chars / 5 / PACES[pace].wpm) * 60;
    const limit = seconds ? Math.round(seconds * 1000 + GRACE) : null;
    player.job = { kind: 'catch', zone, craft, pace, species, prompts, chars, k: 0, flawless: true, at: now, deadline: limit && now + limit };
    this.send(player.conn, { t: 'set', kind: 'catch', craft, prompts, limit, rarity: species.rarity, shape: species.shape, zone });
    this.setAct(player, 'reel', zone);
  },

  land(player) {
    const { species, craft, flawless, pace, prompts } = player.job, p = player.p;
    const [lo, hi] = species.size;
    const c = { s: species.id, size: Math.round((lo + this.random() * (hi - lo)) * 10) / 10, flawless };
    const isNew = !Object.hasOwn(p.journal, species.id);
    const entry = isNew ? (p.journal[species.id] = { n: 0, best: 0 }) : p.journal[species.id];
    entry.n++;
    entry.best = Math.max(entry.best, c.size);
    p.bag.push(c);
    p.counts[craft === 'math' ? 'fish' : 'bugs']++;
    this.stop(player);
    this.earn(player, { sparks: isNew ? 10 : 0, xp: RARITIES[species.rarity].xp, craft });
    this.all({ t: 'caught', id: p.id, c, isNew });
    this.did(player, craft === 'math' ? 'fish' : 'bug');
    if (flawless) this.did(player, 'flawless');
    if (pace !== 'calm') this.did(player, 'paced');
    this.mana(prompts.length, player);
  },

  finishPractice(player) {
    const job = player.job, p = player.p, now = this.now();
    const { craft, seconds, score: k, misses, chars } = job;
    player.job = null;
    const record = p.practice[craft];
    const score = craft === 'math' ? k : Math.round(chars / 5 / (seconds / 60));
    const before = record.rating;
    // An untouched run is someone walking away, not a result.
    const played = k + misses > 0, ranked = job.standard && played;
    const isBest = ranked && score > record.best;
    if (ranked) record.rating = nextRating(before, performanceRating(craft, score));
    if (isBest) record.best = score;
    if (played) {
      record.runs++;
      record.history = [...record.history, { score, at: now, seconds }].slice(-60);
    }
    const sparks = Math.min(10, Math.floor(k / 4));
    if (k) p.counts.practice++;
    this.earn(player, { sparks, xp: k, craft });
    this.send(player.conn, { t: 'practice.result', craft, score, accuracy: k + misses ? k / (k + misses) : 0, rating: { before, after: record.rating }, best: record.best, isBest, ranked, sparks });
    if (k) {
      this.did(player, 'practice');
      this.mana(5, player);
    }
  },

  finishStar() {
    const star = this.star, view = starView(star);
    this.star = null;
    const reward = view.jar >= view.target ? 60 : 25;
    const online = new Map([...this.players.values()].map((q) => [q.key, q]));
    for (const key of star.helpers) {
      const player = online.get(key);
      if (player) {
        player.p.counts.starfalls++;
        this.earn(player, { sparks: reward });
      } else {
        // left before the end: still paid
        const p = loadProfile(this.storage.get('p:' + key), this.uuid());
        p.sparks += reward;
        p.counts.starfalls++;
        this.storage.set('p:' + key, p);
      }
    }
    for (const q of this.players.values()) {
      if (q.job?.kind === 'star') q.job = null;
      this.send(q.conn, { t: 'star.done', jar: view.jar, target: view.target, reward: star.helpers.has(q.key) ? reward : 0 });
    }
  },

  writeSky(player, kind, expr, color) {
    const p = player.p;
    if (this.village.stage < 2) return this.toast(player.conn, 'The Observatory is not built yet.');
    if (kind !== 'y' && kind !== 'r') return;
    try {
      parseExpr(expr, { vars: [kind === 'y' ? 'x' : 't'] });
    } catch (e) {
      return this.toast(player.conn, e.message, 'bad');
    }
    if (p.sparks < 20) return this.toast(player.conn, 'Writing in the sky costs 20 sparks.');
    p.sparks -= 20;
    p.counts.skies++;
    this.dirty(player);
    const curve = { id: p.id, name: p.name, kind, expr, color, until: this.now() + 10 * 60_000 };
    this.village.sky = [...this.village.sky.filter((s) => s.id !== p.id), curve].slice(-6);
    this.touchVillage();
  },

  tickPlay(now) {
    for (const player of this.players.values()) {
      const job = player.job;
      if (!job) continue;
      if (job.kind === 'wait' && now >= job.at) this.bite(player);
      else if (job.kind === 'catch' && job.deadline && now > job.deadline) this.slip(player);
      // half a second for answers still in flight
      else if (job.kind === 'practice' && now >= job.ends + 500) this.finishPractice(player);
    }
    if (this.star?.unsent && now - (this.star.sentAt ?? 0) >= 250) {
      this.star.unsent = false;
      this.star.sentAt = now;
      this.all({ t: 'star', ...starView(this.star) });
    }
    if (this.star && now >= this.star.ends) this.finishStar();
  },
};

const handlers = {
  sky(player, { kind, expr, color }) {
    this.writeSky(player, kind, expr, Number.isInteger(color) && color >= 0 && color < COLORS.length ? color : 0);
  },
  answer(player, { v, miss }) {
    const job = player.job, now = this.now();
    if (!job?.prompts) return;
    const right = answered(job, v);
    if (job.kind === 'catch') {
      if (job.deadline && now > job.deadline) return this.slip(player);
      if (miss === true || !right) job.flawless = false;
      if (!right) return;
      job.k++;
      this.send(player.conn, { t: 'progress', k: job.k });
      if (job.k < job.prompts.length) return;
      if (tooFast(job.craft, job.k, job.chars, now - job.at)) this.slip(player);
      else this.land(player);
    } else if (job.kind === 'practice') {
      if (now > job.ends + 500 || job.k >= job.prompts.length) return;
      if (miss === true || !right) job.misses++;
      // a wrong word is spent; a wrong sum waits for the right one
      const chars = job.chars + job.prompts[job.k].a.length + 1;
      if (job.craft === 'type') job.k++;
      if (!right || tooFast(job.craft, job.score + 1, chars, now - job.at)) return;
      if (job.craft === 'math') job.k++;
      job.score++;
      job.chars = chars;
    } else if (job.kind === 'star') {
      const star = this.star;
      if (!star || now >= star.ends || !right) return;
      const chars = job.chars + job.prompts[job.k].a.length + 1;
      if (tooFast(job.craft, job.k + 1, chars, now - job.at)) return;
      job.chars = chars;
      job.k++;
      star.jar++;
      star.helpers.add(player.key);
      star.unsent = true;
      this.mana(1, player);
    }
  },
  'star.join'(player, { craft }) {
    const now = this.now();
    if (craft !== 'math' && craft !== 'type') return;
    if (!starfallActive(now)) return this.toast(player.conn, 'No stars are falling just now.');
    const index = starfallIndex(now);
    this.star ??= { index, jar: 0, helpers: new Set(), ends: index * STARFALL_EVERY + STARFALL_MS };
    this.stop(player);
    const tier = tierOf(player.p.craft[craft]);
    const prompts = craft === 'math'
      ? makePrompts({ zone: this.random() < 0.5 ? 'pond' : 'tide', craft, tier, count: 60, random: this.random })
      : makePrompts({ list: 'words', craft, tier, count: 60, random: this.random });
    player.job = { kind: 'star', craft, prompts, k: 0, chars: 0, at: now };
    this.send(player.conn, { t: 'set', kind: 'star', craft, prompts, ends: this.star.ends });
    this.send(player.conn, { t: 'star', ...starView(this.star) });
  },
  'practice.start'(player, { craft, seconds, ops, list }) {
    if ((craft !== 'math' && craft !== 'type') || ![15, 30, 60, 120].includes(seconds)) return;
    let prompts;
    if (craft === 'math') {
      const chosen = Array.isArray(ops) ? ['+', '-', '*', '/'].filter((o) => ops.includes(o)) : [];
      if (!chosen.length) return;
      prompts = makePrompts({ ops: chosen, craft, count: seconds * 3, random: this.random });
    } else {
      if (!['words', 'code', 'sentences'].includes(list)) return;
      const count = list === 'words' ? seconds * 5 : list === 'code' ? seconds : Math.ceil(seconds * 0.6) + 3;
      prompts = makePrompts({ list, craft, count, random: this.random });
    }
    this.stop(player);
    const now = this.now(), ends = now + seconds * 1000;
    // Only like-for-like runs move the rating: a minute of all four operations, or of plain words.
    const standard = seconds === 60 && (craft === 'math' ? ['+', '-', '*', '/'].every((o) => ops.includes(o)) : list === 'words');
    player.job = { kind: 'practice', craft, seconds, standard, prompts, at: now, ends, k: 0, score: 0, misses: 0, chars: 0 };
    this.send(player.conn, { t: 'set', kind: 'practice', craft, prompts, seconds, ends });
  },
  'practice.stop'(player) {
    if (player.job?.kind === 'practice') player.job = null;
  },
  daystone(player, { expr }) {
    if (typeof expr !== 'string') return;
    const p = player.p, date = today(this.now()), puzzle = numbersFor(date), wall = this.village.wall;
    if (wall.date !== date) Object.assign(wall, { date, list: [] });
    let error;
    if (expr) {
      const result = expr.length <= 80 ? check(expr, puzzle) : { ok: false, error: 'That is too long for the stone.' };
      if (result.ok) {
        const first = p.daystone?.date !== date;
        p.daystone = { date, expr };
        wall.list = [...wall.list.filter((w) => w.id !== p.id), { id: p.id, name: p.name, expr }].slice(-40);
        this.villageUnsaved = true;
        this.dirty(player);
        if (first) {
          p.counts.daystones++;
          this.earn(player, { sparks: 30 });
          this.did(player, 'daystone');
          this.mana(15, player);
        }
      } else error = result.error;
    }
    const mine = p.daystone?.date === date ? p.daystone.expr : null;
    this.send(player.conn, { t: 'daystone', date, numbers: puzzle.numbers, target: puzzle.target, mine, wall: mine === null ? [] : wall.list.map((w) => ({ name: w.name, expr: w.expr })), ...(error && { error }) });
  },
};

export const play = { methods, handlers };
