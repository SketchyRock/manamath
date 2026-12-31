// Ground and water, both sampled from the same height() that collision uses.
import * as THREE from 'three';
import { height, pathDistance, PONDS, BUILDINGS, STATIONS, CAMPFIRE } from '../../shared/map.js';
import { rng } from '../../shared/rng.js';
import { col, smooth, clamp, patch, TEXTURES, uniforms } from './util.js';

const rand = rng('lumps');
const LATTICE = Array.from({ length: 1024 }, () => rand());
const at = (x, z) => LATTICE[((x & 31) * 32) + (z & 31)];
export function noise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = smooth(0, 1, x - ix), fz = smooth(0, 1, z - iz);
  const a = at(ix, iz) + (at(ix + 1, iz) - at(ix, iz)) * fx, b = at(ix, iz + 1) + (at(ix + 1, iz + 1) - at(ix, iz + 1)) * fx;
  return a + (b - a) * fz;
}

const C = Object.fromEntries(Object.entries({
  grass: '#93bd52', dark: '#6d9f45', light: '#b6cd60', olive: '#a8b650', moss: '#7c9a58', sand: '#ecd9a2', wet: '#cdb378',
  path: '#d8ae74', pathEdge: '#bfa363', rock: '#bd9a74', bed: '#4f9a8c', stacks: '#94a562', trodden: '#cfb47f',
}).map(([k, v]) => [k, col(v)]));

const TRODDEN = [...STATIONS.filter((s) => s.id.startsWith('table')).map((s) => [s.x, s.z, 1.7]), [CAMPFIRE.x, CAMPFIRE.z, 3.3]];

export function groundColor(x, z, out = new THREE.Color()) {
  const h = height(x, z), n = noise(x * 0.16, z * 0.16), m = noise(x * 0.55 + 40, z * 0.55);
  out.copy(C.grass);
  out.lerp(C.dark, smooth(0.52, 0.66, n));
  out.lerp(C.light, smooth(0.44, 0.3, n) * 0.85);
  out.lerp(C.olive, smooth(0.6, 0.8, m) * 0.5);
  out.lerp(C.stacks, smooth(15, 7, Math.hypot(x + 20, z + 27)) * 0.7);
  const slope = Math.hypot(height(x + 0.7, z) - h, height(x, z + 0.7) - h) / 0.7;
  out.lerp(C.rock, smooth(0.45, 0.8, slope) * smooth(1.1, 1.8, h));
  const d = pathDistance(x, z) + (m - 0.5) * 0.9;
  out.lerp(C.pathEdge, smooth(1.75, 1.1, d));
  out.lerp(C.path, smooth(1.3, 0.75, d));
  // Trodden earth around the chess tables and the fire.
  for (const [sx, sz, sr] of TRODDEN) out.lerp(C.trodden, smooth(sr + 0.7, sr - 0.5, Math.hypot(x - sx, z - sz) + (m - 0.5)));
  out.lerp(C.sand, smooth(1.22, 0.98, h + (m - 0.5) * 0.14));
  out.lerp(C.wet, smooth(0.34, 0.12, h));
  for (const p of PONDS) if (Math.hypot(x - p.x, z - p.z) < p.r + 1) out.lerp(C.bed, smooth(p.level - 0.02, p.level - 0.7, h));
  if (h < -0.2) out.lerp(C.bed, smooth(-0.2, -1.2, h));
  return out;
}

function grid(x0, x1, z0, z1, cell, keep, vertex) {
  const nx = Math.ceil((x1 - x0) / cell), nz = Math.ceil((z1 - z0) / cell), out = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const ax = x0 + i * cell, az = z0 + j * cell, bx = ax + cell, bz = az + cell;
    if (!keep(ax + cell / 2, az + cell / 2)) continue;
    // Alternate the diagonal so the facets do not all lean one way.
    const quad = (i + j) % 2 ? [[ax, az], [ax, bz], [bx, az], [bx, az], [ax, bz], [bx, bz]] : [[ax, az], [ax, bz], [bx, bz], [ax, az], [bx, bz], [bx, az]];
    for (const [x, z] of quad) out.push(vertex(x, z));
  }
  return out;
}

export function buildTerrain() {
  const jitter = (x, z) => [x + (noise(x * 3.1, z * 3.1) - 0.5) * 0.45, z + (noise(x * 3.1 + 9, z * 3.1) - 0.5) * 0.45];
  const c = new THREE.Color();
  const verts = grid(-64, 100, -64, 70, 1, (x, z) => height(x, z) > -1.45, (x, z) => {
    const [px, pz] = jitter(x, z);
    groundColor(px, pz, c);
    return [px, height(px, pz), pz, c.r, c.g, c.b];
  });
  const g = new THREE.BufferGeometry();
  const data = new THREE.InterleavedBuffer(new Float32Array(verts.flat()), 6);
  g.setAttribute('position', new THREE.InterleavedBufferAttribute(data, 3, 0));
  g.setAttribute('color', new THREE.InterleavedBufferAttribute(data, 3, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(verts.flatMap((v) => [v[0] / 4, v[2] / 4]), 2));
  g.computeVertexNormals();
  const ground = new THREE.Mesh(g, patch(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, map: TEXTURES.grass() }), { fade: false }));
  ground.receiveShadow = true;
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: C.bed }));
  bed.position.y = -1.52;
  return [ground, bed];
}

export function buildWater() {
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: uniforms.uTime, uLight: { value: new THREE.Color(1, 1, 1) }, uSky: { value: col('#bfe6f0') }, uGlintDir: { value: new THREE.Vector3(1, 0.3, 0) }, uGlint: { value: new THREE.Color(0, 0, 0) }, uDusk: { value: 0 }, uFog: { value: col('#bfe6f0') }, uNear: { value: 40 }, uFar: { value: 130 } },
    vertexShader: `attribute float depth; uniform float uTime; varying float vDepth; varying vec3 vPos; varying float vFog;
      void main() {
        vec3 p = position;
        p.y += sin(p.x * 0.8 + uTime * 1.3) * cos(p.z * 0.6 + uTime) * 0.035 * smoothstep(0.0, 0.8, depth);
        vDepth = depth; vPos = p;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        vFog = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float uTime, uNear, uFar, uDusk; uniform vec3 uLight, uSky, uFog, uGlintDir, uGlint; varying float vDepth, vFog; varying vec3 vPos;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main() {
        vec3 shallow = vec3(0.22, 0.65, 0.53), deep = vec3(0.025, 0.21, 0.27);
        vec3 c = mix(shallow, deep, smoothstep(0.05, 1.5, vDepth));
        vec3 look = normalize(vPos - cameraPosition);
        c = mix(c, uSky, 0.1 + 0.18 * uDusk + 0.5 * pow(1.0 - clamp(-look.y, 0.0, 1.0), 4.0));
        float wob = sin(vPos.x * 2.1 + uTime * 1.6) * sin(vPos.z * 1.7 - uTime * 1.2) * 0.05;
        float foam = step(vDepth + wob, 0.13) + step(abs(vDepth + wob * 1.6 - 0.34 - 0.07 * sin(uTime * 0.9)), 0.025) * 0.55 * step(-0.2, sin(vPos.x * 1.3 + vPos.z * 1.7 + uTime * 0.5));
        vec2 cell = floor(vec2(vPos.x * 3.0 + sin(uTime * 0.3 + vPos.z), vPos.z * 7.0));
        float glint = step(0.993, hash(cell + floor(uTime * 1.5 + hash(cell) * 9.0)));
        c = mix(c, vec3(0.9, 0.93, 0.82), clamp(foam + glint * 0.6, 0.0, 1.0));
        c *= uLight;
        c += vec3(1.0, 0.62, 0.22) * glint * uDusk;
        float toward = dot(normalize(look.xz), normalize(uGlintDir.xz));
        vec2 ripple = floor(vec2(vPos.x * 2.2, vPos.z * 5.0));
        float flick = step(0.55, hash(ripple + floor(uTime * 3.0 + hash(ripple) * 7.0)));
        c += uGlint * smoothstep(0.985, 0.9995, toward + (flick - 0.5) * 0.008) * (0.12 + flick * 0.88);
        c = mix(c, uFog, smoothstep(uNear, uFar, vFog));
        gl_FragColor = vec4(c, mix(0.72, 0.95, smoothstep(0.0, 0.9, vDepth)) + foam);
        #include <colorspace_fragment>
      }`,
    transparent: true,
  });
  const mesh = (list) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap((v) => [v[0], v[1], v[2]]), 3));
    g.setAttribute('depth', new THREE.Float32BufferAttribute(list.map((v) => v[3]), 1));
    g.computeBoundingSphere();
    return new THREE.Mesh(g, material);
  };
  const X0 = -68, X1 = 104, Z0 = -68, Z1 = 74;
  const inPond = (x, z) => PONDS.some((p) => Math.hypot(x - p.x, z - p.z) < p.r - 0.5);
  const sea = grid(X0, X1, Z0, Z1, 1.25, (x, z) => height(x, z) < 0.55 && !inPond(x, z), (x, z) => [x, 0, z, clamp(-height(x, z), 0, 3)]);
  // Flat open water out to the horizon.
  for (const [x0, x1, z0, z1] of [[-400, X0, -400, 400], [X1, 400, -400, 400], [X0, X1, -400, Z0], [X0, X1, Z1, 400]]) {
    for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]]) sea.push([x, 0, z, 3]);
  }
  const meshes = [mesh(sea)];
  for (const p of PONDS) {
    meshes.push(mesh(grid(p.x - p.r - 1, p.x + p.r + 1, p.z - p.r - 1, p.z + p.r + 1, 0.7,
      (x, z) => Math.hypot(x - p.x, z - p.z) < p.r + 0.6 && height(x, z) < p.level + 0.25,
      (x, z) => [x, p.level, z, p.level - height(x, z)])));
  }
  return { meshes, material };
}

export const clearOfBuildings = (x, z, pad = 0.6) => !BUILDINGS.some((b) => Math.abs(x - b.x) < b.w / 2 + pad && Math.abs(z - b.z) < b.d / 2 + pad);
