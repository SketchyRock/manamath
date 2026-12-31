// Things that move or come and go: lamps' halos, particles, weather, fireworks, starfall and sky curves.
import * as THREE from 'three';
import { height, groundY, PONDS, ZONES, CAMPFIRE } from '../../shared/map.js';
import { parseExpr } from '../../shared/expr.js';
import { rng } from '../../shared/rng.js';
import { COLORS } from '../../shared/items.js';
import { Dots, G, col, smooth, clamp, Bake } from './util.js';

// Curves hang in the sky south-east of the plaza, facing back towards it.
const SKY_AT = new THREE.Vector3(52, 24, 52), SKY_UNIT = 2.6, SEGMENTS = 260;
const RIGHT = new THREE.Vector3(-1, 0, 1).normalize(), UP = new THREE.Vector3(0, 1, 0);

export function curvePoints(entry) {
  let fn;
  const name = entry.kind === 'r' ? 't' : 'x';
  try { fn = parseExpr(entry.expr, { vars: [name] }).fn; } catch { return []; }
  const out = [], n = entry.kind === 'r' ? SEGMENTS * 3 : SEGMENTS;
  for (let i = 0; i <= n; i++) {
    let x, y;
    if (entry.kind === 'r') {
      const t = i / n * Math.PI * 12, r = fn({ t });
      x = r * Math.cos(t); y = r * Math.sin(t);
    } else {
      x = -10 + i / n * 20; y = fn({ x });
    }
    out.push(Number.isFinite(x) && Number.isFinite(y) && Math.abs(x) <= 10 && Math.abs(y) <= 6 ? SKY_AT.clone().addScaledVector(RIGHT, x * SKY_UNIT).addScaledVector(UP, y * SKY_UNIT) : null);
  }
  return out;
}

export function buildEffects(scene) {
  const r = rng('fx'), C = new THREE.Color();
  const pixelDots = [];
  const dots = (n, options) => { const d = new Dots(n, options); pixelDots.push(d); scene.add(d.points); return d; };

  // Lamp halos.
  const halos = dots(96);

  // One-off bursts.
  const POOL = 900, sparks = dots(POOL, { soft: false }), bits = Array.from({ length: POOL }, () => ({ life: 0 }));
  let next = 0;
  const emit = (x, y, z, vx, vy, vz, life, color, size, gravity) => {
    bits[next] = { x, y, z, vx, vy, vz, life, max: life, color: col(color), size, gravity };
    next = (next + 1) % POOL;
  };
  const BURSTS = {
    catch: [28, ['#ffe27a', '#fff6d0', '#8fe3c8'], 2.6, 3.2, 1.1, 0.13, 5],
    rare: [90, ['#ffd257', '#ff8fb1', '#8fd8ff', '#c9a4ff', '#ffffff'], 3.6, 5.5, 2, 0.17, 3.5],
    splash: [34, ['#bdf0ee', '#ffffff', '#6fcfd0'], 1.8, 3.6, 0.8, 0.12, 10],
    drip: [9, ['#dff8f6', '#ffffff'], 1.1, 2.4, 0.5, 0.1, 10],
    sparks: [30, ['#ffc44d', '#ffef9e'], 2.2, 3, 1, 0.11, 4],
    levelup: [80, ['#ffe27a', '#a7f0b0', '#ffffff'], 1.4, 4.5, 1.8, 0.16, 1.2],
  };

  const fireflies = dots(130);
  const spots = [[PONDS[0].x, PONDS[0].z, 12, 30], [25, -20, 11, 30], [80, 0, 6, 25], [CAMPFIRE.x, CAMPFIRE.z, 8, 15], [28, 8, 10, 15], [-20, -27, 9, 15]]
    .flatMap(([x, z, rad, n]) => Array.from({ length: n }, () => { const a = r() * 6.28, d = Math.sqrt(r()) * rad, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; return { x: px, z: pz, y: Math.max(1, height(px, pz)) + 0.4 + r() * 1.6, p: r() * 6.28, s: 0.5 + r() }; }));

  const meadow = ZONES.find((z) => z.id === 'meadow');
  const moths = dots(60, { add: false, soft: false });
  const mothSeeds = Array.from({ length: 30 }, () => ({ a: r() * 6.28, d: 2 + r() * 9, h: 0.5 + r() * 1.6, p: r() * 6.28, s: 0.6 + r() * 0.8, color: col(['#fff3c4', '#ffb3c8', '#bfe4ff', '#ffd27a'][Math.floor(r() * 4)]) }));

  const smoke = dots(16, { add: false }), grey = col('#d9cfc4');
  const embers = dots(20, { soft: false });

  // Rain: streaks around the camera target and rings where drops land.
  const DROPS = 800, drops = Array.from({ length: DROPS }, () => ({ x: r() * 44 - 22, y: r() * 16, z: r() * 44 - 22 }));
  const rainGeometry = new THREE.BufferGeometry();
  rainGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DROPS * 6), 3).setUsage(THREE.DynamicDrawUsage));
  const rainLines = new THREE.LineSegments(rainGeometry, new THREE.LineBasicMaterial({ color: '#d6ecff', transparent: true, opacity: 0.55 }));
  rainLines.frustumCulled = false;
  scene.add(rainLines);
  const RINGS = 70, rings = new THREE.InstancedMesh(new THREE.RingGeometry(0.8, 1, 10).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#e8f6ff', transparent: true, opacity: 0.45, depthWrite: false }), RINGS);
  rings.frustumCulled = false;
  scene.add(rings);
  const ripple = Array.from({ length: RINGS }, () => ({ x: 0, y: -5, z: 0, t: r() }));
  const o = new THREE.Object3D();

  // Starfall jar beside the Great Lantern.
  const jar = new THREE.Group();
  jar.position.set(4.2, height(4.2, 3.4), 3.4);
  const glass = new THREE.MeshBasicMaterial({ color: '#bfe8ff', transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
  jar.add(new THREE.Mesh(G.cyl(0.85, 0.75, 2, 10, true).translate(0, 1.05, 0), glass));
  const liquid = new THREE.Mesh(G.cyl(0.76, 0.69, 1.8, 10).translate(0, 0.9, 0), new THREE.MeshBasicMaterial({ color: '#ffd96b', transparent: true, opacity: 0.85 }));
  liquid.position.y = 0.08;
  jar.add(liquid);
  for (const [y, rad] of [[0.06, 0.82], [2.06, 0.9]]) { const m = new THREE.Mesh(G.torus(rad, 0.08, 5, 14).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#a8713f', flatShading: true })); m.position.y = y; jar.add(m); }
  jar.visible = false;
  scene.add(jar);
  const falling = dots(220, { fog: false });
  const starSeeds = Array.from({ length: 28 }, () => ({ a: r() * 6.28, d: 6 + r() * 16, p: r(), s: 0.25 + r() * 0.22 }));
  let starfall = { on: false, fill: 0, shown: 0 };

  // Festival: bunting round the plaza and fireworks above it.
  const flags = new Bake();
  const poles = [[-6.2, 5.6], [6.4, 5.4], [6.8, -1.2], [3.8, -10.5], [-3.8, -10.5], [-7.4, -3.2], [-6.2, 5.6]];
  for (let i = 1; i < poles.length; i++) {
    const [ax, az] = poles[i - 1], [bx, bz] = poles[i], n = Math.floor(Math.hypot(bx - ax, bz - az) / 0.55);
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = height(x, z) + 2.75 - Math.sin(t * Math.PI) * 0.45;
      flags.add('a', G.cone(0.2, 0.34, 3), ['#e5533d', '#f2c14e', '#4fae8a', '#5b8fd0', '#d97fb0'][k % 5], { p: [x, y - 0.17, z], r: [Math.PI, -Math.atan2(bz - az, bx - ax), 0], s: [1, 1, 0.15] });
      flags.add('a', G.box(0.58, 0.025, 0.025), '#5a4636', { p: [x, y, z], r: [0, -Math.atan2(bz - az, bx - ax), 0] });
    }
  }
  const bunting = new THREE.Mesh(flags.geometry('a'), new THREE.MeshBasicMaterial({ vertexColors: true }));
  bunting.visible = false;
  scene.add(bunting);
  let festival = false, nextRocket = 0;

  // Sky curves.
  const curves = new Map(), curveRoot = new THREE.Group();
  scene.add(curveRoot);
  const glow = dots(1600, { fog: false });
  const axes = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([[-10, 0], [10, 0], [0, -6], [0, 6]].map(([x, y]) => SKY_AT.clone().addScaledVector(RIGHT, x * SKY_UNIT).addScaledVector(UP, y * SKY_UNIT))), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.18, fog: false }));
  axes.visible = false;
  scene.add(axes);

  return {
    burst(kind, x, z, stage) {
      const [n, palette, speed, up, life, size, gravity] = BURSTS[kind] ?? BURSTS.sparks;
      const floor = kind === 'splash' || kind === 'drip' ? Math.max(PONDS.find((p) => Math.hypot(x - p.x, z - p.z) < p.r)?.level ?? 0, height(x, z)) : groundY(x, z, stage) + 1;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.283, v = (0.3 + Math.random() * 0.7) * speed;
        emit(x, floor, z, Math.cos(a) * v, (0.3 + Math.random()) * up * 0.7, Math.sin(a) * v, life * (0.6 + Math.random() * 0.6), palette[i % palette.length], size * (0.7 + Math.random() * 0.7), gravity);
      }
    },
    setStarfall(on, fill) { starfall.on = on; starfall.fill = clamp(fill || 0); if (!on) starfall.shown = 0; },
    setFestival(on) { festival = on; bunting.visible = on; },
    setSky(list = []) {
      const keep = new Set();
      for (const entry of list.slice(-6)) {
        const key = entry.id + entry.expr + entry.color;
        keep.add(key);
        if (curves.has(key)) continue;
        // The village sends a colour number. Lightened, so that the dark ones still show against the night.
        const ink = '#' + new THREE.Color(COLORS[entry.color] ?? entry.color).lerp(new THREE.Color('#ffffff'), 0.2).getHexString();
        const points = curvePoints(entry), verts = [];
        for (let i = 1; i < points.length; i++) if (points[i - 1] && points[i] && points[i - 1].distanceTo(points[i]) < 14) {
          // three strands, since browsers only draw lines one pixel wide
          for (const lift of [0, 0.22, -0.22]) verts.push(points[i - 1].clone().addScaledVector(UP, lift), points[i].clone().addScaledVector(UP, lift));
        }
        const line = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(verts), new THREE.LineBasicMaterial({ color: ink, transparent: true, fog: false }));
        line.frustumCulled = false;
        curveRoot.add(line);
        curves.set(key, { line, verts, color: col(ink), age: 0 });
      }
      for (const [key, c] of curves) if (!keep.has(key)) { curveRoot.remove(c.line); c.line.geometry.dispose(); c.line.material.dispose(); curves.delete(key); }
      axes.visible = curves.size > 0;
    },

    update(dt, t, { night, rain, target, lights, stage }) {
      // Halos around lamps, stronger after dark.
      let h = 0;
      for (const l of lights) {
        if (!l.size || stage < l.stage || h >= halos.n) continue;
        const a = Math.max(l.always, night) * (l.flicker ? 0.85 + Math.sin(t * 13) * 0.1 + Math.sin(t * 7.3) * 0.08 : 1);
        halos.set(h++, l.x, l.y, l.z, l.size, l.color, a * 0.55);
      }
      while (h < halos.n) halos.hide(h++);

      bits.forEach((b, i) => {
        if (b.life <= 0) return sparks.hide(i);
        b.life -= dt; b.vy -= b.gravity * dt;
        b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        b.vx *= 1 - dt * 1.5; b.vz *= 1 - dt * 1.5;
        sparks.set(i, b.x, b.y, b.z, b.size, b.color, clamp(b.life / b.max * 1.8));
      });

      const dark = smooth(0.4, 1, night) * (1 - rain);
      C.set('#d9ff7a');
      spots.forEach((s, i) => fireflies.set(i, s.x + Math.sin(t * 0.5 * s.s + s.p) * 1.1, s.y + Math.sin(t * s.s + s.p * 2) * 0.35, s.z + Math.cos(t * 0.4 * s.s + s.p) * 1.1, 0.24, C, dark * Math.max(0, Math.sin(t * 1.7 * s.s + s.p * 3))));
      const light = (1 - smooth(0.5, 0.9, night)) * (1 - rain);
      mothSeeds.forEach((m, i) => {
        const a = m.a + t * 0.18 * m.s, x = meadow.x + Math.cos(a) * m.d + Math.sin(t * 2.3 + m.p) * 0.4, z = meadow.z + Math.sin(a) * m.d * 0.9 + Math.cos(t * 1.9 + m.p) * 0.4;
        const y = height(x, z) + m.h + Math.sin(t * 3 * m.s + m.p) * 0.3, flap = Math.abs(Math.sin(t * 16 + m.p)) * 0.11 + 0.03;
        for (const side of [0, 1]) moths.set(i * 2 + side, x + (side ? flap : -flap) * Math.sin(a), y, z - (side ? flap : -flap) * Math.cos(a), 0.14, m.color, light);
      });

      const fy = height(CAMPFIRE.x, CAMPFIRE.z);
      for (let i = 0; i < smoke.n; i++) {
        const k = (t * 0.22 + i / smoke.n) % 1;
        smoke.set(i, CAMPFIRE.x + Math.sin(i * 7 + t) * 0.25 * k + k * k * 1.6, fy + 1.2 + k * 4, CAMPFIRE.z + Math.cos(i * 5 + t) * 0.25 * k, 0.35 + k * 1.1, grey, (1 - k) * 0.3 * (1 - rain * 0.6));
      }
      C.set('#ffb347');
      for (let i = 0; i < embers.n; i++) {
        const k = (t * 0.5 + i * 0.137) % 1;
        embers.set(i, CAMPFIRE.x + Math.sin(i * 9 + t * 2) * 0.5 * k, fy + 0.5 + k * 2.4, CAMPFIRE.z + Math.cos(i * 4 + t * 3) * 0.5 * k, 0.07, C, 1 - k);
      }

      rainLines.visible = rings.visible = rain > 0.02;
      if (rainLines.visible) {
        const p = rainGeometry.attributes.position.array, n = Math.floor(DROPS * rain);
        drops.forEach((d, i) => {
          d.y -= dt * 17;
          if (d.y < 0) d.y += 16;
          const x = target.x + d.x, y = i < n ? d.y : -20, z = target.z + d.z;
          p.set([x, y, z, x - 0.09, y + 0.65, z], i * 6);
        });
        rainGeometry.attributes.position.needsUpdate = true;
        ripple.forEach((q, i) => {
          q.t += dt * 2;
          if (q.t > 1) {
            q.t %= 1;
            q.x = target.x + (Math.random() - 0.5) * 34; q.z = target.z + (Math.random() - 0.5) * 34;
            const pond = PONDS.find((w) => Math.hypot(q.x - w.x, q.z - w.z) < w.r - 1);
            q.y = (pond ? pond.level : Math.max(0, height(q.x, q.z))) + 0.06;
          }
          o.position.set(q.x, q.y, q.z);
          o.scale.setScalar(0.03 + q.t * 0.24);
          o.updateMatrix();
          rings.setMatrixAt(i, o.matrix);
        });
        rings.instanceMatrix.needsUpdate = true;
      }

      // Starfall: streaks drop into the mouth of the jar.
      jar.visible = starfall.on;
      starfall.shown += (starfall.fill - starfall.shown) * Math.min(1, dt * 3);
      liquid.scale.y = Math.max(0.02, starfall.shown);
      let s = 0;
      if (starfall.on) {
        C.set('#fff0a8');
        for (const q of starSeeds) {
          const k = (t * q.s + q.p) % 1;
          for (let tail = 0; tail < 7; tail++) {
            const u = Math.max(0, k - tail * 0.012), far = (1 - u) ** 1.3;
            falling.set(s++, jar.position.x + Math.cos(q.a) * q.d * far, jar.position.y + 2 + far * 26, jar.position.z + Math.sin(q.a) * q.d * far, 0.55 - tail * 0.065, C, 1 - tail * 0.13);
          }
        }
        falling.set(s++, jar.position.x, jar.position.y + 0.2 + starfall.shown * 1.6, jar.position.z, 2 + starfall.shown * 3, C, 0.25 + starfall.shown * 0.4);
      }
      while (s < falling.n) falling.hide(s++);

      if (festival && (nextRocket -= dt) < 0) {
        nextRocket = 0.45 + Math.random() * 0.7;
        const x = (Math.random() - 0.5) * 26, z = (Math.random() - 0.5) * 20 - 6, y = 9 + Math.random() * 7, hue = Math.random();
        const shade = '#' + C.setHSL(hue, 0.9, 0.66).getHexString();
        for (let i = 0; i < 70; i++) {
          const a = Math.random() * 6.283, b = Math.acos(Math.random() * 2 - 1), v = 4.5 + Math.random();
          emit(x, y, z, Math.sin(b) * Math.cos(a) * v, Math.cos(b) * v, Math.sin(b) * Math.sin(a) * v, 1.4 + Math.random() * 0.5, i % 9 ? shade : '#ffffff', 0.3, 2);
        }
      }

      let g = 0;
      for (const c of curves.values()) {
        c.age += dt;
        const shown = Math.floor(clamp(c.age / 3.5) * c.verts.length / 2) * 2;
        c.line.geometry.setDrawRange(0, shown);
        const step = Math.max(2, Math.ceil(c.verts.length / 240) * 2);
        for (let i = 0; i < shown && g < glow.n - 1; i += step) glow.set(g++, c.verts[i].x, c.verts[i].y, c.verts[i].z, 1.3, c.color, 0.1 + 0.08 * night);
        if (shown && shown < c.verts.length && g < glow.n) glow.set(g++, c.verts[shown - 1].x, c.verts[shown - 1].y, c.verts[shown - 1].z, 4.5, c.color, 1);
      }
      while (g < glow.n) glow.hide(g++);

      for (const d of pixelDots) d.commit();
    },
    setPixelHeight(h) { for (const d of pixelDots) d.material.uniforms.uHeight.value = h; },
  };
}
