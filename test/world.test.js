import test from 'node:test';
import assert from 'node:assert';
import { World } from '../shared/world.js';
import { rng, pick } from '../shared/rng.js';
import { STARFALL_EVERY } from '../shared/clock.js';
import { walkable } from '../shared/map.js';
import { parse, mateMoves, botMove, findMove, play } from '../shared/chess.js';
import { PUZZLES } from '../shared/puzzles.js';
import { solve, numbersFor } from '../shared/numbers.js';

const NOON = Date.UTC(2026, 11, 30, 12, 5);
const POND = [-14.5, 5];
const MEADOW = [25, -20];

function island({ storage = new Map(), solo = false, seed = 'island', adminHash = null } = {}) {
  const clock = { now: NOON };
  const sent = [];
  let ids = 0;
  const world = new World({
    storage: { get: (k) => structuredClone(storage.get(k)), set: (k, v) => storage.set(k, structuredClone(v)) },
    now: () => clock.now, random: rng(seed), solo, adminHash,
    uuid: () => seed + '-' + ++ids, hash: (s) => 'h:' + s,
    send: (conn, obj) => sent.push({ conn, ...structuredClone(obj) }),
  });
  const pass = (ms) => { clock.now += ms; world.tick(); };
  const last = (conn, t) => sent.findLast((m) => m.conn === conn && m.t === t);
  function join(conn, { name = 'Player ' + conn, token = null, at, look } = {}) {
    world.connect(conn);
    world.message(conn, { t: 'hello', token, name, look });
    const player = world.players.get(conn);
    if (player && at) [player.x, player.z] = at;
    return { player, p: player?.p, welcome: last(conn, 'welcome'), say: (obj) => world.message(conn, obj), last: (t) => last(conn, t) };
  }
  return { world, clock, sent, pass, join, storage, last };
}

// Cast, wait for the bite and answer everything at a human speed.
function fish(env, who, { pace = 'calm', each = 1500 } = {}) {
  who.say({ t: 'cast', pace });
  env.pass(5100);
  const set = who.last('set');
  assert.ok(set, 'nothing bit');
  for (const q of set.prompts) {
    env.clock.now += q.a.length > 6 ? q.a.length * 120 : each;
    who.say({ t: 'answer', v: q.a });
  }
  return set;
}

test('a catch with sums and one with typing', () => {
  const env = island();
  const a = env.join(1, { at: POND }), b = env.join(2, { at: MEADOW });
  const set = fish(env, a);
  assert.strictEqual(set.craft, 'math');
  assert.strictEqual(set.limit, null);
  assert.strictEqual(a.player.p.bag.length, 1);
  assert.ok(a.player.p.bag[0].flawless);
  assert.strictEqual(a.player.p.counts.fish, 1);
  assert.ok(a.player.p.sparks >= 10, 'first catch bonus');
  assert.ok(env.last(2, 'caught').isNew, 'everyone hears about it');
  assert.strictEqual(env.world.village.have, set.prompts.length);
  assert.strictEqual(fish(env, b).craft, 'type');
  assert.strictEqual(b.player.p.counts.bugs, 1);
  assert.strictEqual(a.player.act, null);
});

test('wrong answers wait, the clock and inhuman speed let it go', () => {
  const env = island();
  const a = env.join(1, { at: POND });
  a.say({ t: 'cast', pace: 'wild' });
  env.pass(5100);
  let set = a.last('set');
  a.say({ t: 'answer', v: 'no' });
  assert.strictEqual(a.player.job.k, 0);
  assert.strictEqual(a.player.job.flawless, false);
  env.pass(set.limit + 100);
  assert.ok(a.last('slipped'));
  assert.strictEqual(a.p.bag.length, 0);
  env.sent.length = 0;
  set = fish(env, a, { each: 20 });
  assert.ok(a.last('slipped'));
  assert.strictEqual(a.p.bag.length, 0);
});

test('pace brings luck, and a full bag refuses', () => {
  const rare = (pace) => {
    const env = island({ seed: 'luck' });
    const a = env.join(1, { at: POND });
    let n = 0;
    for (let i = 0; i < 400; i++) {
      env.clock.now = NOON;
      a.say({ t: 'cast', pace });
      env.pass(5100);
      if (a.player.job.species.rarity !== 'common') n++;
      a.say({ t: 'cancel' });
    }
    return n;
  };
  assert.ok(rare('wild') > rare('calm'));
  const env = island();
  const a = env.join(1, { at: POND });
  a.p.bag = Array(20).fill({ s: 'dace', size: 12, flawless: false });
  a.say({ t: 'cast', pace: 'calm' });
  assert.strictEqual(a.player.job, null);
});

test('selling, buying, wearing and giving', () => {
  const env = island();
  const a = env.join(1), b = env.join(2);
  a.p.bag = [{ s: 'dace', size: 12, flawless: false }, { s: 'gaussfish', size: 50.2, flawless: true }, { s: 'newt', size: 9, flawless: false }];
  a.say({ t: 'give', to: b.p.id, i: 2 });
  assert.strictEqual(b.p.bag[0].s, 'newt');
  assert.strictEqual(a.p.counts.gifts, 1);
  a.say({ t: 'sell', all: true });
  assert.strictEqual(a.p.bag.length, 0);
  assert.ok(a.p.sparks > 200);
  const before = a.p.sparks;
  a.say({ t: 'buy', slot: 'rod', id: 'rod1' });
  assert.strictEqual(a.p.gear.rod, 'rod1');
  assert.strictEqual(a.p.sparks, before - 150);
  a.say({ t: 'buy', slot: 'hat', id: 'queen' });
  a.say({ t: 'buy', slot: 'hat', id: 'halo' });
  a.say({ t: 'look', look: { hat: 'queen', familiar: 'owl', robeColor: 3, skin: 99 } });
  assert.deepStrictEqual([a.p.look.hat, a.p.look.familiar, a.p.look.robeColor, a.p.look.skin], ['wizard', 'none', 3, 1]);
  assert.strictEqual(env.last(2, 'view').p.look.robeColor, 3);
});

test('tokens resume, a second window takes over, tampered saves are repaired', () => {
  const env = island();
  const a = env.join(1, { name: 'Ada' });
  const { token, id } = a.welcome;
  a.p.sparks = 77;
  const again = env.join(2, { token, name: '' });
  assert.ok(env.last(1, 'kicked'));
  assert.strictEqual(env.world.players.size, 1);
  assert.deepStrictEqual([again.p.id, again.p.sparks, again.p.name], [id, 77, 'Ada']);
  env.world.disconnect(2);
  env.world.flush();
  assert.ok([...env.storage.keys()].includes('p:h:' + token) && !env.storage.has('p:' + token), 'only the hash is a key');

  const restarted = island({ storage: env.storage, seed: 'later' });
  assert.strictEqual(restarted.join(1, { token }).p.sparks, 77);
  env.storage.set('p:h:' + token, { sparks: -5, xp: 'lots', bag: [{ s: '__proto__' }, null, 3], owned: 'all', gear: { bag: 'bag2' }, journal: 7, practice: null, daily: { tasks: 'x' }, name: { toString: 1 } });
  const bent = island({ storage: env.storage, seed: 'bent' }).join(1, { token }).p;
  assert.deepStrictEqual([bent.sparks, bent.xp, bent.bag.length, bent.gear.bag, bent.daily.tasks.length], [0, 0, 0, 'bag0', 3]);
  assert.notStrictEqual(env.join(3, { token: 'made-up' }).welcome.token, 'made-up');
});

test('two people play chess and both are paid the same', () => {
  const env = island();
  const a = env.join(1), b = env.join(2);
  a.say({ t: 'table.sit', i: 0, side: 0 });
  b.say({ t: 'table.sit', i: 0, side: 1 });
  const table = () => env.world.tables[0];
  assert.strictEqual(table().status, 'playing');
  const move = (who, from, to) => who.say({ t: 'table.move', i: 0, from, to });
  move(b, 1, 18);
  assert.strictEqual(table().moves.length, 0, 'not your turn');
  const random = rng('game');
  for (let ply = 0; ply < 10; ply++) {
    const m = botMove(table().pos, 1, random);
    move(ply % 2 ? b : a, m.from, m.to);
  }
  assert.strictEqual(table().moves.length, 10);
  b.say({ t: 'table.resign', i: 0 });
  assert.strictEqual(table().status, 'over');
  assert.deepStrictEqual([a.p.counts.games, b.p.counts.games, a.p.craft.chess, b.p.craft.chess], [1, 1, 20, 20]);
  assert.strictEqual(a.p.sparks, b.p.sparks);
  a.say({ t: 'table.sit', i: 0, side: 0 });
  assert.deepStrictEqual([table().status, table().moves.length], ['playing', 0]);
  env.pass(5 * 60_000 + 100);
  assert.strictEqual(table().seats[0], null, 'an idle player gives up the chair');
});

test('the Owl replies after a moment and packs up when you leave', () => {
  const env = island();
  const a = env.join(1);
  a.say({ t: 'table.owl', i: 1, side: 1, level: 1 });
  env.pass(100);
  assert.strictEqual(env.world.tables[1].moves.length, 0);
  env.pass(1600);
  assert.strictEqual(env.world.tables[1].moves.length, 1);
  assert.strictEqual(a.last('table').table.seats[0].name, 'The Owl');
  env.world.disconnect(1);
  assert.deepStrictEqual(env.world.tables[1].seats, [null, null]);
});

test('a puzzle, wrong then right', () => {
  const env = island();
  const a = env.join(1);
  a.p.puzzleAt = PUZZLES.findIndex(([, n]) => n === 2);
  a.say({ t: 'puzzle.get' });
  let pos = parse(a.last('puzzle').fen);
  a.say({ t: 'puzzle.move', from: 0, to: 0 });
  assert.strictEqual(a.last('puzzle.reply').ok, false);
  for (let left = 2; left; left--) {
    const m = mateMoves(pos, left)[0];
    a.say({ t: 'puzzle.move', from: m.from, to: m.to, promo: m.promo });
    const r = a.last('puzzle.reply');
    assert.ok(r.ok);
    if (r.done) break;
    assert.ok(findMove(play(pos, m), r.reply[0], r.reply[1]));
    pos = parse(r.fen);
  }
  assert.deepStrictEqual([a.p.sparks, a.p.counts.puzzles], [12, 1]);
});

test('the Day Stone shows the wall only to those who solved it', () => {
  const env = island();
  const a = env.join(1), b = env.join(2);
  a.say({ t: 'daystone', expr: '1+1' });
  assert.ok(a.last('daystone').error);
  const answer = solve(numbersFor('2026-12-30'));
  a.say({ t: 'daystone', expr: answer });
  a.say({ t: 'daystone', expr: answer });
  assert.strictEqual(a.p.counts.daystones, 1);
  assert.strictEqual(a.last('daystone').wall.length, 1);
  b.say({ t: 'daystone', expr: '' });
  assert.deepStrictEqual(b.last('daystone').wall, []);
});

test('two people fill the starfall jar and are paid alike', () => {
  const env = island();
  const a = env.join(1), b = env.join(2), c = env.join(3);
  env.clock.now = Math.ceil(NOON / STARFALL_EVERY) * STARFALL_EVERY;
  a.say({ t: 'star.join', craft: 'math' });
  b.say({ t: 'star.join', craft: 'type' });
  for (const [who, n] of [[a, 20], [b, 4]]) {
    for (let k = 0; k < n; k++) {
      env.clock.now += 700;
      who.say({ t: 'answer', v: who.last('set').prompts[k].a });
    }
  }
  env.pass(90_000);
  assert.deepStrictEqual([a.last('star.done').reward, b.last('star.done').reward, c.last('star.done').reward], [60, 60, 0]);
  assert.deepStrictEqual([a.p.counts.starfalls, b.p.counts.starfalls, c.p.sparks], [1, 1, 0]);
});

test('the village finishes projects, then festivals, and solo needs less', () => {
  const env = island();
  const a = env.join(1);
  a.p.sparks = 100_000;
  a.say({ t: 'sky', kind: 'y', expr: 'sin(x)', color: 1 });
  assert.strictEqual(env.world.village.sky.length, 0, 'no observatory yet');
  a.say({ t: 'donate', n: 800 });
  assert.strictEqual(env.world.village.stage, 1);
  a.say({ t: 'donate', n: 3000 });
  a.say({ t: 'sky', kind: 'y', expr: 'sin(x)', color: 1 });
  a.say({ t: 'sky', kind: 'r', expr: 'alert(1)', color: 1 });
  assert.strictEqual(env.world.village.sky.length, 1);
  a.say({ t: 'donate', n: 8000 });
  a.say({ t: 'donate', n: 5000 });
  assert.strictEqual(env.world.village.stage, 3);
  assert.ok(env.world.village.festivalUntil > env.clock.now);
  env.pass(21 * 60_000);
  assert.strictEqual(env.world.village.festivalUntil, 0);
  assert.strictEqual(env.world.village.sky.length, 0);
  env.world.flush();
  assert.strictEqual(env.storage.get('village').stage, 3);
  assert.strictEqual(island({ solo: true }).join(1).welcome.village.need, 80);
});

test('the daily card pays per task and stamps once', () => {
  const env = island();
  const a = env.join(1);
  a.p.stamps = 6;
  a.p.daily.tasks = [0, 1, 2].map(() => ({ id: 'note', text: 'Play', have: 0, need: 2, done: false }));
  for (let i = 0; i < 4; i++) { env.clock.now += 100; a.say({ t: 'note', n: 3 }); }
  assert.deepStrictEqual([a.p.sparks, a.p.stamps, a.p.daily.stamped], [120, 7, true]);
  assert.ok(a.p.owned.includes('familiar:star'));
  env.pass(24 * 3600_000);
  assert.deepStrictEqual([a.p.daily.date, a.p.daily.tasks.length, a.p.stamps], ['2026-12-31', 3, 7]);
});

test('practice scores sums and words', () => {
  const env = island();
  const a = env.join(1);
  const run = (craft, seconds, n, wrongFirst, ops = ['+', '-', '*', '/']) => {
    a.say({ t: 'practice.start', craft, seconds, ops, list: 'words' });
    const { prompts, ends } = a.last('set');
    if (wrongFirst) a.say({ t: 'answer', v: 'zzz' });
    for (let k = wrongFirst && craft === 'type' ? 1 : 0; k < n; k++) {
      env.clock.now += 800;
      a.say({ t: 'answer', v: prompts[k].a });
    }
    env.pass(ends + 600 - env.clock.now);
    return { ...a.last('practice.result'), prompts };
  };
  const math = run('math', 60, 30, true);
  assert.deepStrictEqual([math.score, math.best, math.isBest, math.rating.after], [30, 30, true, 1000]);
  assert.strictEqual(math.accuracy, 30 / 31);
  const type = run('type', 60, 30, true);
  assert.strictEqual(type.score, Math.round(type.prompts.slice(1, 30).reduce((n, q) => n + q.a.length + 1, 0) / 5));
  const short = run('math', 15, 10);
  assert.deepStrictEqual([short.best, short.isBest, a.p.practice.math.runs, a.p.practice.math.history.length], [30, false, 2, 2]);
  const easy = run('math', 60, 40, false, ['+']);
  assert.deepStrictEqual([easy.ranked, easy.rating.after, a.p.practice.math.runs], [false, 1000, 3], 'only additions is not a rated run');
  const away = run('math', 60, 0);
  assert.deepStrictEqual([away.rating.after, a.p.practice.math.runs], [1000, 3], 'walking away is not a result');
});

test('only people who did something are remembered', () => {
  const env = island();
  const a = env.join(1), b = env.join(2, { at: POND });
  fish(env, b);
  env.world.disconnect(1);
  env.world.disconnect(2);
  env.world.flush();
  assert.deepStrictEqual([...env.storage.keys()].filter((k) => k.startsWith('p:')), ['p:h:' + b.welcome.token]);
  assert.strictEqual(env.join(3, { token: a.welcome.token }).p.xp, 0);
  assert.strictEqual(env.join(4, { token: b.welcome.token }).p.counts.fish, 1);
});

test('walking is checked and only others are told', () => {
  const env = island();
  const a = env.join(1), b = env.join(2);
  env.clock.now += 1000;
  a.say({ t: 'move', x: 2, z: 8, r: 1 });
  env.pass(100);
  assert.deepStrictEqual(env.last(2, 'moves').m, [[a.p.id, 2, 8, 1]]);
  assert.strictEqual(env.last(1, 'moves'), undefined);
  for (const [x, z] of [[30, 30], [0, 0], [NaN, 1], ['3', 8]]) a.say({ t: 'move', x, z, r: 0 });
  assert.deepStrictEqual([a.player.x, a.player.z], [2, 8]);
  assert.deepStrictEqual(env.last(1, 'moves').m, [[a.p.id, 2, 8, 1]], 'told where they really are');
  // many small fast steps cannot beat the speed allowance
  for (let i = 0; i < 100; i++) {
    env.clock.now += 10;
    const x = a.player.x + 1;
    if (walkable(x, 8, 0)) a.say({ t: 'move', x, z: 8, r: 0 });
  }
  assert.ok(a.player.x - 2 < 22, 'moved ' + (a.player.x - 2));
  assert.strictEqual(b.player.x, 0);
});

test('chat is cleaned, limited and filtered; admin words are quiet', () => {
  const env = island({ adminHash: 'h:island-1' });
  const boss = env.join(1, { name: 'Boss' }), pest = env.join(2, { name: 'Pest' });
  const [bidi, bell] = [String.fromCharCode(0x202e), String.fromCharCode(7)];
  boss.say({ t: 'chat', text: '  hello' + bidi + ' \n  there' + bell + ' ' });
  assert.strictEqual(pest.last('chat').text, 'hello there');
  boss.say({ t: 'chat', text: 'n1gg3r! Scunthorpe snigger ' + 'x'.repeat(300) });
  assert.match(pest.last('chat').text, /^[*]{6}! Scunthorpe snigger x+$/);
  assert.strictEqual(pest.last('chat').text.length, 140);
  for (let i = 0; i < 9; i++) pest.say({ t: 'chat', text: 'spam ' + i });
  assert.strictEqual(env.sent.filter((m) => m.conn === 1 && m.t === 'chat' && m.text.startsWith('spam')).length, 5);
  for (const bad of ['x', 'retard', '<b>', 'a'.repeat(17), 5]) {
    assert.strictEqual(env.join(9, { name: bad }).p.name, 'Wanderer', String(bad));
    env.world.disconnect(9);
  }
  env.clock.now += 9000;
  pest.say({ t: 'chat', text: '/ban Boss' });
  assert.ok(env.world.players.has(1));
  const { token } = pest.welcome;
  boss.say({ t: 'chat', text: '/ban pest' });
  assert.ok(!env.world.players.has(2));
  assert.strictEqual(env.join(3, { token }).player, undefined);
});

test('things that change hands are saved for whoever holds them', () => {
  const env = island();
  const a = env.join(1, { at: POND }), b = env.join(2);
  fish(env, a);
  const mana = env.world.village.have;
  a.say({ t: 'give', to: b.p.id, i: 0 });
  assert.strictEqual(env.world.village.have, mana, 'passing a fish about builds nothing');
  env.world.disconnect(2);
  assert.strictEqual(env.join(2, { token: b.welcome.token }).p.bag.length, 1, 'a newcomer keeps a present');
  // spending everything must be written down too, or the sparks come back
  const c = env.join(3);
  c.p.daily.tasks = [];
  c.p.sparks = 40;
  c.player.unsaved = true;
  env.world.disconnect(3);
  const again = env.join(3, { token: c.welcome.token });
  again.say({ t: 'donate', n: 40 });
  env.world.disconnect(3);
  assert.strictEqual(env.join(3, { token: c.welcome.token }).p.sparks, 0);
});

test('coming and going writes nothing', () => {
  const env = island();
  const a = env.join(1, { at: POND });
  fish(env, a);
  env.world.disconnect(1);
  env.world.flush();
  let writes = 0;
  const { set } = env.world.storage;
  env.world.storage.set = (k, v) => { writes++; set(k, v); };
  for (let i = 0; i < 50; i++) {
    env.join(1, { token: a.welcome.token });
    env.pass(1000);
    env.world.disconnect(1);
    env.world.flush();
  }
  assert.strictEqual(writes, 0);
});

test('names stay apart and chairs do not stay taken', () => {
  const env = island();
  const a = env.join(1, { name: 'Quill' }), b = env.join(2, { name: 'quill' });
  assert.deepStrictEqual([a.p.name, b.p.name], ['Quill', 'quill 2']);
  a.say({ t: 'table.sit', i: 0, side: 0 });
  env.pass(4 * 60_000);
  assert.ok(env.world.tables[0].seats[0]);
  env.pass(2 * 60_000);
  assert.strictEqual(env.world.tables[0].seats[0], null);
});

test('flooding closes the connection', () => {
  const env = island();
  env.join(1);
  let open = true, sent = 0;
  while (open && sent < 500) { open = env.world.message(1, { t: 'ping' }); sent++; }
  assert.ok(!open && sent < 100);
});

test('twenty thousand hostile messages', () => {
  const env = island({ seed: 'fuzz' });
  const innocent = env.join(1, { name: 'Innocent', at: POND });
  const before = structuredClone(innocent.p);
  env.join(2);
  const random = rng('junk');
  const junk = (depth = 0) => pick(random, [
    () => undefined, () => null, () => true, () => -1, () => 0, () => 1, () => 2, () => 14, () => 1e308, () => -1e9, () => NaN, () => Infinity, () => 0.5,
    () => '', () => '__proto__', () => 'constructor', () => 'toString', () => 'x'.repeat(5000), () => 'math', () => 'type', () => 'words', () => 'sin(x)', () => '((((((((((',
    () => 'pond', () => 'hat', () => 'wizard', () => 'rod', () => 'calm', () => 'y', () => innocent.p.id, () => ['+', '-'], () => 15, () => 60,
    () => (depth < 3 ? [junk(depth + 1), junk(depth + 1)] : []),
    () => (depth < 3 ? { [pick(random, ['a', 'hat', 'toString', 'valueOf', '__proto__', 'length'])]: junk(depth + 1) } : {}),
    () => JSON.parse('{"__proto__":{"hat":"queen","admin":true}}'), () => ({ toString: 1, valueOf: 1 }),
  ])();
  const types = ['hello', 'move', 'chat', 'emote', 'note', 'look', 'name', 'title', 'gear', 'cast', 'cancel', 'answer', 'sell', 'buy', 'give', 'donate', 'star.join', 'practice.start', 'practice.stop',
    'table.sit', 'table.owl', 'table.move', 'table.resign', 'table.leave', 'puzzle.get', 'puzzle.move', 'daystone', 'sky', 'ping', '__proto__', 'constructor', 'toString', 'hasOwnProperty', 'changedPublic'];
  const fields = ['token', 'name', 'look', 'x', 'z', 'r', 'text', 'e', 'n', 'id', 'slot', 'pace', 'v', 'miss', 'i', 'all', 'to', 'craft', 'seconds', 'ops', 'list', 'side', 'level', 'from', 'promo', 'expr', 'kind', 'color'];
  for (const conn of [2, 3, 4]) env.world.connect(conn);
  for (let i = 0; i < 20_000; i++) {
    const conn = pick(random, [2, 2, 2, 3, 4, 99]);
    const msg = random() < 0.03 ? junk() : { t: random() < 0.9 ? pick(random, types) : junk() };
    if (msg && typeof msg === 'object') for (const f of fields) if (random() < 0.4) msg[f] = junk();
    const player = env.world.players.get(2);
    if (i % 500 === 0 && player) Object.assign(player, { x: POND[0], z: POND[1] });
    env.clock.now += 100;
    assert.doesNotThrow(() => env.world.message(conn, msg));
    if (i % 10 === 0) env.world.tick();
    env.sent.length = 0;
  }
  env.world.flush();
  assert.deepStrictEqual(innocent.p, before);
  assert.strictEqual({}.hat, undefined);
});

test('walking away from a table stands you up, and new progress is written at once', () => {
  const env = island();
  const a = env.join(1, { at: [23.5, 9.9] }), b = env.join(2);
  a.say({ t: 'table.sit', i: 0, side: 0 });
  b.say({ t: 'table.sit', i: 0, side: 1 });
  env.clock.now += 1000;
  a.say({ t: 'move', x: 23.5, z: 10.5, r: 0 });
  assert.ok(env.world.tables[0].seats[0], 'a step is not leaving');
  for (const z of [11.5, 12.5]) { env.clock.now += 1000; a.say({ t: 'move', x: 23.5, z, r: 0 }); }
  assert.strictEqual(env.world.tables[0].seats[0], null);
  assert.match(env.world.tables[0].result, /left/);
  env.sent.length = 0;
  const c = env.join(3, { at: POND });
  fish(env, c);
  assert.ok(env.storage.has('p:h:' + c.welcome.token), 'saved without waiting for the clock');
});
