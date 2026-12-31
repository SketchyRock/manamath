// Trees, rocks, grass and flowers, all instanced.
import * as THREE from 'three';
import { height, pathDistance, SCATTER, PONDS, ZONES, STATIONS, CAMPFIRE } from '../../shared/map.js';
import { rng } from '../../shared/rng.js';
import { Bake, G, col, patch } from './util.js';
import { groundColor, noise, clearOfBuildings } from './terrain.js';

function models() {
  const make = (fill) => { const b = new Bake(); fill(b); return b.geometry('a', { uvScale: 0.6 }); };
  return {
    pine: make((b) => {
      b.add('a', G.cyl(0.16, 0.28, 1.2, 6), '#7a5238', { p: [0, 0.5, 0] });
      [['#3f7a54', 1.45, 1.7, 1.55], ['#4a8a58', 1.15, 1.5, 2.5], ['#5c9a5c', 0.8, 1.3, 3.4]].forEach(([c, r, h, y], i) => b.add('a', G.cone(r, h, 7), c, { p: [(i - 1) * 0.05, y, 0], r: [0.04 * (i - 1), i * 1.1, 0] }));
    }),
    oak: make((b) => {
      b.add('a', G.cyl(0.18, 0.32, 1.7, 6), '#8a5c3c', { p: [0, 0.8, 0] });
      b.add('a', G.cyl(0.07, 0.11, 0.9, 5), '#8a5c3c', { p: [0.35, 1.6, 0], r: [0, 0, -0.8] });
      [['#6f9f47', 1.2, 0, 2.5, 0], ['#85b04e', 0.82, 0.85, 2.25, 0.25], ['#5f8f42', 0.85, -0.8, 2.3, -0.15], ['#98bc57', 0.75, -0.1, 3.3, 0.15]].forEach(([c, r, x, y, z], i) => b.add('a', G.blob(r, 1, 0.15, 'oak' + i), c, { p: [x, y, z], s: [1, 0.82, 1] }));
    }),
    birch: make((b) => {
      b.add('a', G.cyl(0.1, 0.17, 2.3, 6), '#e9e2cf', { p: [0, 1.1, 0] });
      for (let i = 0; i < 5; i++) b.add('a', G.box(0.13, 0.07, 0.06), '#4d443c', { p: [Math.sin(i * 2.4) * 0.12, 0.45 + i * 0.36, Math.cos(i * 2.4) * 0.12], r: [0, i * 2.4, 0] });
      [['#b4c85a', 0.75, 0, 2.7, 0], ['#c9d466', 0.55, 0.45, 2.3, 0.2], ['#a5bd4e', 0.55, -0.4, 2.4, -0.15], ['#d6dc74', 0.45, 0.05, 3.35, 0]].forEach(([c, r, x, y, z], i) => b.add('a', G.blob(r, 1, 0.2, 'birch' + i), c, { p: [x, y, z], s: [1, 1.1, 1] }));
    }),
    rock: make((b) => {
      b.add('a', G.blob(0.75, 0, 0.3, 'rockA'), '#b8a88e', { p: [0, 0.3, 0], s: [1, 0.75, 0.9] });
      b.add('a', G.blob(0.42, 0, 0.3, 'rockB'), '#a9997f', { p: [0.55, 0.12, 0.3] });
      b.add('a', G.blob(0.45, 0, 0.25, 'moss'), '#85a153', { p: [-0.08, 0.72, 0], s: [1.1, 0.35, 1] });
    }),
  };
}

export function buildNature() {
  const root = new THREE.Group(), r = rng('grass'), o = new THREE.Object3D(), c = new THREE.Color();
  const instance = (geometry, material, list, { shadow = false, receive = true } = {}) => {
    const m = new THREE.InstancedMesh(geometry, material, list.length);
    list.forEach((q, i) => {
      o.position.set(q.x, q.y, q.z);
      o.rotation.set(0, q.turn, 0);
      o.scale.set(q.size, q.size * (q.tall ?? 1), q.size);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, q.color);
    });
    m.castShadow = shadow;
    m.receiveShadow = receive;
    m.computeBoundingSphere();
    root.add(m);
    return m;
  };

  const leaves = patch(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), { wind: 0.008 });
  const stone = patch(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  for (const [kind, geometry] of Object.entries(models())) {
    const list = SCATTER.filter((s) => s.kind === kind).map((s) => ({ x: s.x, z: s.z, y: height(s.x, s.z) - 0.08, turn: s.turn, size: s.size, color: new THREE.Color().setHSL(0.13, 0.5, 0.84 + r() * 0.16) }));
    instance(geometry, kind === 'rock' ? stone : leaves, list, { shadow: true });
  }

  // Three crossed blades per tuft, coloured like the ground beneath.
  const blade = [];
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1, dx = Math.cos(a) * 0.11, dz = Math.sin(a) * 0.11;
    blade.push(dx - 0.05, 0, dz, dx + 0.05, 0, dz, dx * 2.1, 0.3 + i * 0.05, dz * 2.1);
  }
  const tuft = new THREE.BufferGeometry();
  tuft.setAttribute('position', new THREE.Float32BufferAttribute(blade, 3));
  tuft.setAttribute('normal', new THREE.Float32BufferAttribute(blade.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const grassMaterial = patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), { fade: false, wind: 0.22 });
  // Without this, Lambert flips the upward normal on back faces and half the blades go dark.
  const sway = grassMaterial.onBeforeCompile;
  grassMaterial.onBeforeCompile = (s, renderer) => {
    sway(s, renderer);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);');
  };

  const open = (x, z) => height(x, z) > 1.15 && pathDistance(x, z) > 1.5 && Math.hypot(x, z) > 9.3 && clearOfBuildings(x, z, 0.4)
    && Math.hypot(x - CAMPFIRE.x, z - CAMPFIRE.z) > 3.6 && !STATIONS.some((s) => Math.hypot(x - s.x, z - s.z) < 1.8)
    && !PONDS.some((p) => Math.hypot(x - p.x, z - p.z) < p.r);
  const scatter = (n, place, make) => {
    const out = [];
    for (let i = 0; i < n * 6 && out.length < n; i++) {
      const [x, z] = place();
      if (open(x, z)) out.push(make(x, z, height(x, z)));
    }
    return out;
  };
  const anywhere = () => [-48 + r() * 134, -50 + r() * 102];
  const clump = (() => { let cx = 0, cz = 0, left = 0; return () => { if (!left--) { [cx, cz] = anywhere(); left = 6; } return [cx + (r() - 0.5) * 2.4, cz + (r() - 0.5) * 2.4]; }; })();
  instance(tuft, grassMaterial, scatter(3600, clump, (x, z, y) => ({ x, z, y: y - 0.04, turn: r() * 6.28, size: 0.7 + r() * 0.7, color: groundColor(x, z).multiplyScalar(0.92 + noise(x, z) * 0.3) })));

  // Flowers: thick on the meadow and the Moon Garden, thin elsewhere.
  const meadow = ZONES.find((z) => z.id === 'meadow'), garden = ZONES.find((z) => z.id === 'garden');
  const disc = (q, radius) => () => { const a = r() * 6.283, d = Math.sqrt(r()) * radius; return [q.x + Math.cos(a) * d, q.z + Math.sin(a) * d]; };
  const patchOf = (spot, palette, size) => {
    let hue = 0, left = 0;
    return (x, z, y) => {
      if (!left--) { hue = Math.floor(r() * palette.length); left = 8; }
      return { x, z, y, turn: r() * 6.28, size: size * (0.7 + r() * 0.6), color: col(palette[hue]) };
    };
  };
  const day = ['#fff6e0', '#f6c945', '#ee8fa8', '#a98bd8', '#f08a54', '#8fc3ee'];
  const blooms = [
    ...scatter(620, disc(meadow, 12.5), patchOf(meadow, day, 1.05)),
    ...scatter(380, clump, patchOf(null, day, 0.8)),
  ];
  const moonBlooms = scatter(220, disc(garden, 7.5), patchOf(garden, ['#e8f0ff', '#c4d8ff', '#e2ccff', '#bff4ee'], 1.2));
  const stem = G.cyl(0.015, 0.02, 0.28, 3).translate(0, 0.14, 0);
  const petals = (() => {
    const b = new Bake();
    for (let i = 0; i < 5; i++) b.add('a', G.cone(0.055, 0.13, 3), '#ffffff', { p: [Math.cos(i * 1.257) * 0.065, 0.31, Math.sin(i * 1.257) * 0.065], r: [Math.sin(i * 1.257) * 1.45, 0, -Math.cos(i * 1.257) * 1.45] });
    b.add('a', G.ico(0.045), '#ffd75a', { p: [0, 0.32, 0] });
    return b.geometry('a');
  })();
  const flower = patch(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), { fade: false, wind: 0.2 });
  const green = patch(new THREE.MeshLambertMaterial({ color: '#5c8a3c' }), { fade: false, wind: 0.2 });
  instance(stem, green, [...blooms, ...moonBlooms].map((q) => ({ ...q, color: col('#ffffff') })));
  instance(petals, flower, blooms);
  const moonMaterial = patch(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: '#5a74b8', emissiveIntensity: 0 }), { fade: false, wind: 0.2 });
  instance(petals, moonMaterial, moonBlooms);

  // Pebbles and mushrooms for the eye to find.
  const pebble = G.blob(0.14, 0, 0.3, 'pebble');
  instance(pebble, patch(new THREE.MeshLambertMaterial({ flatShading: true })), scatter(260, anywhere, (x, z, y) => ({ x, z, y, turn: r() * 6, size: 0.6 + r(), tall: 0.6, color: col(r() < 0.5 ? '#c3b49a' : '#a8997f') })));
  const cap = (() => {
    const b = new Bake();
    b.add('a', G.cyl(0.035, 0.05, 0.16, 5), '#f4ead2', { p: [0, 0.08, 0] });
    b.add('a', G.cone(0.14, 0.12, 6), '#ffffff', { p: [0, 0.2, 0] });
    return b.geometry('a');
  })();
  const under = SCATTER.filter((s) => s.kind !== 'rock');
  instance(cap, patch(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })), under.slice(0, 40).flatMap((s) => [0, 1].map((i) => { const x = s.x + 0.6 + i * 0.3, z = s.z + 0.3 - i * 0.2; return { x, z, y: height(x, z), turn: 0, size: 1.1 - i * 0.4, color: col(s.x > 0 ? '#d9674a' : '#d8a250') }; })));

  return { root, moonMaterial };
}
