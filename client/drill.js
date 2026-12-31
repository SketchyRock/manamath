// Plays any {t:'set'}: a catch, a starfall or a practice run. Checks locally at once, then tells the island.
const SHADOW = { common: 34, uncommon: 46, rare: 62, epic: 82, legendary: 110 };
const el = (tag, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
};
// phones like to type curly quotes
const straight = (s) => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
const clock = (s) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

export function createDrill(ctx, { root, onLeave, onRestart, keySound }) {
  const touch = matchMedia('(pointer: coarse)').matches;
  const title = el('h2'), info = el('p', { className: 'drill-info' });
  const shadow = el('div', { className: 'shadow' }, el('i'));
  const line = el('div', { className: 'line' });
  const spoken = el('p', { className: 'sr' });
  spoken.setAttribute('aria-live', 'polite');
  const input = el('input', { className: 'answer', autocomplete: 'off', spellcheck: false });
  for (const [k, v] of [['autocapitalize', 'off'], ['autocorrect', 'off'], ['aria-label', 'Your answer']]) input.setAttribute(k, v);
  const bar = el('i'), tension = el('div', { className: 'tension' }, bar);
  const keypad = el('div', { className: 'keypad' });
  const hint = el('p', { className: 'hint' });
  const box = el('section', { className: 'drill', hidden: true }, el('header', {}, title, shadow, info), line, input, tension, keypad, hint, spoken);
  root.append(box);

  let job = null, linger = 0;

  for (const key of ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'stop']) {
    const b = el('button', { type: 'button', textContent: key });
    // keep the focus on the answer box
    b.addEventListener('pointerdown', (e) => e.preventDefault());
    b.addEventListener('click', () => {
      if (key === 'stop') return leave();
      input.value = key === 'del' ? input.value.slice(0, -1) : input.value + key;
      typed(key !== 'del');
    });
    keypad.append(b);
  }

  const prompt = () => job.prompts[job.k];

  function knots() {
    info.replaceChildren(...job.prompts.map((_, i) => el('i', { className: 'knot' + (i < job.k ? ' done' : '') })));
    info.setAttribute('aria-label', job.prompts.length - job.k + ' to go');
  }

  // One span per character: right, wrong, or still to come, with the caret on the next.
  function paint(node, target, value) {
    const length = Math.max(target.length, value.length);
    while (node.children.length < length) node.append(el('span'));
    while (node.children.length > length) node.lastChild.remove();
    [...node.children].forEach((c, i) => {
      c.textContent = i < target.length ? target[i] : value[i];
      c.className = i < value.length ? (value[i] === target[i] ? 'ok' : 'no') : i === value.length ? 'next' : '';
    });
    node.classList.toggle('end', value.length >= target.length);
  }

  function show() {
    const q = prompt();
    if (!q) return;
    input.value = '';
    job.miss = false;
    box.classList.remove('wrong');
    if (job.craft === 'math') {
      line.replaceChildren(el('span', { textContent: q.q }));
    } else if (job.stream) {
      if (!job.words) {
        job.words = job.prompts.map((p) => {
          const word = el('span', { className: 'word' });
          paint(word, p.a, '');
          word.firstChild.className = '';
          return word;
        });
        line.replaceChildren(job.flow = el('div', { className: 'flow' }, ...job.words));
      }
      const word = job.words[job.k];
      word.classList.add('now');
      paint(word, q.a, '');
      // keep the current word on the middle line
      job.flow.style.transform = `translateY(${-Math.max(0, word.offsetTop - job.words[0].offsetTop - word.offsetHeight)}px)`;
    } else {
      const now = el('div', { className: 'chars' });
      line.replaceChildren(now);
      paint(now, q.a, '');
      const after = job.prompts[job.k + 1];
      if (job.kind === 'practice' && after) line.append(el('div', { className: 'after', textContent: after.q }));
    }
    spoken.textContent = q.q;
  }

  function submit(value) {
    const right = value === prompt().a;
    ctx.send({ t: 'answer', v: value, miss: job.miss || !right });
    if (job.stream) {
      const word = job.words[job.k];
      word.className = 'word ' + (right ? 'was-ok' : 'was-no');
      word.textContent = prompt().a;
    }
    if (right) job.score++;
    job.k++;
    ctx.audio.play('tap');
    if (job.kind === 'catch') {
      knots();
      if (job.k >= job.prompts.length) {
        job.landed = true;
        line.replaceChildren(el('span', { className: 'final', textContent: 'Hauling it in' }));
        input.value = '';
        return;
      }
    }
    if (job.kind === 'practice') info.querySelector('b').textContent = job.score;
    show();
  }

  function typed(added) {
    if (!job || job.landed || job.over || !prompt()) return;
    const { a } = prompt();
    let v = input.value;
    v = job.craft === 'math' ? v.replace(/\D/g, '') : straight(v).replace(a.startsWith(' ') ? /^$/ : /^ +/, '');
    if (v !== input.value) input.value = v;
    if (added) keySound(job.craft);
    if (job.stream && v.endsWith(' ')) {
      if (v.trim()) submit(v.trim());
      return;
    }
    if (!a.startsWith(v)) job.miss = true;
    box.classList.toggle('wrong', !a.startsWith(v));
    if (v === a && !job.stream) return submit(v);
    if (job.stream) paint(job.words[job.k], a, v);
    else if (job.craft === 'type') paint(line.firstChild, a, v);
  }
  input.addEventListener('input', (e) => typed(!e.inputType?.startsWith('delete')));
  input.addEventListener('paste', (e) => e.preventDefault());
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); leave(); }
    else if (e.key === 'Tab') {
      e.preventDefault();
      if (job?.kind === 'practice') onRestart();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      if (job?.kind === 'practice' && job.craft === 'type' && input.value) submit(input.value);
    }
  });
  box.addEventListener('pointerup', () => input.focus());

  function end() {
    clearTimeout(linger);
    if (!job) return;
    job = null;
    box.hidden = true;
    input.blur();
    ctx.view.setStarfall(false, 0);
    onLeave();
  }
  function leave() {
    if (!job) return;
    ctx.send({ t: job.kind === 'practice' ? 'practice.stop' : 'cancel' });
    end();
  }
  function finish(text, ms) {
    if (!job) return;
    job.over = true;
    input.value = '';
    input.blur();
    line.replaceChildren(el('span', { className: 'final', textContent: text }));
    hint.textContent = '';
    keypad.hidden = true;
    linger = setTimeout(end, ms);
  }

  return {
    get kind() { return job && !job.over ? job.kind : null; },
    get active() { return !!job && !job.over; },
    focus() { if (job && !job.over) input.focus({ preventScroll: true }); },
    start(msg) {
      clearTimeout(linger);
      const stream = msg.kind === 'practice' && msg.craft === 'type' && msg.prompts.every((p) => !p.a.includes(' '));
      job = { ...msg, k: 0, score: 0, miss: false, stream, at: performance.now() };
      box.hidden = false;
      box.className = `drill ${msg.kind} ${msg.craft}${stream ? ' stream' : ''}`;
      input.inputMode = msg.craft === 'math' ? (touch ? 'none' : 'numeric') : 'text';
      keypad.hidden = !(touch && msg.craft === 'math');
      shadow.hidden = msg.kind !== 'catch';
      tension.hidden = msg.kind === 'catch' && !msg.limit;
      if (msg.kind === 'catch') {
        title.textContent = msg.craft === 'math' ? 'Something on the line' : 'Something in the grass';
        shadow.style.setProperty('--size', SHADOW[msg.rarity] + 'px');
        shadow.style.setProperty('--beat', { common: 1.6, uncommon: 1.2, rare: 0.85, epic: 0.6, legendary: 0.4 }[msg.rarity] + 's');
        hint.textContent = (msg.limit ? '' : 'No clock. ') + 'Esc lets it go.';
        knots();
      } else if (msg.kind === 'practice') {
        title.textContent = msg.craft === 'math' ? 'Sums' : 'Typing';
        info.replaceChildren(el('time'), el('span', { textContent: msg.craft === 'math' ? ' solved ' : ' words ' }), el('b', { textContent: '0' }));
        hint.textContent = 'Tab starts again. Esc leaves.' + (stream ? ' Space moves on.' : msg.craft === 'type' ? ' Enter skips a line.' : '');
      } else {
        title.textContent = 'Starfall';
        info.replaceChildren(el('time'), el('span', { textContent: ' fill the jar together' }));
        hint.textContent = 'Every answer goes in the jar. Esc steps back.';
      }
      show();
      input.focus({ preventScroll: true });
      // a closing dialog hands focus back a moment later
      setTimeout(() => this.focus(), 60);
    },
    star({ jar, target, helpers }) {
      if (job?.kind !== 'star') return;
      info.replaceChildren(el('time'), el('span', { textContent: ` jar ${jar}/${target}, ${helpers} helping` }));
    },
    starDone({ jar, target, reward }) {
      if (job?.kind !== 'star') return;
      finish((jar >= target ? 'The jar is full. ' : 'The sky has gone quiet. ') + (reward ? reward + ' sparks each.' : ''), 4000);
    },
    slipped() {
      if (job?.kind !== 'catch') return;
      ctx.audio.play('bad');
      finish(job.landed ? 'It slipped off at the last.' : 'It got away. No harm done.', 1600);
    },
    end,
    leave,
    frame() {
      if (!job || job.over) return;
      if (job.kind === 'catch') {
        if (!job.limit) return;
        const left = Math.max(0, 1 - (performance.now() - job.at) / job.limit);
        bar.style.transform = `scaleX(${left})`;
        tension.classList.toggle('low', left < 0.3);
        return;
      }
      const left = Math.max(0, job.ends - ctx.now()), total = job.kind === 'practice' ? job.seconds * 1000 : 90000;
      bar.style.transform = `scaleX(${Math.min(1, left / total)})`;
      const time = info.querySelector('time');
      if (time) time.textContent = clock(Math.ceil(left / 1000));
      // the island sends the result half a second after time is up
      if (!left && job.kind === 'practice') finish('Time.', 1500);
    },
  };
}
