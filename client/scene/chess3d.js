// The real positions on the three stone tables, as tiny pieces.
import * as THREE from 'three';
import { height, STATIONS } from '../../shared/map.js';
import { Bake, G } from './util.js';

const lathe = (profile) => new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 7);
const piece = (fill) => { const b = new Bake(); fill((g, o) => b.add('a', g, '#ffffff', o)); return b.geometry('a'); };
const SHAPES = {
  p: piece((add) => { add(lathe([[0, 0], [0.042, 0], [0.038, 0.018], [0.016, 0.07], [0, 0.075]])); add(G.ico(0.028, 0), { p: [0, 0.092, 0] }); }),
  r: piece((add) => { add(lathe([[0, 0], [0.048, 0], [0.044, 0.025], [0.028, 0.04], [0.028, 0.1], [0.042, 0.11], [0.042, 0.14], [0.02, 0.14], [0, 0.125]])); }),
  n: piece((add) => { add(lathe([[0, 0], [0.048, 0], [0.04, 0.03], [0, 0.04]])); add(G.box(0.045, 0.1, 0.05), { p: [0, 0.08, -0.005], r: [0.2, 0, 0] }); add(G.box(0.042, 0.042, 0.09), { p: [0, 0.135, 0.022], r: [0.3, 0, 0] }); add(G.cone(0.014, 0.038, 4), { p: [0, 0.17, -0.01] }); }),
  b: piece((add) => { add(lathe([[0, 0], [0.046, 0], [0.038, 0.02], [0.016, 0.08], [0.03, 0.1], [0.032, 0.13], [0, 0.17]])); add(G.ico(0.012, 0), { p: [0, 0.178, 0] }); }),
  q: piece((add) => { add(lathe([[0, 0], [0.052, 0], [0.04, 0.025], [0.018, 0.11], [0.045, 0.19], [0, 0.17]])); add(G.ico(0.018, 0), { p: [0, 0.195, 0] }); }),
  k: piece((add) => { add(lathe([[0, 0], [0.052, 0], [0.042, 0.025], [0.022, 0.12], [0.04, 0.18], [0, 0.19]])); add(G.box(0.016, 0.065, 0.016), { p: [0, 0.22, 0] }); add(G.box(0.045, 0.016, 0.016), { p: [0, 0.225, 0] }); }),
};

export function buildChess(scene) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const white = new THREE.Color('#fffdf0'), black = new THREE.Color('#1c1310'), o = new THREE.Object3D();
  const meshes = {};
  const instanced = (geometry, m, n) => {
    const mesh = new THREE.InstancedMesh(geometry, m, n);
    mesh.count = 0;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };
  for (const [k, g] of Object.entries(SHAPES)) meshes[k] = instanced(g, material, 64);
  const marks = instanced(new THREE.PlaneGeometry(0.165, 0.165).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd34d', transparent: true, opacity: 0.65, depthWrite: false }), 6);

  return function setTables(tables = []) {
    for (const m of [...Object.values(meshes), marks]) m.count = 0;
    for (const t of tables) {
      const at = STATIONS.find((s) => s.id === 'table' + t.i);
      if (!at || typeof t.fen !== 'string') continue;
      const y = height(at.x, at.z) + 0.885;
      const place = (mesh, file, rank, lift, turn, color) => {
        if (mesh.count >= mesh.instanceMatrix.count) return;
        o.position.set(at.x - 0.6125 + file * 0.175, y + lift, at.z + 0.6125 - (rank - 1) * 0.175);
        o.rotation.set(0, turn, 0);
        if (mesh === marks) o.scale.setScalar(1); else o.scale.set(1.55, 1.85, 1.55);
        o.updateMatrix();
        mesh.setMatrixAt(mesh.count, o.matrix);
        if (color) mesh.setColorAt(mesh.count, color);
        mesh.count++;
      };
      t.fen.split(' ')[0].split('/').forEach((row, i) => {
        let file = 0;
        for (const c of row) {
          if (c >= '1' && c <= '8') { file += Number(c); continue; }
          const mesh = meshes[c.toLowerCase()], isWhite = c === c.toUpperCase();
          if (mesh) place(mesh, file, 8 - i, 0, isWhite ? Math.PI : 0, isWhite ? white : black);
          file++;
        }
      });
      for (const sq of t.last || []) {
        const file = typeof sq === 'number' ? sq % 8 : sq.charCodeAt(0) - 97, rank = typeof sq === 'number' ? 8 - Math.floor(sq / 8) : Number(sq[1]);
        place(marks, file, rank, 0.004, 0);
      }
    }
    for (const m of [...Object.values(meshes), marks]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  };
}
