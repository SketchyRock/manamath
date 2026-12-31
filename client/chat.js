// The talk log at the bottom left, and the line you type into.
import { settings } from './settings.js';

const HELP = [
  'Walk with WASD or arrows, E to use things, B bag, J journal, O wardrobe, G emotes, L lute, H help.',
  'Commands: /help, /mute name (again to unmute).',
];

export function createChat(ctx, { root, say }) {
  const log = Object.assign(document.createElement('ol'), { className: 'chat-log' });
  log.setAttribute('aria-live', 'polite');
  const form = Object.assign(document.createElement('form'), { className: 'chat-form', hidden: true });
  const input = Object.assign(document.createElement('input'), { maxLength: 140, autocomplete: 'off', placeholder: 'Say something. Enter sends, Esc closes.', enterKeyHint: 'send' });
  input.setAttribute('aria-label', 'Chat message');
  form.append(input);
  root.append(log, form);
  let alone = false;

  function line(name, text) {
    const li = document.createElement('li');
    if (name) li.append(Object.assign(document.createElement('b'), { textContent: name + ' ' }));
    li.append(document.createTextNode(text));
    log.append(li);
    while (log.children.length > 50) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
    setTimeout(() => li.classList.add('old'), 12000);
  }
  function close() {
    form.hidden = true;
    root.classList.remove('open');
    input.value = '';
    input.blur();
  }
  function command(text) {
    const [cmd, ...rest] = text.slice(1).split(' '), name = rest.join(' ').trim().toLowerCase();
    if (cmd === 'help') return HELP.forEach((t) => line('', t)), true;
    if (cmd !== 'mute') return false; // the island has commands of its own for whoever runs it
    const who = [...ctx.state.players.values()].find((p) => p.name.toLowerCase() === name && p.id !== ctx.state.id);
    if (!who) return line('', 'Nobody by that name is here.'), true;
    const on = !settings.muted.has(who.id);
    settings.muted[on ? 'add' : 'delete'](who.id);
    settings.save();
    line('', (on ? 'Muted ' : 'Unmuted ') + who.name + '.');
    return true;
  }
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = input.value.trim();
    close();
    if (!text || (text.startsWith('/') && command(text))) return;
    ctx.send({ t: 'chat', text });
    if (ctx.state.solo && !alone) {
      alone = true;
      line('', 'Nobody else is on this island, but it is nice to hear a voice.');
    }
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
  });
  input.addEventListener('blur', () => { if (!input.value) close(); });

  ctx.on('chat', ({ id, text }) => {
    if (settings.muted.has(id)) return;
    line(ctx.state.players.get(id)?.name ?? '', text);
    say(id, text);
  });

  return {
    open(start = '') {
      form.hidden = false;
      root.classList.add('open');
      input.value = start;
      input.focus();
      log.scrollTop = log.scrollHeight;
    },
    note: (text) => line('', text),
    // a half written line may stay open behind a catch; it only holds you still while you are in it
    get isTyping() { return document.activeElement === input; },
  };
}
