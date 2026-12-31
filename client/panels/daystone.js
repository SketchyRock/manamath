import { h, button, copy } from './ui.js';
import { parseExpr } from '../../shared/expr.js';
import { check } from '../../shared/numbers.js';

export default function daystone(p) {
  const { ctx } = p;
  let stone = null, expr = '', error = '';
  p.title('The Day Stone');
  const live = h('p', { class: 'live mono', 'aria-live': 'polite' });
  const input = h('input', { class: 'mono wide', k: 'expr', maxLength: 80, autocomplete: 'off', spellcheck: false, 'aria-label': 'Your sum', inputMode: 'text',
    onInput: () => { expr = input.value; error = ''; preview(); },
    onKeydown: (e) => { if (e.key === 'Enter') submit(); } });

  function preview() {
    let text = '';
    if (error) text = error;
    else if (expr.trim()) {
      try {
        const value = parseExpr(expr).fn();
        text = 'makes ' + Math.round(value * 1000) / 1000 + (value === stone.target ? (stone.mine === expr ? '. Carved in the stone.' : '. That is the one. Press Enter.') : '');
      } catch { text = '...'; }
    } else text = 'Tap the stones or type. Use each number at most once.';
    live.textContent = text;
  }
  function type(text) {
    expr = text;
    error = '';
    input.value = expr;
    preview();
    p.refresh();
  }
  function submit() {
    const result = check(expr, stone);
    if (!result.ok) { error = result.error; ctx.audio.play('bad'); preview(); return; }
    ctx.send({ t: 'daystone', expr });
    ctx.audio.play('good');
  }
  // Which stones are already in the sum.
  function spent() {
    const used = (expr.match(/\d+/g) ?? []).map(Number);
    return stone.numbers.map((n) => { const i = used.indexOf(n); if (i < 0) return false; used.splice(i, 1); return true; });
  }

  p.on('daystone', (msg) => {
    stone = msg;
    error = msg.error ?? '';
    if (msg.mine && !expr) expr = msg.mine;
    input.value = expr;
    preview();
    p.refresh();
  });
  p.still = true;
  ctx.send({ t: 'daystone', expr: '' });

  return () => {
    if (!stone) return h('p', null, 'Brushing the moss off the stone...');
    const used = spent();
    return [
      h('p', null, 'Make ', h('strong', { class: 'target mono' }, String(stone.target)), ' from these six. Same stone for everyone today.'),
      h('div', { class: 'stones' }, stone.numbers.map((n, i) => button(String(n), () => type(expr + (/\d$/.test(expr) ? ' + ' : '') + n), { k: 'n' + i, class: 'stone', disabled: used[i] }))),
      h('div', { class: 'ops' }, ['+', '-', '*', '/', '(', ')'].map((o) => button(o, () => type(expr + (o === '(' || o === ')' ? o : ' ' + o + ' ')), { class: 'op', 'aria-label': { '+': 'plus', '-': 'minus', '*': 'times', '/': 'divided by', '(': 'open bracket', ')': 'close bracket' }[o] })),
        button('Undo', () => type(expr.replace(/\s*(\d+|\S)\s*$/, ''))), button('Clear', () => type(''))),
      h('div', { class: 'row' }, input, button('Carve it', submit, { class: 'primary' })),
      live,
      stone.mine && h('section', { class: 'wall' },
        h('h3', null, 'Solved. How others did it'),
        h('ul', null, stone.wall.map((w) => h('li', null, h('span', null, w.name), h('code', null, w.expr)))),
        button('Copy result', () => copy('manamath Day Stone ' + stone.date + ': made ' + stone.target + ' with ' + parseExpr(stone.mine).numbers.length + ' of 6 stones.', ctx.toast))),
    ];
  };
}
