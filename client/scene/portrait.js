// The same wizard on a transparent background, slowly turning, for the title screen and wardrobe.
import * as THREE from 'three';
import { FREE_LOOK } from '../../shared/items.js';
import { createCharacter } from './characters.js';

// One renderer for every portrait: browsers drop the oldest WebGL context (the island) if panels keep making new ones.
let renderer;

export function createPortrait(canvas) {
  renderer ??= new THREE.WebGLRenderer({ alpha: true, antialias: false });
  const ink = canvas.getContext('2d');
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.1, 30);
  const key = new THREE.DirectionalLight('#fff1d6', 2.4), sky = new THREE.HemisphereLight('#cfe4ff', '#a4785a', 1.9);
  key.position.set(2, 3, 4);
  scene.add(key, sky);
  const stage = new THREE.Group();
  scene.add(stage);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.82, 0.14, 12), new THREE.MeshLambertMaterial({ color: '#8fb256', flatShading: true }));
  disc.position.y = -0.07;
  stage.add(disc);
  // The backing store is fixed from the canvas's own size; CSS may stretch it.
  const shrink = Math.min(1, 240 / canvas.height), w = Math.round(canvas.width * shrink), h = Math.round(canvas.height * shrink);
  canvas.width = w; canvas.height = h;
  canvas.style.imageRendering = 'pixelated';
  camera.aspect = w / h;
  const dist = 7.2 / Math.min(1, camera.aspect * 1.05);
  camera.position.set(0, 1.15 + dist * 0.24, dist);
  camera.lookAt(0, 1.05, 0);
  camera.updateProjectionMatrix();
  let character = null, last = performance.now() / 1000;
  return {
    show(look) {
      if (character) { stage.remove(character.group); if (character.pet) stage.remove(character.pet.mesh); character.mesh.skeleton.dispose(); }
      character = createCharacter(look || FREE_LOOK);
      stage.add(character.group);
      if (character.pet) stage.add(character.pet.mesh);
    },
    // Keeps its own clock, so it does not matter what the caller passes in.
    render() {
      const t = performance.now() / 1000, dt = Math.min(0.1, t - last);
      last = t;
      stage.rotation.y = Math.sin(t * 0.55) * 0.9;
      if (character) {
        character.update(dt, t, 0);
        // The stage turns as a whole, so the familiar is placed in its space.
        character.updatePet(dt, t, () => 0);
      }
      renderer.setSize(w, h, false);
      renderer.render(scene, camera);
      ink.clearRect(0, 0, w, h);
      ink.drawImage(renderer.domElement, 0, 0);
    },
  };
}
