// The island: ground height, what is solid, and where each activity happens.
// Units are metres. x points east, z points south, sea level is 0.
import { rng } from './rng.js';

const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const bump = (x, z, cx, cz, r) => smooth(r, 0, Math.hypot(x - cx, z - cz));

export const SPAWN = { x: 0, z: 8 };
export const BOUNDS = { minX: -56, maxX: 94, minZ: -56, maxZ: 62 };

// level is the height of the water surface.
export const PONDS = [
  { id: 'pond', x: -27, z: 5, r: 10, level: 0.9 },
  { id: 'moonwell', x: 66, z: 4, r: 4.5, level: 1.0 },
];
// Wooden decks you can walk on over water. stage: the village project that must be finished first.
export const DECKS = [
  { id: 'jetty', x0: -24, x1: -18, z0: 3.6, z1: 6.4, y: 1.35, stage: 0 },
  { id: 'pier', x0: 2.2, x1: 5.8, z0: 38, z1: 57, y: 1.0, stage: 0 },
  { id: 'bridge', x0: 41, x1: 62, z0: -5, z1: -2, y: 1.5, stage: 1 },
];
const ISLET = { x: 72, z: -4 };

export function height(x, z) {
  const a = Math.atan2(z, x), r = Math.hypot(x, z);
  const edge = 44 + 3 * Math.sin(3 * a + 1) + 2 * Math.sin(5 * a);
  let h = -1.5 + 2.9 * smooth(edge + 3, edge - 6, r);
  const ia = Math.atan2(z - ISLET.z, x - ISLET.x), ir = Math.hypot(x - ISLET.x, z - ISLET.z);
  const iedge = 15 + 1.5 * Math.sin(4 * ia + 2);
  h = Math.max(h, -1.5 + 2.9 * smooth(iedge + 3, iedge - 4, ir));
  if (h > 0.8) {
    h += 3.2 * bump(x, z, -20, -27, 17);  // the hill under the Old Stacks
    h += 1.0 * bump(x, z, 28, 12, 14);    // the chess grove rise
    h += 1.6 * bump(x, z, 76, -12, 9);    // the observatory knoll
    const flat = smooth(8, 14, r);        // the plaza stays level
    h += flat * 0.18 * (Math.sin(x * 0.31) * Math.cos(z * 0.27) + Math.sin((x + z) * 0.17));
  }
  for (const p of PONDS) h -= (h + 0.6) * smooth(p.r + 0.8, p.r - 2.2, Math.hypot(x - p.x, z - p.z));
  return h;
}

// Places with something to do. circle: within r. ring: standing on the shore between r and r1. rect: a deck.
export const ZONES = [
  { id: 'pond', name: 'Plus Pond', craft: 'math', does: 'addition and subtraction', shape: 'ring', x: -27, z: 5, r: 0, r1: 13.5, stage: 0 },
  { id: 'tide', name: 'Times Tide', craft: 'math', does: 'multiplication and division', shape: 'rect', x0: 2, x1: 6, z0: 44, z1: 57.2, stage: 0 },
  { id: 'moonwell', name: 'The Moonwell', craft: 'math', does: 'squares, percentages and mixed sums', shape: 'ring', x: 66, z: 4, r: 0, r1: 8, stage: 1 },
  { id: 'meadow', name: 'Whisper Meadow', craft: 'type', does: 'common words', shape: 'circle', x: 25, z: -20, r: 11, stage: 0 },
  { id: 'stacks', name: 'The Old Stacks', craft: 'type', does: 'code and commands', shape: 'circle', x: -20, z: -27, r: 9.5, stage: 0 },
  { id: 'garden', name: 'Moon Garden', craft: 'type', does: 'full sentences', shape: 'circle', x: 80, z: 0, r: 6, stage: 1 },
];

// Things you walk up to and use. r is how close you must be.
export const STATIONS = [
  { id: 'board', name: 'Notice board', verb: 'Read', x: -5.5, z: -6, r: 2.6 },
  { id: 'shop', name: 'Odds & Ends', verb: 'Browse', x: 9.5, z: -3.5, r: 3.2 },
  { id: 'daystone', name: 'The Day Stone', verb: 'Study', x: -10, z: -1, r: 2.8 },
  { id: 'hall', name: 'Practice Hall', verb: 'Enter', x: 0, z: -16.2, r: 2.8 },
  { id: 'project', name: 'The Great Lantern', verb: 'Help build', x: 0, z: 0, r: 4.2 },
  { id: 'table0', name: 'Chess table', verb: 'Sit at', x: 23.5, z: 8, r: 2.2 },
  { id: 'table1', name: 'Chess table', verb: 'Sit at', x: 30, z: 8, r: 2.2 },
  { id: 'table2', name: 'Chess table', verb: 'Sit at', x: 27, z: 14.5, r: 2.2 },
  { id: 'puzzle', name: 'Puzzle Stump', verb: 'Study', x: 34.5, z: 13.5, r: 2.4 },
  { id: 'observatory', name: 'The Observatory', verb: 'Write in the sky at', x: 76, z: -9.2, r: 3, stage: 2 },
];
export const CAMPFIRE = { x: -9, z: 25, r: 6 };

export const NPCS = [
  { id: 'pell', name: 'Pell', x: 11.2, z: -5.2, r: 2.4, look: { hat: 'brim', hatColor: 4, robeColor: 2, skin: 3, familiar: 'none' } },
  { id: 'ada', name: 'Ada', x: -14.5, z: -22, r: -0.6, look: { hat: 'mortar', hatColor: 7, robeColor: 5, skin: 1, familiar: 'none' } },
  { id: 'tam', name: 'Tam', x: 38.5, z: -6.8, r: 1.6, look: { hat: 'beanie', hatColor: 1, robeColor: 0, skin: 4, familiar: 'none' } },
  { id: 'wick', name: 'Wick', x: -12.4, z: 26.6, r: 0.9, look: { hat: 'wizard', hatColor: 3, robeColor: 6, skin: 2, familiar: 'cat' } },
];

export const PATHS = [
  [[0, 0], [0, -15]], [[0, 0], [-8, 2], [-17, 5]], [[0, 0], [2, 18], [4, 40]], [[0, 0], [14, -10], [22, -17]],
  [[0, 0], [-10, -12], [-16, -20]], [[0, 0], [14, 5], [24, 10], [34, 13]], [[1, 14], [-5, 20], [-9, 25]],
  [[14, 5], [30, -2], [42, -3.5]], [[61, -3.5], [70, -3], [76, -8]], [[70, -3], [66, 0]], [[70, -3], [79, 0]],
];
export function pathDistance(x, z) {
  let best = Infinity;
  for (const line of PATHS) for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i];
    const dx = bx - ax, dz = bz - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return best;
}

// Solid things. Circles have r, boxes have w and d.
export const BUILDINGS = [
  { id: 'hall', x: 0, z: -21, w: 11, d: 7 },
  { id: 'cart', x: 10.5, z: -7, w: 4, d: 1.8 },
  { id: 'observatory', x: 76, z: -13.5, w: 6, d: 6, stage: 1 },
];
const POSTS = [
  { x: 0, z: 0, r: 2.3 }, { x: -5.5, z: -7, r: 0.9 }, { x: -11, z: -1.8, r: 1.1 }, { x: CAMPFIRE.x, z: CAMPFIRE.z, r: 1 },
  { x: 23.5, z: 8, r: 0.8 }, { x: 30, z: 8, r: 0.8 }, { x: 27, z: 14.5, r: 0.8 }, { x: 35.2, z: 14.3, r: 0.8 },
  ...NPCS.map((n) => ({ x: n.x, z: n.z, r: 0.5 })),
  // The rest of what is drawn as solid: the knight, the owl's tree, lamp posts and signposts.
  { x: 19.6, z: 17.2, r: 1.25 }, { x: 33.4, z: 3.2, r: 0.85 },
  ...[[-6.2, 5.6], [6.4, 5.4], [6.8, -1.2], [-7.4, -3.2], [3.8, -10.5], [-3.8, -10.5], [-17.6, 3.3], [-15.2, -20.6], [27, 10.6], [-2.6, 9.8], [11, 5.4], [39, -0.8]].map(([x, z]) => ({ x, z, r: 0.1 })),
  // Library arches (two pillars each, by centre and turn) and bookshelves (three across).
  ...[[-20, -35.6, 0], [-26.4, -32.6, 0.75], [-13.4, -32.4, -0.75], [-29, -26, 1.57], [-11, -25.6, -1.5]]
    .flatMap(([x, z, a]) => [-1.35, 1.35].map((s) => ({ x: x + Math.cos(a) * s, z: z - Math.sin(a) * s, r: 0.4 }))),
  ...[[-24.6, -32.4, 0.55], [-15.6, -33.4, -0.3], [-27.2, -28.4, 1.35], [-12.7, -28.2, -1.25], [-18.8, -34.4, 0.05]]
    .flatMap(([x, z, a]) => [-0.65, 0, 0.65].map((s) => ({ x: x + Math.cos(a) * s, z: z - Math.sin(a) * s, r: 0.3 }))),
  // Log seats round the fire: thin, so you can still walk up between and inside them.
  ...[0.2, 1.8, 3.5, 4.9].flatMap((a) => [-0.6, 0, 0.6].map((s) => ({ x: CAMPFIRE.x + Math.cos(a) * 2.5 - Math.sin(a) * s, z: CAMPFIRE.z + Math.sin(a) * 2.5 + Math.cos(a) * s, r: 0.12 }))),
];

// Trees and rocks are scattered from a fixed seed, away from paths and anything useful.
export const SCATTER = (() => {
  const r = rng('manamath island'), out = [];
  const busy = [...ZONES.filter((q) => q.shape !== 'rect'), ...STATIONS, CAMPFIRE, { x: 0, z: 0, r: 13 }, { x: 0, z: -20, r: 9 }, { x: 28, z: 11, r: 10 }, { x: 76, z: -12, r: 7 }];
  for (let i = 0; i < 1400 && out.length < 150; i++) {
    const x = -50 + r() * 140, z = -50 + r() * 100, h = height(x, z);
    const roll = r(), size = 0.8 + r() * 0.6, turn = r() * 6.28;
    if (h < 1.1 || pathDistance(x, z) < 2.6) continue;
    if (busy.some((b) => Math.hypot(x - b.x, z - b.z) < (b.r1 ?? b.r) + 1)) continue;
    if (out.some((o) => Math.hypot(x - o.x, z - o.z) < 2.6)) continue;
    const kind = roll < 0.38 ? 'pine' : roll < 0.74 ? 'oak' : roll < 0.86 ? 'birch' : 'rock';
    out.push({ kind, x, z, size, turn, r: kind === 'rock' ? 0.7 * size : 0.45 });
  }
  return out;
})();

const onDeck = (d, x, z, pad = 0) => x > d.x0 + pad && x < d.x1 - pad && z > d.z0 + pad && z < d.z1 - pad;
export const deckAt = (x, z, stage) => DECKS.find((d) => stage >= d.stage && onDeck(d, x, z));
export const groundY = (x, z, stage = 9) => { const d = deckAt(x, z, stage); return d ? Math.max(d.y, height(x, z)) : height(x, z); };

export function walkable(x, z, stage) {
  if (DECKS.some((d) => stage >= d.stage && onDeck(d, x, z, 0.15))) return true;
  if (height(x, z) < 0.25) return false;
  if (PONDS.some((p) => Math.hypot(x - p.x, z - p.z) < p.r + 0.1)) return false;
  if (POSTS.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + 0.3)) return false;
  if (SCATTER.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + 0.25)) return false;
  return !BUILDINGS.some((b) => stage >= (b.stage ?? 0) && Math.abs(x - b.x) < b.w / 2 + 0.3 && Math.abs(z - b.z) < b.d / 2 + 0.3);
}
// Move by (dx, dz), sliding along whatever is in the way.
export function step(x, z, dx, dz, stage) {
  if (walkable(x + dx, z + dz, stage)) return [x + dx, z + dz];
  if (walkable(x + dx, z, stage)) return [x + dx, z];
  if (walkable(x, z + dz, stage)) return [x, z + dz];
  // square on to a tree or post: lean round it instead of stopping dead
  for (const a of [0.7, -0.7, 1.2, -1.2]) {
    const c = Math.cos(a) * 0.7, s = Math.sin(a) * 0.7, nx = x + dx * c - dz * s, nz = z + dx * s + dz * c;
    if (walkable(nx, nz, stage)) return [nx, nz];
  }
  return [x, z];
}

export function zoneAt(x, z, stage) {
  return ZONES.find((q) => stage >= q.stage && (q.shape === 'rect'
    ? x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1
    : Math.hypot(x - q.x, z - q.z) <= (q.r1 ?? q.r)));
}
export function stationAt(x, z, stage) {
  let best;
  for (const s of STATIONS) {
    const d = Math.hypot(x - s.x, z - s.z);
    if (stage >= (s.stage ?? 0) && d <= s.r && (!best || d < best.d)) best = { d, s };
  }
  return best?.s;
}
