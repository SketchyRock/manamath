// Plays the solo island in a real browser. Run with: npm run e2e (set CHROME_PATH if Chrome is somewhere unusual).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const chrome = [process.env.CHROME_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) => p && existsSync(p));
assert.ok(chrome, 'No Chrome found. Set CHROME_PATH.');

const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(req.url.split('?')[0])).replace(/\/$/, '/index.html');
  try {
    const body = await readFile(join(ROOT, path));
    res.writeHead(200, { 'Content-Type': TYPES[extname(path)] ?? 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const browser = await puppeteer.launch({ executablePath: chrome, headless: 'new', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const errors = [];

try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 720 });
  // a static host has no village, so that one 404 is expected
  page.on('console', (m) => { if (m.type() === 'error' && !m.location().url?.endsWith('/api/status')) errors.push(m.text() + ' ' + (m.location().url ?? '')); });
  page.on('pageerror', (e) => errors.push(e.message));

  const game = (fn) => page.evaluate(fn);
  const me = () => game(() => window.__game.ctx.state.me);
  const step = (name) => console.log('ok', name);
  // Steer with the real keys; the camera starts facing north, so W is -z and A is -x.
  async function walk(x, z) {
    const held = new Set();
    const hold = async (key, on) => {
      if (on === held.has(key)) return;
      held[on ? 'add' : 'delete'](key);
      await page.keyboard[on ? 'down' : 'up'](key);
    };
    for (let i = 0; ; i++) {
      const at = await game(() => ({ x: window.__game.self.x, z: window.__game.self.z }));
      const dx = x - at.x, dz = z - at.z;
      if (Math.hypot(dx, dz) < 1) break;
      assert.ok(i < 300, `stuck at ${at.x.toFixed(1)},${at.z.toFixed(1)} on the way to ${x},${z}`);
      await hold('KeyA', dx < -0.6);
      await hold('KeyD', dx > 0.6);
      await hold('KeyW', dz < -0.6);
      await hold('KeyS', dz > 0.6);
      await sleep(40);
    }
    for (const key of [...held]) await hold(key, false);
  }
  async function prompt(pattern) {
    await page.waitForFunction((p) => { const el = document.querySelector('.hud-prompt'); return !el.hidden && new RegExp(p).test(el.textContent); }, { timeout: 5000 }, pattern);
  }
  // Answer whatever is on the line until the catch card shows.
  async function land() {
    await page.waitForSelector('.drill:not([hidden])', { timeout: 10000 });
    for (let i = 0; i < 20; i++) {
      const q = await game(() => {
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
    await page.waitForSelector('.catch:not([hidden])', { timeout: 5000 });
    await sleep(700);
    await page.keyboard.press('Escape');
  }

  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.type('#name', 'Tester');
  await page.locator('::-p-text(Solo island)').click();
  await page.waitForFunction(() => window.__game?.ctx.state.me);
  assert.equal((await me()).name, 'Tester');
  step('entered the solo island');

  await walk(-8, 4);
  await walk(-15, 5);
  await prompt('Fish at Plus Pond');
  await page.keyboard.press('KeyE');
  await land();
  let now = await me();
  assert.equal(now.bag.length, 1);
  assert.equal(now.counts.fish, 1);
  step('caught ' + now.bag[0].s + ' by doing sums');

  const before = now.sparks;
  await page.keyboard.press('KeyB');
  await page.locator('.panels ::-p-text(Sell everything)').click();
  await page.locator('.panels ::-p-text(Yes, all of them)').click();
  await page.waitForFunction(() => !window.__game.ctx.state.me.bag.length);
  now = await me();
  assert.ok(now.sparks > before, 'selling should earn sparks');
  await page.keyboard.press('Escape');
  step('sold it, ' + now.sparks + ' sparks');

  await walk(-8, 4);
  await walk(0, 7);
  await walk(8, 2);
  await walk(14, -2);
  await walk(15, -11);
  await walk(21, -17);
  await prompt('net in Whisper Meadow');
  await page.keyboard.press('KeyE');
  await land();
  const kept = await me();
  assert.equal(kept.counts.bugs, 1);
  step('netted ' + kept.bag[0].s + ' by typing');

  await page.reload();
  await page.waitForSelector('#title:not([hidden])');
  await sleep(400);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__game?.ctx.state.me, { timeout: 5000 });
  now = await me();
  assert.deepEqual([now.name, now.sparks, now.bag.length, Object.keys(now.journal).length], [kept.name, kept.sparks, 1, 2]);
  step('progress survived a reload');

  assert.deepEqual(errors, []);
  step('no console or page errors');
} finally {
  if (errors.length) console.error(errors.join('\n'));
  await browser.close();
  server.close();
}
