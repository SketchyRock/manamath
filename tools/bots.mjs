// Fake players for load testing a local village. Lift the per-address limits first:
//   npx wrangler dev --port 8799 --var LOAD_TEST:1
//   npm run bots -- --url ws://127.0.0.1:8799/ws --n 50 --seconds 60
// Three pairs of them sit at the tables and play; the rest stroll, catch, chat and emote.
import { parseArgs } from 'node:util';
import { SPAWN, step, zoneAt, STATIONS } from '../shared/map.js';
import { EMOTES } from '../shared/items.js';
import { parse, legalMoves } from '../shared/chess.js';

const { values } = parseArgs({ options: { url: { type: 'string', default: 'ws://127.0.0.1:8787/ws' }, n: { type: 'string', default: '10' }, seconds: { type: 'string', default: '60' } } });
const N = Number(values.n), SECONDS = Number(values.seconds);
if (!/^ws:\/\/(127\.0\.0\.1|localhost)[:/]/.test(values.url)) throw new Error('local islands only');

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const between = (a, b) => a + Math.random() * (b - a);
const SPOTS = [[-15, 5], [21, -17], [-18, -24], [4, 50], [-9, 21], [23, 10], [0, 10], [9, 0]];
const total = { in: 0, out: 0, bytesIn: 0, bytesOut: 0, rtt: [], errors: {}, types: {}, caught: 0, moves: 0 };
const fail = (what) => { total.errors[what] = (total.errors[what] ?? 0) + 1; };
let measuring = false, over = false;

function bot(i) {
  const me = { x: SPAWN.x, z: SPAWN.z, r: 0, table: null, set: null, waiting: false, goal: null, stuck: 0, pinged: 0, id: null, tables: [], welcomed: false };
  const ws = new WebSocket(values.url);
  const send = (obj) => {
    if (ws.readyState !== 1) return;
    const text = JSON.stringify(obj);
    if (measuring) { total.out++; total.bytesOut += Buffer.byteLength(text); }
    ws.send(text);
  };
  ws.onopen = () => send({ t: 'hello', token: null, name: 'Bot ' + i, look: { hat: 'wizard', hatColor: i % 10, robeColor: i % 10, skin: i % 6, familiar: 'none' } });
  ws.onerror = () => fail('socket error');
  ws.onclose = (e) => { if (!over) fail('closed ' + e.code + ' ' + e.reason); };
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (measuring) {
      const size = Buffer.byteLength(data), type = (total.types[m.t] ??= [0, 0]);
      total.in++; total.bytesIn += size; type[0]++; type[1] += size;
    }
    if (m.t === 'welcome') { me.id = m.id; me.welcomed = true; me.tables = m.village.tables; }
    else if (m.t === 'village' && m.village.tables) me.tables = m.village.tables;
    else if (m.t === 'table') me.tables[m.table.i] = m.table;
    else if (m.t === 'pong') { if (measuring) total.rtt.push(performance.now() - me.pinged); }
    else if (m.t === 'set') { me.waiting = false; me.set = m.prompts; answer(m.prompts); }
    else if (m.t === 'slipped' && m.id === me.id) me.set = null;
    else if (m.t === 'caught' && m.id === me.id) { me.set = null; total.caught++; setTimeout(() => send({ t: 'sell', all: true }), 500); }
    else if (m.t === 'toast' && m.kind === 'bad') fail(m.text);
  };
  async function answer(prompts) {
    for (const p of prompts) {
      await sleep(p.q === p.a ? p.a.length * 150 + 200 : between(1200, 2500));
      if (over || me.set !== prompts) return;
      send({ t: 'answer', v: p.a });
    }
  }
  const player = i < 6;
  function walk() {
    if (!me.goal || me.stuck > 5) { me.goal = SPOTS[Math.floor(Math.random() * SPOTS.length)].map((v) => v + between(-1.5, 1.5)); me.stuck = 0; }
    const dx = me.goal[0] - me.x, dz = me.goal[1] - me.z, far = Math.hypot(dx, dz);
    if (far < 0.6) {
      me.goal = null;
      if (zoneAt(me.x, me.z, 0)) { me.waiting = true; send({ t: 'cast', pace: 'calm' }); }
      return;
    }
    const d = Math.min(far, 1.2), [x, z] = step(me.x, me.z, (dx / far) * d, (dz / far) * d, 0);
    me.stuck = Math.hypot(x - me.x, z - me.z) < 0.3 ? me.stuck + 1 : 0;
    Object.assign(me, { x, z, r: Math.atan2(dx, dz) });
    total.moves++;
    send({ t: 'move', x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, r: Math.round(me.r * 100) / 100 });
  }
  function chess() {
    const t = me.tables[i >> 1], side = i % 2;
    if (!t) return;
    if (t.seats[side]?.id !== me.id) { if (t.status !== 'playing') send({ t: 'table.sit', i: t.i, side }); return; }
    if (t.status === 'over') return send({ t: 'table.sit', i: t.i, side });
    if (t.status !== 'playing' || (t.turn === 'w') !== (side === 0)) return;
    if (t.moves.length > 60) return send({ t: 'table.resign', i: t.i });
    const moves = legalMoves(parse(t.fen)), m = moves[Math.floor(Math.random() * moves.length)];
    send({ t: 'table.move', i: t.i, from: m.from, to: m.to, promo: m.promo });
  }
  // 200 ms is how often the real client reports while walking
  let beat = 0;
  const timer = setInterval(() => {
    if (!me.welcomed) return;
    beat++;
    if (beat % 10 === 0) { me.pinged = performance.now(); send({ t: 'ping' }); }
    if (Math.random() < 0.2 / 40) send({ t: 'chat', text: 'anyone seen the owl about today?' });
    if (Math.random() < 0.2 / 30) send({ t: 'emote', e: EMOTES[Math.floor(Math.random() * EMOTES.length)] });
    if (Math.random() < 0.2 / 60) send({ t: 'note', n: Math.floor(Math.random() * 15) });
    if (player) { if (beat % 8 === i % 8) chess(); }
    else if (!me.set && !me.waiting) walk();
  }, 200);
  return () => { clearInterval(timer); ws.close(); };
}

const stop = [];
for (let i = 0; i < N; i++) { stop.push(bot(i)); await sleep(50); }
await sleep(3000);
measuring = true;
const from = performance.now();
await sleep(SECONDS * 1000);
measuring = false;
over = true;
const s = (performance.now() - from) / 1000;
for (const end of stop) end();

total.rtt.sort((a, b) => a - b);
const pct = (p) => total.rtt[Math.min(total.rtt.length - 1, Math.floor(total.rtt.length * p))]?.toFixed(1);
console.log(`${N} players for ${s.toFixed(0)} s, ${total.caught} catches, ${total.moves} moves`);
console.log(`messages/s  received ${(total.in / s).toFixed(0)}  sent ${(total.out / s).toFixed(0)}  (all clients)`);
console.log(`bytes/s per client  received ${(total.bytesIn / s / N).toFixed(0)}  sent ${(total.bytesOut / s / N).toFixed(0)}`);
console.log(`ping ms  p50 ${pct(0.5)}  p95 ${pct(0.95)}  p99 ${pct(0.99)}  (${total.rtt.length} pings)`);
console.log('received by type, share of bytes: ' + Object.entries(total.types).sort((a, b) => b[1][1] - a[1][1]).map(([t, [n, b]]) => `${t} ${((100 * b) / total.bytesIn).toFixed(1)}% (${(b / n).toFixed(0)} B)`).join(', '));
console.log('errors: ' + (Object.keys(total.errors).length ? JSON.stringify(total.errors) : 'none'));
process.exit(Object.keys(total.errors).length || !total.caught ? 1 : 0);
