// The only authority on the game. Runs in the Durable Object, and in the browser for the solo island.
import { SPAWN, walkable, zoneAt } from './map.js';
import { today } from './clock.js';
import { item, TITLES, EMOTES, PACES, PROJECTS, FESTIVAL_MS, project, levelOf } from './items.js';
import { speciesById, valueOf } from './species.js';
import { FREE, isObj, cleanName, cleanChat, cleanLook, loadProfile, loadVillage, dailyCard } from './world-profile.js';
import { play } from './world-play.js';
import { chess } from './world-chess.js';

const SPEED = 9;
const EMPTY_HANDS = new Set(['wait', 'catch']);
const copy = (v) => structuredClone(v);

export class World {
  constructor({ storage, now, random, send, solo = false, uuid, hash, adminHash = null }) {
    Object.assign(this, { storage, now, random, send, solo, uuid, hash, adminHash });
    this.conns = new Map();   // connId -> {player, tokens, at}
    this.players = new Map(); // connId -> player, only after hello
    this.village = loadVillage(storage.get('village'));
    this.villageUnsaved = false;
    this.villageUnsent = false;
    this.villageSentAt = 0;
    this.changed = new Set();
    this.movedTables = new Set(); // indexes to send on the next settle
    this.star = null;
    this.tables = [0, 1, 2].map(() => this.freshTable());
  }

  connect(conn) {
    this.conns.set(conn, { tokens: 80, at: this.now() });
  }

  // false asks the host to close the connection
  message(conn, msg) {
    const c = this.conns.get(conn);
    if (!c) return true;
    const now = this.now();
    c.tokens = Math.min(80, c.tokens + Math.max(0, now - c.at) * 0.02);
    c.at = now;
    if (c.tokens < 1) {
      this.toast(conn, 'That was too much, too fast. Come back in a moment.', 'bad');
      return false;
    }
    c.tokens--;
    if (!isObj(msg) || typeof msg.t !== 'string') return true;
    if (msg.t === 'ping') this.send(conn, { t: 'pong', now });
    else if (msg.t === 'hello') {
      if (!this.players.has(conn) && this.hello(conn, msg) === false) return false;
    } else {
      const player = this.players.get(conn);
      if (player && Object.hasOwn(HANDLERS, msg.t)) HANDLERS[msg.t].call(this, player, msg);
    }
    this.settle();
    return true;
  }

  disconnect(conn) {
    this.conns.delete(conn);
    const player = this.players.get(conn);
    if (player) this.remove(player);
    this.settle();
  }

  tick() {
    const now = this.now(), date = today(now);
    for (const player of this.players.values()) if (player.p.daily.date !== date) this.refreshDaily(player);
    this.tickPlay(now);
    this.tickChess(now);
    const sky = this.village.sky.filter((s) => s.until > now);
    if (sky.length !== this.village.sky.length) {
      this.village.sky = sky;
      this.touchVillage();
    }
    if (this.village.festivalUntil && this.village.festivalUntil <= now) {
      this.village.festivalUntil = 0;
      this.touchVillage();
    }
    const moved = [...this.players.values()].filter((q) => q.moved);
    if (moved.length) {
      for (const to of this.players.values()) {
        const m = moved.filter((q) => q !== to).map((q) => [q.p.id, q.x, q.z, q.r]);
        if (m.length) this.send(to.conn, { t: 'moves', m });
      }
      for (const q of moved) q.moved = false;
    }
    this.settle();
  }

  flush() {
    for (const player of this.players.values()) this.save(player);
    if (this.villageUnsaved) {
      this.storage.set('village', copy(this.village));
      this.villageUnsaved = false;
    }
  }

  // ---- plumbing ----
  save(player) {
    // Someone who only looked in leaves nothing behind, so opening windows in a loop cannot fill the disk.
    const p = player.p;
    if (!player.unsaved || !(player.stored || p.xp || p.sparks || p.bag.length || p.owned.length > FREE.length)) return;
    player.stored = true;
    this.storage.set('p:' + player.key, copy(p));
    player.unsaved = false;
  }
  dirty(player) {
    player.unsaved = true;
    this.changed.add(player);
  }
  all(obj, except) {
    for (const q of this.players.values()) if (q !== except) this.send(q.conn, obj);
  }
  toast(conn, text, kind = 'info') {
    this.send(conn, { t: 'toast', text, kind });
  }
  view(q) {
    return { id: q.p.id, name: q.p.name, look: { ...q.p.look }, title: q.p.title, level: levelOf(q.p.xp), x: q.x, z: q.z, r: q.r, act: q.act };
  }
  need() {
    const need = project(this.village.stage).need;
    return this.solo ? Math.ceil(need / 5) : need;
  }
  tableViews() {
    return this.tables.map((t, i) => this.tableView(t, i));
  }
  // Without the tables: they are sent one at a time, as they change.
  villageView() {
    const { stage, have, thanks, festivalUntil, sky } = this.village;
    return copy({ stage, have, need: this.need(), thanks, festivalUntil, online: this.players.size, sky });
  }
  touchVillage() {
    this.villageUnsaved = this.villageUnsent = true;
  }
  touchTable(i) {
    this.movedTables.add(i);
  }
  // Send what changed: profiles and chess tables at once, the village at most twice a second.
  settle() {
    for (const player of this.changed) {
      if (this.players.get(player.conn) !== player) continue;
      const p = player.p;
      for (const title of TITLES) {
        if (!p.titles.includes(title.id) && title.test(p)) {
          p.titles.push(title.id);
          this.toast(player.conn, 'New title: ' + title.name, 'good');
        }
      }
      const level = levelOf(p.xp);
      if (level !== player.level) {
        player.level = level;
        this.all({ t: 'view', p: this.view(player) });
      }
      this.send(player.conn, { t: 'me', me: copy(p) });
      // a new wizard is written down with their first progress, so a restart cannot forget them
      if (!player.stored) this.save(player);
    }
    this.changed.clear();
    for (const i of this.movedTables) this.all({ t: 'table', table: this.tableView(this.tables[i], i) });
    this.movedTables.clear();
    if (this.villageUnsent && this.now() - this.villageSentAt >= 500) {
      this.villageUnsent = false;
      this.villageSentAt = this.now();
      this.all({ t: 'village', village: this.villageView() });
    }
  }

  changedPublic(player) {
    this.dirty(player);
    this.all({ t: 'view', p: this.view(player) });
  }

  // ---- arriving and leaving ----
  hello(conn, msg) {
    const known = typeof msg.token === 'string' && msg.token.length <= 100 ? msg.token : null;
    let token = known, key = known && this.hash(known);
    const old = key && [...this.players.values()].find((q) => q.key === key);
    const raw = old ? old.p : key ? this.storage.get('p:' + key) : undefined;
    let p;
    if (key && this.village.bans.includes(key)) {
      this.toast(conn, 'You are not welcome on this island.', 'bad');
      this.send(conn, { t: 'kicked' });
      return false;
    }
    if (raw) {
      if (old) this.kick(old, 'You arrived from somewhere else, so this window has gone quiet.');
      p = loadProfile(raw, this.uuid());
      const name = cleanName(msg.name);
      if (name !== 'Wanderer') p.name = name;
      p.look = cleanLook(msg.look, p.owned, p.look);
    } else {
      token = this.uuid();
      key = this.hash(token);
      p = loadProfile({ name: msg.name }, this.uuid());
      p.look = cleanLook(msg.look, p.owned);
    }
    p.name = this.spareName(p.name);
    const player = {
      conn, key, p, x: SPAWN.x, z: SPAWN.z, r: 0, act: null, job: null, puzzle: null,
      budget: 4, movedAt: this.now(), moved: false, chats: [], level: levelOf(p.xp),
      admin: !!this.adminHash && key === this.adminHash, stored: !!raw && !old || !!old?.stored, unsaved: false, last: {},
    };
    this.players.set(conn, player);
    if (p.daily.date !== today(this.now())) p.daily = dailyCard(today(this.now()));
    // Coming and going writes nothing unless something changed: rows written are the scarcest thing on the free plan.
    player.unsaved = JSON.stringify(p) !== JSON.stringify(raw);
    this.save(player);
    this.send(conn, { t: 'welcome', id: p.id, token, now: this.now(), solo: this.solo, me: copy(p), players: [...this.players.values()].map((q) => this.view(q)), village: { ...this.villageView(), tables: this.tableViews() } });
    this.all({ t: 'join', p: this.view(player) }, player);
    this.villageUnsent = true;
  }

  remove(player) {
    this.stop(player);
    this.leaveTables(player);
    this.settle();
    this.save(player);
    this.players.delete(player.conn);
    this.all({ t: 'leave', id: player.p.id });
    this.villageUnsent = true;
  }
  kick(player, why) {
    this.toast(player.conn, why, 'bad');
    this.send(player.conn, { t: 'kicked' });
    this.remove(player);
  }

  // Two people with one name would make /kick, /mute and thanks ambiguous.
  spareName(name, player) {
    const taken = new Set([...this.players.values()].filter((q) => q !== player).map((q) => q.p.name.toLowerCase()));
    let n = 1, free = name;
    while (taken.has(free.toLowerCase())) free = name.slice(0, 13) + ' ' + ++n;
    return free;
  }
  tooSoon(player, kind, gap) {
    const now = this.now();
    if (now - (player.last[kind] ?? -Infinity) < gap) return true;
    player.last[kind] = now;
    return false;
  }

  // ---- shared rewards ----
  setAct(player, act, zone = null) {
    if (player.act === act) return;
    player.act = act;
    this.all({ t: 'act', id: player.p.id, act, zone });
  }
  earn(player, { sparks = 0, xp = 0, craft }) {
    const p = player.p;
    p.sparks += sparks;
    p.xp += xp;
    if (craft) p.craft[craft] += xp;
    this.dirty(player);
  }
  mana(n, player) {
    const v = this.village;
    if (n <= 0) return;
    v.have += n;
    v.thanks = [player.p.name, ...v.thanks.filter((name) => name !== player.p.name)].slice(0, 12);
    if (v.have >= this.need()) {
      const filled = project(v.stage);
      if (v.stage >= PROJECTS.length - 1) v.festivalUntil = this.now() + FESTIVAL_MS;
      else v.stage++;
      v.have = 0;
      this.all({ t: 'toast', text: filled.done, kind: 'good' });
      this.flush(); // too big a moment to lose to a restart
    }
    this.touchVillage();
  }
  refreshDaily(player) {
    player.p.daily = dailyCard(today(this.now()));
    this.dirty(player);
  }
  // Count something towards the daily card.
  did(player, kind, n = 1) {
    const p = player.p;
    if (p.daily.date !== today(this.now())) this.refreshDaily(player);
    for (const task of p.daily.tasks) {
      if (task.id !== kind || task.done) continue;
      task.have = Math.min(task.need, task.have + n);
      this.dirty(player);
      if (task.have < task.need) continue;
      task.done = true;
      p.sparks += 40;
      this.toast(player.conn, 'Daily task done: ' + task.text + '. 40 sparks.', 'good');
    }
    if (!p.daily.stamped && p.daily.tasks.length && p.daily.tasks.every((t) => t.done)) {
      p.daily.stamped = true;
      p.stamps++;
      for (const [slot, id] of [['familiar', 'star'], ['hat', 'halo']]) {
        if (p.stamps >= item(slot, id).stamps && !p.owned.includes(slot + ':' + id)) p.owned.push(slot + ':' + id);
      }
      this.toast(player.conn, 'Card complete. That is stamp number ' + p.stamps + '.', 'good');
      this.dirty(player);
    }
  }

  command(player, text) {
    const m = /^\/(kick|ban) (.+)$/.exec(text);
    if (!m) return false;
    const target = [...this.players.values()].find((q) => q !== player && q.p.name.toLowerCase() === m[2].toLowerCase());
    if (!target) this.toast(player.conn, 'Nobody by that name is here.');
    else {
      if (m[1] === 'ban') {
        this.village.bans.push(target.key);
        this.villageUnsaved = true;
      }
      this.kick(target, m[1] === 'ban' ? 'You have been banned.' : 'You have been asked to leave.');
      this.toast(player.conn, 'Done.');
    }
    return true;
  }
}

const index = (i, length) => Number.isInteger(i) && i >= 0 && i < length;

// Every message that needs a player. Fields are checked before use.
const HANDLERS = {
  move(player, { x, z, r }) {
    if (![x, z, r].every(Number.isFinite)) return;
    const now = this.now();
    player.budget = Math.min(SPEED + 2.5, player.budget + (SPEED * Math.max(0, now - player.movedAt)) / 1000);
    player.movedAt = now;
    const far = Math.hypot(x - player.x, z - player.z);
    if (far > player.budget + 0.5 || !walkable(x, z, this.village.stage)) {
      this.send(player.conn, { t: 'moves', m: [[player.p.id, player.x, player.z, player.r]] });
      return;
    }
    player.budget = Math.max(0, player.budget - far);
    Object.assign(player, { x, z, r, moved: true });
    const job = player.job;
    if (job && EMPTY_HANDS.has(job.kind) && zoneAt(x, z, this.village.stage)?.id !== job.zone) {
      if (job.kind === 'catch') this.slip(player);
      else this.stop(player);
    }
    this.strayed(player);
    if (player.act === 'sit') this.setAct(player, null);
  },
  chat(player, { text }) {
    const clean = cleanChat(text);
    if (!clean || (player.admin && this.command(player, clean))) return;
    const now = this.now();
    player.chats = player.chats.filter((at) => now - at < 8000);
    if (player.chats.length >= 5) return this.toast(player.conn, 'Slow down a little.');
    player.chats.push(now);
    this.all({ t: 'chat', id: player.p.id, text: clean });
  },
  emote(player, { e }) {
    if (!EMOTES.includes(e) || this.tooSoon(player, 'emote', 400)) return;
    this.all({ t: 'emote', id: player.p.id, e });
    if (e === 'sit' && !player.job) this.setAct(player, 'sit');
  },
  note(player, { n }) {
    if (!index(n, 15) || this.tooSoon(player, 'note', 50)) return;
    this.all({ t: 'note', id: player.p.id, n });
    this.did(player, 'note');
  },
  look(player, { look }) {
    player.p.look = cleanLook(look, player.p.owned, player.p.look);
    this.changedPublic(player);
  },
  name(player, { name }) {
    player.p.name = this.spareName(cleanName(name), player);
    this.changedPublic(player);
    this.villageUnsent = true;
    this.tables.forEach((t, i) => { if (t.seats.includes(player)) this.touchTable(i); });
  },
  title(player, { id }) {
    if (!player.p.titles.includes(id)) return;
    player.p.title = id;
    this.changedPublic(player);
  },
  gear(player, { slot, id }) {
    const p = player.p;
    if (!['rod', 'net', 'bag'].includes(slot) || typeof id !== 'string' || !p.owned.includes(slot + ':' + id)) return;
    if (slot === 'bag' && item(slot, id).room < p.bag.length) return this.toast(player.conn, 'Not everything would fit in that one.');
    p.gear[slot] = id;
    this.dirty(player);
  },
  sell(player, { i, all }) {
    const bag = player.p.bag;
    const sold = all === true ? bag.splice(0) : index(i, bag.length) ? bag.splice(i, 1) : [];
    if (!sold.length) return;
    this.earn(player, { sparks: sold.reduce((sum, c) => sum + valueOf(c), 0) });
    this.did(player, 'sell', sold.length);
  },
  buy(player, { slot, id }) {
    const p = player.p, goods = item(slot, id);
    if (!goods || goods.stamps || p.owned.includes(slot + ':' + id)) return;
    if (p.sparks < goods.price) return this.toast(player.conn, 'You cannot afford that yet.');
    p.sparks -= goods.price;
    p.owned.push(slot + ':' + id);
    if (slot === 'rod' || slot === 'net' || slot === 'bag') HANDLERS.gear.call(this, player, { slot, id });
    this.toast(player.conn, goods.name + ' is yours.', 'good');
    this.dirty(player);
  },
  give(player, { to, i }) {
    const other = [...this.players.values()].find((q) => q.p.id === to);
    if (!other || other === player || !index(i, player.p.bag.length)) return;
    if (other.p.bag.length >= item('bag', other.p.gear.bag).room) return this.toast(player.conn, 'Their bag is full.');
    const [gift] = player.p.bag.splice(i, 1);
    other.p.bag.push(gift);
    player.p.counts.gifts++;
    const what = speciesById[gift.s].name;
    this.toast(other.conn, player.p.name + ' gave you: ' + what + '.', 'good');
    this.toast(player.conn, 'You gave ' + other.p.name + ': ' + what + '.', 'good');
    // No mana for this: two people could pass one fish back and forth and finish every project.
    this.dirty(player);
    this.dirty(other);
  },
  donate(player, { n }) {
    const p = player.p;
    if (!Number.isInteger(n) || n < 2 || n > p.sparks) return;
    const spend = Math.min(n - (n % 2), 2 * (this.need() - this.village.have));
    if (spend <= 0) return;
    p.sparks -= spend;
    this.dirty(player);
    this.did(player, 'donate', spend);
    this.mana(spend / 2, player);
  },
  cast(player, { pace }) {
    const zone = zoneAt(player.x, player.z, this.village.stage);
    if (!zone || typeof pace !== 'string' || !Object.hasOwn(PACES, pace) || EMPTY_HANDS.has(player.job?.kind)) return;
    if (player.p.bag.length >= item('bag', player.p.gear.bag).room) return this.toast(player.conn, 'Your bag is full. Sell or give something first.');
    player.job = { kind: 'wait', zone: zone.id, pace, at: this.now() + 1500 + this.random() * 3500 };
    this.send(player.conn, { t: 'waiting', zone: zone.id });
    this.setAct(player, 'cast', zone.id);
  },
  cancel(player) {
    this.stop(player);
  },
  ...play.handlers,
  ...chess.handlers,
};

Object.assign(World.prototype, play.methods, chess.methods);
