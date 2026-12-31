// A thin shell round the World: one Durable Object holds the shared island.
import { createHash } from 'node:crypto';
import { DurableObject } from 'cloudflare:workers';
import { World } from '../shared/world.js';

const MAX = 60, PER_IP = 6, JOINS_A_MINUTE = 20, MAX_MESSAGE = 2048;
const HOSTS = /^(https:\/\/sketchyrock\.github\.io|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/;

const allowed = (request) => {
  const origin = request.headers.get('Origin');
  if (!origin) return true; // not a browser, so there is no other page to protect
  return HOSTS.test(origin) || URL.parse(origin)?.host === new URL(request.url).host;
};
let status = null, statusAt = 0; // asked for by every title screen, so do not wake the island each time
const island = (env) => env.ISLAND.get(env.ISLAND.idFromName('island'));

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/ws') {
      if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a websocket', { status: 426 });
      if (!allowed(request)) return new Response('Not from here', { status: 403 });
      return island(env).fetch(request);
    }
    if (pathname === '/api/status') {
      if (Date.now() - statusAt > 5000) {
        status = await island(env).status();
        statusAt = Date.now();
      }
      return Response.json(status, { headers: { 'Access-Control-Allow-Origin': '*' } });
    }
    return env.ASSETS.fetch(request);
  },
};

export class Island extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sockets = new Map(); // connId -> {ws, ip}
    this.joins = new Map(); // ip -> times it connected in the last minute
    this.nextId = 0;
    this.timer = null;
    this.world = new World({
      storage: { get: (key) => ctx.storage.kv.get(key), set: (key, value) => ctx.storage.kv.put(key, value) },
      now: Date.now,
      random: Math.random,
      uuid: () => crypto.randomUUID(),
      hash: (s) => createHash('sha256').update(s).digest('hex'),
      adminHash: env.ADMIN_HASH || null,
      send: (id, obj) => {
        const socket = this.sockets.get(id);
        if (!socket) return;
        try {
          socket.ws.send(JSON.stringify(obj));
          // closing from here would re-enter the world, so let it finish first
          if (obj.t === 'kicked') queueMicrotask(() => this.drop(id, 4001, 'kicked'));
        } catch {
          queueMicrotask(() => this.drop(id, 1011, 'send failed'));
        }
      },
    });
  }

  status() {
    return { online: this.world.players.size, stage: this.world.village.stage };
  }

  fetch(request) {
    const [client, ws] = Object.values(new WebSocketPair());
    const ip = request.headers.get('CF-Connecting-IP') ?? 'local';
    ws.accept();
    const now = Date.now(), joins = (this.joins.get(ip) ?? []).filter((at) => now - at < 60_000);
    this.joins.set(ip, [...joins, now].slice(-JOINS_A_MINUTE));
    // LOAD_TEST=1 lifts the per-address limits so tools/bots.mjs can fill a local village; never set it on a deployed one.
    const local = this.env.LOAD_TEST === '1';
    const same = [...this.sockets.values()].filter((s) => s.ip === ip).length;
    // accept first, so the browser can read why it was turned away
    if (this.sockets.size >= MAX) ws.close(4002, 'The island is full just now.');
    else if (!local && joins.length >= JOINS_A_MINUTE) ws.close(4003, 'Too many visits in a row, try again in a minute.');
    else if (!local && same >= PER_IP) ws.close(4003, 'Too many windows from one place.');
    else this.open(ws, ip);
    return new Response(null, { status: 101, webSocket: client });
  }

  open(ws, ip) {
    const id = ++this.nextId;
    const socket = { ws, ip, heard: Date.now(), greeted: false };
    this.sockets.set(id, socket);
    this.world.connect(id);
    ws.addEventListener('message', ({ data }) => {
      if (!this.sockets.has(id)) return;
      socket.heard = Date.now();
      if (typeof data !== 'string' || data.length > MAX_MESSAGE) return this.drop(id, 1009, 'message too large');
      let message;
      try { message = JSON.parse(data); } catch { message = null; } // still counts against the flood limit
      try {
        if (this.world.message(id, message) === false) this.drop(id, 4004, 'The island closed this window.');
        socket.greeted ||= this.world.players.has(id);
      } catch (e) {
        console.error('message failed', e);
      }
    });
    ws.addEventListener('close', () => this.drop(id));
    ws.addEventListener('error', () => this.drop(id));
    this.run();
  }

  drop(id, code, reason) {
    const socket = this.sockets.get(id);
    if (!socket) return;
    this.sockets.delete(id);
    try { socket.ws.close(code ?? 1000, reason); } catch { /* already closed */ }
    this.world.disconnect(id); // saves that player
    if (!this.sockets.size) {
      this.world.flush();
      this.joins.clear();
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  // The clock only runs while someone is here, so an empty island costs nothing.
  run() {
    let flushed = Date.now();
    this.timer ??= setInterval(() => {
      this.world.tick();
      const now = Date.now();
      // clients ping every 25 s; a socket that never says who it is gets ten
      for (const [id, s] of this.sockets) if (now - s.heard > (s.greeted ? 90_000 : 10_000)) this.drop(id, 1001, 'gone quiet');
      if (Date.now() - flushed >= 30_000) {
        flushed = Date.now();
        this.world.flush();
      }
    }, 100);
  }
}
