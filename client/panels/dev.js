// Every panel over made-up state, for dev-panels.html?panel=name&arg=, ?sheet=1 for the icons.
import { createPanels } from './index.js';
import { speciesIcon, itemIcon, sparkIcon } from '../icons.js';
import { SPECIES } from '../../shared/species.js';
import { ITEMS } from '../../shared/items.js';
import { dailyCard } from '../../shared/world-profile.js';
import { check, numbersFor, solve } from '../../shared/numbers.js';
import { today } from '../../shared/clock.js';

const q = new URLSearchParams(location.search);

if (q.has('sheet')) {
  document.body.style.cssText = 'margin:0;padding:12px;background:#f4ecd8;color:#2d2a26;overflow:auto;height:auto;font:10px sans-serif';
  const row = (title, cells) => {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px;margin-bottom:12px';
    for (const [name, canvas] of cells) {
      const cell = document.createElement('figure');
      cell.style.cssText = 'margin:0;width:104px;text-align:center';
      cell.append(canvas, Object.assign(document.createElement('figcaption'), { textContent: name }));
      wrap.append(cell);
    }
    document.body.append(Object.assign(document.createElement('h3'), { textContent: title }), wrap);
  };
  const size = Number(q.get('size') ?? 96);
  if (q.get('sheet') === '1') row('creatures', SPECIES.map((s) => [s.name, speciesIcon(s.id, { size })]));
  else {
    row('things', ITEMS.map((i) => [i.name, itemIcon(i.slot, i.id, { hatColor: 3 }, { size })]));
    row('silhouettes', SPECIES.slice(0, 12).map((s) => [s.name, speciesIcon(s.id, { size, silhouette: true })]));
    row('spark', [['spark', sparkIcon(32)]]);
  }
} else {
  const now = Date.now(), date = today(now);
  const caught = SPECIES.filter((s, i) => i % 3 !== 2);
  const me = {
    id: 'me', name: 'Ada Quill', title: 'carry', sparks: 1240, xp: 2900,
    look: { hat: 'brim', hatColor: 4, robeColor: 2, skin: 1, familiar: 'duck' },
    owned: ['hat:wizard', 'hat:none', 'hat:brim', 'hat:frog', 'familiar:none', 'familiar:duck', 'rod:rod0', 'rod:rod1', 'net:net0', 'bag:bag0'],
    gear: { rod: 'rod1', net: 'net0', bag: 'bag0' },
    bag: ['carrycarp', 'klein', 'typo', 'zerokoi', 'regex', 'leviathan', 'serif', 'nullmoth', 'comma', 'abacrab', 'segfault'].map((s, i) => ({ s, size: Math.round(SPECIES.find((x) => x.id === s).size[1] * 8) / 10, flawless: i % 4 === 1 })),
    journal: Object.fromEntries(caught.map((s, i) => [s.id, { n: 1 + (i % 7), best: Math.round(s.size[1] * 9) / 10 }])),
    counts: { fish: 61, bugs: 30, games: 2, puzzles: 7, gifts: 1, daystones: 3, starfalls: 2, skies: 0, practice: 12 },
    titles: ['newcomer', 'carry', 'homerow'],
    practice: {
      math: { rating: 1180, best: 44, runs: 61, history: Array.from({ length: 60 }, (_, i) => ({ score: Math.round(24 + i / 4 + 5 * Math.sin(i)), at: now - (60 - i) * 36e5, seconds: 60 })) },
      type: { rating: 1400, best: 71, runs: 4, history: [52, 61, 58, 71].map((score, i) => ({ score, at: now - (4 - i) * 864e5, seconds: 60 })) },
    },
    daily: dailyCard(date), stamps: 5, craft: { math: 900, type: 500, chess: 120 }, puzzleAt: 7, daystone: null,
  };
  me.daily.tasks[0].have = 2; me.daily.tasks[1].have = me.daily.tasks[1].need; me.daily.tasks[1].done = true;
  const other = (id, name, x) => [id, { id, name, x, z: 6, r: 0, title: 'stargazer', level: 7, act: null, look: { hat: 'frog', hatColor: 1, robeColor: 6, skin: 3, familiar: 'cat' } }];
  const owl = { id: 'owl', name: 'The Owl' };
  const village = {
    stage: Number(q.get('stage') ?? 2), have: 2310, need: 4000, thanks: ['Bram', 'Ada Quill', 'mossy', 'Ivy'], festivalUntil: 0, online: 3,
    sky: [{ id: 'b', name: 'Bram', kind: 'y', expr: '3sin(x)', color: 1, until: now + 3e5 }],
    tables: [
      { i: 0, seats: [{ id: 'me', name: 'Ada Quill' }, owl], fen: 'r1bqkb1r/pppp1Qpp/2n2n2/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 4', last: [31, 13], turn: 'b', status: 'over', result: 'Checkmate. White wins.', owl: 1, moves: ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6', 'Qxf7#'] },
      { i: 1, seats: [{ id: 'bram', name: 'Bram' }, { id: 'me', name: 'Ada Quill' }], fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2', last: [62, 45], turn: 'b', status: 'playing', result: null, owl: 0, moves: ['e4', 'e5', 'Nf3'] },
      { i: 2, seats: [null, null], fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', last: null, turn: 'w', status: 'waiting', result: null, owl: 0, moves: [] },
    ],
  };
  const listeners = new Map();
  const emit = (msg) => listeners.get(msg.t)?.forEach((fn) => fn(msg));
  const puzzle = numbersFor(date);
  const reply = (msg) => {
    if (msg.t === 'daystone') {
      const result = msg.expr ? check(msg.expr, puzzle) : null;
      const mine = result?.ok ? msg.expr : q.has('solved') ? solve(puzzle) : null;
      emit({ t: 'daystone', date, numbers: puzzle.numbers, target: puzzle.target, mine, wall: mine ? [{ name: 'Bram', expr: solve(puzzle) }, { name: 'mossy', expr: '(100 - 3) * 7 + 2' }, { name: 'Ada Quill', expr: mine }] : [], ...(result && !result.ok && { error: result.error }) });
    } else if (msg.t === 'puzzle.get') emit({ t: 'puzzle', id: 7, fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', side: 'w', mateIn: 1, solved: false });
    else if (msg.t === 'puzzle.move') emit({ t: 'puzzle.reply', ok: msg.to === 3, fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', done: msg.to === 3, sparks: 6, reply: null });
  };
  const ctx = {
    state: { id: 'me', me, village, solo: false, zone: null, players: new Map([other('bram', 'Bram', 1), other('m', 'mossy', 40)]) },
    now: () => Date.now(),
    send: (msg) => { (window.sent ??= []).push(msg); setTimeout(() => reply(msg), 30); },
    on: (t, fn) => { (listeners.get(t) ?? listeners.set(t, new Set()).get(t)).add(fn); return () => listeners.get(t).delete(fn); },
    view: null, audio: { play() {} }, toast: (text) => console.log('toast', text),
  };
  const panels = createPanels(ctx);
  window.dev = { panels, ctx, emit };
  const arg = q.get('arg');
  if (q.has('result')) emit({ t: 'practice.result', craft: 'math', score: 41, accuracy: 0.93, rating: q.get('result') === 'practice' ? { before: null, after: null } : { before: 1180, after: 1192 }, best: 44, isBest: false, ranked: q.get('result') !== 'practice', sparks: 10 });
  else panels.open(q.get('panel') ?? 'bag', arg !== null && /^\d+$/.test(arg) ? Number(arg) : arg ?? undefined);
}
