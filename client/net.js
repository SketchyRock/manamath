// One interface to the village, whether it lives on a server or inside this tab.
import { SERVER } from './config.js';
import { World } from '../shared/world.js';

const SOLO = 'manamath-solo:';
export const OLD_TOKEN = 'manamath-token-before';
const tokenKey = (mode) => (mode === 'solo' ? 'manamath-token-solo' : 'manamath-token');
const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, value); return true; } catch { return false; } };

export async function probe() {
  try {
    const res = await fetch(SERVER + '/api/status', { signal: AbortSignal.timeout(2500) });
    const status = await res.json();
    return Number.isInteger(status?.online) ? status : null;
  } catch {
    return null;
  }
}

// A sync hash is all the solo island needs: the token never leaves the browser.
function hash(s) {
  let a = 2166136261, b = 0x9747b28c;
  for (let i = 0; i < s.length; i++) {
    a = Math.imul(a ^ s.charCodeAt(i), 16777619);
    b = Math.imul(b ^ s.charCodeAt(i), 2246822519);
  }
  return (a >>> 0).toString(16) + (b >>> 0).toString(16);
}
const uuid = () => crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint8Array(16)), (v) => v.toString(16).padStart(2, '0')).join('');

// hello() returns {name, look} and is asked again on every reconnect.
export function connect({ mode, hello }) {
  const listeners = new Set();
  const emit = (msg) => { for (const fn of listeners) fn(msg); };
  // Coming back by recovery code, the save's own name and look win over whatever this browser had.
  const greet = () => ({ t: 'hello', token: read(tokenKey(mode)), ...(mode === 'shared' && read(OLD_TOKEN) ? {} : hello()) });
  const remember = (msg) => {
    if (msg.t !== 'welcome') return;
    // A mistyped recovery code must not cost you the wizard you had.
    const old = mode === 'shared' ? read(OLD_TOKEN) : null;
    if (old) {
      localStorage.removeItem(OLD_TOKEN);
      if (msg.token !== read(tokenKey(mode))) {
        write(tokenKey(mode), old);
        location.reload();
        return;
      }
    }
    write(tokenKey(mode), msg.token);
  };
  const api = mode === 'solo' ? solo(greet, emit, remember) : shared(greet, emit, remember);
  return {
    ...api,
    mode,
    on(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

function shared(greet, emit, remember) {
  const url = new URL(SERVER + '/ws', location.href);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  let ws, timer, pinger, wait = 1000, done = false, status = 'connecting';
  const set = (next, reason) => { status = next; emit({ t: 'net', status, reason }); };
  const open = () => {
    ws = new WebSocket(url);
    ws.onopen = () => ws.send(JSON.stringify(greet()));
    ws.onmessage = ({ data }) => {
      let msg;
      try { msg = JSON.parse(data); } catch { return; }
      remember(msg);
      if (msg.t === 'welcome') { wait = 1000; set('open'); }
      if (msg.t === 'kicked') done = true;
      emit(msg);
    };
    ws.onclose = (e) => {
      if (done) return set('closed'); // the toast has said why; the close reason is only "kicked"
      // turned away (full, too many windows, flooding): trying again at once would not help
      if (e.code >= 4001 && e.code <= 4004) { done = true; return set('refused', e.reason); }
      set('reconnecting');
      timer = setTimeout(open, wait);
      wait = Math.min(15000, wait * 2);
    };
  };
  open();
  pinger = setInterval(() => ws.readyState === 1 && ws.send('{"t":"ping"}'), 25000);
  return {
    send(msg) { if (status === 'open' && ws.readyState === 1) ws.send(JSON.stringify(msg)); },
    close() { done = true; clearTimeout(timer); clearInterval(pinger); ws.close(); },
    flush() {},
    get status() { return status; },
  };
}

// shortcut: two solo tabs overwrite each other's save; add a BroadcastChannel lock if anyone does that.
function solo(greet, emit, remember) {
  let full = false, status = 'open';
  const world = new World({
    solo: true,
    now: Date.now,
    random: Math.random,
    uuid,
    hash,
    storage: {
      get(key) {
        const raw = read(SOLO + key);
        if (raw === null) return undefined;
        try { return JSON.parse(raw); } catch { return undefined; }
      },
      set(key, value) {
        if (!write(SOLO + key, JSON.stringify(value)) && !full) {
          full = true;
          emit({ t: 'toast', text: 'This browser will not let the island save.', kind: 'bad' });
        }
      },
    },
    // copied and queued, so the world is never re-entered and the client never holds its objects
    send(_, obj) {
      const msg = JSON.parse(JSON.stringify(obj));
      queueMicrotask(() => { if (status === 'open') { remember(msg); emit(msg); } });
    },
  });
  world.connect(1);
  queueMicrotask(() => world.message(1, greet()));
  const tick = setInterval(() => world.tick(), 100);
  const saver = setInterval(() => world.flush(), 10000);
  const flush = () => world.flush();
  addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', flush);
  return {
    send(msg) { if (status === 'open') world.message(1, msg); },
    flush,
    close() {
      world.flush();
      status = 'closed';
      clearInterval(tick);
      clearInterval(saver);
      removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', flush);
    },
    get status() { return status; },
  };
}
