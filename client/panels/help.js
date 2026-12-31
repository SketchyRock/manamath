import { h, button } from './ui.js';

const PARTS = [
  ['Getting about', ['WASD or the arrows to walk, Shift to stroll. Drag to look round, wheel to zoom.', 'On a phone, the left thumb walks and dragging looks.', 'E uses whatever is in front of you.']],
  ['Catching things', ['Stand by water for fish (sums) or in the meadow for winged things (typing). Press E, wait for the bite, then answer.', 'Rarer things ask for more answers.', 'P changes pace. Calm has no clock. Brisk and Wild are quicker and luckier.']],
  ['Starfall', ['Every quarter of an hour stars fall for ninety seconds. Press F from anywhere and fill the jar with everyone else.']],
  ['Nothing punishes you', ['A fish that slips costs nothing. There is no losing streak, no ranking and no missed day to make up. Stamps never reset.']],
];

export default function help(p) {
  p.title('How this island works');
  return () => [
    PARTS.map(([title, lines]) => [h('h3', null, title), lines.map((line) => h('p', null, line))]),
    h('p', { class: 'small' }, 'Keys: B bag, J journal, O wardrobe, G emotes, L lute, Enter chat, H this page, Esc close.'),
    h('div', { class: 'row end' }, button('Settings', () => p.open('settings')), button('Got it', () => p.close(), { class: 'primary', 'data-autofocus': true })),
  ];
}
