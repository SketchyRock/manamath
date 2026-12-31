// Everything built by hand: plaza, buildings, decks, ruins, the grove, the isle. Static parts are merged.
import * as THREE from 'three';
import { height, PONDS, DECKS, BUILDINGS, STATIONS, CAMPFIRE, PATHS } from '../../shared/map.js';
import { rng } from '../../shared/rng.js';
import { Bake, G, canvasTexture, col } from './util.js';

const WOOD = '#a8713f', DARK = '#6e4a34', PALE = '#d9b47a', STONE = '#c9bda4', STONE2 = '#b3a48c', TERRA = '#c4603f', SLATE = '#5d7290', CREAM = '#f0e3c2', WARM = '#ffcf73', LEAF = '#77a84c';
const at = (id) => STATIONS.find((s) => s.id === id);

export function buildProps(M) {
  const root = new THREE.Group();
  const b = new Bake(), r = rng('props');
  const lights = [], animated = [], stages = [];
  const rand = (a, c) => a + r() * (c - a);
  const ground = (x, z) => height(x, z);
  // A lamp: feeds one of the real point lights when near (power) and always draws a halo (size).
  const light = (x, y, z, color, power, size, extra) => lights.push({ x, y, z, color: col(color), power, size, flicker: 0, stage: 0, always: 0, ...extra });
  // Groups that exist only between two village stages.
  const staged = (from, to, fill) => {
    const s = new Bake();
    fill(s);
    const g = s.build(M);
    root.add(g);
    stages.push({ g, from, to });
    return g;
  };
  const post = (bake, x, z, h, rad = 0.09, color = DARK, y = ground(x, z)) => bake.add('planks', G.cyl(rad * 0.85, rad, h, 6), color, { p: [x, y + h / 2, z] });
  const lantern = (bake, x, y, z, size = 1) => {
    bake.add('glow', G.box(0.22 * size, 0.28 * size, 0.22 * size), WARM, { p: [x, y, z] });
    bake.add('flat', G.cone(0.24 * size, 0.18 * size, 4), DARK, { p: [x, y + 0.23 * size, z], r: [0, Math.PI / 4, 0] });
    bake.add('flat', G.box(0.26 * size, 0.04, 0.26 * size), DARK, { p: [x, y - 0.16 * size, z] });
  };
  const lampPost = (x, z, y = ground(x, z)) => {
    post(b, x, z, 2.2, 0.08, DARK, y);
    lantern(b, x, y + 2.3, z);
    light(x, y + 2.3, z, '#ffbe5c', 7, 1.7);
  };

  // Plaza paving: rings of flat stones around the lantern.
  for (let ring = 0, rad = 2.75; rad < 8.8; ring++, rad += 0.95) {
    const n = Math.floor(rad * 6.28 / 1.15);
    for (let i = 0; i < n; i++) {
      const a = (i + (ring % 2) / 2) / n * 6.283 + rand(-0.02, 0.02);
      if (rad > 7.8 && r() < 0.4) continue;
      const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
      b.add('stone', G.box(6.283 * rad / n - 0.1, 0.12, 0.84), ['#d8c9a6', '#cbbb98', '#c3b08c', '#d2bd93'][Math.floor(r() * 4)], { p: [x, ground(x, z) - 0.02 + r() * 0.015, z], r: [0, Math.PI / 2 - a, 0] });
    }
  }
  // Stepping stones along the paths.
  for (const line of PATHS) for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], len = Math.hypot(bx - ax, bz - az);
    for (let d = 1; d < len; d += 1.5) {
      const x = ax + (bx - ax) * d / len + rand(-0.35, 0.35), z = az + (bz - az) * d / len + rand(-0.35, 0.35);
      if (Math.hypot(x, z) < 9 || ground(x, z) < 0.6 || r() < 0.3) continue;
      b.add('stone', G.cyl(rand(0.2, 0.36), 0.38, 0.1, 6), '#c9b791', { p: [x, ground(x, z), z], r: [0, rand(0, 6), 0] });
    }
  }

  // The Great Lantern: a plinth of three steps and a tall lamp.
  const base = ground(0, 0);
  for (const [rad, y, c] of [[2.3, 0.14, STONE2], [1.8, 0.4, STONE], [1.25, 0.68, '#d9cdb2']]) b.add('stone', G.cyl(rad, rad + 0.08, 0.3, 8), c, { p: [0, base + y, 0] });
  b.add('stone', G.cyl(0.34, 0.5, 2.7, 8), STONE, { p: [0, base + 2.1, 0] });
  b.add('flat', G.cyl(0.62, 0.42, 0.22, 8), DARK, { p: [0, base + 3.5, 0] });
  const head = (s, lit) => {
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; s.add('flat', G.box(0.1, 1.35, 0.1), '#4a3a32', { p: [Math.cos(a) * 0.58, base + 4.25, Math.sin(a) * 0.58] }); }
    s.add(lit ? 'glow' : 'flat', G.box(0.7, 1.15, 0.7), lit ? '#ffd66b' : '#566a72', { p: [0, base + 4.25, 0] });
    s.add('shingle', G.cone(1.05, 0.75, 4), TERRA, { p: [0, base + 5.3, 0], r: [0, Math.PI / 4, 0] });
    s.add('flat', G.ico(0.14, 0), '#e0b04a', { p: [0, base + 5.8, 0] });
  };
  staged(3, 99, (s) => head(s, true));
  staged(0, 2, (s) => {
    head(s, false);
    for (const [x, z] of [[-1.15, -1.15], [1.15, -1.15], [-1.15, 1.15], [1.15, 1.15]]) post(s, x, z, 4.6, 0.07, PALE, base + 0.5);
    for (const y of [2.3, 3.9]) for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2;
      s.add('planks', G.box(2.45, 0.09, 0.34), PALE, { p: [Math.sin(a) * 1.15, base + y, Math.cos(a) * 1.15], r: [0, a, 0] });
      s.add('planks', G.box(2.6, 0.06, 0.06), WOOD, { p: [Math.sin(a) * 1.18, base + y - 0.8, Math.cos(a) * 1.18], r: [0, a, 0.6] });
    }
  });
  light(0, base + 4.3, 0, '#ffd27a', 26, 6, { stage: 3 });
  for (const [x, z] of [[-6.2, 5.6], [6.4, 5.4], [6.8, -1.2], [-7.4, -3.2], [3.8, -10.5], [-3.8, -10.5]]) lampPost(x, z);

  // Notice board with pinned papers.
  {
    const x = -5.5, z = -7, y = ground(x, z);
    for (const dx of [-0.85, 0.85]) post(b, x + dx, z, 2.1, 0.09);
    b.add('planks', G.box(1.9, 1.15, 0.12), WOOD, { p: [x, y + 1.35, z] });
    b.add('shingle', G.gable(2.3, 0.4, 0.6), TERRA, { p: [x, y + 1.95, z] });
    for (let i = 0; i < 6; i++) b.add('flat', G.box(rand(0.3, 0.45), rand(0.3, 0.42), 0.02), ['#f6efd9', '#f1dfa6', '#dfeae0'][i % 3], { p: [x - 0.55 + (i % 3) * 0.55, y + 1.6 - Math.floor(i / 3) * 0.48, z + 0.08], r: [0, 0, rand(-0.12, 0.12)] });
  }

  // Shop cart with a striped awning.
  {
    const x = 10.5, z = -7, y = ground(x, z);
    b.add('planks', G.box(3.6, 0.75, 1.5), WOOD, { p: [x, y + 0.85, z] });
    b.add('planks', G.box(3.8, 0.12, 1.7), PALE, { p: [x, y + 1.27, z] });
    for (const dx of [-1.55, 1.55]) {
      for (const dz of [-0.82, 0.82]) {
        b.add('flat', G.torus(0.45, 0.09, 5, 10), DARK, { p: [x + dx, y + 0.52, z + dz] });
        b.add('flat', G.box(0.8, 0.08, 0.06), DARK, { p: [x + dx, y + 0.52, z + dz] });
        b.add('flat', G.box(0.08, 0.8, 0.06), DARK, { p: [x + dx, y + 0.52, z + dz] });
      }
      post(b, x + dx * 1.12, z - 0.6, 3, 0.07);
      post(b, x + dx * 1.12, z + 0.65, 2.7, 0.07);
    }
    for (let i = 0; i < 8; i++) {
      const dx = -1.79 + i * 0.51, c = i % 2 ? CREAM : '#c8553d';
      b.add('flat', G.box(0.52, 0.08, 1.9), c, { p: [x + dx, y + 2.85, z + 0.05], r: [0.17, 0, 0] });
      b.add('flat', G.cone(0.27, 0.26, 4), c, { p: [x + dx, y + 2.56, z + 0.99], r: [Math.PI, Math.PI / 4, 0] });
    }
    for (let i = 0; i < 5; i++) b.add('flat', G.cyl(0.1, 0.14, 0.32, 6), ['#3fa39a', '#8a5aa0', '#e0a63a', '#c8553d', '#3f6f9f'][i], { p: [x - 1.4 + i * 0.36, y + 1.5, z + 0.35] });
    b.add('flat', G.ico(0.24), '#e9e2d0', { p: [x + 0.75, y + 1.55, z + 0.1] });
    b.add('flat', G.cone(0.28, 0.55, 7), '#3f6f9f', { p: [x + 1.35, y + 1.6, z + 0.2] });
    for (const [dx, dz, s] of [[2.6, 0.2, 0.75], [2.55, 1.05, 0.5]]) b.add('planks', G.box(s, s, s), PALE, { p: [x + dx, y + s / 2, z + dz], r: [0, 0.3, 0] });
    b.add('planks', G.cyl(0.36, 0.3, 0.85, 8), WOOD, { p: [x - 2.6, y + 0.42, z] });
    lantern(b, x - 1.75, y + 2.3, z + 0.9, 0.8);
    light(x - 1.75, y + 2.3, z + 0.9, '#ffbe5c', 6, 1.2);
  }

  // The Day Stone.
  {
    const x = -11, z = -1.8, y = ground(x, z), turn = 0.55;
    b.add('stone', G.cyl(1.05, 1.2, 0.25, 9), STONE2, { p: [x, y + 0.08, z] });
    b.add('stone', G.cyl(0.5, 0.78, 2.6, 5), '#a9b0a6', { p: [x, y + 1.45, z], r: [0, turn + Math.PI, 0.04], s: [1, 1, 0.6] });
    b.add('stone', G.cone(0.5, 0.5, 5), '#b7beb2', { p: [x - 0.05, y + 3, z], r: [0, turn + Math.PI, 0.04], s: [1, 1, 0.6] });
    for (let i = 0; i < 6; i++) b.add('flat', G.blob(rand(0.15, 0.3), 0, 0.3, 'm' + i), '#7c9a58', { p: [x + Math.cos(i) * 0.85, y + 0.2, z + Math.sin(i) * 0.7] });
    const runes = canvasTexture(32, 64, (g) => {
      g.fillStyle = '#8ffbe0'; g.font = 'bold 15px monospace'; g.textAlign = 'center';
      ['7 25', '× +', '100', '3 ÷', '= ?'].forEach((t, i) => g.fillText(t, 16, 13 + i * 12));
    }, { repeat: false });
    const face = new THREE.Mesh(G.plane(0.7, 1.7), new THREE.MeshBasicMaterial({ map: runes, transparent: true, depthWrite: false }));
    face.position.set(x + Math.sin(turn) * 0.42, y + 1.45, z + Math.cos(turn) * 0.42);
    face.rotation.set(-0.08, turn, 0, 'YXZ');
    root.add(face);
    animated.push((t) => { face.material.opacity = 0.7 + Math.sin(t * 1.7) * 0.3; });
    light(x + 0.5, y + 1.6, z + 0.8, '#6ff0d0', 5, 1.4);
  }

  // Practice Hall: half timbered, steep roof, a clock that keeps island time.
  {
    const { x, z, w, d } = BUILDINGS.find((q) => q.id === 'hall'), y = ground(x, z), front = z + d / 2;
    b.add('stone', G.box(w + 0.3, 0.8, d + 0.3), STONE2, { p: [x, y + 0.3, z] });
    b.add('plaster', G.box(w, 3, d), CREAM, { p: [x, y + 2.1, z] });
    for (let i = 0; i <= 6; i++) for (const side of [1, -1]) b.add('planks', G.box(0.2, 3, 0.1), DARK, { p: [x - w / 2 + 0.1 + i * (w - 0.2) / 6, y + 2.1, z + side * (d / 2 + 0.02)] });
    for (const py of [0.75, 3.55]) b.add('planks', G.box(w + 0.15, 0.22, d + 0.15), DARK, { p: [x, y + py, z] });
    for (const side of [-1, 1]) {
      for (const dz of [-2.4, 0, 2.4]) b.add('planks', G.box(0.1, 3, 0.2), DARK, { p: [x + side * (w / 2 + 0.02), y + 2.1, z + dz] });
      b.add('plaster', G.gable(0.3, 2.68, d - 0.3), CREAM, { p: [x + side * (w / 2 - 0.15), y + 3.66, z] });
      b.add('planks', G.box(0.1, 0.18, 4), DARK, { p: [x + side * (w / 2 + 0.03), y + 4.6, z] });
    }
    for (const side of [-1, 1]) b.add('shingle', G.box(w + 1.2, 0.22, 4.9), SLATE, { p: [x, y + 5.02, z + side * 1.9], r: [side * 0.69, 0, 0] });
    b.add('planks', G.box(w + 1.3, 0.24, 0.34), DARK, { p: [x, y + 6.58, z] });
    b.add('stone', G.box(0.8, 2.2, 0.8), '#b9785a', { p: [x + 3.6, y + 5.8, z - 1.2] });
    b.add('planks', G.box(1.8, 2.3, 0.16), WOOD, { p: [x, y + 1.45, front + 0.06] });
    b.add('flat', G.cyl(0.9, 0.9, 0.14, 10), DARK, { p: [x, y + 2.55, front + 0.02], r: [Math.PI / 2, 0, 0] });
    b.add('flat', G.ico(0.09), '#e0b04a', { p: [x + 0.55, y + 1.45, front + 0.18] });
    b.add('stone', G.box(2.6, 0.22, 1.1), STONE, { p: [x, y + 0.14, front + 0.55] });
    const win = (wx, wy, wz, ww, wh) => {
      b.add('glow', G.box(ww, wh, 0.08), WARM, { p: [wx, wy, wz] });
      b.add('planks', G.box(ww + 0.2, 0.12, 0.16), DARK, { p: [wx, wy + wh / 2 + 0.04, wz] });
      b.add('planks', G.box(ww + 0.3, 0.14, 0.26), WOOD, { p: [wx, wy - wh / 2 - 0.05, wz] });
      b.add('flat', G.box(0.07, wh, 0.12), DARK, { p: [wx, wy, wz] });
      b.add('flat', G.box(ww, 0.07, 0.12), DARK, { p: [wx, wy, wz] });
    };
    for (const dx of [-3.65, -1.83, 1.83, 3.65]) {
      win(x + dx, y + 2.1, front + 0.05, 1, 1.15);
      b.add('flat', G.box(1.2, 0.18, 0.28), DARK, { p: [x + dx, y + 1.3, front + 0.2] });
      for (let i = 0; i < 5; i++) b.add('flat', G.ico(0.1), ['#e56a7a', LEAF, '#f4d35e'][i % 3], { p: [x + dx - 0.45 + i * 0.22, y + 1.45, front + 0.22] });
    }
    light(x, y + 2.2, front + 1.6, '#ffb457', 14, 0);
    for (const s of [-1.3, 1.3]) { lantern(b, x + s, y + 2.5, front + 0.25, 0.9); light(x + s, y + 2.5, front + 0.3, '#ffbe5c', 0, 1.3); }
    const sign = canvasTexture(96, 16, (g) => {
      g.fillStyle = '#6e4a34'; g.fillRect(0, 0, 96, 16); g.fillStyle = '#f6e7bd'; g.font = 'bold 10px monospace'; g.textAlign = 'center'; g.fillText('PRACTICE HALL', 48, 12);
    }, { repeat: false });
    const board = new THREE.Mesh(G.plane(4.2, 0.7), new THREE.MeshLambertMaterial({ map: sign, emissive: '#ffffff', emissiveMap: sign, emissiveIntensity: 0.25 }));
    board.position.set(x, y + 3.55, front + 0.2);
    root.add(board);
    // Clock in the front gable.
    b.add('plaster', G.gable(0.5, 1.9, 2.6), CREAM, { p: [x, y + 3.66, front + 0.05], r: [0, Math.PI / 2, 0] });
    for (const side of [-1, 1]) b.add('shingle', G.box(2.4, 0.16, 1.3), SLATE, { p: [x + side * 0.78, y + 4.68, front - 0.15], r: [0, 0, -side * 0.94] });
    b.add('flat', G.cyl(0.62, 0.62, 0.12, 12), DARK, { p: [x, y + 4.45, front + 0.34], r: [Math.PI / 2, 0, 0] });
    b.add('glow', G.cyl(0.5, 0.5, 0.14, 12), '#fff0c4', { p: [x, y + 4.45, front + 0.36], r: [Math.PI / 2, 0, 0] });
    const hand = (len, width) => {
      const m = new THREE.Mesh(G.box(width, len, 0.03).translate(0, len / 2 - 0.04, 0), new THREE.MeshBasicMaterial({ color: '#2f2620' }));
      m.position.set(x, y + 4.45, front + 0.45);
      root.add(m);
      return m;
    };
    const hour = hand(0.28, 0.08), minute = hand(0.43, 0.05);
    animated.push((t, { phase }) => { minute.rotation.z = -phase * 24 * Math.PI * 2; hour.rotation.z = -(phase * 2 + 0.5) * Math.PI * 2; });
    for (const dx of [-6.3, 6.3]) for (let i = 0; i < 4; i++) b.add('flat', G.blob(rand(0.4, 0.65), 1, 0.2, 'bush' + dx + i), [LEAF, '#679a46', '#8bb553'][i % 3], { p: [x + dx + rand(-0.2, 0.2), y + 0.35, z + 2.8 - i * 1.3] });
  }

  // Decks: planks on posts.
  const deck = (s, d, { rails = false, from = d.x0, to = d.x1 } = {}) => {
    const alongX = d.x1 - d.x0 > d.z1 - d.z0, a0 = alongX ? from : d.z0, a1 = alongX ? to : d.z1;
    const width = alongX ? d.z1 - d.z0 : d.x1 - d.x0, mid = alongX ? (d.z0 + d.z1) / 2 : (d.x0 + d.x1) / 2;
    const put = (a, c, y, sa, sc, sy, color) => s.add('planks', G.box(alongX ? sa : sc, sy, alongX ? sc : sa), color, { p: alongX ? [a, y, mid + c] : [mid + c, y, a] });
    for (let a = a0; a < a1 - 0.2; a += 0.5) put(a + 0.25, rand(-0.06, 0.06), d.y - 0.07 + rand(-0.01, 0.01), 0.44, width + 0.1, 0.12, [WOOD, '#b98450', '#9c6a3d', PALE][Math.floor(r() * 4)]);
    for (const c of [-width / 2 + 0.25, width / 2 - 0.25]) put((a0 + a1) / 2, c, d.y - 0.22, a1 - a0, 0.18, 0.18, DARK);
    for (let a = a0 + 0.3; a <= a1; a += 2.6) for (const c of [-width / 2, width / 2]) {
      const px = alongX ? a : mid + c, pz = alongX ? mid + c : a, bottom = Math.max(-1.4, ground(px, pz) - 0.3), top = d.y + (rails ? 0.95 : 0.22);
      if (top > bottom) post(s, px, pz, top - bottom, 0.14, DARK, bottom);
    }
    if (rails) for (const c of [-width / 2, width / 2]) put((a0 + a1) / 2, c, d.y + 0.8, a1 - a0, 0.1, 0.1, WOOD);
  };
  const [jetty, pier, bridge] = DECKS;
  deck(b, jetty);
  deck(b, pier);
  for (const [x, z] of [[2.35, 42], [5.65, 49], [2.35, 56.4], [5.65, 56.4]]) lampPost(x, z, pier.y);
  for (const [px, pz] of [[2.6, 54], [5.4, 45]]) b.add('planks', G.cyl(0.28, 0.24, 0.55, 8), WOOD, { p: [px, pier.y + 0.27, pz] });
  staged(1, 99, (s) => {
    deck(s, bridge, { rails: true });
    for (const x of [46, 57]) for (const z of [-4.9, -2.1]) lantern(s, x, bridge.y + 1.15, z, 0.8);
  });
  for (const x of [46, 57]) light(x, bridge.y + 1.2, -4.9, '#ffbe5c', 6, 1.3, { stage: 1 });
  const loose = [];
  const broken = staged(0, 0, (s) => {
    deck(s, bridge, { from: 41, to: 45.5 });
    deck(s, bridge, { from: 59, to: 62 });
    for (const [x, tilt] of [[46.2, 0.5], [58.2, -0.45]]) s.add('planks', G.box(0.45, 0.1, 2.6), DARK, { p: [x, bridge.y - 0.5, -3.5], r: [0, 0.2, tilt] });
    s.add('planks', G.box(1.2, 0.08, 0.35), WOOD, { p: [51, 0.05, -2.8], r: [0, 0.7, 0] });
    for (const dz of [-0.9, 0.9]) post(s, 40.4, -3.5 + dz, 1.3, 0.09);
    s.add('planks', G.box(0.14, 0.3, 2.2), '#d9a441', { p: [40.4, ground(40.4, -3.5) + 0.95, -3.5] });
  });
  // New planks appear as the village works on the bridge.
  const planks = [PALE, '#c2905a'].map((c) => new Bake().add('planks', G.box(0.44, 0.11, 3.1), c).geometry('planks'));
  for (let i = 0; i < 22; i++) {
    const m = new THREE.Mesh(planks[(i * 7) % 3 % 2], M.planks);
    m.position.set(45.8 + i * 0.6, bridge.y - 0.07, -3.5);
    broken.add(m);
    loose.push(m);
  }

  // A small moored boat by the pier.
  {
    const boat = new Bake();
    boat.add('planks', G.box(1.3, 0.22, 2.6), WOOD, { p: [0, 0.05, 0] });
    for (const s of [-1, 1]) boat.add('planks', G.box(0.14, 0.42, 2.7), '#c8553d', { p: [s * 0.7, 0.22, 0], r: [0, 0, -s * 0.25] });
    boat.add('planks', G.box(1.3, 0.42, 0.14), '#c8553d', { p: [0, 0.22, -1.33] });
    boat.add('planks', G.cone(0.82, 1.1, 4), '#c8553d', { p: [0, 0.2, 1.82], r: [Math.PI / 2, Math.PI / 4, 0], s: [1.05, 1, 0.32] });
    boat.add('planks', G.box(1.3, 0.08, 0.3), PALE, { p: [0, 0.36, -0.2] });
    boat.add('planks', G.box(0.08, 0.05, 2.2), PALE, { p: [0.45, 0.45, 0.1], r: [0, 0.4, 0] });
    const g = boat.build(M);
    g.children.forEach((c) => { c.matrixAutoUpdate = true; });
    g.position.set(7.4, 0, 51);
    root.add(g);
    animated.push((t) => { g.position.y = 0.02 + Math.sin(t * 1.4) * 0.05; g.rotation.set(Math.sin(t * 1.1) * 0.03, 0.15, Math.sin(t * 0.9) * 0.05); });
  }

  // Pond dressing: reeds, lily pads, and stones at the edge.
  for (const p of PONDS) {
    const onJetty = (x, z) => p.id === 'pond' && x > -25 && z > 2.4 && z < 7.6;
    if (p.id === 'pond') {
      for (let i = 0; i < 90; i++) {
        const a = Math.floor(i / 6) * 0.71 + rand(-0.12, 0.12), rad = p.r + rand(-1.3, -0.5), x = p.x + Math.cos(a) * rad, z = p.z + Math.sin(a) * rad;
        if (onJetty(x, z)) continue;
        const h = rand(0.8, 1.5);
        b.add('flat', G.cone(0.05, h, 4), ['#8cab4a', '#6f9440', '#a5b95c'][i % 3], { p: [x, p.level + h / 2 - 0.15, z], r: [rand(-0.12, 0.12), 0, rand(-0.12, 0.12)] });
        if (i % 4 === 0) b.add('flat', G.cyl(0.07, 0.07, 0.3, 5), '#7a4b32', { p: [x, p.level + h, z] });
      }
      for (let i = 0; i < 13; i++) {
        const a = rand(0, 6.28), rad = rand(2, p.r - 2.2), x = p.x + Math.cos(a) * rad, z = p.z + Math.sin(a) * rad;
        b.add('flat', new THREE.CylinderGeometry(rand(0.3, 0.55), 0.3, 0.04, 9, 1, false, 0, 5.6), '#5f9a4c', { p: [x, p.level + 0.04, z], r: [0, rand(0, 6), 0] });
        if (i % 3 === 0) { b.add('flat', G.cone(0.17, 0.18, 6), '#f3b6c4', { p: [x, p.level + 0.15, z] }); b.add('glow', G.ico(0.05), '#ffe27a', { p: [x, p.level + 0.26, z] }); }
      }
      lampPost(-17.6, 3.3);
    }
    for (let i = 0; i < 26; i++) {
      const a = i / 26 * 6.283 + rand(-0.1, 0.1), rad = p.r + (p.id === 'pond' ? rand(-0.3, 0.3) : 0.1), x = p.x + Math.cos(a) * rad, z = p.z + Math.sin(a) * rad;
      if (onJetty(x, z)) continue;
      if (p.id === 'moonwell') b.add('stone', G.box(1.05, rand(0.5, 0.65), 0.55), ['#d5d9e6', '#c2c8da'][i % 2], { p: [x, p.level + 0.2, z], r: [0, -a + Math.PI / 2, 0] });
      else if (i % 2) b.add('stone', G.blob(rand(0.22, 0.5), 0, 0.25, 'shore' + i), STONE2, { p: [x, Math.max(ground(x, z), p.level) - 0.05, z], s: [1, 0.6, 1] });
    }
  }
  // The Moonwell glows; its rune posts glow with it.
  {
    const p = PONDS[1];
    const pool = new THREE.Mesh(new THREE.CircleGeometry(p.r - 0.8, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#9fe8ff', transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }));
    pool.position.set(p.x, p.level + 0.06, p.z);
    root.add(pool);
    animated.push((t, { night }) => { pool.material.opacity = (0.08 + 0.32 * night) * (1 + Math.sin(t * 1.3) * 0.15); });
    light(p.x, p.level + 1.2, p.z, '#8fd8ff', 16, 0);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.2566 + 0.5, x = p.x + Math.cos(a) * 6, z = p.z + Math.sin(a) * 6;
      b.add('stone', G.cyl(0.18, 0.28, 1.3, 5), '#c2c8da', { p: [x, ground(x, z) + 0.6, z] });
      b.add('glow', G.ico(0.17), '#a8ecff', { p: [x, ground(x, z) + 1.45, z] });
      light(x, ground(x, z) + 1.45, z, '#8fd8ff', 0, 1.1);
    }
  }

  // The Old Stacks: broken arches, shelves in the grass, pages that will not settle.
  {
    const cx = -20, cz = -27;
    const arch = (x, z, turn, whole, h = 2.8) => {
      const y = ground(x, z) - 0.1, ux = Math.cos(turn), uz = -Math.sin(turn);
      for (const s of [-1, 1]) {
        const tall = whole || s < 0 ? h : h * 0.55;
        b.add('stone', G.box(0.7, tall, 0.7), STONE, { p: [x + ux * s * 1.35, y + tall / 2, z + uz * s * 1.35], r: [0, turn, 0] });
        b.add('stone', G.box(0.95, 0.25, 0.95), STONE2, { p: [x + ux * s * 1.35, y + 0.12, z + uz * s * 1.35], r: [0, turn, 0] });
      }
      for (let i = 0; i <= (whole ? 6 : 3); i++) {
        const a = Math.PI - i / 6 * Math.PI, dx = Math.cos(a) * 1.35, dy = Math.sin(a) * 1.1;
        b.add('stone', G.box(0.68, 0.5, 0.66), i % 2 ? STONE : '#bcae92', { p: [x + ux * dx, y + h + dy, z + uz * dx], r: [0, turn, a - Math.PI / 2] });
      }
      for (let i = 0; i < 4; i++) b.add('flat', G.blob(rand(0.14, 0.26), 0, 0.3, 'ivy' + x + i), '#6f9440', { p: [x - ux * 1.35 + rand(-0.3, 0.3), y + rand(0.3, h), z - uz * 1.35 + rand(0.15, 0.4)] });
    };
    arch(cx, cz - 8.6, 0, true, 3.2); arch(cx - 6.4, cz - 5.6, 0.75, false); arch(cx + 6.6, cz - 5.4, -0.75, true); arch(cx - 9, cz + 1, 1.57, false); arch(cx + 9, cz + 1.4, -1.5, false);
    for (const [dx, dz, turn, tip] of [[-4.6, -5.4, 0.55, 0], [4.4, -6.4, -0.3, 0.1], [-7.2, -1.4, 1.35, -0.16], [7.3, -1.2, -1.25, 0], [1.2, -7.4, 0.05, -0.05]]) {
      const x = cx + dx, z = cz + dz, y = ground(x, z) - 0.15, shelf = new Bake();
      shelf.add('planks', G.box(1.9, 2.2, 0.12), DARK, { p: [0, 1.1, -0.22] });
      for (const s of [-0.95, 0.95]) shelf.add('planks', G.box(0.12, 2.3, 0.55), WOOD, { p: [s, 1.15, 0] });
      for (let row = 0; row < 3; row++) {
        shelf.add('planks', G.box(1.95, 0.1, 0.55), WOOD, { p: [0, 0.2 + row * 0.7, 0] });
        for (let bx = -0.82; bx < 0.8;) {
          const bw = rand(0.09, 0.19), bh = rand(0.34, 0.55);
          if (r() < 0.85) shelf.add('flat', G.box(bw, bh, 0.34), ['#a8473a', '#3f6f9f', '#4f8a5b', '#d9a441', '#7a5a92', '#e9e2d0'][Math.floor(r() * 6)], { p: [bx + bw / 2, 0.25 + row * 0.7 + bh / 2, 0] });
          bx += bw + 0.015;
        }
      }
      shelf.add('planks', G.box(2.1, 0.14, 0.62), WOOD, { p: [0, 2.3, 0] });
      for (const [key, list] of shelf.parts) for (const q of list) {
        q.g.rotateZ(tip); q.g.rotateY(turn); q.g.translate(x, y, z);
        if (!b.parts.has(key)) b.parts.set(key, []);
        b.parts.get(key).push(q);
      }
    }
    for (let i = 0; i < 26; i++) { const a = rand(0, 6.28), rad = rand(3, 9.5), x = cx + Math.cos(a) * rad, z = cz + Math.sin(a) * rad; b.add('flat', G.box(rand(0.3, 0.45), rand(0.07, 0.13), rand(0.4, 0.55)), ['#a8473a', '#3f6f9f', '#4f8a5b', '#d9a441'][i % 4], { p: [x, ground(x, z) + 0.06, z], r: [0, rand(0, 6), rand(-0.1, 0.1)] }); }
    const pages = new THREE.InstancedMesh(G.plane(0.34, 0.45), new THREE.MeshLambertMaterial({ color: '#fbf3da', emissive: '#6b644c', side: THREE.DoubleSide }), 34);
    const seeds = Array.from({ length: 34 }, () => [rand(0, 6.28), rand(1, 8), rand(0.6, 3.4), rand(0.5, 1.4)]);
    const o = new THREE.Object3D();
    pages.frustumCulled = false;
    root.add(pages);
    animated.push((t) => {
      seeds.forEach(([a, rad, h, sp], i) => {
        const q = a + t * 0.09 * sp, x = cx + Math.cos(q) * rad, z = cz + Math.sin(q) * rad;
        o.position.set(x, ground(x, z) + h + Math.sin(t * sp + a) * 0.35, z);
        o.rotation.set(Math.sin(t * sp + a) * 0.9 - 0.6, q * 2, Math.cos(t * 0.7 + a) * 0.5);
        o.updateMatrix();
        pages.setMatrixAt(i, o.matrix);
      });
      pages.instanceMatrix.needsUpdate = true;
    });
    light(cx, ground(cx, cz) + 2.5, cz, '#ffe2a0', 9, 0);
    lampPost(-15.2, -20.6);
  }

  // Chess grove: stone tables with stools, an old tree with an owl, a worn knight.
  {
    for (let i = 0; i < 3; i++) {
      const { x, z } = at('table' + i), y = ground(x, z);
      b.add('stone', G.cyl(0.42, 0.6, 0.72, 7), STONE2, { p: [x, y + 0.35, z] });
      b.add('stone', G.cyl(1.1, 1, 0.16, 12), STONE, { p: [x, y + 0.76, z] });
      b.add('flat', G.box(1.5, 0.04, 1.5), DARK, { p: [x, y + 0.85, z] });
      for (let f = 0; f < 8; f++) for (let k = 0; k < 8; k++) b.add('flat', G.box(0.175, 0.02, 0.175), (f + k) % 2 ? '#80553a' : '#cfa767', { p: [x - 0.6125 + f * 0.175, y + 0.875, z - 0.6125 + k * 0.175] });
      for (const s of [-1, 1]) b.add('stone', G.cyl(0.3, 0.36, 0.5, 8), STONE2, { p: [x, y + 0.18, z + s * 1.45] });
    }
    const tx = 33.4, tz = 3.2, ty = ground(tx, tz) - 0.2;
    b.add('planks', G.cyl(0.55, 0.95, 3.4, 7), '#7d5238', { p: [tx, ty + 1.7, tz] });
    for (let i = 0; i < 5; i++) b.add('planks', G.cone(0.28, 1.3, 5), '#7d5238', { p: [tx + Math.cos(i * 1.26) * 0.85, ty + 0.3, tz + Math.sin(i * 1.26) * 0.85], r: [Math.sin(i * 1.26) * 1.25, 0, -Math.cos(i * 1.26) * 1.25] });
    b.add('planks', G.cyl(0.14, 0.22, 2.4, 5), '#7d5238', { p: [tx - 1.2, ty + 2.9, tz + 0.55], r: [0.4, 0, 1.15] });
    for (const [dx, dy, dz, s, c] of [[0, 5, 0, 2.3, '#5f9148'], [-1.7, 4.4, -0.3, 1.5, '#73a44e'], [1.8, 4.3, 0.2, 1.6, '#6a9c4a'], [0.4, 6.3, -0.4, 1.4, '#83b056'], [0.2, 4.2, -1.6, 1.4, '#557f42']]) b.add('flat', G.blob(s, 1, 0.16, 'oak' + dx + dy), c, { p: [tx + dx, ty + dy, tz + dz], s: [1, 0.8, 1] });
    const ox = tx - 2.1, oy = ty + 3.5, oz = tz + 0.95;
    b.add('flat', G.blob(0.34, 1, 0.05, 'owl'), '#8a6648', { p: [ox, oy, oz], s: [1, 1.25, 0.95] });
    b.add('flat', G.ico(0.22, 1), '#e6d3ae', { p: [ox, oy - 0.08, oz + 0.18], s: [1, 1.2, 0.6] });
    for (const s of [-1, 1]) {
      b.add('glow', G.cyl(0.1, 0.1, 0.05, 8), '#ffd34d', { p: [ox + s * 0.12, oy + 0.17, oz + 0.3], r: [Math.PI / 2, 0, 0] });
      b.add('flat', G.ico(0.045), '#1d1a18', { p: [ox + s * 0.12, oy + 0.17, oz + 0.34] });
      b.add('flat', G.cone(0.09, 0.22, 4), '#8a6648', { p: [ox + s * 0.19, oy + 0.47, oz], r: [0, 0, -s * 0.3] });
    }
    b.add('flat', G.cone(0.06, 0.14, 4), '#e0903a', { p: [ox, oy + 0.08, oz + 0.34], r: [2.2, 0, 0] });
    // Giant knight, weathered.
    const kx = 19.6, kz = 17.2, ky = ground(kx, kz) - 0.1;
    const knight = new Bake(), S = '#b9b5a2', S2 = '#a5a390';
    knight.add('stone', G.cyl(1.25, 1.45, 0.55, 8), S2, { p: [0, 0.25, 0] });
    knight.add('stone', G.cyl(0.95, 1.1, 0.4, 8), S, { p: [0, 0.7, 0] });
    knight.add('stone', G.cyl(0.55, 0.85, 1.5, 7), S, { p: [0, 1.6, -0.1] });
    knight.add('stone', G.box(0.75, 1.35, 0.9), S, { p: [0, 2.5, 0], r: [0.3, 0, 0] });
    knight.add('stone', G.box(0.7, 0.75, 1.35), S, { p: [0, 3.15, 0.5], r: [0.38, 0, 0] });
    knight.add('stone', G.box(0.55, 0.45, 0.45), S2, { p: [0, 2.82, 1.16], r: [0.38, 0, 0] });
    for (const s of [-1, 1]) { knight.add('stone', G.cone(0.17, 0.55, 4), S, { p: [s * 0.2, 3.75, 0.1] }); knight.add('flat', G.ico(0.08), '#59574c', { p: [s * 0.36, 3.3, 0.72] }); }
    for (let i = 0; i < 5; i++) knight.add('stone', G.box(0.18, 0.45, 0.4), S2, { p: [0, 3.55 - i * 0.38, -0.2 - i * 0.14], r: [-0.45, 0, 0] });
    for (let i = 0; i < 8; i++) knight.add('flat', G.blob(rand(0.14, 0.3), 0, 0.3, 'k' + i), '#7c9a58', { p: [Math.cos(i * 0.9) * 1.1, 0.45 + (i % 3) * 0.18, Math.sin(i * 0.9) * 1.1], s: [1, 0.5, 1] });
    const kg = knight.build(M);
    kg.children.forEach((c) => { c.matrixAutoUpdate = true; });
    kg.position.set(kx, ky, kz);
    kg.rotation.y = 2.3;
    root.add(kg);
    lampPost(27, 10.6);
    // Puzzle Stump: a wide stump with a position left on it.
    const px = 35.2, pz = 14.3, py = ground(px, pz);
    b.add('planks', G.cyl(0.72, 0.95, 0.85, 9), '#8a5c3c', { p: [px, py + 0.38, pz] });
    b.add('flat', G.cyl(0.68, 0.68, 0.06, 9), '#e2bd82', { p: [px, py + 0.83, pz] });
    for (let i = 0; i < 5; i++) b.add('planks', G.cone(0.2, 0.8, 4), '#8a5c3c', { p: [px + Math.cos(i * 1.3) * 0.9, py + 0.12, pz + Math.sin(i * 1.3) * 0.9], r: [Math.sin(i * 1.3) * 1.35, 0, -Math.cos(i * 1.3) * 1.35] });
    for (const [dx, dz, c] of [[-0.25, 0.1, '#f6efdc'], [0.2, -0.2, '#3a332e'], [0.3, 0.28, '#f6efdc']]) { b.add('flat', G.cyl(0.07, 0.11, 0.24, 6), c, { p: [px + dx, py + 0.98, pz + dz] }); b.add('flat', G.ico(0.08), c, { p: [px + dx, py + 1.15, pz + dz] }); }
    for (const [dx, dz] of [[1.2, -0.4], [1.45, 0.05], [-1.1, 0.7]]) { b.add('flat', G.cyl(0.05, 0.07, 0.22, 5), '#f2e8d0', { p: [px + dx, py + 0.1, pz + dz] }); b.add('flat', G.cone(0.19, 0.17, 7), '#c8553d', { p: [px + dx, py + 0.27, pz + dz] }); }
  }

  // Campfire with log seats.
  {
    const { x, z } = CAMPFIRE, y = ground(x, z);
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; b.add('stone', G.blob(0.27, 0, 0.25, 'fire' + i), STONE2, { p: [x + Math.cos(a) * 0.85, y + 0.1, z + Math.sin(a) * 0.85], s: [1, 0.7, 1] }); }
    for (let i = 0; i < 4; i++) b.add('planks', G.cyl(0.11, 0.13, 1.25, 6), DARK, { p: [x, y + 0.3, z], r: [1.05, i * Math.PI / 2 + 0.4, 0] });
    for (const a of [0.2, 1.8, 3.5, 4.9]) b.add('planks', G.cyl(0.3, 0.3, 1.8, 7), WOOD, { p: [x + Math.cos(a) * 2.5, y + 0.27, z + Math.sin(a) * 2.5], r: [0, Math.PI / 2 - a, Math.PI / 2] });
    const flames = [['#ff7a2a', 0.45, 1.15], ['#ffb02e', 0.32, 0.9], ['#ffe58a', 0.19, 0.6]].map(([c, rad, h], i) => {
      const m = new THREE.Mesh(G.cone(rad, h, 6).translate(0, h / 2, 0), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9 - i * 0.08, depthWrite: false }));
      m.position.set(x + (i - 1) * 0.08, y + 0.15, z + i * 0.05);
      m.renderOrder = 2 + i;
      root.add(m);
      return m;
    });
    animated.push((t) => flames.forEach((m, i) => { m.scale.set(1 + Math.sin(t * 11 + i * 2) * 0.12, 1 + Math.sin(t * 8 + i) * 0.22, 1 + Math.cos(t * 9 + i) * 0.12); m.rotation.set(Math.sin(t * 6 + i) * 0.08, t * (1 + i), Math.cos(t * 7 + i) * 0.08); }));
    light(x, y + 1, z, '#ff9838', 24, 4.2, { flicker: 1, always: 0.45 });
  }

  // The Observatory: a building site, then a domed tower.
  {
    const { x, z } = BUILDINGS.find((q) => q.id === 'observatory'), y = ground(x, z);
    staged(0, 1, (s) => {
      s.add('stone', G.cyl(3, 3.1, 0.7, 12), STONE2, { p: [x, y + 0.2, z] });
      for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, h = 0.7 + (i % 3) * 0.55; s.add('stone', G.box(1.6, h, 0.45), STONE, { p: [x + Math.cos(a) * 2.55, y + 0.5 + h / 2, z + Math.sin(a) * 2.55], r: [0, Math.PI / 2 - a, 0] }); }
      for (const [dx, dz] of [[-2.8, 2.8], [2.8, 2.8], [-2.8, -2.8], [2.8, -2.8]]) post(s, x + dx, z + dz, 3.6, 0.09, PALE);
      for (const dz of [-2.8, 2.8]) s.add('planks', G.box(5.8, 0.1, 0.4), PALE, { p: [x, y + 2.7, z + dz] });
      for (let i = 0; i < 6; i++) s.add('stone', G.box(0.7, 0.4, 0.45), STONE, { p: [x - 2 + (i % 3) * 0.75, y + 0.2 + Math.floor(i / 3) * 0.42, z + 4.2] });
      s.add('planks', G.box(1.6, 0.4, 0.8), WOOD, { p: [x + 2, y + 0.25, z + 4.1], r: [0, 0.3, 0] });
    });
    staged(2, 99, (s) => {
      s.add('stone', G.cyl(3, 3.1, 0.6, 12), STONE2, { p: [x, y + 0.2, z] });
      s.add('stone', G.cyl(2.7, 2.85, 3.8, 12), '#e3d6bd', { p: [x, y + 2.3, z] });
      s.add('planks', G.cyl(3, 3, 0.3, 12), DARK, { p: [x, y + 4.25, z] });
      s.add('shingle', new THREE.SphereGeometry(2.75, 12, 5, 0, 6.283, 0, Math.PI / 2), '#4f7d8c', { p: [x, y + 4.4, z] });
      s.add('flat', G.box(0.6, 2.2, 2.3), '#2c3a44', { p: [x, y + 5.9, z + 1.5], r: [-0.75, 0, 0] });
      s.add('flat', G.cyl(0.32, 0.4, 3.2, 8), '#d9a441', { p: [x, y + 6.5, z + 2.1], r: [0.95, 0, 0] });
      s.add('flat', G.cyl(0.44, 0.44, 0.25, 8), DARK, { p: [x, y + 7.42, z + 3.38], r: [0.95, 0, 0] });
      s.add('planks', G.box(1.3, 2, 0.2), WOOD, { p: [x, y + 1.5, z + 2.82] });
      for (const a of [-1.05, 1.05, 2.3, -2.3, 3.14]) s.add('glow', G.box(0.65, 0.85, 0.12), WARM, { p: [x + Math.sin(a) * 2.76, y + 2.7, z + Math.cos(a) * 2.76], r: [0, a, 0] });
      lantern(s, x - 1.1, y + 2.4, z + 3, 0.9);
    });
    light(x - 1.1, y + 2.4, z + 3.1, '#ffbe5c', 10, 1.5, { stage: 2 });
  }

  // Signposts where paths fork.
  for (const [x, z, turn] of [[-2.6, 9.8, 0.3], [11, 5.4, -0.9], [39, -0.8, 1.2]]) {
    const y = ground(x, z);
    post(b, x, z, 1.5, 0.08);
    for (let i = 0; i < 2; i++) b.add('planks', G.box(0.95, 0.26, 0.14), PALE, { p: [x + 0.2 * (i ? -1 : 1), y + 1.38 - i * 0.3, z], r: [0, turn + i * 2.1, 0] });
  }

  root.add(b.build(M));
  return {
    root, lights,
    setVillage(v) {
      for (const s of stages) s.g.visible = v.stage >= s.from && v.stage <= s.to;
      const share = v.stage === 0 ? v.have / Math.max(1, v.need) : 0;
      loose.forEach((m, i) => { m.visible = i < share * loose.length * 0.85; });
    },
    animate(t, ctx) { for (const f of animated) f(t, ctx); },
  };
}
