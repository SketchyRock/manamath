// What the browser tests share: Chrome, a watcher for errors, and hands that walk and fish.
import { existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import { walkable, BOUNDS } from '../shared/map.js';

// Without a Mac's GPU (a CI runner) everything is drawn in software, which is slow.
export const SOFTWARE = process.platform !== 'darwin' || !!process.env.SOFTWARE_GL;
export const PATIENCE = SOFTWARE ? 4 : 1;
export const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
export const step = (name) => console.log('ok', name);

export function launch() {
  const chrome = [process.env.CHROME_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) => p && existsSync(p));
  assert.ok(chrome, 'No Chrome found. Set CHROME_PATH.');
  const gl = SOFTWARE ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'];
  return puppeteer.launch({
    executablePath: chrome,
    headless: 'new',
    protocolTimeout: 120_000 * PATIENCE,
    // several windows play at once, so none of them may be put to sleep
    args: [...gl, ...(process.platform === 'linux' ? ['--no-sandbox'] : []), '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'],
  });
}

// Console and page errors land in errors unless expected(text, url) says so.
export async function open(context, errors, { expected = () => false, width = 1280, height = 720 } = {}) {
  const page = await context.newPage();
  await page.setViewport({ width, height });
  page.setDefaultTimeout(10_000 * PATIENCE);
  if (SOFTWARE) await page.evaluateOnNewDocument(() => { if (!localStorage.getItem('manamath-settings')) localStorage.setItem('manamath-settings', '{"quality":0}'); });
  page.on('console', (m) => { const url = m.location().url ?? ''; if (m.type() === 'error' && !expected(m.text(), url)) errors.push(m.text() + ' ' + url); });
  page.on('pageerror', (e) => errors.push(e.message));
  return page;
}

export const me = (page) => page.evaluate(() => window.__game.ctx.state.me);

// The shortest way round everything solid, on a half metre grid.
function route(from, to, stage, within) {
  const G = 0.5, W = Math.round((BOUNDS.maxX - BOUNDS.minX) / G) + 1;
  const cell = (x, z) => Math.round((z - BOUNDS.minZ) / G) * W + Math.round((x - BOUNDS.minX) / G);
  const at = (c) => [BOUNDS.minX + (c % W) * G, BOUNDS.minZ + Math.floor(c / W) * G];
  const start = cell(...from), came = new Map([[start, null]]), queue = [start];
  for (const c of queue) {
    const [x, z] = at(c);
    if (Math.hypot(x - to[0], z - to[1]) <= within) {
      const path = [];
      for (let n = c; n !== null; n = came.get(n)) path.unshift(at(n));
      return path;
    }
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const n = cell(x + dx * G, z + dz * G);
      if (came.has(n)) continue;
      const nx = x + dx * G, nz = z + dz * G;
      // keep clear of posts, since eight keys cannot follow a line exactly; the two ends may be tight
      const room = Math.hypot(nx - from[0], nz - from[1]) < 1.5 || Math.hypot(nx - to[0], nz - to[1]) < 1.5 ? [[0, 0]] : [[0, 0], [0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]];
      if (room.every(([a, b]) => walkable(nx + a, nz + b, stage))) { came.set(n, c); queue.push(n); }
    }
  }
  throw new Error('no way to ' + to);
}

// Steer with the real keys, the camera turned north so W is -z and A is -x.
export async function walk(page, x, z, within = 0.9) {
  const where = () => page.evaluate(() => { const g = window.__game; g.view.look(0); return { x: g.self.x, z: g.self.z, stage: g.ctx.state.village.stage }; });
  const held = new Set();
  const hold = async (key, on) => {
    if (on === held.has(key)) return;
    held[on ? 'add' : 'delete'](key);
    await page.keyboard[on ? 'down' : 'up'](key);
  };
  let at = await where();
  const path = route([at.x, at.z], [x, z], at.stage, within);
  const end = Date.now() + 60_000 * PATIENCE;
  let still = 0, nudges = 0;
  for (let i = 0; i < path.length; i = i === path.length - 1 ? path.length : Math.min(i + 3, path.length - 1)) {
    const [px, pz] = path[i], near = i === path.length - 1 ? Math.min(0.45, within) : 0.8;
    for (;;) {
      const dx = px - at.x, dz = pz - at.z;
      if (Math.hypot(dx, dz) < near) break;
      assert.ok(Date.now() < end, `stuck at ${at.x.toFixed(1)},${at.z.toFixed(1)} on the way to ${x},${z}`);
      // creep up on the mark, or it is overshot for ever
      await hold('ShiftLeft', near < 0.5 && Math.hypot(dx, dz) < 1.2);
      const slack = near * 0.6;
      await hold('KeyA', dx < -slack);
      await hold('KeyD', dx > slack);
      await hold('KeyW', dz < -slack);
      await hold('KeyS', dz > slack);
      await sleep(30);
      const was = at;
      at = await where();
      still = Math.hypot(at.x - was.x, at.z - was.z) < 0.02 ? still + 1 : 0;
      if (still < 12) continue;
      // pressed square against something round: step aside, as a person would
      for (const key of [...held]) await hold(key, false);
      const aside = ['KeyW', 'KeyA', 'KeyS', 'KeyD'][nudges++ % 4];
      await hold(aside, true);
      await sleep(150);
      await hold(aside, false);
      still = 0;
    }
  }
  for (const key of [...held]) await hold(key, false);
}

export const prompt = (page, pattern) => page.waitForFunction((p) => { const el = document.querySelector('.hud-prompt'); return !el.hidden && new RegExp(p).test(el.textContent); }, {}, pattern);

// Answer whatever is on the line until the catch card shows, then put it away.
export async function land(page) {
  await page.waitForSelector('.drill:not([hidden])', { timeout: 10_000 * PATIENCE });
  for (let i = 0; i < 20; i++) {
    const q = await page.evaluate(() => {
      const box = document.querySelector('.drill');
      if (box.hidden || box.querySelector('.final')) return null;
      return (box.querySelector('.chars') ?? box.querySelector('.line')).textContent;
    });
    if (q === null) break;
    let answer = q;
    const sum = /^(\d+) ([+−]) (\d+)$/.exec(q);
    if (sum) answer = String(sum[2] === '+' ? +sum[1] + +sum[3] : sum[1] - sum[3]);
    await sleep(200);
    await page.keyboard.type(answer, { delay: 60 });
  }
  await page.waitForSelector('.catch:not([hidden])');
  await sleep(700);
  await page.keyboard.press('Escape');
}
