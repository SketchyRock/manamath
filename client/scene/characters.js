// The wizards and their familiars. Each body is one skinned mesh with rigid bones, so one draw call.
import * as THREE from 'three';
import { COLORS, SKINS, FREE_LOOK } from '../../shared/items.js';
import { Bake, G, col, damp, canvasTexture } from './util.js';

export const charGlow = { value: 0 };
const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
// A little self light so people stay readable at night.
material.onBeforeCompile = (s) => {
  s.uniforms.uGlow = charGlow;
  s.fragmentShader = 'uniform float uGlow;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * uGlow;');
};

const BASE = 0, BODY = 1, HEAD = 2, ARM_L = 3, ARM_R = 4, FOOT_L = 5, FOOT_R = 6, EYES = 7, SPIN = 8;
const BONES = [ // [parent, x, y, z] in the standing pose
  [-1, 0, 0, 0], [0, 0, 0.2, 0], [1, 0, 0.8, 0], [1, -0.23, 0.73, 0], [1, 0.23, 0.73, 0], [0, -0.14, 0.14, 0], [0, 0.14, 0.14, 0], [2, 0, 1.12, 0.4], [2, 0, 1.64, 0],
];

const shade = (hex, k) => '#' + col(hex).multiplyScalar(k).getHexString();
const half = (r, w = 10, h = 5) => new THREE.SphereGeometry(r, w, h, 0, Math.PI * 2, 0, Math.PI / 2);

const HATS = {
  none(add, c, hair) {
    add(half(0.445), hair, { p: [0, 1.17, -0.03], r: [-0.22, 0, 0] });
    for (const [x, z, t] of [[0, 0.05, 0], [-0.14, 0, 0.5], [0.13, -0.05, -0.55]]) add(G.cone(0.09, 0.24, 4), hair, { p: [x, 1.63, z], r: [0, 0, t] });
  },
  wizard(add, c) {
    add(G.cyl(0.6, 0.64, 0.06, 10), c, { p: [0, 1.37, -0.02], r: [-0.12, 0, 0] });
    add(G.cyl(0.22, 0.39, 0.4, 8), c, { p: [0, 1.6, -0.05], r: [-0.14, 0, 0] });
    add(G.cone(0.23, 0.52, 8), c, { p: [0.05, 1.93, -0.15], r: [-0.45, 0, -0.3] });
    add(G.cyl(0.37, 0.4, 0.1, 8), '#f2c14e', { p: [0, 1.45, -0.03], r: [-0.13, 0, 0] });
    add(G.ico(0.075), '#fff1a8', { p: [0, 1.6, 0.29] });
  },
  brim(add, c) {
    add(G.cyl(0.74, 0.76, 0.06, 12), c, { p: [0, 1.36, 0], r: [-0.1, 0, 0] });
    add(G.cyl(0.31, 0.39, 0.34, 10), c, { p: [0, 1.55, -0.02], r: [-0.1, 0, 0] });
    add(G.cyl(0.37, 0.4, 0.09, 10), shade(c, 0.45), { p: [0, 1.44, -0.01], r: [-0.1, 0, 0] });
  },
  beanie(add, c) {
    add(half(0.455), c, { p: [0, 1.22, -0.02], r: [-0.18, 0, 0], s: [1, 1.1, 1] });
    add(G.torus(0.425, 0.075, 6, 14), shade(c, 0.72), { p: [0, 1.25, -0.02], r: [Math.PI / 2 - 0.18, 0, 0] });
    add(G.ico(0.14), '#f4ecd8', { p: [0, 1.75, -0.12] });
  },
  mushroom(add) {
    add(half(0.72, 12, 5), '#cf4a3a', { p: [0, 1.32, -0.02], s: [1, 0.72, 1], r: [-0.1, 0, 0] });
    add(G.cyl(0.7, 0.45, 0.07, 12), '#f3e3c4', { p: [0, 1.3, -0.02], r: [-0.1, 0, 0] });
    for (const [x, y, z, s] of [[0, 1.83, -0.05, 0.13], [-0.42, 1.65, 0.16, 0.1], [0.4, 1.66, -0.24, 0.11], [0.2, 1.63, 0.44, 0.09], [-0.24, 1.67, -0.44, 0.09]]) add(G.ico(s), '#fbf6e8', { p: [x, y, z], s: [1, 0.5, 1] });
  },
  propeller(add, c) {
    add(half(0.45), c, { p: [0, 1.22, -0.02], r: [-0.15, 0, 0] });
    add(half(0.455, 10, 5), '#f2c14e', { p: [0, 1.225, -0.02], r: [-0.15, 0, 0], s: [0.35, 1, 1] });
    add(G.cyl(0.025, 0.025, 0.2, 5), '#4a4038', { p: [0, 1.72, 0] });
    for (const [s, k] of [[1, '#e5533d'], [-1, '#3f8fd0']]) add(G.box(0.32, 0.03, 0.12), k, { p: [s * 0.18, 1.82, 0], r: [s * 0.25, 0, 0], bone: SPIN });
  },
  mortar(add, c) {
    add(G.cyl(0.37, 0.41, 0.24, 10), shade(c, 0.8), { p: [0, 1.45, -0.03] });
    add(G.box(0.95, 0.06, 0.95), c, { p: [0, 1.6, -0.03], r: [0, 0.2, 0] });
    add(G.box(0.03, 0.03, 0.4), '#f2c14e', { p: [0.2, 1.645, 0.05], r: [0, 1.0, 0] });
    add(G.box(0.04, 0.26, 0.04), '#f2c14e', { p: [0.42, 1.5, 0.18] });
    add(G.cone(0.07, 0.14, 5), '#f2c14e', { p: [0.42, 1.34, 0.18] });
  },
  phones(add, c, hair) {
    add(half(0.44), hair, { p: [0, 1.16, -0.03], r: [-0.25, 0, 0] });
    add(G.torus(0.47, 0.06, 6, 14, Math.PI), shade(c, 0.6), { p: [0, 1.14, 0] });
    for (const s of [-1, 1]) { add(G.cyl(0.19, 0.19, 0.14, 8), c, { p: [s * 0.47, 1.1, 0], r: [0, 0, Math.PI / 2] }); add(G.cyl(0.11, 0.11, 0.16, 8), '#3a332e', { p: [s * 0.48, 1.1, 0], r: [0, 0, Math.PI / 2] }); }
  },
  frog(add) {
    add(half(0.49, 12, 6), '#6fae4d', { p: [0, 1.17, -0.05], r: [-0.45, 0, 0] });
    add(new THREE.SphereGeometry(0.47, 10, 8, Math.PI * 0.85, Math.PI * 1.3, 0.3, 2.1), '#63a043', { p: [0, 1.1, -0.04] });
    for (const s of [-1, 1]) { add(G.ico(0.15, 1), '#6fae4d', { p: [s * 0.23, 1.62, 0.06] }); add(G.ico(0.09), '#fbf6e8', { p: [s * 0.23, 1.64, 0.16] }); add(G.ico(0.045), '#27211d', { p: [s * 0.23, 1.65, 0.24] }); }
  },
  tophat(add, c) {
    add(G.cyl(0.56, 0.56, 0.06, 12), shade(c, 0.7), { p: [0, 1.38, 0] });
    add(G.cyl(0.34, 0.31, 0.6, 12), shade(c, 0.7), { p: [0, 1.7, 0], r: [0, 0, 0.06] });
    add(G.cyl(0.335, 0.335, 0.11, 12), '#c8553d', { p: [0, 1.47, 0] });
  },
  queen(add) {
    add(G.cyl(0.36, 0.3, 0.18, 10, true), '#f2c14e', { p: [0, 1.52, -0.02] });
    add(G.cyl(0.31, 0.31, 0.08, 10), '#d9a12e', { p: [0, 1.46, -0.02] });
    for (let i = 0; i < 6; i++) { const a = i * 1.047; add(G.cone(0.09, 0.26, 4), '#f2c14e', { p: [Math.sin(a) * 0.34, 1.72, -0.02 + Math.cos(a) * 0.34] }); add(G.ico(0.045), '#fff3c4', { p: [Math.sin(a) * 0.34, 1.87, -0.02 + Math.cos(a) * 0.34] }); }
    add(G.ico(0.07), '#d5455f', { p: [0, 1.53, 0.33] });
  },
  halo(add, c, hair) {
    HATS.none(add, c, hair);
    add(G.torus(0.36, 0.075, 8, 18), '#ffe07a', { p: [0, 1.93, 0], r: [1.3, 0, 0], bone: SPIN });
    add(G.ico(0.085), '#e5533d', { p: [0.37, 1.93, 0], bone: SPIN });
  },
};

const geometries = new Map();
function bodyGeometry(look) {
  const key = [look.hat, look.hatColor, look.robeColor, look.skin].join();
  if (geometries.has(key)) return geometries.get(key);
  const b = new Bake();
  const add = (g, color, o = {}) => b.add('a', g, color, { bone: HEAD, ...o });
  const robe = COLORS[look.robeColor] ?? COLORS[0], skin = SKINS[look.skin] ?? SKINS[1], hat = COLORS[look.hatColor] ?? COLORS[0];
  const hair = ['#7a4a2e', '#4a3128', '#c8863c', '#2f2622', '#1f1a18', '#4f7a4a'][look.skin] ?? '#4a3128';
  add(G.cyl(0.2, 0.39, 0.66, 9), robe, { p: [0, 0.47, 0], bone: BODY });
  add(G.cyl(0.39, 0.4, 0.07, 9), shade(robe, 0.65), { p: [0, 0.17, 0], bone: BODY });
  add(G.cyl(0.29, 0.305, 0.08, 9), '#e9c46a', { p: [0, 0.45, 0], bone: BODY });
  add(G.cyl(0.19, 0.28, 0.13, 9), shade(robe, 1.35), { p: [0, 0.76, 0], bone: BODY });
  add(new THREE.SphereGeometry(0.42, 11, 8, -Math.PI / 22), skin, { p: [0, 1.11, 0], s: [1, 0.95, 1] });
  for (const s of [-1, 1]) {
    add(G.box(0.085, 0.13, 0.05), '#2a211d', { p: [s * 0.15, 1.12, 0.4], bone: EYES });
    add(G.box(0.03, 0.035, 0.02), '#ffffff', { p: [s * 0.15 + 0.015, 1.15, 0.43], bone: EYES });
    add(G.box(0.09, 0.05, 0.03), '#e8908a', { p: [s * 0.25, 1.01, 0.335], r: [0, s * 0.6, 0] });
    add(G.ico(0.07), skin, { p: [s * 0.415, 1.09, -0.02] });
  }
  add(G.ico(0.055), shade(skin, 0.92), { p: [0, 1.04, 0.42] });
  for (const s of [-1, 1]) {
    const arm = s < 0 ? ARM_L : ARM_R;
    add(G.cyl(0.075, 0.125, 0.38, 6), shade(robe, 0.88), { p: [s * 0.3, 0.58, 0], r: [0, 0, s * 0.36], bone: arm });
    add(G.ico(0.095, 1), skin, { p: [s * 0.38, 0.39, 0], bone: arm });
    add(G.box(0.2, 0.15, 0.3), '#5a3d2e', { p: [s * 0.14, 0.075, 0.05], bone: s < 0 ? FOOT_L : FOOT_R });
  }
  (HATS[look.hat] ?? HATS.wizard)(add, hat, hair);
  const g = b.geometry('a', { skin: true });
  geometries.set(key, g);
  return g;
}

const single = (fill) => {
  let cache;
  return () => {
    if (!cache) { const b = new Bake(); fill((g, c, o) => b.add('a', g, c, o)); cache = b.geometry('a'); }
    return new THREE.Mesh(cache, material);
  };
};
const eyes = (add, x, y, z, s = 0.035) => { for (const k of [-1, 1]) add(G.ico(s), '#231c19', { p: [k * x, y, z] }); };

const PETS = {
  duck: single((add) => {
    add(G.blob(0.21, 1, 0.04, 'duck'), '#ffd23f', { p: [0, 0.2, 0], s: [1, 0.85, 1.2] });
    add(G.ico(0.15, 1), '#ffd23f', { p: [0, 0.46, 0.14] });
    add(G.box(0.14, 0.05, 0.13), '#f08a2e', { p: [0, 0.43, 0.3] });
    add(G.cone(0.09, 0.2, 5), '#ffd23f', { p: [0, 0.3, -0.27], r: [-1, 0, 0] });
    eyes(add, 0.075, 0.49, 0.26, 0.03);
  }),
  cat: single((add) => {
    const fur = '#e39a4c', pale = '#f7dfb6';
    add(G.box(0.26, 0.22, 0.42), fur, { p: [0, 0.22, -0.02] });
    add(G.box(0.3, 0.26, 0.24), fur, { p: [0, 0.45, 0.2] });
    add(G.box(0.16, 0.09, 0.04), pale, { p: [0, 0.4, 0.33] });
    for (const s of [-1, 1]) { add(G.cone(0.075, 0.15, 4), fur, { p: [s * 0.1, 0.65, 0.2] }); for (const z of [-0.18, 0.14]) add(G.box(0.07, 0.13, 0.08), pale, { p: [s * 0.08, 0.065, z] }); }
    add(G.box(0.07, 0.34, 0.07), fur, { p: [0, 0.46, -0.26], r: [-0.35, 0, 0] });
    add(G.box(0.075, 0.09, 0.075), pale, { p: [0, 0.66, -0.34], r: [-0.35, 0, 0] });
    eyes(add, 0.08, 0.48, 0.325, 0.032);
  }),
  frogling: single((add) => {
    add(G.blob(0.22, 1, 0.04, 'frog'), '#6fbf4f', { p: [0, 0.18, 0], s: [1.15, 0.8, 1] });
    add(G.ico(0.14, 1), '#d7ecab', { p: [0, 0.14, 0.1], s: [1.1, 0.8, 0.8] });
    for (const s of [-1, 1]) { add(G.ico(0.09, 1), '#6fbf4f', { p: [s * 0.13, 0.37, 0.09] }); add(G.box(0.11, 0.06, 0.22), '#57a13c', { p: [s * 0.23, 0.04, 0.06], r: [0, s * 0.5, 0] }); }
    eyes(add, 0.13, 0.39, 0.17, 0.045);
  }),
  turtle: single((add) => {
    add(half(0.26, 9, 4), '#4f8a5b', { p: [0, 0.13, -0.03], s: [1, 0.85, 1.15] });
    add(G.cyl(0.29, 0.27, 0.07, 9), '#c9b65c', { p: [0, 0.12, -0.03], s: [1, 1, 1.15] });
    add(G.ico(0.11, 1), '#9fc48a', { p: [0, 0.22, 0.35] });
    for (const s of [-1, 1]) for (const z of [-0.22, 0.17]) add(G.box(0.1, 0.11, 0.13), '#9fc48a', { p: [s * 0.23, 0.055, z] });
    eyes(add, 0.055, 0.25, 0.44, 0.027);
  }),
  slime: single((add) => {
    add(G.blob(0.27, 1, 0.03, 'slime'), '#57c7c0', { p: [0, 0.2, 0], s: [1.1, 0.82, 1.1] });
    add(G.ico(0.06), '#d8fbf7', { p: [-0.1, 0.34, 0.14] });
    eyes(add, 0.09, 0.23, 0.27, 0.042);
  }),
  owl: single((add) => {
    add(G.blob(0.2, 1, 0.04, 'owlet'), '#a9794f', { p: [0, 0, 0], s: [1, 1.2, 0.95] });
    add(G.ico(0.14, 1), '#efdcb4', { p: [0, -0.05, 0.1], s: [1, 1.2, 0.6] });
    for (const s of [-1, 1]) {
      add(G.cyl(0.075, 0.075, 0.04, 8), '#fff3cc', { p: [s * 0.08, 0.1, 0.17], r: [Math.PI / 2, 0, 0] });
      add(G.cone(0.06, 0.14, 4), '#8a5f3e', { p: [s * 0.12, 0.29, 0], r: [0, 0, -s * 0.3] });
      add(G.box(0.07, 0.24, 0.2), '#8a5f3e', { p: [s * 0.22, -0.01, -0.02], r: [0, 0, s * 0.35] });
    }
    add(G.cone(0.035, 0.09, 4), '#e8953c', { p: [0, 0.04, 0.21], r: [2.3, 0, 0] });
    eyes(add, 0.08, 0.1, 0.2, 0.032);
  }),
  ghost: single((add) => {
    add(half(0.22, 10, 5), '#f1f3ff', { p: [0, 0.05, 0], s: [1, 1.15, 1] });
    add(G.cyl(0.22, 0.24, 0.22, 10, true), '#f1f3ff', { p: [0, -0.05, 0] });
    for (let i = 0; i < 6; i++) add(G.cone(0.085, 0.16, 4), '#dfe3fb', { p: [Math.sin(i * 1.047) * 0.16, -0.22, Math.cos(i * 1.047) * 0.16], r: [Math.PI, 0, 0] });
    add(G.cyl(0.24, 0.24, 0.01, 10), '#dfe3fb', { p: [0, -0.15, 0] });
    eyes(add, 0.08, 0.08, 0.21, 0.042);
    add(G.ico(0.035), '#59527a', { p: [0, -0.02, 0.23] });
  }),
  star: single((add) => {
    for (let i = 0; i < 5; i++) { const a = i * 1.2566; add(G.cone(0.1, 0.24, 4), '#ffdf5d', { p: [Math.sin(a) * 0.17, Math.cos(a) * 0.17, 0], r: [0, 0, -a] }); }
    add(G.ico(0.13), '#fff0a0', { s: [1, 1, 0.7] });
    eyes(add, 0.05, 0.02, 0.1, 0.025);
  }),
};
const FLIES = { owl: 1.25, ghost: 0.95, star: 1.35 };

// 9 by 9 pixel drawings shown above a head when someone emotes.
const SYMBOLS = {
  heart: ['#ef5b74', '.##...##.', '####.####', '#########', '#########', '.#######.', '..#####..', '...###...', '....#....'],
  dance: ['#ffd75a', '....####.', '....#..#.', '....#..#.', '....#..#.', '....#.##.', '..###.##.', '.####....', '.####....', '..##.....'],
  cheer: ['#ffd75a', '....#....', '....#....', '...###...', '#########', '.#######.', '..#####..', '..##.##..', '.##...##.'],
  think: ['#fff6e0', '..#####..', '.##...##.', '......##.', '.....##..', '....##...', '....##...', '.........', '....##...'],
  wave: ['#fff6e0', '...##....', '...##....', '...##....', '...##....', '...##....', '.........', '...##....', '...##....'],
  sit: ['#bfe0ff', '#####....', '...#.....', '..#......', '.#...####', '#####..#.', '......#..', '.....#...', '.....####'],
};
const textures = {};
function symbol(name) {
  textures[name] ??= canvasTexture(11, 11, (g) => {
    const [color, ...rows] = SYMBOLS[name];
    rows.slice(0, 9).forEach((row, y) => [...row].forEach((c, x) => {
      if (c !== '#') return;
      g.fillStyle = '#3a2a30'; g.fillRect(x, y, 3, 3);
    }));
    g.fillStyle = color;
    rows.slice(0, 9).forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') g.fillRect(x + 1, y + 1, 1, 1); }));
  }, { repeat: false });
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: textures[name], depthWrite: false }));
}

const tools = {
  rod: single((add) => {
    add(G.cyl(0.018, 0.045, 1.6, 5), '#a9713d', { p: [0, 0.72, 0] });
    add(G.cyl(0.055, 0.055, 0.2, 6), '#5a3d2e', { p: [0, 0.02, 0] });
    add(G.cyl(0.07, 0.07, 0.07, 6), '#c9ccd4', { p: [0, 0.2, 0.05], r: [0, 0, Math.PI / 2] });
  }),
  net: single((add) => {
    add(G.cyl(0.025, 0.035, 1.05, 5), '#a9713d', { p: [0, 0.42, 0] });
    add(G.torus(0.27, 0.03, 5, 12), '#e9d9a6', { p: [0, 1.2, 0] });
    for (let i = 0; i < 6; i++) { const a = i * 1.047; add(G.cyl(0.008, 0.008, 0.46, 3), '#f4ecd6', { p: [Math.cos(a) * 0.135, 1.2 + Math.sin(a) * 0.135, -0.16], r: [-Math.PI / 2 + Math.sin(a) * 0.62, 0, Math.cos(a) * 0.62] }); }
    add(G.torus(0.13, 0.008, 3, 10), '#f4ecd6', { p: [0, 1.2, -0.17] });
  }),
};

export function createCharacter(look = FREE_LOOK) {
  const bones = BONES.map(() => new THREE.Bone());
  BONES.forEach(([p, x, y, z], i) => {
    bones[i].position.set(x - (p < 0 ? 0 : BONES[p][1]), y - (p < 0 ? 0 : BONES[p][2]), z - (p < 0 ? 0 : BONES[p][3]));
    if (p >= 0) bones[p].add(bones[i]);
  });
  const rest = bones.map((b) => b.position.clone());
  const mesh = new THREE.SkinnedMesh(bodyGeometry(look), material);
  mesh.add(bones[BASE]);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.7);
  mesh.castShadow = true;

  const group = new THREE.Group(); // position and heading
  group.add(mesh);
  const pet = PETS[look.familiar] ? { mesh: PETS[look.familiar](), kind: look.familiar, x: null, z: 0, r: 0, hop: 0 } : null;
  if (pet) pet.mesh.castShadow = true;

  let tool = null, toolKind = null, emote = null, mark = null, phase = 0, moving = 0, blink = 2 + Math.random() * 3, act = null;

  const self = {
    group, mesh, pet, look,
    // Set while sitting up on a stool or log, so the feet dangle instead of stretching out on the ground.
    perch: false,
    get sitting() { return act === 'sit' || emote?.e === 'sit'; },
    get tool() { return tool; },
    get act() { return act; },
    setAct(next, kind) {
      act = next;
      const want = next === 'cast' || next === 'reel' ? kind || 'rod' : null;
      if (want === toolKind) return;
      if (tool) bones[ARM_R].remove(tool);
      toolKind = want;
      tool = want ? tools[want]() : null;
      if (tool) { tool.position.set(0.15, -0.34, 0.03); bones[ARM_R].add(tool); }
    },
    emote(e) {
      emote = SYMBOLS[e] ? { e, t: 0 } : null;
      if (mark) group.remove(mark);
      mark = emote ? symbol(e) : null;
      if (mark) group.add(mark);
    },
    // speed is metres a second over the ground.
    update(dt, t, speed) {
      moving = damp(moving, Math.min(1, speed / 3), 12, dt);
      if (speed > 0.3 && emote) self.emote(null);
      phase += dt * Math.max(speed, 1) * 2.6;
      for (let i = 0; i < bones.length; i++) { bones[i].position.copy(rest[i]); bones[i].rotation.set(0, 0, 0); }
      const body = bones[BODY], head = bones[HEAD], al = bones[ARM_L], ar = bones[ARM_R], fl = bones[FOOT_L], fr = bones[FOOT_R];
      const s = Math.sin(phase), c = Math.cos(phase);
      body.position.y += Math.sin(t * 2.2) * 0.012 * (1 - moving) + Math.abs(s) * 0.075 * moving;
      body.rotation.x = 0.1 * moving;
      body.rotation.z = s * 0.06 * moving;
      al.rotation.x = s * 0.85 * moving;
      ar.rotation.x = -s * 0.85 * moving;
      al.rotation.z = -0.05 - Math.sin(t * 2.2) * 0.03;
      ar.rotation.z = 0.05 + Math.sin(t * 2.2) * 0.03;
      fl.position.z += s * 0.22 * moving; fr.position.z -= s * 0.22 * moving;
      fl.position.y += Math.max(0, c) * 0.13 * moving; fr.position.y += Math.max(0, -c) * 0.13 * moving;
      head.rotation.z = -s * 0.04 * moving;

      const sit = () => {
        const high = self.perch, kick = high ? Math.sin(t * 1.6) * 0.035 : 0;
        body.position.y -= high ? 0.02 : 0.12;
        body.rotation.x = -0.08;
        for (const [foot, side, swing] of [[fl, -1, kick], [fr, 1, -kick]]) {
          foot.position.x += side * 0.04;
          foot.position.y += high ? -0.07 : 0.01;
          foot.position.z += (high ? 0.33 : 0.45) + swing;
          foot.rotation.x = high ? -0.25 : -1.25;
        }
        // Hands folded in the lap, head tipping a little.
        al.rotation.set(-0.75, 0, 0.4);
        ar.rotation.set(-0.75, 0, -0.4);
        head.rotation.z = Math.sin(t * 0.7 + group.position.x) * 0.09;
        head.rotation.x = 0.05;
      };
      if (self.perch || act === 'sit') sit();
      if (act === 'cast' || act === 'reel') {
        const reel = act === 'reel', jig = reel ? Math.sin(t * 17) : Math.sin(t * 2);
        if (toolKind === 'net') {
          ar.rotation.set(reel ? -1.3 + jig * 0.2 : -0.75 + jig * 0.04, reel ? Math.sin(t * 9) * 1.1 : 0, 0.1);
          al.rotation.x = reel ? -1.1 : -0.55;
          if (tool) tool.rotation.set((reel ? 1.5 : 0.35) - ar.rotation.x, 0, -0.55);
        } else {
          ar.rotation.set(reel ? -1.55 + jig * 0.16 : -1.05 + jig * 0.03, 0, 0);
          al.rotation.set(reel ? -1.2 : -0.35, 0, reel ? 0.5 : 0);
          body.rotation.x = reel ? -0.14 + jig * 0.03 : 0;
          if (tool) tool.rotation.set((reel ? 0.45 + jig * 0.12 : 1.0) - ar.rotation.x, 0, 0);
        }
      }
      let spin = 0;
      if (emote) {
        emote.t += dt;
        const k = emote.t;
        if (emote.e === 'wave') { ar.rotation.z = 2.55 + Math.sin(k * 13) * 0.45; head.rotation.z = -0.14; }
        else if (emote.e === 'cheer') { ar.rotation.z = 2.6; al.rotation.z = -2.6; const hop = Math.abs(Math.sin(k * 8)); bones[BASE].position.y += hop * 0.3; ar.rotation.x = al.rotation.x = Math.sin(k * 16) * 0.2; }
        else if (emote.e === 'dance') { body.rotation.z = Math.sin(k * 6.5) * 0.22; ar.rotation.z = 1.5 + Math.sin(k * 6.5); al.rotation.z = -1.5 + Math.sin(k * 6.5); body.position.y += Math.abs(Math.sin(k * 6.5)) * 0.12; fl.position.y += Math.max(0, Math.sin(k * 6.5)) * 0.16; fr.position.y += Math.max(0, -Math.sin(k * 6.5)) * 0.16; spin = k > 1.6 && k < 2.4 ? (k - 1.6) / 0.8 * Math.PI * 2 : 0; }
        else if (emote.e === 'sit') { if (!self.perch) sit(); }
        else if (emote.e === 'think') { ar.rotation.set(-2.3, 0, -0.5); head.rotation.z = 0.2; head.rotation.x = -0.1; }
        else if (emote.e === 'heart') { ar.rotation.set(-1.25, 0, -0.55); al.rotation.set(-1.25, 0, 0.55); body.rotation.z = Math.sin(k * 3) * 0.1; }
        mark.position.set(0, 2.45 + Math.sin(k * 3) * 0.08 + Math.min(k, 0.25), 0);
        mark.scale.setScalar(Math.min(1, k * 5) * 0.55);
        if (k > (emote.e === 'sit' ? 600 : 3)) self.emote(null);
      }
      mesh.rotation.y = spin;
      bones[SPIN].rotation.y = look.hat === 'propeller' ? t * (5 + moving * 14) : t * 1.6;
      if (look.hat === 'halo') bones[SPIN].position.y += Math.sin(t * 2) * 0.04;
      blink -= dt;
      bones[EYES].scale.y = blink < 0.12 ? 0.12 : 1;
      if (blink < 0) blink = 2 + Math.random() * 4;
    },
    // The familiar trails behind the left shoulder, each with its own gait. groundAt(x, z) gives the floor.
    updatePet(dt, t, groundAt) {
      if (!pet) return;
      const heading = group.rotation.y, tx = group.position.x - Math.cos(heading) * 0.72 - Math.sin(heading) * 0.45, tz = group.position.z + Math.sin(heading) * 0.72 - Math.cos(heading) * 0.45;
      if (pet.x === null || Math.hypot(tx - pet.x, tz - pet.z) > 8) { pet.x = tx; pet.z = tz; }
      const dx = tx - pet.x, dz = tz - pet.z, gap = Math.hypot(dx, dz);
      pet.x = damp(pet.x, tx, 4, dt); pet.z = damp(pet.z, tz, 4, dt);
      const going = gap > 0.2;
      const want = going ? Math.atan2(dx, dz) : heading;
      pet.r += Math.atan2(Math.sin(want - pet.r), Math.cos(want - pet.r)) * Math.min(1, dt * 8);
      const m = pet.mesh, k = pet.kind, floor = groundAt(pet.x, pet.z);
      let y = floor, roll = 0, sy = 1;
      if (FLIES[k]) { y += FLIES[k] + Math.sin(t * 2.3) * 0.1; if (k === 'owl') roll = Math.sin(t * 7) * 0.09; if (k === 'ghost') roll = Math.sin(t * 1.7) * 0.15; }
      else if (k === 'frogling' || k === 'slime') {
        pet.hop += dt * (going ? 8 : 2.2);
        const h = Math.abs(Math.sin(pet.hop));
        y += h * (going ? 0.32 : k === 'slime' ? 0.02 : 0);
        if (k === 'slime') sy = 0.78 + h * 0.4;
      } else if (going) { y += Math.abs(Math.sin(t * 11)) * (k === 'turtle' ? 0.025 : 0.07); roll = Math.sin(t * 11) * (k === 'duck' ? 0.2 : 0.06); }
      m.position.set(pet.x, y, pet.z);
      m.rotation.set(0, k === 'star' ? Math.sin(t) * 0.7 : pet.r, roll);
      m.scale.set(1.15 * (2 - sy) ** 0.5, 1.15 * sy, 1.15 * (2 - sy) ** 0.5);
    },
  };
  return self;
}
