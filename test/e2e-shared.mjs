// Several wizards on one local village. Run with: npm run e2e:shared
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { launch, open, sleep, step, walk, prompt, land, me } from './browser.mjs';
import { parse, mateMoves } from '../shared/chess.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const freePort = () => new Promise((done) => { const s = createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => done(port)); }); });
const port = await freePort(), inspector = await freePort();
const data = mkdtempSync(join(tmpdir(), 'manamath-village-'));
const base = `http://127.0.0.1:${port}`;
let server = null, log = '';

async function start() {
  server = spawn(join(ROOT, 'node_modules/.bin/wrangler'), ['dev', '--ip', '127.0.0.1', '--port', String(port), '--inspector-port', String(inspector), '--persist-to', data], { cwd: ROOT, detached: true, env: { ...process.env, CI: 'true', WRANGLER_SEND_METRICS: 'false' } });
  for (const out of [server.stdout, server.stderr]) out.on('data', (d) => { log = (log + d).slice(-4000); });
  for (const end = Date.now() + 60_000; Date.now() < end; await sleep(200)) {
    if (await fetch(base + '/api/status').then((r) => r.ok, () => false)) return;
  }
  throw new Error('wrangler did not start\n' + log);
}
// The whole process group, without warning, as a crash would.
async function stop() {
  if (!server) return;
  const gone = new Promise((done) => (server.exitCode === null && server.signalCode === null ? server.once('exit', done) : done()));
  try { process.kill(-server.pid, 'SIGKILL'); } catch { /* already gone */ }
  await gone;
  server = null;
}
process.on('exit', () => { if (server) try { process.kill(-server.pid, 'SIGKILL'); } catch { /* gone */ } });

const errors = [];
let down = false, browser;
const wait = (page, fn, arg) => page.waitForFunction(fn, { polling: 50 }, arg);
const send = (page, msg) => page.evaluate((m) => window.__game.ctx.send(m), msg);
const table = (page) => page.evaluate(() => window.__game.ctx.state.village.tables[0]);
const click = (page, text) => page.locator(`.panels button ::-p-text(${text})`).click().catch(() => page.locator(`.panels ::-p-text(${text})`).click());
const ask = (page, msg, type) => page.evaluate((m, t) => new Promise((done) => { const off = window.__game.ctx.on(t, (reply) => { off(); done(reply); }); window.__game.ctx.send(m); }), msg, type);

async function arrive(context, name) {
  const page = await open(context, errors, { expected: (text) => down && /WebSocket|Failed to (load|fetch)/.test(text) });
  await page.goto(base + '/');
  await page.waitForSelector('#title:not([hidden])');
  if (name) await page.$eval('#name', (el, v) => { el.value = v; }, name);
  await page.locator('::-p-text(Shared village)').click();
  await wait(page, () => window.__game?.ctx.state.me && window.__game.ctx.state.village);
  await page.evaluate(() => {
    window.__heard = [];
    window.__welcomes = 1;
    for (const t of ['chat', 'emote', 'note', 'toast']) window.__game.ctx.on(t, (m) => window.__heard.push(m));
    window.__game.ctx.on('welcome', () => window.__welcomes++);
  });
  page.id = await page.evaluate(() => window.__game.ctx.state.id);
  return page;
}
const heard = (page, test) => wait(page, (src) => window.__heard.some(new Function('m', 'return ' + src)), test);
async function say(page, text) {
  await page.keyboard.press('Enter');
  await page.keyboard.type(text);
  await page.keyboard.press('Enter');
}
const logged = (page) => page.$eval('.chat-log', (el) => el.textContent);
// Click another wizard where they are drawn, to get their card.
async function greet(page, other) {
  await sleep(1200); // the camera is still catching up
  const at = await page.evaluate((id) => window.__game.view.screenOf(id), other.id);
  assert.ok(at.visible, 'cannot see them');
  await page.mouse.click(at.x, at.y + 30);
  await page.waitForSelector('.panels .mirror');
}
async function move(page, from, to) {
  await page.waitForSelector(`.panels .square[aria-label^="${from}"]`);
  await page.click(`.panels .square[aria-label^="${from}"]`);
  await page.click(`.panels .square[aria-label^="${to}"]`);
}
const plies = (page, n) => wait(page, (k) => window.__game.ctx.state.village.tables[0].moves.length === k, n);
const playing = (page) => wait(page, () => { const t = window.__game.ctx.state.village.tables[0]; return t.status === 'playing' && !t.moves.length; });

try {
  await start();
  browser = await launch();
  const context = () => browser.createBrowserContext();
  const homes = { ada: await context(), bo: await context(), cy: await context(), dee: await context() };
  let ada = await arrive(homes.ada, 'Ada Test');
  let bo = await arrive(homes.bo, 'Bo');
  await wait(ada, () => window.__game.ctx.state.players.size === 2);

  await walk(ada, -4, 9);
  await walk(bo, 3, 9);
  for (const [watcher, walker] of [[bo, ada], [ada, bo]]) {
    const at = await walker.evaluate(() => [window.__game.self.x, window.__game.self.z]);
    await wait(watcher, ([id, x, z]) => { const p = window.__game.ctx.state.players.get(id); return Math.hypot(p.x - x, p.z - z) < 0.5; }, [walker.id, ...at]);
  }
  await say(ada, 'hello from the plaza');
  await wait(bo, () => [...document.querySelectorAll('#labels .tag p')].some((p) => !p.hidden && p.textContent === 'hello from the plaza'));
  assert.match(await logged(bo), /hello from the plaza/);
  await ada.keyboard.press('KeyG');
  await ada.keyboard.press('1');
  await heard(bo, 'm.t === "emote" && m.e === "wave"');
  await ada.keyboard.press('KeyL');
  await ada.keyboard.press('3');
  await ada.keyboard.press('KeyL');
  await heard(bo, 'm.t === "note" && m.n === 2');
  step('two arrived, saw each other walk, chatted, waved and played a note');

  await walk(ada, -15, 5);
  await prompt(ada, 'Fish at Plus Pond');
  await ada.keyboard.press('KeyE');
  await land(ada);
  await walk(ada, -2, 9);
  await walk(bo, 2, 9);
  await greet(ada, bo);
  await click(ada, 'Give something');
  await ada.click('.panels .tile');
  await wait(bo, () => window.__game.ctx.state.me.bag.length === 1);
  await ada.keyboard.press('Escape');
  await greet(bo, ada);
  await click(bo, 'Mute');
  await bo.keyboard.press('Escape');
  await say(ada, 'can you hear me');
  await heard(bo, 'm.text === "can you hear me"');
  assert.doesNotMatch(await logged(bo), /can you hear me/);
  await greet(bo, ada);
  await click(bo, 'Unmute');
  await bo.keyboard.press('Escape');
  step('a catch changed hands through the player card, and muting hid the chat');

  let cy = await arrive(homes.cy, 'Cy');
  await walk(ada, 23.5, 9.7, 0.3);
  await walk(bo, 23.5, 6.3, 0.3);
  await walk(cy, 22, 8, 0.3);
  for (const page of [ada, bo, cy]) {
    await prompt(page, 'Sit at Chess table');
    await page.keyboard.press('KeyE');
    await page.waitForSelector('.panels .board');
  }
  await click(ada, 'Sit white');
  await wait(bo, () => window.__game.ctx.state.village.tables[0].seats[0]);
  await click(bo, 'Sit black');
  await playing(ada);
  await cy.waitForSelector('.panels ::-p-text(You are watching)');
  const before = await Promise.all([ada, bo, cy].map(me));
  for (const [i, [page, from, to]] of [[ada, 'f2', 'f3'], [bo, 'e7', 'e5'], [ada, 'g2', 'g4'], [bo, 'd8', 'h4']].entries()) {
    await plies(page, i);
    await move(page, from, to);
  }
  for (const page of [ada, bo, cy]) await page.waitForSelector('.panels ::-p-text(Checkmate. Black wins.)');
  for (const [i, page] of [ada, bo, cy].entries()) assert.equal((await me(page)).sparks, before[i].sparks);
  step("fool's mate on the real board, watched by a third, too short to pay");

  await click(ada, 'Another game');
  await playing(ada);
  await playing(bo);
  const square = (s) => (8 - s[1]) * 8 + s.charCodeAt(0) - 97;
  for (const [i, uci] of 'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 d2d3 d7d6 b1c3 g8f6'.split(' ').entries()) {
    const page = i % 2 ? bo : ada;
    await plies(page, i);
    await send(page, { t: 'table.move', i: 0, from: square(uci.slice(0, 2)), to: square(uci.slice(2)) });
  }
  await plies(ada, 10);
  await click(ada, 'Resign');
  for (const page of [ada, bo]) await wait(page, () => window.__game.ctx.state.me.counts.games === 1);
  const after = await Promise.all([ada, bo, cy].map(me));
  const won = after.map((p, i) => p.sparks - before[i].sparks);
  assert.ok(won[0] >= 15 && won[0] === won[1] && won[2] === 0, 'rewards ' + won);
  step('a rematch of ten plies paid both players the same (' + won[0] + ')');

  await click(bo, 'Another game');
  await playing(ada);
  await move(ada, 'e2', 'e4');
  await plies(bo, 1);
  await click(bo, 'Leave the chair');
  await ada.waitForSelector('.panels ::-p-text(Bo left. White wins.)');
  assert.equal((await table(cy)).seats[1], null);
  for (const page of [ada, cy]) await page.keyboard.press('Escape');
  step('leaving mid game ends it and frees the chair');

  // The bridge needs a few hundred mana. Puzzles are the quickest honest way to it.
  for (let n = 0; (await ada.evaluate(() => window.__game.ctx.state.village.stage)) < 1; n++) {
    assert.ok(n < 120, 'the bridge never got mended');
    let { fen, mateIn } = await ask(ada, { t: 'puzzle.get' }, 'puzzle');
    for (let done = false; !done; mateIn--) {
      const { from, to, promo } = mateMoves(parse(fen), mateIn)[0];
      await sleep(70);
      ({ fen, done } = await ask(ada, { t: 'puzzle.move', from, to, promo }, 'puzzle.reply'));
    }
    const { sparks } = await me(ada);
    if (sparks >= 2) await send(ada, { t: 'donate', n: sparks });
    await sleep(70);
  }
  for (const page of [ada, bo, cy]) {
    await wait(page, () => window.__game.ctx.state.village.stage === 1);
    await heard(page, 'm.t === "toast" && /bridge is mended/.test(m.text)');
  }
  await walk(cy, 64, -3.5);
  await wait(bo, (id) => window.__game.ctx.state.players.get(id).x > 60, cy.id);
  step('the village mended the bridge and Cy walked over it');

  // The island writes progress down every 30 seconds; a crash may cost what is newer than that.
  await sleep(31_000);
  const kept = await Promise.all([ada, bo].map(me));
  down = true;
  await stop();
  for (const page of [ada, bo, cy]) await page.waitForSelector('.hud-net:not([hidden]) ::-p-text(Trying again)').catch(() => page.waitForFunction(() => /Trying again/.test(document.querySelector('.hud-net').textContent)));
  await start();
  for (const page of [ada, bo, cy]) await wait(page, () => window.__welcomes === 2 && window.__game.ctx.state.players.size === 3 && document.querySelector('.hud-net').hidden);
  await sleep(1000);
  down = false;
  for (const [i, page] of [ada, bo].entries()) {
    const now = await me(page);
    assert.deepEqual([now.id, now.name, now.sparks, now.xp, now.bag], [kept[i].id, kept[i].name, kept[i].sparks, kept[i].xp, kept[i].bag]);
  }
  for (const page of [ada, bo, cy]) {
    assert.deepEqual(await page.evaluate(() => [...window.__game.ctx.state.players.values()].map((p) => p.name).sort()), ['Ada Test', 'Bo', 'Cy']);
  }
  assert.equal(await ada.evaluate(() => window.__game.ctx.state.village.stage), 1);
  step('the server was killed and restarted: everyone came back as themselves, no ghosts');

  await cy.close();
  await ada.keyboard.press('KeyM');
  await click(ada, 'Show');
  const code = await ada.$eval('.panels code', (el) => el.textContent);
  await ada.keyboard.press('Escape');
  let dee = await arrive(homes.dee, 'Dee');
  await dee.keyboard.press('KeyM');
  await dee.type('.panels input[aria-label="Recovery code to restore"]', code);
  await Promise.all([dee.waitForNavigation(), click(dee, 'Restore')]);
  await dee.close();
  dee = await arrive(homes.dee);
  const [was, is] = [kept[0], await me(dee)];
  assert.deepEqual([is.id, is.name, is.look, is.sparks], [was.id, was.name, was.look, was.sparks]);
  await wait(ada, () => /Reload to come back/.test(document.querySelector('.hud-net').textContent));
  assert.doesNotMatch(await ada.$eval('.hud-net', (el) => el.textContent), /kicked/);
  step('the recovery code brought the same wizard to a new browser, and the old window was told');

  const second = await arrive(homes.bo);
  assert.equal(second.id, kept[1].id);
  await wait(bo, () => /Reload to come back/.test(document.querySelector('.hud-net').textContent));
  await sleep(2500);
  assert.match(await bo.$eval('.hud-net', (el) => el.textContent), /Reload to come back/);
  assert.equal(await second.evaluate(() => window.__game.ctx.state.players.size), 2);
  step('a second window took over and the first one stopped');

  assert.deepEqual(errors, []);
  step('no console or page errors');
} catch (e) {
  console.error(log.split('\n').filter((l) => /error|warn/i.test(l)).join('\n'));
  throw e;
} finally {
  if (errors.length) console.error(errors.join('\n'));
  await browser?.close();
  await stop();
  rmSync(data, { recursive: true, force: true });
}
