// Small toolkit shared by the scene: colours, pixel textures, a geometry baker and a sprite cloud.
import * as THREE from 'three';
import { rng } from '../../shared/rng.js';

export const V3 = THREE.Vector3;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
export const dampAngle = (a, b, rate, dt) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * (1 - Math.exp(-rate * dt));
export const col = (hex) => new THREE.Color(hex);

// Shared by every patched material: the point that must stay visible, and the clock for wind.
export const uniforms = { uTarget: { value: new V3(0, -999, 0) }, uTime: { value: 0 } };

// Dithers away whatever stands between the camera and the player, and optionally sways in the wind.
export function patch(material, { fade = true, wind = 0 } = {}) {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = 'uniform float uTime;\nvarying vec3 vSeen;\n' + s.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float ph = instanceMatrix[3][0] * 0.7 + instanceMatrix[3][2] * 0.5;
        #else
          float ph = position.x * 0.7;
        #endif
        transformed.x += sin(uTime * 1.7 + ph) * ${wind.toFixed(3)} * max(position.y, 0.0);
        transformed.z += cos(uTime * 1.3 + ph) * ${(wind * 0.6).toFixed(3)} * max(position.y, 0.0);`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 seen = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          seen = instanceMatrix * seen;
        #endif
        vSeen = (modelMatrix * seen).xyz;`);
    if (!fade) return;
    s.fragmentShader = 'uniform vec3 uTarget;\nvarying vec3 vSeen;\n' + s.fragmentShader
      .replace('void main() {', `void main() {
        vec3 ray = uTarget - cameraPosition, rel = vSeen - cameraPosition;
        float along = dot(rel, ray) / dot(ray, ray);
        // Tall things close to the lens thin out so they do not wall off the view.
        float keep = vSeen.y > uTarget.y + 0.2 ? smoothstep(4.5, 9.0, length(rel)) : 1.0;
        if (along > 0.0 && along < 0.93 && vSeen.y > uTarget.y - 0.75) {
          float wide = 0.55 + 1.3 * along;
          keep = min(keep, smoothstep(wide, wide + 0.8, length(rel - ray * along)));
        }
        vec2 p = mod(floor(gl_FragCoord.xy), 4.0);
        float bayer = mod(p.x * 2.0 + p.y * 3.0, 4.0) / 4.0 + mod(floor(p.x / 2.0) + floor(p.y / 2.0) * 2.0, 4.0) / 16.0;
        if (keep <= bayer) discard;`);
  };
  material.customProgramCacheKey = () => `seen${fade}${wind}`;
  return material;
}

export function canvasTexture(w, h, draw, { repeat = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestMipmapLinearFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// Near-white greyscale tiles: vertex colours give the hue, these give the grain.
const tile = (seed, draw) => canvasTexture(32, 32, (g) => {
  const r = rng(seed);
  const px = (x, y, v, w = 1, h = 1) => { g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, w, h); };
  px(0, 0, 240, 32, 32);
  draw(px, r);
});
const speckle = (px, r, n, lo, hi, w = 1, h = 1) => { for (let i = 0; i < n; i++) px(Math.floor(r() * 32), Math.floor(r() * 32), lo + Math.floor(r() * (hi - lo)), w, h); };

export const TEXTURES = {
  grass: () => tile('grass', (px, r) => { speckle(px, r, 90, 222, 236); speckle(px, r, 60, 248, 256); speckle(px, r, 26, 205, 225, 1, 2); }),
  planks: () => tile('planks', (px, r) => {
    for (let y = 0; y < 32; y += 8) { px(0, y, 224 + Math.floor(r() * 30), 32, 8); px(0, y, 165, 32, 1); px(Math.floor(r() * 30), y, 180, 1, 8); }
    speckle(px, r, 40, 200, 225, 3, 1);
  }),
  stone: () => tile('stone', (px, r) => {
    for (let row = 0; row < 4; row++) for (let x = row % 2 ? -5 : 0; x < 32; x += 11) { px(x, row * 8, 225 + Math.floor(r() * 31), 11, 8); px(x, row * 8, 185, 1, 8); px(x, row * 8, 190, 11, 1); }
    speckle(px, r, 40, 205, 235);
  }),
  shingle: () => tile('shingle', (px, r) => {
    for (let row = 0; row < 6; row++) for (let x = row % 2 ? -3 : 0; x < 32; x += 6) { const y = row * 6; px(x, y, 215 + Math.floor(r() * 40), 6, 6); px(x, y + 5, 165, 6, 1); px(x, y, 195, 1, 6); }
  }),
  plaster: () => tile('plaster', (px, r) => { speckle(px, r, 70, 228, 252, 2, 1); }),
};

const flatMatrix = new THREE.Matrix4(), quat = new THREE.Quaternion(), euler = new THREE.Euler();

// Collects coloured primitives and merges them into one mesh per material.
export class Bake {
  constructor() { this.parts = new Map(); }
  add(key, geometry, color, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], bone = 0 } = {}) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    flatMatrix.compose(new V3(...p), quat.setFromEuler(euler.set(r[0], r[1], r[2], 'YXZ')), new V3(...(typeof s === 'number' ? [s, s, s] : s)));
    g.applyMatrix4(flatMatrix);
    if (!this.parts.has(key)) this.parts.set(key, []);
    this.parts.get(key).push({ g, color: col(color), bone });
    return this;
  }
  geometry(key, { uvScale = 0.5, skin = false } = {}) {
    const list = this.parts.get(key) || [];
    const n = list.reduce((t, q) => t + q.g.attributes.position.count, 0);
    const pos = new Float32Array(n * 3), colors = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    const bones = skin ? new Uint16Array(n * 4) : null, weights = skin ? new Float32Array(n * 4) : null;
    let i = 0;
    for (const { g, color, bone } of list) {
      const a = g.attributes.position;
      for (let v = 0; v < a.count; v++, i++) {
        pos.set([a.getX(v), a.getY(v), a.getZ(v)], i * 3);
        colors.set([color.r, color.g, color.b], i * 3);
        if (skin) { bones[i * 4] = bone; weights[i * 4] = 1; }
      }
      g.dispose();
    }
    // Planar texture coordinates picked by face direction, so every texel is the same size in the world.
    const A = new V3(), B = new V3(), C = new V3(), N = new V3();
    for (let t = 0; t + 2 < n; t += 3) {
      A.fromArray(pos, t * 3); B.fromArray(pos, t * 3 + 3); C.fromArray(pos, t * 3 + 6);
      N.subVectors(C, B).cross(B.clone().sub(A));
      const ax = Math.abs(N.x), ay = Math.abs(N.y), az = Math.abs(N.z);
      [A, B, C].forEach((q, k) => {
        const [u, v] = ay >= ax && ay >= az ? [q.x, q.z] : ax >= az ? [q.z, q.y] : [q.x, q.y];
        uv[(t + k) * 2] = u * uvScale; uv[(t + k) * 2 + 1] = v * uvScale;
      });
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (skin) {
      out.setAttribute('skinIndex', new THREE.BufferAttribute(bones, 4));
      out.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4));
    }
    out.computeVertexNormals();
    out.computeBoundingSphere();
    return out;
  }
  // One mesh per material key, added to a new group.
  build(materials, { shadow = true } = {}) {
    const group = new THREE.Group();
    for (const key of this.parts.keys()) {
      const mesh = new THREE.Mesh(this.geometry(key), materials[key]);
      mesh.castShadow = shadow && key !== 'glow';
      mesh.receiveShadow = key !== 'glow';
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
    }
    return group;
  }
}

export function makeMaterials() {
  const m = { flat: patch(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })) };
  for (const [key, make] of Object.entries(TEXTURES)) m[key] = patch(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, map: make() }));
  // Windows, lamps and runes: unlit, brightened after dark.
  m.glow = patch(new THREE.MeshBasicMaterial({ vertexColors: true }));
  return m;
}

// Primitives, all centred on the origin.
export const G = {
  box: (w, h, d) => new THREE.BoxGeometry(w, h, d),
  cyl: (rt, rb, h, n = 8, open = false) => new THREE.CylinderGeometry(rt, rb, h, n, 1, open),
  cone: (r, h, n = 8) => new THREE.ConeGeometry(r, h, n),
  ico: (r, d = 0) => new THREE.IcosahedronGeometry(r, d),
  dodec: (r) => new THREE.DodecahedronGeometry(r),
  torus: (r, t, a = 6, b = 14, arc) => new THREE.TorusGeometry(r, t, a, b, arc),
  plane: (w, h) => new THREE.PlaneGeometry(w, h),
  // An icosahedron with its corners pushed about, so nothing is a perfect ball.
  blob(r, d, amount, seed) {
    const g = new THREE.IcosahedronGeometry(r, d), a = g.attributes.position, seen = new Map(), rand = rng(seed);
    for (let i = 0; i < a.count; i++) {
      const key = [a.getX(i), a.getY(i), a.getZ(i)].map((v) => v.toFixed(3)).join();
      if (!seen.has(key)) seen.set(key, 1 + (rand() - 0.5) * amount * 2);
      const k = seen.get(key);
      a.setXYZ(i, a.getX(i) * k, a.getY(i) * k, a.getZ(i) * k);
    }
    return g;
  },
  // A gable roof: triangular prism, ridge along x.
  gable(w, h, d) {
    const x = w / 2, z = d / 2;
    const P = [[-x, 0, z], [x, 0, z], [x, h, 0], [-x, h, 0], [-x, 0, -z], [x, 0, -z]];
    const F = [0, 1, 2, 0, 2, 3, 5, 4, 3, 5, 3, 2, 1, 5, 2, 4, 0, 3];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(F.flatMap((i) => P[i]), 3));
    g.computeVertexNormals();
    return g;
  },
};

// A cloud of round soft sprites with per-point size, colour and alpha. Stars, fireflies, sparks, smoke.
export class Dots {
  constructor(n, { add = true, soft = true, fog = true } = {}) {
    this.n = n;
    const g = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['tint', 4], ['size', 1]]) {
      const a = new THREE.BufferAttribute(new Float32Array(n * size), size);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, a);
    }
    this.material = new THREE.ShaderMaterial({
      uniforms: { uHeight: { value: 360 }, uFogNear: { value: 40 }, uFogFar: { value: fog ? 130 : 1e6 } },
      vertexShader: `attribute vec4 tint; attribute float size; uniform float uHeight, uFogNear, uFogFar; varying vec4 vTint;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = size <= 0.0 ? 0.0 : max(1.0, size * projectionMatrix[1][1] * uHeight * 0.5 / -mv.z);
          vTint = vec4(tint.rgb, tint.a * (1.0 - smoothstep(uFogNear, uFogFar, -mv.z)));
        }`,
      fragmentShader: `varying vec4 vTint;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          if (d > 1.0 || vTint.a <= 0.003) discard;
          gl_FragColor = vec4(vTint.rgb, vTint.a * ${soft ? '(1.0 - d * d)' : '1.0'});
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(g, this.material);
    this.points.frustumCulled = false;
  }
  set(i, x, y, z, size, color, alpha = 1) {
    const { position, tint, size: s } = this.points.geometry.attributes;
    position.setXYZ(i, x, y, z);
    tint.setXYZW(i, color.r, color.g, color.b, alpha);
    s.setX(i, size);
  }
  hide(i) { this.points.geometry.attributes.size.setX(i, 0); }
  commit() { for (const a of Object.values(this.points.geometry.attributes)) a.needsUpdate = true; }
}
