// The 3D island. The game tells it who is where and what is happening; it draws.
import * as THREE from 'three';
import { height, groundY, deckAt, PONDS, ZONES, NPCS, CAMPFIRE, STATIONS } from '../../shared/map.js';
import { dayPhase, isRaining } from '../../shared/clock.js';
import { clamp, lerp, damp, dampAngle, smooth, makeMaterials, uniforms, canvasTexture, G, Bake, col } from './util.js';
import { buildTerrain, buildWater } from './terrain.js';
import { buildProps } from './props.js';
import { buildNature } from './nature.js';
import { buildSky, skyAt, MOON } from './sky.js';
import { buildEffects } from './effects.js';
import { buildChess } from './chess3d.js';
import { createCharacter, charGlow } from './characters.js';

// Which way idle villagers look.
const NPC_FACES = { pell: [6, 2], ada: [-17, -24], tam: [36, -3.5], wick: [CAMPFIRE.x, CAMPFIRE.z] };
const DEG = Math.PI / 180;
const PITCH = [8 * DEG, 70 * DEG], DIST = [6, 26], HOME = { pitch: 24 * DEG, dist: 11 };
// Two places to sit on each log round the fire.
const LOG_SEATS = [0.2, 1.8, 3.5, 4.9].flatMap((a) => [-0.45, 0.45].map((s) => ({ x: CAMPFIRE.x + Math.cos(a) * 2.5 - Math.sin(a) * s, z: CAMPFIRE.z + Math.sin(a) * 2.5 + Math.cos(a) * s })));

export function createView(canvas, { onReady } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  canvas.style.imageRendering = 'pixelated';
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(44, 1, 0.5, 700);
  scene.fog = new THREE.Fog('#c4ecf2', 34, 120);

  const sun = new THREE.DirectionalLight('#fff2d6', 2.4), hemi = new THREE.HemisphereLight('#d2eaff', '#aca06c', 1.7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 100 });
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.09;
  scene.add(sun, sun.target, hemi);
  const lamps = Array.from({ length: 4 }, () => { const l = new THREE.PointLight('#ffb457', 0, 13, 1.3); scene.add(l); return l; });

  const materials = makeMaterials();
  const water = buildWater(), props = buildProps(materials), nature = buildNature();
  const seats = new Map(); // player id -> stool at a chess table
  scene.add(...buildTerrain(), ...water.meshes, props.root, nature.root);
  const sky = buildSky(scene), effects = buildEffects(scene), drawTables = buildChess(scene);

  // Soft round shadows that keep everyone on the ground.
  const blob = canvasTexture(16, 16, (g) => {
    const grad = g.createRadialGradient(8, 8, 1, 8, 8, 8);
    grad.addColorStop(0, 'rgba(30,20,30,0.55)'); grad.addColorStop(1, 'rgba(30,20,30,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 16, 16);
  }, { repeat: false });
  const blobs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false }), 160);
  blobs.frustumCulled = false;
  scene.add(blobs);

  const bobberGeometry = (() => {
    const b = new Bake();
    b.add('a', G.ico(0.11, 0), '#f6f0df', { p: [0, 0.03, 0] });
    b.add('a', G.cone(0.1, 0.13, 6), '#e5533d', { p: [0, 0.14, 0] });
    return b.geometry('a');
  })();
  const bobberMaterial = new THREE.MeshBasicMaterial({ vertexColors: true });
  const lineMaterial = new THREE.LineBasicMaterial({ color: '#fffaf0', transparent: true, opacity: 0.95 });
  const ripples = new THREE.InstancedMesh(new THREE.RingGeometry(0.82, 1, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f4fdff', transparent: true, opacity: 0.6, depthWrite: false }), 96);
  ripples.frustumCulled = false;
  scene.add(ripples);

  const people = new Map(), npcs = new Map();
  let village = { stage: 0, have: 0, need: 1, festivalUntil: 0, sky: [] };
  let selfId = null, serverNow = 0, clock = 0, frames = 0, wet = null;
  const cam = { yaw: 0, pitch: HOME.pitch, dist: HOME.dist, goalYaw: 0, goalPitch: HOME.pitch, goalDist: HOME.dist, target: new THREE.Vector3(0, 2, 6), lean: new THREE.Vector3(), lift: 0, placed: false };
  let showing = false, touched = -10;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const lean = new THREE.Vector3(), sight = new THREE.Vector3();
  const mood = { top: new THREE.Color(), horizon: new THREE.Color(), sun: new THREE.Color(), above: new THREE.Color(), below: new THREE.Color() };
  const sunDir = new THREE.Vector3(), moonDir = new THREE.Vector3(), lightDir = new THREE.Vector3(), v = new THREE.Vector3(), o = new THREE.Object3D();
  const rainTint = col('#8d9fb2'), darkTint = col('#1b2440');

  const add = (chr) => { scene.add(chr.group); if (chr.pet) scene.add(chr.pet.mesh); };
  const drop = (chr) => { scene.remove(chr.group); if (chr.pet) scene.remove(chr.pet.mesh); chr.mesh.skeleton.dispose(); };
  const person = (view) => {
    const chr = createCharacter(view.look);
    const p = { chr, id: view.id, look: JSON.stringify(view.look), x: view.x ?? 0, z: view.z ?? 0, r: view.r ?? 0, tx: view.x ?? 0, tz: view.z ?? 0, tr: view.r ?? 0, y: null, px: view.x ?? 0, pz: view.z ?? 0, speed: 0, act: null, water: null, line: null, bobber: null };
    add(chr);
    return p;
  };
  for (const n of NPCS) {
    const p = person(n);
    const [fx, fz] = NPC_FACES[n.id] ?? [0, 0];
    p.home = Math.atan2(fx - n.x, fz - n.z);
    p.r = p.home;
    npcs.set(n.id, p);
  }

  // The nearest water within casting distance; of equally near spots, the one closest to where they face.
  function findWater(x, z, facing) {
    for (const d of [2.4, 3, 3.6, 4.4, 5.4, 6.5]) {
      for (let i = 0; i < 24; i++) {
        const a = facing + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 12, wx = x + Math.sin(a) * d, wz = z + Math.cos(a) * d;
        if ([-0.8, 0, 0.8].some((k) => deckAt(wx + k, wz, village.stage) || deckAt(wx, wz + k, village.stage))) continue;
        const pond = PONDS.find((w) => Math.hypot(wx - w.x, wz - w.z) < w.r - 1);
        if (pond) return { x: wx, z: wz, y: pond.level, a };
        if (height(wx, wz) < -0.15) return { x: wx, z: wz, y: 0, a };
      }
    }
    return { x: x + Math.sin(facing) * 3, z: z + Math.cos(facing) * 3, y: groundY(x, z, village.stage), a: facing };
  }

  function stopFishing(p) {
    if (p.line) { scene.remove(p.line, p.bobber); p.line.geometry.dispose(); p.line = p.bobber = p.water = null; }
  }
  function setAct(p, act, zoneId) {
    if (!act || act === 'sit') { stopFishing(p); p.act = act; p.chr.setAct(act); return; }
    const zone = ZONES.find((q) => q.id === zoneId) ?? ZONES.find((q) => q.shape !== 'rect' ? Math.hypot(p.x - q.x, p.z - q.z) <= (q.r1 ?? q.r) : p.x >= q.x0 && p.x <= q.x1 && p.z >= q.z0 && p.z <= q.z1);
    const tool = zone?.craft === 'type' ? 'net' : 'rod';
    const before = p.act;
    p.act = act;
    p.chr.setAct(act, tool);
    if (tool !== 'rod') return stopFishing(p);
    if (act === 'reel' && before !== 'reel' && p.water) effects.burst('splash', p.water.x, p.water.z, village.stage);
    if (p.water) return;
    p.water = findWater(p.x, p.z, p.r);
    p.r = p.tr = p.water.a;
    p.drip = 0;
    p.line = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(10 * 3), 3)), lineMaterial);
    p.line.frustumCulled = false;
    p.bobber = new THREE.Mesh(bobberGeometry, bobberMaterial);
    p.bobber.scale.setScalar(1.5);
    scene.add(p.line, p.bobber);
  }

  function animatePerson(p, dt, t) {
    const self = p.id === selfId;
    if (!self) {
      p.x = damp(p.x, p.tx, 9, dt);
      p.z = damp(p.z, p.tz, 9, dt);
      p.r = dampAngle(p.r, p.tr, 10, dt);
    }
    const speed = Math.hypot(p.x - p.px, p.z - p.pz) / Math.max(dt, 1e-3);
    p.px = p.x; p.pz = p.z;
    p.speed = damp(p.speed, speed > 30 ? 0 : speed, 14, dt);
    const floor = groundY(p.x, p.z, village.stage);
    p.y = p.y === null || Math.abs(p.y - floor) > 2 ? floor : damp(p.y, floor, 18, dt);
    // Where they are drawn can differ from where they are: on a stool at a table, or on a log by the fire.
    let x = p.x, y = p.y, z = p.z, facing = p.water ? dampAngle(p.chr.group.rotation.y, p.water.a, 8, dt) : p.r;
    const seat = seats.get(p.id);
    let perch = !!seat, log = null;
    if (seat) ({ x, y, z, r: facing } = seat);
    else if (p.chr.sitting && Math.hypot(x - CAMPFIRE.x, z - CAMPFIRE.z) < 4.6) {
      log = LOG_SEATS.find((s) => Math.hypot(s.x - p.x, s.z - p.z) < 1.3 && ![...people.values()].some((q) => q !== p && q.log === s)) ?? null;
      if (log) { x = log.x; z = log.z; y = height(x, z) + 0.44; perch = true; }
      facing = Math.atan2(CAMPFIRE.x - x, CAMPFIRE.z - z);
    }
    p.log = log;
    p.chr.perch = perch;
    p.chr.group.position.set(x, y, z);
    p.chr.group.rotation.y = facing;
    p.chr.update(dt, t, seat ? 0 : p.speed);
    p.chr.updatePet(dt, t, (x, z) => groundY(x, z, village.stage));
    if (!p.water) return;
    const reel = p.act === 'reel';
    // Reeling drags it under and lets it pop back, throwing drops.
    const by = p.water.y + 0.02 + Math.sin(t * 2.5) * 0.05 - (reel ? Math.max(0, Math.sin(t * 9)) * 0.22 : 0);
    if (reel && (p.drip -= dt) < 0) { p.drip = 0.32; effects.burst('drip', p.water.x, p.water.z, village.stage); }
    p.bobber.position.set(p.water.x + (reel ? Math.sin(t * 21) * 0.07 : 0), by, p.water.z + (reel ? Math.cos(t * 17) * 0.07 : 0));
    p.chr.group.updateMatrixWorld(true);
    const tool = p.chr.tool;
    if (!tool) return;
    tool.localToWorld(v.set(0, 1.52, 0));
    const a = p.line.geometry.attributes.position, b = p.bobber.position;
    for (let i = 0; i < a.count; i++) {
      const k = i / (a.count - 1);
      a.setXYZ(i, lerp(v.x, b.x, k), lerp(v.y, b.y + 0.1, k) - Math.sin(k * Math.PI) * (reel ? 0.05 : 0.45), lerp(v.z, b.z, k));
    }
    a.needsUpdate = true;
  }

  let quality = 1;
  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    const lines = clamp(h / 3, [250, 310, 360][quality], [290, 370, 420][quality]);
    renderer.setPixelRatio(Math.min(1, lines / h));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Tall screens get a wider view so the island is not a corridor.
    camera.fov = clamp(44 / Math.min(1, camera.aspect) ** 0.45, 44, 66);
    camera.updateProjectionMatrix();
    const px = renderer.getDrawingBufferSize(new THREE.Vector2()).y;
    sky.setPixelHeight(px);
    effects.setPixelHeight(px);
  }
  resize();

  function moveCamera(dt, t) {
    const me = showing ? null : people.get(selfId);
    if (me) {
      const at = me.chr.group.position;
      v.set(at.x, at.y + 1.25, at.z);
      if (!cam.placed || cam.target.distanceTo(v) > 15) { cam.target.copy(v); cam.lean.set(0, 0, 0); cam.placed = true; }
      else cam.target.lerp(v, 1 - Math.exp(-10 * dt));
      // Fishing: lean toward the float and, if the camera has been left alone, come round to the side.
      if (me.water) lean.set(me.water.x - at.x, 0, me.water.z - at.z).multiplyScalar(0.42);
      else lean.set(0, 0, 0);
      cam.lean.lerp(lean, 1 - Math.exp(-2.5 * dt));
      if (me.water && clock - touched > 2 && !still.matches) {
        const side = [1.35, -1.35].map((k) => me.water.a + k).sort((a, b) => Math.cos(b - cam.goalYaw) - Math.cos(a - cam.goalYaw))[0];
        cam.goalYaw = dampAngle(cam.goalYaw, side, 1.4, dt);
        cam.goalPitch = damp(cam.goalPitch, 24 * DEG, 1, dt);
        cam.goalDist = damp(cam.goalDist, 10, 1, dt);
      }
    } else {
      // The establishing shot: a slow swing over the plaza with the hall and the sea behind it.
      cam.target.set(0, 3, -7);
      cam.lean.set(0, 0, 0);
      cam.goalYaw = still.matches ? 0.3 : Math.sin(t * 0.045) * 0.75;
      cam.goalPitch = 17 * DEG;
      cam.goalDist = 36;
      cam.placed = false;
      if (!frames) { cam.yaw = cam.goalYaw; cam.pitch = cam.goalPitch; cam.dist = cam.goalDist; }
    }
    cam.yaw = dampAngle(cam.yaw, cam.goalYaw, me ? 14 : 2, dt);
    cam.pitch = damp(cam.pitch, cam.goalPitch, me ? 14 : 2, dt);
    cam.dist = damp(cam.dist, cam.goalDist, me ? 9 : 2, dt);
    const flat = Math.cos(cam.pitch) * cam.dist;
    sight.copy(cam.target).add(cam.lean);
    camera.position.set(sight.x + Math.sin(cam.yaw) * flat, sight.y + Math.sin(cam.pitch) * cam.dist, sight.z + Math.cos(cam.yaw) * flat);
    // Rise over any hill between the lens and the player.
    let high = Math.max(0, groundY(camera.position.x, camera.position.z, village.stage)) + 0.8;
    for (const k of [0.25, 0.5, 0.75]) {
      const h = height(lerp(sight.x, camera.position.x, k), lerp(sight.z, camera.position.z, k)) + 0.3;
      high = Math.max(high, sight.y + (h - sight.y) / k);
    }
    cam.lift = damp(cam.lift, Math.max(0, high - camera.position.y), 6, dt);
    camera.position.y += cam.lift;
    // Look above the player's head so they sit low in the frame with the island and sky beyond.
    // Flatter angles tip further up, to bring in the sky and whatever is written on it.
    sight.y += me ? cam.dist * (0.13 + Math.max(0, 0.3 - cam.pitch) * 0.8) * Math.cos(cam.pitch) : camera.aspect < 1 ? -5 : 1.5;
    camera.lookAt(sight);
    camera.updateMatrixWorld();
    if (me) uniforms.uTarget.value.copy(me.chr.group.position).y += 1;
    else uniforms.uTarget.value.set(0, -999, 0);
  }

  function lightWorld(dt, t, phase, rain) {
    skyAt(phase, mood);
    mood.top.lerp(rainTint, rain * 0.65 * (1 - mood.night * 0.75));
    mood.horizon.lerp(rainTint, rain * 0.6 * (1 - mood.night * 0.75));
    mood.top.lerp(darkTint, rain * 0.2);
    const day = clamp(phase / 0.6);
    sunDir.set(Math.cos(day * Math.PI), Math.sin(day * Math.PI) * 0.85 + 0.1, 0.42).normalize();
    moonDir.set(-0.45, 0.8, 0.4).normalize();
    // Just past sunset and before dawn the sun leaves the sky while the light swings to the moon.
    const moon = smooth(0.585, 0.66, phase) * (1 - smooth(0.95, 1, phase));
    lightDir.copy(sunDir).lerp(moonDir, moon).normalize();
    lightDir.y = Math.max(lightDir.y, 0.28);
    sun.color.copy(mood.sun);
    sun.intensity = mood.sunPower * (1 - rain * 0.6);
    hemi.color.copy(mood.above);
    hemi.groundColor.copy(mood.below);
    hemi.intensity = mood.hemiPower * (1 + rain * 0.05);
    // Snap to whole texels so shadow edges do not crawl while walking.
    const texel = 44 / 1024;
    sun.target.position.set(Math.round(cam.target.x / texel) * texel, 1, Math.round(cam.target.z / texel) * texel);
    sun.position.copy(sun.target.position).addScaledVector(lightDir, 45);
    scene.fog.color.copy(mood.horizon);
    scene.fog.near = lerp(38, 24, rain) + Math.max(0, cam.dist - 13);
    scene.fog.far = lerp(135, 90, rain) + Math.max(0, cam.dist - 13) * 2;

    const w = water.material.uniforms;
    // Mostly neutral, so warm evening light does not turn teal water to mud.
    w.uLight.value.set('#ffffff').lerp(mood.night > 0.5 ? mood.above : mood.sun, 0.18 + mood.night * 0.45).multiplyScalar(lerp(1, 0.68, mood.night));
    w.uSky.value.copy(mood.horizon);
    w.uFog.value.copy(mood.horizon);
    w.uNear.value = scene.fog.near; w.uFar.value = scene.fog.far;

    // Evening sun and night moon lay a path across the water.
    const dusk = clamp(smooth(0.44, 0.54, phase) * (1 - smooth(0.6, 0.65, phase)) + (1 - smooth(0.03, 0.12, phase)));
    const moonlit = smooth(0.62, 0.69, phase) * (1 - smooth(0.93, 0.97, phase));
    w.uGlintDir.value.copy(moonlit > 0 ? MOON : sunDir);
    w.uGlint.value.set(moonlit > 0 ? '#a9c4ff' : '#ffc47a').multiplyScalar((moonlit > 0 ? moonlit * 0.55 : dusk * 0.8) * (1 - rain));
    w.uSky.value.lerp(mood.sun, dusk * 0.35);
    w.uDusk.value = dusk * (1 - rain);

    materials.glow.color.setScalar(lerp(0.55, 1.2, mood.night));
    nature.moonMaterial.emissiveIntensity = mood.night * 0.75;
    charGlow.value = mood.night * 0.2;

    const night = Math.max(mood.night, rain * 0.35);
    const near = props.lights.filter((l) => l.power && village.stage >= l.stage && Math.max(l.always, night) > 0.02)
      .map((l) => [Math.hypot(l.x - cam.target.x, l.z - cam.target.z), l]).sort((a, b) => a[0] - b[0]);
    lamps.forEach((lamp, i) => {
      const l = near[i]?.[1];
      if (!l) { lamp.intensity = 0; return; }
      // Fade out the farthest of the four so swapping is not a pop.
      const edge = near[4] ? smooth(0, 4, near[4][0] - near[i][0]) : 1;
      lamp.position.set(l.x, l.y, l.z);
      lamp.color.copy(l.color);
      lamp.intensity = l.power * Math.max(l.always, night) * edge * (l.flicker ? 0.88 + Math.sin(t * 12) * 0.08 + Math.sin(t * 7.1) * 0.07 : 1);
    });
    return night;
  }

  const view = {
    scene, camera, renderer,
    get yaw() { return cam.yaw; },
    setSelf(id) { selfId = id; cam.placed = false; },
    // The title screen's slow wide shot; false goes back to following the player.
    showcase(on) {
      if (showing && !on) Object.assign(cam, { yaw: 0, goalYaw: 0, pitch: HOME.pitch, goalPitch: HOME.pitch, dist: HOME.dist, goalDist: HOME.dist, placed: false });
      showing = !!on;
    },
    addPlayer(p) {
      view.removePlayer(p.id);
      const q = person(p);
      people.set(p.id, q);
      if (p.act) setAct(q, p.act);
    },
    updatePlayer(p) {
      const q = people.get(p.id);
      if (!q) return view.addPlayer(p);
      if (p.look && JSON.stringify(p.look) !== q.look) {
        const act = q.act;
        stopFishing(q);
        drop(q.chr);
        q.chr = createCharacter(p.look);
        q.look = JSON.stringify(p.look);
        add(q.chr);
        if (act) setAct(q, act);
      }
      if (p.act !== undefined && p.act !== q.act) setAct(q, p.act);
    },
    removePlayer(id) {
      const q = people.get(id);
      if (!q) return;
      stopFishing(q);
      drop(q.chr);
      people.delete(id);
    },
    // r is the heading in radians: 0 faces +z (south), a quarter turn faces +x (east).
    movePlayer(id, x, z, r, { snap } = {}) {
      const q = people.get(id);
      if (!q) return;
      q.tx = x; q.tz = z; q.tr = r ?? q.tr;
      if (snap || id === selfId) { q.x = x; q.z = z; q.r = r ?? q.r; }
      if (snap) { q.px = x; q.pz = z; q.y = null; if (q.chr.pet) q.chr.pet.x = null; }
    },
    setAct(id, act, zoneId) { const q = people.get(id); if (q) setAct(q, act, zoneId); },
    emote(id, e) { (people.get(id) ?? npcs.get(id))?.chr.emote(e); },
    setVillage(next) {
      village = { ...village, ...next };
      props.setVillage(village);
      effects.setSky(village.sky);
    },
    setTables(tables = []) {
      drawTables(tables);
      seats.clear();
      for (const table of tables) {
        const at = STATIONS.find((s) => s.id === 'table' + table.i);
        if (!at) continue;
        // Seat 0 is white, on the south side, looking north.
        table.seats?.forEach((who, side) => {
          if (who) seats.set(who.id, { x: at.x, y: height(at.x, at.z) + 0.3, z: at.z + (side ? -1.45 : 1.45), r: side ? 0 : Math.PI });
        });
      }
    },
    burst(kind, x, z) { effects.burst(kind, x, z, village.stage); },
    setStarfall(active, fill) { effects.setStarfall(active, fill); },
    // Arguments are pointer movement in CSS pixels.
    orbit(dx, dy) {
      touched = clock;
      cam.goalYaw -= dx * 0.006;
      cam.goalPitch = clamp(cam.goalPitch + dy * 0.005, ...PITCH);
    },
    // delta as from a wheel event: positive moves away.
    zoom(delta) { touched = clock; cam.goalDist = clamp(cam.goalDist * Math.exp(delta * 0.0012), ...DIST); },
    // Jump the camera, for screenshots and cut scenes.
    look(yaw, pitch, dist) {
      cam.yaw = cam.goalYaw = yaw ?? cam.yaw;
      cam.pitch = cam.goalPitch = clamp(pitch ?? cam.pitch, ...PITCH);
      cam.dist = cam.goalDist = clamp(dist ?? cam.dist, ...DIST);
    },
    screenOf(id) {
      const q = people.get(id) ?? npcs.get(id);
      if (!q) return { x: 0, y: 0, visible: false };
      v.copy(q.chr.group.position).y += 2.15;
      const far = v.distanceTo(camera.position);
      v.project(camera);
      const w = canvas.clientWidth, h = canvas.clientHeight;
      return { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h, visible: v.z < 1 && far < 45 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 };
    },
    render(dt, now) {
      dt = Math.min(dt, 0.1);
      serverNow = now;
      clock += dt;
      const t = clock, phase = dayPhase(serverNow), target = isRaining(serverNow) ? 1 : 0;
      wet = wet === null ? target : damp(wet, target, 0.5, dt);
      uniforms.uTime.value = t;

      for (const p of people.values()) animatePerson(p, dt, t);
      for (const [id, p] of npcs) {
        const n = NPCS.find((q) => q.id === id);
        let best = 7, facing = p.home;
        for (const q of people.values()) {
          const d = Math.hypot(q.x - n.x, q.z - n.z);
          if (d < best) { best = d; facing = Math.atan2(q.x - n.x, q.z - n.z); }
        }
        p.tr = facing;
        animatePerson(p, dt, t);
      }
      let rings = 0;
      for (const p of people.values()) {
        if (!p.water) continue;
        const reel = p.act === 'reel';
        for (let i = 0; i < 3 && rings < ripples.instanceMatrix.count; i++) {
          const k = (t * (reel ? 1.7 : 0.55) + i / 3) % 1;
          o.position.set(p.bobber.position.x, p.water.y + 0.05, p.bobber.position.z);
          o.scale.setScalar(0.12 + k * (reel ? 1 : 0.7));
          o.updateMatrix();
          ripples.setMatrixAt(rings++, o.matrix);
        }
      }
      ripples.count = rings;
      ripples.instanceMatrix.needsUpdate = true;
      let b = 0;
      for (const p of [...people.values(), ...npcs.values()]) {
        const at = p.chr.group.position;
        for (const [x, z, s] of [[at.x, at.z, 1.15], ...(p.chr.pet ? [[p.chr.pet.x, p.chr.pet.z, 0.7]] : [])]) {
          if (b >= blobs.instanceMatrix.count) break;
          o.position.set(x, groundY(x, z, village.stage) + 0.06, z);
          o.scale.setScalar(s);
          o.updateMatrix();
          blobs.setMatrixAt(b++, o.matrix);
        }
      }
      blobs.count = b;
      blobs.instanceMatrix.needsUpdate = true;

      moveCamera(dt, t);
      const night = lightWorld(dt, t, phase, wet);
      sky.update(t, camera, mood, sunDir, wet);
      props.animate(t, { phase, night: mood.night });
      effects.setFestival(village.festivalUntil > serverNow);
      effects.update(dt, t, { night, rain: wet, target: cam.target, lights: props.lights, stage: village.stage });
      renderer.render(scene, camera);
      if (++frames === 3) onReady?.();
    },
    resize,
    quality(level) {
      quality = clamp(Math.round(level), 0, 2);
      sun.castShadow = quality > 0;
      resize();
    },
  };
  view.setVillage(village);
  return view;
}
