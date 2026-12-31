// Procedural pixel art. Everything is painted on a 32x32 grid, then shaded and inked.
import { speciesById } from '../shared/species.js';
import { COLORS, item } from '../shared/items.js';

const N = 32, INK = '#2d2a26', PAPER = '#f4ecd8', WHITE = '#fdfaf0';
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, t) => { const x = hex(a), y = hex(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const dark = (c, t = 0.3) => mix(c, INK, t);
const light = (c, t = 0.35) => mix(c, '#fffdf2', t);

class Pix {
  g = Array(N * N).fill(null);
  top = []; // eyes and sparkles, painted after shading
  wires = []; // legs, feelers and symbols: one pixel wide, behind the body, never outlined
  wire(pts, c = INK) {
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
      for (let k = 0; k <= n; k++) this.wires.push([Math.round(x0 + ((x1 - x0) * k) / n), Math.round(y0 + ((y1 - y0) * k) / n), c]);
    }
  }
  get(x, y) { return x < 0 || y < 0 || x >= N || y >= N ? null : this.g[y * N + x]; }
  // clip: only paint where something already is
  set(x, y, c, clip) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= N || y >= N || (clip && !this.g[y * N + x])) return;
    this.g[y * N + x] = c;
  }
  fill(test, c, clip) { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (test(x, y)) this.set(x, y, c, clip); }
  ell(cx, cy, rx, ry, c, clip) { this.fill((x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.05, c, clip); }
  // an ellipse with its own ink edge where it overlaps what is already there
  part(cx, cy, rx, ry, c) { this.ell(cx, cy, rx + 1, ry + 1, INK, true); this.ell(cx, cy, rx, ry, c); }
  rect(x, y, w, h, c, clip) { this.fill((a, b) => a >= x && a < x + w && b >= y && b < y + h, c, clip); }
  poly(pts, c, clip) {
    this.fill((x, y) => {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[j];
        if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
      }
      return inside;
    }, c, clip);
    for (let i = 0; i < pts.length; i++) this.line(...pts[i], ...pts[(i + 1) % pts.length], c, 1, clip);
  }
  line(x0, y0, x1, y1, c, w = 1, clip) {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
      for (let a = 0; a < w; a++) for (let b = 0; b < w; b++) this.set(x + a, y + b, c, clip);
    }
  }
  path(pts, c, w = 1) { for (let i = 1; i < pts.length; i++) this.line(...pts[i - 1], ...pts[i], c, w); }
  dot(x, y, c) { this.top.push([x, y, c]); }
  eye(x, y, big) {
    const w = big ? 3 : 2;
    for (let a = 0; a < w; a++) for (let b = 0; b < w; b++) this.dot(x + a, y + b, WHITE);
    for (let a = 0; a < w - 1; a++) for (let b = 0; b < w - 1; b++) this.dot(x + a, y + 1 + b, INK);
  }
  render({ size = 32, silhouette = false, dotted = false } = {}) {
    const out = this.g.map((c, i) => {
      const x = i % N, y = (i / N) | 0;
      if (!c) return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => this.get(x + a, y + b)) ? INK : null;
      if (silhouette) return '#b0a38a';
      if (c === INK) return c;
      if (!this.get(x, y + 1) || !this.get(x, y + 2) || !this.get(x + 2, y + 1)) return dark(c, 0.24);
      if (!this.get(x, y - 2) || !this.get(x - 2, y - 1)) return light(c, 0.3);
      return c;
    });
    for (const [x, y, c] of this.wires) if (x >= 0 && y >= 0 && x < N && y < N && !this.g[y * N + x]) out[y * N + x] = c;
    if (silhouette) out.forEach((c, i) => { if (c === INK) out[i] = '#6b6255'; });
    else for (const [x, y, c] of this.top) if (x >= 0 && y >= 0 && x < N && y < N) out[y * N + x] = c;
    if (dotted) out.forEach((c, i) => { out[i] = c === INK && ((i % N) + ((i / N) | 0)) % 4 < 2 ? INK : null; });
    return toCanvas(out, size);
  }
}

function toCanvas(px, size) {
  const k = Math.max(1, Math.ceil((size * 2) / N));
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = N * k;
  canvas.style.width = canvas.style.height = size + 'px';
  canvas.style.imageRendering = 'pixelated';
  canvas.setAttribute('aria-hidden', 'true');
  const g = canvas.getContext('2d');
  px.forEach((c, i) => { if (c) { g.fillStyle = c; g.fillRect((i % N) * k, ((i / N) | 0) * k, k, k); } });
  return canvas;
}

// ---- body shapes. Fish face left. a is the main colour, b the second ----
const tail = (p, x, y, h, c, len = 7) => p.poly([[x, y], [x + len, y - h], [x + len - 3, y], [x + len, y + h]], c);

const SHAPES = {
  fish(p, a, b, o = {}) {
    const ry = o.ry ?? 7;
    tail(p, 21, 16, 7, dark(a, 0.15), 8);
    p.poly([[11, 16 - ry], [19, 16 - ry - 4], [21, 16 - ry + 3]], dark(a, 0.15));
    p.poly([[13, 16 + ry - 1], [18, 16 + ry + 3], [20, 16 + ry - 2]], dark(a, 0.15));
    p.ell(13.5, 16, 11, ry, a);
    p.ell(12, 16 + ry * 0.75, 10, ry * 0.55, b, true);
    p.line(9, 12, 10, 19, dark(a, 0.3), 1, true);
    p.part(14, 18, 3, 1.6, b);
    p.eye(5, 13, true);
    p.dot(3, 18, INK); p.dot(4, 18, INK);
  },
  koi(p, a, b) {
    p.poly([[20, 15], [30, 6], [27, 15], [31, 24], [21, 18]], b);
    p.poly([[10, 10], [18, 5], [21, 11]], b);
    p.poly([[10, 21], [8, 28], [16, 23]], b);
    p.ell(13.5, 16, 11, 7.5, a);
    for (const [x, y, rx, ry] of [[13, 11, 4, 3], [20, 17, 3, 4], [7, 12, 2, 2]]) p.ell(x, y, rx, ry, b, true);
    p.eye(5, 14);
    p.line(3, 19, 1, 23, INK); p.line(6, 20, 6, 24, INK);
  },
  pike(p, a, b) {
    tail(p, 23, 16, 6, dark(a), 8);
    p.poly([[18, 12], [23, 6], [25, 13]], dark(a));
    p.poly([[18, 20], [22, 25], [25, 19]], dark(a));
    p.poly([[1, 16], [8, 12], [20, 11], [26, 15], [26, 17], [20, 21], [8, 20]], a);
    p.poly([[2, 17], [10, 18], [24, 18], [18, 21], [8, 20]], b, true);
    for (const x of [12, 16, 20]) p.line(x, 12, x - 2, 16, b, 1, true);
    p.line(2, 17, 9, 17, INK);
    p.eye(8, 13);
  },
  flat(p, a, b) {
    tail(p, 23, 17, 6, dark(a), 7);
    p.ell(14, 17, 12, 10, dark(a, 0.12));
    p.ell(14, 17, 9.5, 7.5, a);
    for (const [x, y] of [[12, 21], [18, 15], [20, 21], [14, 12], [9, 19]]) p.ell(x, y, 1.4, 1.4, b, true);
    p.eye(6, 13, true); p.eye(11, 11, true);
    p.line(5, 19, 9, 20, INK);
  },
  puffer(p, a, b) {
    tail(p, 24, 16, 5, dark(a), 7);
    for (let i = 0; i < 12; i++) {
      const t = (i / 12) * Math.PI * 2, x = 14 + Math.cos(t) * 10, y = 16 + Math.sin(t) * 10;
      p.line(x, y, 14 + Math.cos(t) * 13.5, 16 + Math.sin(t) * 13.5, dark(a, 0.4));
    }
    p.ell(14, 16, 10.5, 10.5, a);
    p.ell(13, 22, 9, 6, b, true);
    for (const [x, y] of [[17, 9], [21, 13], [12, 8]]) p.ell(x, y, 1, 1, dark(a, 0.35), true);
    p.eye(7, 11, true); p.eye(15, 11, true);
    p.ell(10, 19, 2, 1.6, INK); p.dot(10, 19, light(a));
    p.part(20, 19, 2.5, 1.5, b);
  },
  angler(p, a, b) {
    tail(p, 23, 19, 5, dark(a), 7);
    p.path([[13, 9], [10, 3], [6, 2], [4, 5]], dark(a, 0.2));
    p.ell(15, 19, 11, 10, a);
    p.poly([[2, 18], [15, 21], [6, 27]], INK);
    for (const x of [5, 8, 11]) { p.dot(x, 20, WHITE); p.dot(x, 21, WHITE); }
    p.dot(6, 25, WHITE); p.dot(9, 24, WHITE);
    p.eye(11, 12, true);
    p.part(4, 7, 2.6, 2.6, b);
    p.dot(3, 6, WHITE);
    for (const [x, y] of [[20, 14], [22, 21], [17, 25]]) p.ell(x, y, 1, 1, light(a, 0.25), true);
  },
  eel(p, a, b) {
    const spine = (x) => 17 + Math.sin((x - 5) / 3.8) * 6;
    for (let x = 8; x <= 29; x++) p.ell(x, spine(x), 3, x > 24 ? 4.6 - (x - 24) * 0.6 : 4.4, a);
    for (let x = 10; x <= 27; x++) p.line(x, spine(x) + 2, x, spine(x) + 3, b, 1, true);
    for (let x = 12; x <= 26; x += 4) p.set(x, spine(x) - 1, light(a, 0.4), true);
    const y = Math.round(spine(8));
    p.part(7, y, 6, 5.5, a);
    p.eye(4, y - 4, true);
    p.line(2, y + 2, 7, y + 2, INK);
  },
  newt(p, a, b) {
    p.path([[19, 21], [25, 22], [29, 18], [28, 13], [24, 13]], a, 3);
    for (const x of [11, 20]) { p.rect(x, 23, 3, 5, dark(a, 0.15)); p.rect(x - 2, 27, 5, 2, b); }
    p.ell(16, 21, 8, 5, a);
    p.ell(15, 24, 7, 2.5, b, true);
    p.part(9, 15, 7.5, 6.5, a);
    for (const [x, y] of [[15, 19], [19, 21], [23, 22]]) p.ell(x, y, 1.1, 1.1, b, true);
    p.eye(4, 12, true); p.eye(10, 11, true);
    p.line(3, 18, 9, 19, INK);
  },
  crab(p, a, b) {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) p.path([[15.5 + s * 6, 20 + i], [15.5 + s * (11 + i), 21 + i * 2], [15.5 + s * (11 + i), 25 + i * 2]], dark(a, 0.15), 1);
      p.line(15.5 + s * 7, 17, 15.5 + s * 11, 10, dark(a, 0.1), 2);
      p.ell(15.5 + s * 11, 8, 4, 4, a);
      p.poly([[15.5 + s * 11, 8], [15.5 + s * 9, 2], [15.5 + s * 13, 3]], null);
      p.line(15.5 + s * 4, 15, 15.5 + s * 4, 11, a, 2);
      p.eye(15 + s * 4, 9);
    }
    p.ell(15.5, 20, 9, 6, a);
    p.ell(15.5, 24, 7, 2.5, b, true);
    p.line(13, 20, 18, 20, INK);
    for (const x of [11, 15, 20]) p.set(x, 17, b, true);
  },
  snail(p, a, b) {
    p.ell(14, 25, 12, 3, b);
    p.part(6, 21, 4, 5, b);
    p.line(4, 17, 2, 10, b, 2); p.line(8, 17, 10, 10, b, 2);
    p.ell(3, 9, 1.6, 1.6, b); p.ell(11, 9, 1.6, 1.6, b);
    p.part(19, 16, 10, 9.5, a);
    for (let t = 0; t < 14; t += 0.12) p.set(19 + Math.cos(t) * t * 0.62, 16 + Math.sin(t) * t * 0.6, dark(a, 0.45), true);
    p.eye(2, 8); p.eye(10, 8); p.dot(4, 22, INK); p.dot(5, 23, INK); p.dot(6, 23, INK);
  },
  urchin(p, a, b) {
    for (let i = 0; i < 17; i++) {
      const t = (i / 17) * Math.PI * 2, r = i % 2 ? 14 : 12;
      p.line(15.5, 17, 15.5 + Math.cos(t) * r, 17 + Math.sin(t) * r * 0.95, i % 2 ? a : b);
    }
    p.part(15.5, 18, 7, 6.5, a);
    p.eye(11, 15, true); p.eye(18, 15, true);
    p.dot(14, 21, INK); p.dot(15, 22, INK); p.dot(16, 22, INK); p.dot(17, 21, INK);
  },
  ray(p, a, b) {
    p.path([[16, 21], [20, 26], [17, 29], [21, 31]], dark(a), 2);
    p.poly([[16, 3], [22, 12], [31, 15], [23, 20], [16, 24], [9, 20], [1, 15], [10, 12]], a);
    p.ell(16, 15, 4, 8, light(a, 0.15), true);
    for (const [x, y] of [[7, 15], [25, 15], [11, 19], [21, 19], [16, 20]]) p.ell(x, y, 1.2, 1, b, true);
    p.eye(12, 9); p.eye(19, 9);
  },
  squid(p, a, b) {
    for (let i = 0; i < 6; i++) {
      const x = 8 + i * 3;
      p.path([[x, 18], [x + (i < 3 ? -2 : 2), 23], [x + (i < 3 ? -1 : 1), 26], [x + (i < 3 ? -4 : 4), 29]], i % 2 ? a : dark(a, 0.15), 2);
    }
    p.poly([[16, 1], [6, 13], [26, 13]], dark(a, 0.1));
    p.ell(16, 13, 7.5, 9, a);
    for (const [x, y] of [[13, 7], [18, 9], [15, 10]]) p.ell(x, y, 1, 1, b, true);
    p.eye(11, 14, true); p.eye(19, 14, true);
    p.dot(15, 19, INK); p.dot(16, 19, INK);
  },
  turtle(p, a, b) {
    for (const [x, y] of [[9, 24], [22, 24]]) p.ell(x, y, 3, 4, b);
    p.ell(28, 21, 3, 1.5, b);
    p.part(6, 17, 4.5, 4.5, b);
    p.rect(9, 8, 19, 15, a);
    p.rect(11, 10, 15, 11, light(a, 0.18), true);
    p.line(18, 10, 18, 20, dark(a, 0.35), 1, true); p.line(11, 15, 25, 15, dark(a, 0.35), 1, true);
    p.line(9, 22, 27, 22, b, 2);
    p.eye(4, 14); p.dot(3, 19, INK); p.dot(4, 19, INK);
  },
  // a klein bottle: the neck bends round, goes back in through the side and meets the floor
  bottle(p, a, b) {
    p.ell(15, 21, 10, 9, a);
    p.poly([[11, 15], [12, 6], [17, 6], [19, 15]], a);
    p.path([[13, 7], [14, 2], [21, 1], [27, 6], [27, 16], [21, 20]], a, 4);
    p.line(19, 19, 25, 19, INK); p.line(21, 24, 17, 28, INK);
    p.path([[22, 21], [17, 23], [15, 29]], light(a, 0.45), 2);
    p.line(9, 18, 9, 24, b, 1, true); p.line(14, 8, 14, 14, b, 1, true);
    p.eye(10, 17, true); p.dot(12, 23, INK); p.dot(13, 24, INK); p.dot(14, 24, INK);
  },
  whale(p, a, b) {
    p.poly([[21, 17], [27, 12], [25, 7], [29, 10], [31, 6], [31, 14], [25, 21]], a);
    p.ell(13, 19, 12, 9, a);
    p.ell(11, 25, 11, 5, b, true);
    for (const x of [6, 10, 14]) p.line(x, 24, x + 3, 28, a, 1, true);
    p.part(16, 22, 3.5, 2, dark(a, 0.15));
    p.eye(6, 17);
    p.line(2, 22, 9, 23, INK);
    p.path([[9, 9], [9, 5], [6, 3]], b); p.path([[9, 5], [12, 3]], b); p.set(4, 5, b); p.set(14, 5, b);
  },
  moth(p, a, b) {
    for (const s of [-1, 1]) {
      const x = (v) => 15.5 + s * v;
      p.poly([[x(2), 12], [x(9), 5], [x(14), 7], [x(13), 15], [x(3), 17]], a);
      p.poly([[x(2), 17], [x(11), 17], [x(10), 25], [x(5), 25]], dark(a, 0.12));
      p.ell(x(9.5), 11, 2.2, 2.2, b, true);
      p.ell(x(7), 21, 1.4, 1.4, b, true);
      p.wire([[x(1), 9], [x(3), 4], [x(6), 2]]);
    }
    p.part(15.5, 17, 2, 8, b);
    p.part(15.5, 10, 2.6, 2.4, b);
    p.eye(13, 9); p.eye(17, 9);
  },
  butterfly(p, a, b) {
    for (const s of [-1, 1]) {
      const x = (v) => 15.5 + s * v;
      p.poly([[x(1), 13], [x(6), 4], [x(13), 3], [x(14), 10], [x(10), 16], [x(1), 17]], a);
      p.poly([[x(1), 17], [x(11), 17], [x(12), 23], [x(8), 28], [x(3), 25]], a);
      p.ell(x(9), 9, 2.6, 3, b, true);
      p.ell(x(7), 22, 2, 2, b, true);
      p.set(x(12), 5, WHITE, true); p.set(x(10), 25, WHITE, true);
      p.wire([[x(1), 9], [x(4), 3], [x(6), 2]]);
    }
    p.rect(14, 9, 4, 17, dark(b, 0.4));
    p.part(15.5, 10, 2.5, 2.5, dark(b, 0.4));
    p.eye(13, 9); p.eye(17, 9);
  },
  beetle(p, a, b) {
    for (const s of [-1, 1]) {
      for (const [y, dy] of [[14, -3], [19, 1], [24, 4]]) p.wire([[15.5 + s * 8, y], [15.5 + s * 12, y + dy], [15.5 + s * 13, y + dy + 3]]);
      p.wire([[15.5 + s * 2, 7], [15.5 + s * 5, 3], [15.5 + s * 8, 3]]);
    }
    p.ell(15.5, 9, 5, 4.5, dark(a, 0.45));
    p.ell(15.5, 19, 9.5, 10, a);
    p.line(15.5, 11, 15.5, 29, dark(a, 0.45), 1, true);
    p.line(8, 14, 23, 14, dark(a, 0.3), 1, true);
    p.eye(12, 7); p.eye(18, 7);
  },
  fly(p, a, b) {
    for (const s of [-1, 1]) {
      p.ell(15.5 + s * 9, 12 + s, 6, 4, b);
      p.line(15.5 + s * 4, 14, 15.5 + s * 12, 10 + s, dark(b, 0.25), 1, true);
      for (const y of [19, 23]) p.wire([[15.5 + s * 5, y], [15.5 + s * 10, y + 2], [15.5 + s * 10, y + 6]]);
    }
    p.ell(15.5, 21, 5.5, 7, a);
    p.line(11, 21, 20, 21, dark(a, 0.3), 1, true); p.line(11, 24, 20, 24, dark(a, 0.3), 1, true);
    p.part(15.5, 12, 6, 4.5, dark(a, 0.15));
    for (const s of [-1, 1]) { p.part(15.5 + s * 4, 11, 2.8, 2.8, '#b8443a'); p.dot(Math.round(14.5 + s * 4), 10, WHITE); }
    p.wire([[14, 7], [11, 3]]); p.wire([[17, 7], [20, 3]]);
  },
  hopper(p, a, b) {
    p.path([[19, 21], [25, 8], [29, 24], [31, 27]], dark(a, 0.25), 2);
    p.path([[9, 21], [7, 28], [4, 28]], dark(a, 0.25)); p.path([[15, 22], [15, 29], [12, 29]], dark(a, 0.25));
    p.ell(18, 20, 10, 4.5, a);
    p.ell(18, 23, 8, 2, b, true);
    p.poly([[12, 16], [28, 18], [16, 20]], light(a, 0.25));
    p.part(8, 17, 5.5, 6, a);
    p.eye(5, 13, true);
    p.wire([[8, 11], [12, 4], [20, 3]]); p.wire([[6, 11], [6, 5], [2, 2]]);
    p.line(4, 21, 8, 21, INK);
  },
  dragonfly(p, a, b) {
    for (const s of [-1, 1]) {
      p.poly([[15.5, 12], [15.5 + s * 13, 5], [15.5 + s * 15, 8], [15.5 + s * 3, 14]], b);
      p.poly([[15.5, 15], [15.5 + s * 14, 17], [15.5 + s * 12, 21], [15.5 + s * 2, 17]], light(b, 0.3));
      p.line(15.5 + s * 4, 12, 15.5 + s * 12, 7, dark(b, 0.2), 1, true);
    }
    p.rect(14, 12, 4, 19, a);
    for (let y = 18; y < 31; y += 3) p.rect(14, y, 4, 1, dark(a, 0.45), true);
    p.part(15.5, 9, 4.5, 3.5, a);
    p.eye(11, 6, true); p.eye(18, 6, true);
  },
  firefly(p, a, b) {
    p.ell(15.5, 23, 9, 8, mix(b, PAPER, 0.4));
    for (const s of [-1, 1]) {
      p.ell(15.5 + s * 8, 13, 5.5, 3.5, '#d9e4e0');
      p.wire([[15.5 + s * 2, 6], [15.5 + s * 5, 2], [15.5 + s * 7, 3]]);
      p.wire([[15.5 + s * 5, 16], [15.5 + s * 9, 19]]);
    }
    p.part(15.5, 15, 4.5, 6, a);
    p.part(15.5, 23, 5.5, 5.5, b);
    p.dot(13, 21, WHITE); p.dot(14, 21, WHITE); p.dot(13, 22, WHITE);
    p.part(15.5, 9, 4, 3.5, a);
    p.eye(12, 8); p.eye(18, 8);
    for (const [x, y] of [[4, 27], [27, 25], [6, 20], [25, 30]]) p.dot(x, y, '#c4901a');
  },
  centipede(p, a, b) {
    const seg = [[27, 26], [22, 27], [17, 25], [15, 20], [18, 16], [22, 13], [20, 8], [14, 8]];
    for (const [x, y] of seg) { p.wire([[x - 5, y - 4], [x + 5, y + 4]]); p.wire([[x - 5, y + 4], [x + 5, y - 4]]); }
    seg.forEach(([x, y], i) => p.part(x, y, 3.2, 3.2, i % 2 ? b : a));
    p.part(9, 9, 5, 5, a);
    p.wire([[7, 4], [4, 1], [1, 2]]); p.wire([[11, 4], [13, 1]]);
    p.eye(5, 6); p.eye(10, 6); p.dot(7, 12, INK); p.dot(8, 12, INK);
  },
};

// Touches that make one creature itself.
const EXTRA = {
  sumfin: (p) => { p.ell(25, 6, 3, 2, '#9fb8c9'); p.poly([[27, 6], [31, 3], [31, 9]], '#9fb8c9'); p.dot(23, 5, INK); p.ell(6, 27, 3, 2, '#9fb8c9'); p.poly([[8, 27], [12, 24], [12, 30]], '#9fb8c9'); p.dot(4, 26, INK); },
  carrycarp: (p) => { p.rect(14, 1, 5, 7, PAPER); p.line(16, 2, 16, 6, INK); p.dot(15, 3, INK); p.line(15, 7, 17, 7, INK); },
  dace: (p, a, b) => p.line(11, 16, 20, 16, b, 2, true),
  plusperch: (p, a, b) => { for (const x of [12, 19]) { p.rect(x - 2, 14, 5, 1, b, true); p.rect(x, 12, 1, 5, b, true); } p.rect(16, 18, 1, 3, b, true); p.rect(15, 19, 3, 1, b, true); },
  newt: (p) => { p.ell(27, 3, 3, 3, '#c8453a'); p.line(27, 0, 28, 1, '#5c7a3a'); },
  abacrab: (p) => { for (const x of [10, 14, 18, 21]) p.dot(x, 19, '#f0c98a'); },
  borrowel: (p) => { p.rect(22, 2, 8, 7, PAPER); p.line(24, 3, 24, 7, INK); p.rect(26, 3, 3, 5, INK); p.rect(27, 4, 1, 3, PAPER); },
  snailbonacci: (p) => { for (const [x, y, r] of [[30, 27, 1], [27, 5, 1.5]]) p.ell(x, y, r, r, '#b9835a'); },
  zerokoi: (p) => { p.ell(15, 16, 4.5, 4.5, '#d8483b', true); p.ell(15, 16, 2.5, 2.5, '#f6f2ea', true); },
  primepike: (p) => { p.wire([[13, 3], [21, 3]]); p.wire([[15, 3], [15, 8]]); p.wire([[19, 3], [19, 8]]); },
  palinfrog: (p, a, b) => {
    for (const [x0, x1] of [[4, 1], [27, 30]]) for (const [y0, y1] of [[10, 6], [13, 12], [16, 18]]) p.line(x0, y0 + 2, x1, y1 + 2, b, 2);
    p.part(23, 15, 7.5, 6.5, a); p.eye(19, 11, true); p.eye(25, 12, true); p.line(22, 18, 28, 19, INK); for (const x of [4, 9, 14, 20, 25, 30]) p.wire([[x === 30 ? 29 : x + 1, 9], [x - 1, 4]], b); p.part(9, 15, 7.5, 6.5, a); p.eye(4, 12, true); p.eye(10, 11, true); p.line(3, 19, 9, 18, INK);
  },
  gaussfish: (p) => { for (const [x, y] of [[13, 2], [16, 4], [19, 2]]) p.rect(x, y, 1, 3, '#c4901a'); p.rect(13, 5, 7, 2, '#c4901a'); },
  timestuna: (p, a, b) => { p.line(14, 12, 20, 18, b, 1, true); p.line(20, 12, 14, 18, b, 1, true); },
  factorfl: (p) => p.line(8, 22, 20, 8, INK, 1, true),
  quotcod: (p, a, b) => { p.line(12, 16, 20, 16, INK, 1, true); p.set(16, 13, INK, true); p.set(16, 19, INK, true); },
  oddurchin: (p) => { for (const [x, y] of [[3, 3], [6, 3], [29, 4]]) p.dot(x, y, '#5b3f6e'); },
  halfbeak: (p, a) => { p.line(0, 18, 8, 17, a, 2); p.line(14, 26, 22, 26, INK); p.line(16, 24, 20, 24, INK); p.line(16, 28, 20, 28, INK); },
  longsquid: (p) => { p.wire([[30, 2], [24, 2], [26, 6], [24, 10]]); },
  irrational: (p) => { p.wire([[24, 3], [31, 3]]); p.wire([[26, 3], [25, 9]]); p.wire([[29, 3], [29, 9]]); },
  hyperbass: (p) => { for (let x = 4; x < 30; x++) p.dot(x, Math.round(31 - 30 / (x * 0.7)), '#1f6f6b'); },
  leviathan: (p) => { for (const [x, y] of [[20, 2], [25, 3], [29, 2]]) { p.dot(x, y, '#2f4a6b'); p.dot(x, y + 1, '#2f4a6b'); } p.line(13, 14, 19, 14, '#9fd0e6', 1, true); },
  rootfish: (p) => { p.wire([[18, 6], [20, 9], [23, 1], [31, 1]]); },
  sinesnake: (p) => { for (let x = 1; x < 31; x += 2) { p.dot(x, 4, '#6b6255'); p.dot(x, 30, '#6b6255'); } },
  mobius: (p, a, b) => { for (const x of [13, 14, 20, 21]) p.line(x, 4, x - 4, 30, b, 1, true); },
  eulerray: (p) => { for (const t of [0.3, 1.2, 2.1, 3, 3.9]) p.dot(Math.round(16 + Math.cos(t) * 4), Math.round(15 - Math.sin(t) * 4), '#ffd98a'); p.dot(12, 15, '#ffd98a'); p.dot(20, 15, '#ffd98a'); },
  pisces: (p) => { for (const [x, y] of [[4, 4], [28, 3], [3, 27], [27, 28]]) { p.dot(x, y, '#1f6f6b'); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.dot(x + a, y + b, '#8fe0ff'); } p.wire([[12, 1], [22, 1]]); p.wire([[15, 1], [14, 6]]); p.wire([[19, 1], [19, 6]]); },
  serif: (p, a, b) => { for (const x of [1, 27]) for (const y of [7, 24]) p.rect(x, y, 4, 2, b); },
  kernblue: (p) => { p.line(14, 29, 17, 29, INK); p.dot(13, 30, INK); p.dot(18, 30, INK); },
  ampersaint: (p) => { for (const [x, y] of [[11, 18], [20, 18], [12, 24], [19, 24]]) p.ell(x, y, 1.6, 1.6, '#2b2320', true); p.wire([[31, 31], [25, 25], [25, 23], [27, 22], [28, 24], [24, 28], [24, 30], [26, 31], [28, 30], [30, 27]]); },
  homerow: (p) => { p.rect(19, 2, 5, 5, PAPER); p.rect(26, 2, 5, 5, PAPER); p.line(20, 3, 22, 3, INK); p.line(20, 3, 20, 5, INK); p.line(28, 3, 28, 5, INK); p.line(27, 5, 28, 5, INK); },
  comma: (p) => { p.ell(16, 29, 1.6, 1.6, INK); p.line(16, 30, 14, 31, INK); },
  wpmoth: (p) => { for (const x of [1, 28]) { p.line(x, 19, x + 2, 19, INK); p.line(x, 22, x + 2, 22, INK); } },
  typo: (p) => { for (let x = 3; x < 29; x++) p.wire([[x, x % 4 < 2 ? 30 : 31], [x, x % 4 < 2 ? 30 : 31]], '#c4532d'); },
  dvorak: (p) => { for (const x of [4, 8, 22, 26]) p.rect(x, 26, 3, 3, PAPER); },
  shiftfly: (p) => { p.poly([[27, 3], [31, 7], [23, 7]], PAPER); p.rect(25, 7, 5, 4, PAPER); },
  pangram: (p) => { for (const s of [-1, 1]) { p.line(15.5 + s, 15, 15.5 + s * 12, 5, INK, 1, true); p.line(15.5 + s, 18, 15.5 + s * 9, 26, INK, 1, true); p.line(15.5 + s * 13, 10, 15.5 + s * 5, 16, INK, 1, true); } },
  etaoin: (p) => { for (const y of [27, 29, 31]) p.wire([[2, y], [9, y]]); p.wire([[22, 29], [30, 29]]); p.wire([[22, 31], [27, 31]]); },
  semicolon: (p) => { p.ell(17, 17, 1.6, 1.6, PAPER); p.rect(16, 21, 3, 3, PAPER); p.line(17, 23, 15, 26, PAPER); },
  offbyone: (p) => { p.wire([[25, 24], [27, 22], [27, 30]]); p.wire([[25, 30], [29, 30]]); p.wire([[1, 26], [5, 26]]); },
  bracketbug: (p) => { p.path([[13, 17], [11, 17], [11, 26], [13, 26]], PAPER); p.path([[18, 17], [20, 17], [20, 26], [18, 26]], PAPER); },
  tabspace: (p) => { p.wire([[20, 4], [28, 4]]); p.wire([[25, 1], [28, 4], [25, 7]]); p.wire([[30, 1], [30, 7]]); },
  mergemoth: (p) => { for (let y = 2; y < 30; y++) for (let x = 17; x < 32; x++) { const c = p.get(x, y); if (c === '#d04f4f') p.set(x, y, '#4f9a5f'); else if (c === '#4f9a5f') p.set(x, y, '#d04f4f'); } for (let x = 19; x < 29; x += 3) p.line(x, 15, x + 1, 15, PAPER, 1, true); p.line(3, 14, 12, 14, PAPER, 1, true); },
  racefly: (p) => { for (let y = 12; y < 30; y += 1) if (p.get(14, y)) p.dot(20, y, y % 2 ? '#c9a03a' : PAPER); },
  regex: (p) => { p.wire([[25, 1], [25, 7]]); p.wire([[22, 2], [28, 6]]); p.wire([[28, 2], [22, 6]]); p.wire([[30, 7], [30, 8]]); },
  locust: (p) => { for (const [y, w] of [[10, 8], [13, 11], [16, 6]]) p.rect(1 + 20, y - 9, w - 1, 2, '#c4532d'); },
  heisenbug: (p) => { for (let y = 0; y < N; y++) for (let x = 17; x < N; x++) if (p.get(x, y) && (x + y) % 2) p.g[y * N + x] = null; },
  firstbug: (p) => { for (const [x, y] of [[0, 20], [20, 0]]) { p.poly([[x, y + 6], [x + 6, y], [x + 11, y + 5], [x + 5, y + 11]], '#d9cfa8'); } p.line(3, 30, 14, 30, INK); p.line(18, 30, 29, 30, INK); },
  segfault: (p) => { for (const s of [-1, 1]) { p.path([[15.5 + s * 3, 8], [15.5 + s * 10, 4], [15.5 + s * 8, 0]], '#3a4152', 2); p.line(15.5 + s * 9, 3, 15.5 + s * 13, 1, '#3a4152', 2); } p.path([[14, 14], [18, 18], [13, 22], [17, 27]], '#ff5a4f'); },
  ellipsis: (p) => { for (const x of [2, 7, 12]) p.ell(x, 30, 1.2, 1.2, '#c4901a'); },
  quotemoth: (p) => { for (const x of [1, 4, 26, 29]) { p.wire([[x + 1, 25], [x + 2, 25], [x, 29]]); p.wire([[x + 1, 26], [x + 2, 26]]); } },
  dashdragon: (p) => { p.wire([[2, 27], [11, 27]]); p.wire([[2, 28], [11, 28]]); },
  interro: (p) => { p.wire([[1, 2], [2, 1], [4, 1], [5, 2], [5, 3], [3, 5], [3, 7]]); p.wire([[3, 9], [3, 10]]); p.wire([[28, 1], [28, 7]]); p.wire([[29, 1], [29, 7]]); p.wire([[28, 9], [28, 10]]); p.wire([[29, 9], [29, 10]]); },
  ligature: (p) => { p.path([[13, 4], [15, 1], [18, 4]], '#1f6f6b'); for (const x of [5, 25]) p.path([[x, 24], [x, 31]], '#9fe0b8'); },
  lorem: (p) => { for (let y = 6; y < 27; y += 3) { p.line(3, y, 11, y, '#6b6255', 1, true); p.line(20, y, 28, y, '#6b6255', 1, true); } },
  finalmoth: (p) => { p.part(15.5, 23, 3, 3, '#ffffff'); for (const [x, y] of [[15, 31], [6, 30], [25, 29], [9, 24], [22, 22]]) p.dot(x, y, '#c4901a'); },
};

export function speciesIcon(speciesId, { size = 48, silhouette = false } = {}) {
  const q = speciesById[speciesId], p = new Pix(), [a, b] = q.colors;
  SHAPES[q.shape](p, a, b);
  EXTRA[speciesId]?.(p, a, b);
  return p.render({ size, silhouette, dotted: speciesId === 'nullmoth' });
}

export function sparkIcon(size = 16) {
  const p = new Pix();
  p.poly([[16, 1], [20, 12], [31, 16], [20, 20], [16, 31], [12, 20], [1, 16], [12, 12]], '#e2a72e');
  p.ell(16, 16, 4, 4, '#ffe9a8');
  return p.render({ size });
}

// ---- things you own ----
const HATS = {
  wizard(p, c) { p.poly([[18, 2], [8, 23], [24, 23]], c); p.poly([[18, 2], [26, 6], [21, 9]], c); p.ell(16, 24, 14, 4, c); p.rect(9, 20, 15, 3, '#e2a72e', true); p.dot(15, 13, '#ffe9a8'); p.dot(14, 14, '#ffe9a8'); p.dot(15, 14, '#ffe9a8'); p.dot(16, 14, '#ffe9a8'); p.dot(15, 15, '#ffe9a8'); },
  none(p) { p.ell(16, 16, 11, 11, '#d8cbb0'); p.line(8, 8, 24, 24, INK, 2); },
  brim(p, c) { p.ell(16, 21, 15, 6, c); p.part(16, 15, 8, 7, c); p.rect(8, 16, 17, 3, dark(c, 0.4), true); },
  beanie(p, c) { p.ell(16, 19, 11, 11, c); p.rect(0, 22, 32, 12, null); p.rect(5, 20, 23, 6, light(c, 0.2)); for (let x = 7; x < 27; x += 3) p.line(x, 20, x, 25, dark(c, 0.2), 1, true); p.ell(16, 6, 3.5, 3.5, PAPER); },
  mushroom(p) { p.rect(11, 16, 10, 12, '#efe3c4'); p.ell(16, 14, 14, 9, '#c8453a'); p.rect(0, 19, 32, 4, null); p.rect(11, 19, 10, 9, '#efe3c4'); for (const [x, y] of [[9, 12], [18, 8], [23, 15], [15, 15]]) p.ell(x, y, 2, 2, PAPER, true); },
  propeller(p, c) { p.ell(16, 23, 11, 9, c); p.rect(0, 26, 32, 8, null); p.poly([[11, 16], [16, 14], [21, 16], [19, 25], [13, 25]], '#e2a72e', true); p.line(16, 8, 16, 14, INK, 1); p.ell(9, 7, 7, 2.2, '#c4532d'); p.ell(23, 7, 7, 2.2, '#1f6f6b'); p.part(16, 7, 2, 2, '#e2a72e'); },
  mortar(p, c) { p.rect(9, 16, 14, 9, dark(c, 0.2)); p.poly([[16, 5], [31, 13], [16, 20], [1, 13]], c); p.ell(16, 12, 2, 1.5, '#e2a72e'); p.path([[16, 12], [27, 16], [27, 25]], '#e2a72e'); p.rect(25, 23, 5, 5, '#e2a72e'); },
  phones(p, c) { p.ell(16, 16, 13, 13, dark(c, 0.3)); p.ell(16, 17, 10, 10, null); p.rect(0, 19, 32, 14, null); p.ell(5, 21, 4, 7, c); p.ell(27, 21, 4, 7, c); p.ell(5, 21, 1.5, 3, PAPER); p.ell(27, 21, 1.5, 3, PAPER); },
  frog(p) { p.ell(9, 10, 5, 5, '#6f9a45'); p.ell(23, 10, 5, 5, '#6f9a45'); p.ell(16, 19, 13, 11, '#6f9a45'); p.ell(16, 24, 8, 8, '#2d2a26'); p.eye(8, 8, true); p.eye(22, 8, true); p.line(13, 14, 19, 14, INK); },
  tophat(p, c) { p.rect(9, 4, 15, 20, dark(c, 0.4)); p.ell(16, 24, 13, 3.5, dark(c, 0.4)); p.rect(9, 18, 15, 4, '#c4532d', true); },
  queen(p) { p.poly([[5, 25], [3, 9], [10, 17], [16, 4], [22, 17], [29, 9], [27, 25]], '#e2a72e'); p.rect(5, 22, 23, 4, '#c4901a'); for (const [x, y] of [[3, 8], [16, 3], [29, 8]]) p.part(x, y, 2, 2, '#f4ecd8'); for (const x of [9, 16, 23]) p.ell(x, 23.5, 1.3, 1.3, '#c4532d', true); },
  halo(p) { p.ell(16, 16, 14, 9, '#e2a72e'); p.ell(16, 14, 6, 3, null); p.line(9, 12, 14, 9, '#fff0b0', 2, true); p.dot(4, 4, '#c4901a'); p.dot(28, 27, '#c4901a'); },
};

const FAMILIARS = {
  none(p) { HATS.none(p); },
  duck(p) { p.ell(17, 22, 11, 7, '#f0c23a'); p.poly([[24, 19], [30, 13], [27, 23]], '#f0c23a'); p.part(11, 12, 6.5, 6.5, '#f0c23a'); p.poly([[1, 13], [7, 11], [7, 17]], '#e07a2a'); p.eye(9, 9, true); p.part(18, 22, 5, 3, '#e2a72e'); },
  cat(p) { p.path([[23, 27], [29, 23], [28, 15]], '#c98a4a', 3); p.ell(17, 23, 8, 7, '#c98a4a'); p.poly([[5, 4], [11, 8], [4, 13]], '#c98a4a'); p.poly([[21, 4], [15, 8], [22, 13]], '#c98a4a'); p.part(13, 14, 9, 7.5, '#c98a4a'); p.ell(13, 18, 4, 2.5, PAPER); p.eye(8, 12, true); p.eye(16, 12, true); p.dot(13, 17, INK); for (const x of [13, 17]) p.line(x, 19, x, 27, dark('#c98a4a', 0.25), 1, true); },
  frogling(p) { p.ell(16, 22, 12, 8, '#6f9a45'); p.ell(9, 11, 5, 5, '#6f9a45'); p.ell(23, 11, 5, 5, '#6f9a45'); p.ell(16, 25, 8, 4, '#d9e89a', true); p.eye(8, 9, true); p.eye(22, 9, true); p.path([[9, 19], [13, 21], [19, 21], [23, 19]], INK); p.ell(5, 29, 3, 1.5, '#6f9a45'); p.ell(27, 29, 3, 1.5, '#6f9a45'); },
  turtle(p) { SHAPES.turtle(p, '#5f8a5a', '#c9b27a'); p.path([[1, 29], [31, 29]], '#1f6f6b'); },
  slime(p) { p.ell(16, 21, 13, 9, '#5cc0b0'); p.ell(16, 16, 8, 9, '#5cc0b0'); p.rect(0, 29, 32, 3, null); p.ell(11, 13, 2, 3, '#d4f4ee', true); p.eye(10, 17, true); p.eye(19, 17, true); p.dot(14, 23, INK); p.dot(15, 24, INK); p.dot(16, 24, INK); p.dot(17, 23, INK); },
  owl(p) { p.poly([[5, 3], [12, 8], [5, 12]], '#8a6a4a'); p.poly([[27, 3], [20, 8], [27, 12]], '#8a6a4a'); p.ell(16, 18, 11, 12, '#8a6a4a'); p.ell(16, 22, 7, 7, '#e3d0a8'); for (const [x, y] of [[13, 21], [18, 21], [16, 25]]) { p.dot(x, y, '#8a6a4a'); p.dot(x + 1, y, '#8a6a4a'); } p.part(11, 12, 4, 4, PAPER); p.part(21, 12, 4, 4, PAPER); p.eye(10, 11, true); p.eye(20, 11, true); p.poly([[15, 15], [17, 15], [16, 18]], '#e2a72e'); p.line(11, 30, 13, 30, '#e2a72e', 2); p.line(19, 30, 21, 30, '#e2a72e', 2); },
  ghost(p) { p.ell(16, 13, 10, 11, '#e8e4ff'); p.rect(6, 13, 21, 13, '#e8e4ff'); for (const x of [9, 16, 23]) p.ell(x, 26, 3, 4, '#e8e4ff'); p.eye(10, 10, true); p.eye(19, 10, true); p.path([[13, 20], [19, 20]], '#8a7fe0'); p.path([[17, 18], [19, 20], [17, 22]], '#8a7fe0'); },
  star(p) { p.poly([[16, 1], [20, 11], [31, 12], [23, 19], [26, 30], [16, 24], [6, 30], [9, 19], [1, 12], [12, 11]], '#f0c23a'); p.eye(11, 14, true); p.eye(19, 14, true); p.dot(15, 20, INK); p.dot(16, 20, INK); },
};

function rod(p, i) {
  const c = ['#8a5a3a', '#e9e2d0', '#8a94a8', '#e2a72e'][i];
  p.line(4, 27, 27, 3, c, 2);
  p.line(3, 27, 9, 21, dark(c, 0.4), 4);
  p.path([[28, 3], [30, 14], [29, 22]], '#6b6255');
  p.ell(29, 25, 2.2, 2.8, '#c4532d');
  if (i === 0) { p.line(14, 17, 19, 18, c, 1); p.ell(21, 18, 2, 1.5, '#5c7a3a'); }
  if (i >= 1) p.part(10, 22, 3, 3, i === 3 ? '#c4532d' : '#1f6f6b');
  if (i === 1) for (let k = 0; k < 6; k++) p.set(12 + k * 3, 19 - k * 3, INK, true);
  if (i === 2) { p.rect(17, 9, 6, 6, '#d8dce8'); p.line(18, 13, 21, 10, INK); }
  if (i === 3) { p.dot(6, 6, '#c4901a'); p.dot(7, 7, '#c4901a'); p.dot(5, 7, '#c4901a'); p.dot(6, 8, '#c4901a'); }
}
function net(p, i) {
  const c = ['#efe3c4', '#e8b4c0', '#5a8fd0', '#8a5aa0'][i];
  p.line(3, 28, 15, 16, '#8a5a3a', 2);
  p.ell(20, 12, 11, 10, i === 3 ? '#e2a72e' : '#8a5a3a');
  p.ell(20, 12, 9, 8, c);
  for (let k = -16; k < 24; k += 4) { p.line(12 + k, 4, 28 + k, 20, dark(c, 0.25), 1, true); p.line(28 + k, 4, 12 + k, 20, dark(c, 0.25), 1, true); }
  p.ell(20, 12, 9, 8, c, false);
  for (let y = 5; y < 21; y += 4) p.line(12, y, 28, y, dark(c, 0.3), 1, true);
  for (let x = 13; x < 29; x += 4) p.line(x, 4, x, 20, dark(c, 0.3), 1, true);
}
function bag(p, i) {
  const c = ['#a9713f', '#5c7a3a', '#2f4a6b'][i];
  if (i === 1) { p.rect(8, 3, 17, 7, '#c4532d'); p.line(12, 3, 12, 9, PAPER); p.line(20, 3, 20, 9, PAPER); }
  else p.path([[7, 13], [10, 4], [22, 4], [25, 13]], dark(c, 0.3), 2);
  p.rect(4, 11, 25, 18, c); p.ell(16, 27, 12, 3, c);
  p.poly([[4, 10], [28, 10], [26, 18], [6, 18]], light(c, 0.18));
  p.rect(14, 16, 5, 6, '#e2a72e'); p.rect(15, 18, 3, 2, INK);
  if (i === 2) { p.path([[8, 24], [10, 22], [13, 25], [10, 27], [8, 24]], PAPER); p.path([[13, 25], [16, 22], [18, 24], [16, 27], [13, 25]], PAPER); }
}

export function itemIcon(slot, id, look, { size = 48 } = {}) {
  const p = new Pix();
  if (slot === 'hat') (HATS[id] ?? HATS.none)(p, COLORS[look?.hatColor ?? 0]);
  else if (slot === 'familiar') (FAMILIARS[id] ?? FAMILIARS.none)(p);
  else if (item(slot, id)) ({ rod, net, bag })[slot](p, Number(id.at(-1)));
  return p.render({ size });
}
