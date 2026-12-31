// Sky dome, the light of each time of day, clouds and stars.
import * as THREE from 'three';
import { rng } from '../../shared/rng.js';
import { col, smooth, lerp, Dots, G } from './util.js';

// phase, sky top, horizon (also fog), sun or moon colour and strength, light from above, from below, strength, how much night
const KEYS = [
  [0.00, '#86a8d6', '#ffc3a0', '#ffb187', 2.0, '#ffd6c8', '#94806a', 1.55, 0.3],
  [0.08, '#66b0e6', '#ffe4c2', '#ffe2b8', 2.3, '#dcecff', '#a69866', 1.65, 0],
  [0.30, '#48a0e6', '#c4ecf2', '#fff2d6', 2.4, '#d2eaff', '#aca06c', 1.75, 0],
  [0.47, '#569fdc', '#e8e6cc', '#ffe3aa', 2.4, '#dce6ff', '#ac9866', 1.65, 0],
  [0.555, '#6c6cae', '#ff9a62', '#ffa060', 2.3, '#e6c4ee', '#8c7468', 1.75, 0.25],
  [0.62, '#37417f', '#bf6b82', '#b284bc', 1.0, '#958ed4', '#4c4262', 1.55, 0.7],
  [0.69, '#070f33', '#1f3566', '#9ab4ff', 1.05, '#6480dc', '#26325c', 1.45, 1],
  [0.93, '#070f33', '#1f3566', '#9ab4ff', 1.05, '#6480dc', '#26325c', 1.45, 1],
  [0.975, '#2d376f', '#9b6b8e', '#b694c4', 1.0, '#9c92ca', '#54485c', 1.45, 0.7],
  [1.00, '#86a8d6', '#ffc3a0', '#ffb187', 2.0, '#ffd6c8', '#94806a', 1.55, 0.3],
].map((k) => k.map((v) => (typeof v === 'string' ? col(v) : v)));

export function skyAt(phase, out) {
  let i = 1;
  while (i < KEYS.length - 1 && KEYS[i][0] < phase) i++;
  const a = KEYS[i - 1], b = KEYS[i], t = smooth(a[0], b[0], phase);
  out.top.lerpColors(a[1], b[1], t); out.horizon.lerpColors(a[2], b[2], t); out.sun.lerpColors(a[3], b[3], t);
  out.sunPower = lerp(a[4], b[4], t);
  out.above.lerpColors(a[5], b[5], t); out.below.lerpColors(a[6], b[6], t);
  out.hemiPower = lerp(a[7], b[7], t);
  out.night = lerp(a[8], b[8], t);
  return out;
}

// Where the moon hangs, shared with its reflection on the sea.
export const MOON = new THREE.Vector3(0.6, 0.35, 0.7).normalize();

export function buildSky(scene) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(300, 20, 12), new THREE.ShaderMaterial({
    uniforms: { uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3(1, 0.3, 0) }, uMoon: { value: MOON }, uNight: { value: 0 }, uClear: { value: 1 } },
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uTop, uHorizon, uSun, uMoon; uniform float uNight, uClear; varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        vec3 c = mix(uHorizon, uTop, pow(clamp(d.y * 1.7, 0.0, 1.0), 0.65));
        float s = dot(d, uSun);
        c += vec3(1.0, 0.62, 0.3) * pow(max(s, 0.0), 40.0) * 0.45 * (1.0 - uNight) * uClear;
        c = mix(c, vec3(1.0, 0.93, 0.66), step(0.9985, s) * (1.0 - uNight) * uClear);
        float m = dot(d, uMoon);
        float crescent = step(0.99925, m) * (1.0 - step(0.9993, dot(d, normalize(uMoon + vec3(0.022, 0.016, 0.0)))));
        c += vec3(0.35, 0.45, 0.75) * pow(max(m, 0.0), 300.0) * 0.5 * uNight * uClear;
        c = mix(c, vec3(0.93, 0.93, 0.82), crescent * uNight * uClear);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide, depthWrite: false,
  }));
  dome.renderOrder = -2;
  dome.frustumCulled = false;
  scene.add(dome);

  const r = rng('stars'), STARS = 1100;
  const stars = new Dots(STARS, { soft: false, fog: false });
  stars.points.renderOrder = -1;
  const white = new THREE.Color('#fff6dc'), blue = new THREE.Color('#bcd4ff');
  const seeds = Array.from({ length: STARS }, () => {
    const a = r() * 6.283, y = 0.02 + r() ** 1.7 * 0.95, q = Math.sqrt(1 - y * y);
    return { x: Math.cos(a) * q * 280, y: y * 280, z: Math.sin(a) * q * 280, size: 0.7 + r() ** 4 * 2.8, color: r() < 0.3 ? blue : white, tw: r() * 6.28 };
  });
  scene.add(stars.points);

  // Clouds are clumps of flattened lumps, drifting east.
  const PUFFS = 6, CLOUDS = 14;
  const cloudMaterial = new THREE.MeshLambertMaterial({ flatShading: true, fog: false, transparent: true, opacity: 0.92 });
  const clouds = new THREE.InstancedMesh(G.blob(1, 1, 0.14, 'cloud'), cloudMaterial, PUFFS * CLOUDS);
  clouds.frustumCulled = false;
  scene.add(clouds);
  const puffs = [];
  for (let c = 0; c < CLOUDS; c++) {
    const x = r() * 320 - 140, z = r() * 320 - 160, y = 34 + r() * 22;
    for (let p = 0; p < PUFFS; p++) puffs.push({ x: x + (p - 2.5) * 3.4 + r() * 2, y: y + r() * 1.6 - (Math.abs(p - 2.5) * 0.7), z: z + r() * 5 - 2.5, s: 2.4 + r() * 2.6 * (1 - Math.abs(p - 2.5) / 4) });
  }
  const o = new THREE.Object3D();

  return {
    update(t, camera, mood, sunDir, rain) {
      dome.position.copy(camera.position);
      stars.points.position.copy(camera.position);
      const u = dome.material.uniforms;
      u.uTop.value.copy(mood.top); u.uHorizon.value.copy(mood.horizon); u.uSun.value.copy(sunDir); u.uNight.value = mood.night; u.uClear.value = 1 - rain;
      const a = smooth(0.35, 1, mood.night) * (1 - rain);
      seeds.forEach((s, i) => stars.set(i, s.x, s.y, s.z, s.size, s.color, a * (0.7 + 0.3 * Math.sin(t * 1.5 + s.tw))));
      stars.commit();
      puffs.forEach((p, i) => {
        o.position.set(((p.x + t * 0.6 + 160) % 320) - 160 + 20, p.y, p.z);
        o.scale.set(p.s * 1.3, p.s * 0.62, p.s);
        o.updateMatrix();
        clouds.setMatrixAt(i, o.matrix);
      });
      clouds.instanceMatrix.needsUpdate = true;
      cloudMaterial.color.set('#ffffff').lerp(mood.night > 0.5 ? mood.above : mood.horizon, 0.3 + mood.night * 0.45).multiplyScalar(1 - rain * 0.35);
      cloudMaterial.emissive.copy(mood.horizon).multiplyScalar(0.28);
    },
    setPixelHeight(h) { stars.material.uniforms.uHeight.value = h; },
  };
}
