'use strict';
const KEY = 'manamath-save';
let save = loadSave(localStorage.getItem(KEY));
const persist = () => localStorage.setItem(KEY, JSON.stringify(save));
const $ = (s) => document.querySelector(s);
const panel = $('#panel');
const HATS = ['#4a6fd4', '#3f9e6e', '#b0489a', '#c8452f', '#f2c14e'];
const hat = () => HATS[Math.min(HATS.length - 1, Math.floor((level(save.xp) - 1) / 3))];
let timer = null;

/* ---------- village ---------- */
const T = 16, COLS = 20, ROWS = 14;
const ctx = $('#village').getContext('2d');
const BUILDINGS = [
  { id: 'math', sign: '+×', x: 2, y: 1, roof: '#4a6fd4' },
  { id: 'typing', sign: 'Aa', x: 13, y: 1, roof: '#3f9e6e' },
  { id: 'tavern', sign: 'ALE', x: 2, y: 8, roof: '#a8552f' },
  { id: 'dungeon', sign: '!!', x: 13, y: 8, roof: '#55556b' },
].map((b) => ({ ...b, w: 5, h: 4, door: { x: b.x + 2, y: b.y + 3 } }));
const TREES = [[0,0],[8,0],[11,0],[19,0],[0,6],[19,6],[0,13],[5,13],[14,13],[19,13],[8,2],[11,11]];
const me = { x: 9, y: 6 };

const rect = (color, x, y, w, h) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); };
const SPRITE = [
  '.....hh.....', '....hhhh....', '....hyhh....', '...hhhhhh...', '.hhhhhhhhhh.',
  '...ssssss...', '...sesses...', '...wwwwww...', '..rrwwwwrr..', '..rrrwwrrr..',
  '.srrrrrrrrs.', '..rrrrrrrr..', '..rrrrrrrr..', '...bb..bb...',
];
function drawWizard() {
  const colors = { h: hat(), r: hat(), y: '#fff3a0', s: '#e8b98c', e: '#222', w: '#eee', b: '#4a3222' };
  SPRITE.forEach((row, j) => [...row].forEach((c, i) => c !== '.' && rect(colors[c], me.x * T + 2 + i, me.y * T + 1 + j, 1, 1)));
}
function draw() {
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const path = y === 6 || y === 12 || x === 9 || x === 10 || ((x === 4 || x === 15) && (y === 5 || y === 12));
    rect(path ? '#b89b6a' : (x + y) % 2 ? '#4f8a4a' : '#54914e', x * T, y * T, T, T);
    if (!path && (x * 7 + y * 13) % 11 === 0) rect('#7fb96a', x * T + 5, y * T + 8, 2, 3);
  }
  for (const b of BUILDINGS) {
    const x = b.x * T, y = b.y * T, w = b.w * T;
    rect('#d9c7a0', x + 4, y + 24, w - 8, 40);
    for (let i = 0; i < 4; i++) rect(b.roof, x + 12 - i * 4, y + i * 7, w - 24 + i * 8, 7);
    rect('#0003', x, y + 25, w, 3);
    for (const wx of [10, w - 22]) { rect('#4a3222', x + wx, y + 34, 12, 12); rect('#ffd76a', x + wx + 2, y + 36, 8, 8); }
    rect('#4a3222', b.door.x * T + 1, b.door.y * T - 2, 14, 18);
    rect('#f2c14e', b.door.x * T + 11, b.door.y * T + 7, 2, 2);
    rect('#2b2118', x + w / 2 - 14, y + 28, 28, 11);
    ctx.fillStyle = '#f2e6c4'; ctx.font = '9px monospace'; ctx.textAlign = 'center';
    ctx.fillText(b.sign, x + w / 2, y + 37);
  }
  for (const [x, y] of TREES) {
    rect('#6b4a2b', x * T + 6, y * T + 9, 4, 7);
    rect('#2f6a3a', x * T + 2, y * T + 2, 12, 9);
    rect('#3d8048', x * T + 4, y * T, 8, 5);
  }
  drawWizard();
}
function blocked(x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return true;
  if (TREES.some(([tx, ty]) => tx === x && ty === y)) return true;
  return BUILDINGS.some((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h && !(x === b.door.x && y === b.door.y));
}
const MOVES = { ArrowUp: [0,-1], ArrowDown: [0,1], ArrowLeft: [-1,0], ArrowRight: [1,0], w: [0,-1], s: [0,1], a: [-1,0], d: [1,0] };
addEventListener('keydown', (e) => {
  const move = MOVES[e.key.length === 1 ? e.key.toLowerCase() : e.key];
  if (!move || panel.open || e.metaKey || e.ctrlKey || e.altKey) return;
  e.preventDefault();
  const x = me.x + move[0], y = me.y + move[1];
  if (blocked(x, y)) return;
  me.x = x; me.y = y;
  const b = BUILDINGS.find((b) => b.door.x === x && b.door.y === y);
  // Step back outside, so closing the panel does not leave you in the doorway.
  if (b) { me.y += 1; open(b.id); }
  draw();
});

/* ---------- panels ---------- */
function showStats() {
  const line = (k, label) => label + ' ' + (save[k].rating ?? '—') + ' ' + rank(save[k].rating);
  $('#stats').textContent = [save.name, 'level ' + level(save.xp) + ' (' + save.xp + ' xp)', line('math', 'Math'), line('typing', 'Typing')].join(' · ');
}
function html(title, body) {
  $('#title').textContent = title;
  $('#body').innerHTML = body; // only fixed strings and validated numbers go in here
  if (!panel.open) panel.showModal();
}
const today = () => new Date().toLocaleDateString('en-CA'); // local YYYY-MM-DD
const button = (id, label, run) => { $('#' + id).onclick = run; $('#' + id).textContent = label; $('#' + id).focus(); };
const stop = () => { clearInterval(timer); timer = null; };

function open(place) {
  stop();
  if (place === 'math' || place === 'typing') {
    const s = save[place];
    html(place === 'math' ? 'Math Guild' : 'Typing Guild',
      '<p>' + ROUND_SECONDS + ' seconds. ' + (place === 'math' ? 'Solve as many sums as you can.' : 'Type each word, then press space.') +
      '</p><p>Rating ' + (s.rating ?? '—') + ' · best ' + s.best + ' · runs ' + s.runs + '</p><button id="start"></button>');
    button('start', 'Start', () => run(place, false));
  } else if (place === 'dungeon') {
    const note = (k) => (save[k].daily === today() ? ' (cleared today)' : '');
    html('Dungeon', '<p>Today’s monster. Beat it in ' + ROUND_SECONDS + ' seconds for 100 bonus XP. Pick your weapon.</p>' +
      '<button id="dm"></button><button id="dt"></button>');
    button('dt', 'Typing' + note('typing'), () => run('typing', true));
    button('dm', 'Math' + note('math'), () => run('math', true));
  } else if (place === 'tavern') {
    html('Tavern', '<p>The door is barred. Chat with other wizards opens in a later version.</p>');
  } else {
    html('My wizard', '<p><label>Name <input id="name" maxlength="16"></label></p>' +
      '<p>Your robe changes colour every 3 levels.</p><button id="reset"></button>');
    $('#name').value = save.name;
    $('#name').oninput = (e) => { save.name = e.target.value.trim() || 'Wizard'; persist(); showStats(); };
    button('reset', 'Erase save', (e) => {
      if (e.target.dataset.sure) { save = freshSave(); persist(); showStats(); draw(); open('wizard'); }
      else { e.target.dataset.sure = '1'; e.target.textContent = 'Click again to erase everything'; }
    });
    $('#name').focus();
  }
}

/* ---------- a timed run ---------- */
function run(track, daily) {
  stop();
  const r = daily ? rng(today() + track) : Math.random;
  const hp = daily ? monsterHp(track, save[track].rating) : 0;
  let hits = 0, chars = 0, tries = 0, current;
  const queue = [];
  const end = Date.now() + ROUND_SECONDS * 1000;
  html(daily ? 'Dungeon fight' : track === 'math' ? 'Math Guild' : 'Typing Guild',
    '<p id="clock"></p>' + (daily ? '<p>Monster health <span id="hp"></span></p><progress id="bar" max="' + hp + '" value="' + hp + '"></progress>' : '') +
    '<p id="prompt" class="' + (track === 'math' ? 'big' : 'words') + '"></p>' +
    '<input id="answer" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" aria-labelledby="prompt"' +
    (track === 'math' ? ' inputmode="numeric"' : '') + '>');
  const input = $('#answer');
  const next = () => {
    if (track === 'math') { current = problem(r); $('#prompt').textContent = current.text; return; }
    while (queue.length < 8) queue.push(word(r));
    $('#prompt').replaceChildren(...queue.flatMap((w, i) => {
      const el = document.createElement(i ? 'span' : 'b');
      el.textContent = w;
      return [el, ' '];
    }));
  };
  const scored = () => {
    hits++;
    if (!daily) return;
    $('#bar').value = hp - hits;
    $('#hp').textContent = hp - hits;
    if (hits >= hp) finish(true);
  };
  input.oninput = () => {
    if (!timer) return;
    if (track === 'math') {
      if (input.value.trim() !== String(current.answer)) return;
      input.value = ''; next(); scored();
    } else if (/\s$/.test(input.value)) {
      const typed = input.value.trim();
      input.value = '';
      if (!typed) return;
      tries++;
      const good = typed === queue.shift();
      if (good) chars += typed.length + 1;
      next();
      if (good) scored();
    }
  };
  function finish(won) {
    stop();
    const s = save[track];
    let text;
    if (daily) {
      const bonus = won && s.daily !== today() ? 100 : 0;
      if (won) s.daily = today();
      save.xp += hits * 2 + bonus;
      text = (won ? 'The monster falls.' : 'The monster got away.') + ' +' + (hits * 2 + bonus) + ' XP';
    } else {
      const score = track === 'math' ? hits : wpm(chars, ROUND_SECONDS);
      const before = s.rating;
      // An untouched run is someone walking away, not a result.
      if (hits || tries) {
        s.rating = nextRating(before, performanceRating(track, score));
        s.best = Math.max(s.best, score);
        s.runs++;
        save.xp += hits * 2;
      }
      text = score + (track === 'math' ? ' solved' : ' wpm, ' + (tries ? Math.round((hits / tries) * 100) : 0) + '% of words correct') +
        ' · rating ' + (before ?? '—') + ' → ' + (s.rating ?? '—') + ' · +' + hits * 2 + ' XP';
    }
    persist(); showStats(); draw();
    html('Result', '<p class="words"></p><button id="again"></button>');
    $('#body p').textContent = text;
    button('again', 'Again', () => run(track, daily));
    // A held Enter or a last typed space must not restart the run by accident.
    $('#again').blur();
  }
  const tick = () => {
    const left = Math.ceil((end - Date.now()) / 1000);
    if (left <= 0) finish(false);
    else $('#clock').textContent = left + 's';
  };
  if (daily) $('#hp').textContent = hp;
  next();
  timer = setInterval(tick, 200);
  tick();
  input.focus();
}

document.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => open(b.dataset.go)));
$('#close').onclick = () => panel.close();
panel.addEventListener('close', () => { stop(); $('#village').focus(); });
showStats();
draw();
$('#village').focus();
