// Plays the solo island in a real browser. Run with: npm run e2e (set CHROME_PATH if Chrome is somewhere unusual).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { launch, open, sleep, step, walk, prompt, land, me as profile } from './browser.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };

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
const browser = await launch();
const errors = [];

try {
  // a static host has no village, so that one 404 is expected
  const page = await open(browser.defaultBrowserContext(), errors, { expected: (_, url) => url.endsWith('/api/status') });
  const game = (fn) => page.evaluate(fn);
  const me = () => profile(page);

  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.type('#name', 'Tester');
  await page.locator('::-p-text(Solo island)').click();
  await page.waitForFunction(() => window.__game?.ctx.state.me);
  assert.equal((await me()).name, 'Tester');
  step('entered the solo island');

  await walk(page, -15, 5);
  await prompt(page, 'Fish at Plus Pond');
  await page.keyboard.press('KeyE');
  await land(page);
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

  await walk(page, 21, -17);
  await prompt(page, 'net in Whisper Meadow');
  await page.keyboard.press('KeyE');
  await land(page);
  const kept = await me();
  assert.equal(kept.counts.bugs, 1);
  step('netted ' + kept.bag[0].s + ' by typing');

  await page.reload();
  await page.waitForSelector('#title:not([hidden])');
  await sleep(400);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__game?.ctx.state.me);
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
