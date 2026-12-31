// Everything you can catch. Fish answer to arithmetic, winged things answer to typing.
// when: any, day, night or rain. size is the range in centimetres.
export const RARITIES = {
  common: { weight: 60, prompts: 3, value: 5, xp: 6 },
  uncommon: { weight: 26, prompts: 4, value: 12, xp: 12 },
  rare: { weight: 10, prompts: 6, value: 30, xp: 26 },
  epic: { weight: 3.2, prompts: 8, value: 80, xp: 60 },
  legendary: { weight: 0.8, prompts: 12, value: 250, xp: 160 },
};

const s = (id, name, zone, rarity, when, shape, colors, size, note) => ({ id, name, zone, rarity, when, shape, colors: colors.split(' '), size, note });
export const SPECIES = [
  s('sumfin', 'Summin Minnow', 'pond', 'common', 'any', 'fish', '#9fb8c9 #dfe9ee', [3, 9], 'Travels in groups. The groups have a total.'),
  s('carrycarp', 'Carry Carp', 'pond', 'common', 'any', 'koi', '#d98a4b #f4e3c6', [20, 60], 'Always holding a one for somebody else.'),
  s('dace', 'Difference Dace', 'pond', 'common', 'day', 'fish', '#7fae7a #e3efcf', [10, 25], 'Defined entirely by what it is not.'),
  s('plusperch', 'Plus Perch', 'pond', 'common', 'any', 'fish', '#c9b24a #6b7a3a', [15, 35], 'Its stripes cross. Purists call it a times perch.'),
  s('newt', 'Newton Newt', 'pond', 'common', 'rain', 'newt', '#4f7f6a #e0a24f', [8, 16], 'Stays at rest unless acted on by a snack.'),
  s('abacrab', 'Abacrab', 'pond', 'uncommon', 'any', 'crab', '#c65a45 #f0c98a', [6, 18], 'Counts on its legs. Works in base ten if you include the claws.'),
  s('borrowel', 'Borrowing Eel', 'pond', 'uncommon', 'night', 'eel', '#3f4f6b #8fa7c4', [40, 110], 'Will give the ten back. Has never given the ten back.'),
  s('snailbonacci', 'Snail Fibonacci', 'pond', 'uncommon', 'rain', 'snail', '#b9835a #f1ddb8', [1, 21], 'Each one is as big as the last two.'),
  s('zerokoi', 'Zero Koi', 'pond', 'rare', 'any', 'koi', '#f6f2ea #d8483b', [30, 70], 'Add one to your collection. Nothing changes, and yet.'),
  s('primepike', 'Prime Pike', 'pond', 'rare', 'day', 'pike', '#5d7d4e #d9cf8f', [41, 97], 'Goes into nothing but itself and one very small net.'),
  s('palinfrog', 'Palindrome Axolotl', 'pond', 'epic', 'night', 'newt', '#f0a5b8 #b8567a', [12, 21], 'Reads the same from either end. Neither end has read anything.'),
  s('gaussfish', 'Little Gauss', 'pond', 'legendary', 'any', 'koi', '#f2c14e #fff3c4', [50, 50.5], 'Added every number from 1 to 100 while the teacher was still sitting down.'),

  s('timestuna', 'Times Tuna', 'tide', 'common', 'any', 'fish', '#41618c #cfdbe6', [40, 144], 'Twelve by twelve and proud of it.'),
  s('factorfl', 'Factor Flounder', 'tide', 'common', 'any', 'flat', '#a98c63 #e2cfa4', [20, 48], 'Has a great many divisors and both eyes on one side.'),
  s('quotcod', 'Quotient Cod', 'tide', 'common', 'day', 'fish', '#8f8f6a #e8e4c4', [30, 90], 'What you get when one school is shared among many.'),
  s('oddurchin', 'Odd Urchin', 'tide', 'common', 'any', 'urchin', '#5b3f6e #a184b8', [3, 11], 'Every spine is odd. The total is somehow even.'),
  s('halfbeak', 'Common Denominator', 'tide', 'common', 'night', 'pike', '#6f8fa0 #d4e2e6', [15, 45], 'The one fish everybody can agree on.'),
  s('remray', 'Remainder Ray', 'tide', 'uncommon', 'any', 'ray', '#6a6f8f #c7cbe0', [50, 130], 'What was left over when the tide divided.'),
  s('longsquid', 'Long Division Squid', 'tide', 'uncommon', 'night', 'squid', '#c06a7a #f0c4bd', [60, 200], 'Eight arms, two tentacles, and all of them showing their work.'),
  s('sqrtoise', 'Square Turtle', 'tide', 'uncommon', 'day', 'turtle', '#5f8a5a #c9b27a', [36, 100], 'Its shell is a perfect square, which is why it cannot roll.'),
  s('hyperbass', 'Hyperbolass', 'tide', 'rare', 'any', 'fish', '#3a8f8a #bfe8dd', [40, 80], 'Gets closer and closer to the hook without ever touching it. Then it does.'),
  s('irrational', 'Irrational Anglerfish', 'tide', 'rare', 'night', 'angler', '#3b3350 #ffe27a', [14, 31.4], 'Its lure repeats, but never in a pattern.'),
  s('klein', 'Klein Bottlefish', 'tide', 'epic', 'any', 'bottle', '#7fc4c9 #e6fbf7', [20, 40], 'You cannot say for certain that it is in the bag.'),
  s('leviathan', 'Leviathan of Large Numbers', 'tide', 'legendary', 'any', 'whale', '#2f4a6b #9fd0e6', [900, 1729], 'Catch enough of anything and on average you catch this.'),

  s('moonsnail', 'Logarithm Snail', 'moonwell', 'common', 'any', 'snail', '#8a86b8 #dcd8f4', [1, 10], 'Took ten times as long to get here. Says it is one step.'),
  s('percentpuff', 'Percent Puffer', 'moonwell', 'common', 'any', 'puffer', '#d9b45a #fbeec2', [10, 100], 'Inflates by 20 percent, deflates by 20 percent, ends up smaller.'),
  s('rootfish', 'Square Rootfish', 'moonwell', 'uncommon', 'any', 'angler', '#6e8a5b #cfe0a8', [4, 25], 'There are two of them. The other one is negative and stays home.'),
  s('sinesnake', 'Sine Eel', 'moonwell', 'uncommon', 'any', 'eel', '#4aa3a8 #e8f7e0', [31, 63], 'Never goes higher than one, no matter how you encourage it.'),
  s('mobius', 'Mobius Eel', 'moonwell', 'rare', 'night', 'eel', '#c45fa0 #f7c9e4', [50, 100], 'Has one side. It is your side.'),
  s('eulerray', 'Euler Ray', 'moonwell', 'epic', 'night', 'ray', '#5a6fd8 #ffd98a', [27, 71], 'Add one to it and there is nothing left to say.'),
  s('pisces', 'Pi-sces', 'moonwell', 'legendary', 'any', 'koi', '#8fe0ff #ffffff', [31.4, 31.5], 'Perfectly round, and it goes on forever.'),

  s('serif', 'Serif Moth', 'meadow', 'common', 'any', 'moth', '#d8cbb0 #7a6a55', [2, 5], 'Little feet on every wing.'),
  s('sans', 'Plain Sans', 'meadow', 'common', 'any', 'moth', '#e8e8e4 #9aa0a6', [2, 5], 'The same moth, with its shoes off.'),
  s('homerow', 'Home Row Hopper', 'meadow', 'common', 'day', 'hopper', '#7fae4f #d9e89a', [3, 7], 'Always lands on F and J.'),
  s('kernblue', 'Kerning Blue', 'meadow', 'common', 'day', 'butterfly', '#5a8fd0 #d3e6f8', [2, 4], 'Flies in pairs, exactly the right dist ance apart.'),
  s('ampersaint', 'Amperlady', 'meadow', 'common', 'any', 'beetle', '#d8483b #2b2320', [1, 2], 'Ladybird and friend.'),
  s('comma', 'Oxford Comma', 'meadow', 'uncommon', 'day', 'butterfly', '#d98a3a #5b3a24', [4, 6], 'Found near lists of flowers, trees, and other commas.'),
  s('wpmoth', 'Hundred Word Moth', 'meadow', 'uncommon', 'night', 'moth', '#8a6fae #e4d4f4', [5, 10], 'Its wings beat a hundred times a minute, corrected for errors.'),
  s('typo', 'Tpyo Fly', 'meadow', 'uncommon', 'any', 'fly', '#5f6f5a #b9d0c4', [1, 3], 'You knew what it meant.'),
  s('dvorak', 'Dvorak Dragonfly', 'meadow', 'rare', 'day', 'dragonfly', '#3aa07a #c4f0d8', [6, 11], 'Will tell you about its layout.'),
  s('shiftfly', 'Shift Firefly', 'meadow', 'rare', 'night', 'firefly', '#3a3340 #fff07a', [1, 3], 'Glows only while held.'),
  s('pangram', 'Pangram Monarch', 'meadow', 'epic', 'any', 'butterfly', '#f08a2a #2b2320', [8, 12], 'Carries every letter at least once. Partial to quick brown foxes.'),
  s('etaoin', 'Etaoin Shrdlu', 'meadow', 'legendary', 'any', 'moth', '#f2c14e #fff7d8', [12, 26], 'The old typesetters swore they saw one at the end of a bad line.'),

  s('semicolon', 'Semicolon Weevil', 'stacks', 'common', 'any', 'beetle', '#4a5a8a #b9c6ea', [1, 2], 'You only notice when it is missing.'),
  s('offbyone', 'Off-by-One Fly', 'stacks', 'common', 'any', 'fly', '#7a7f4a #e0e4a8', [0, 9], 'There are ten in a swarm. You count nine.'),
  s('nullmoth', 'Null Moth', 'stacks', 'common', 'night', 'moth', '#3f4450 #8f96a8', [0, 0.1], 'There is no moth here. You caught it.'),
  s('bracketbug', 'Bracket Beetle', 'stacks', 'common', 'any', 'beetle', '#8a5a3a #f0c89a', [2, 4], 'If you find one, there is another further down.'),
  s('tabspace', 'Tab Hopper', 'stacks', 'common', 'day', 'hopper', '#5a9a8a #cdeee4', [2, 8], 'Jumps four at a time. Others insist on two.'),
  s('mergemoth', 'Merge Conflict', 'stacks', 'uncommon', 'any', 'butterfly', '#d04f4f #4f9a5f', [4, 8], 'Both wings are correct. They have never met.'),
  s('racefly', 'Race Condition', 'stacks', 'uncommon', 'any', 'dragonfly', '#c9a03a #fff0b8', [4, 8], 'You caught it before you swung. Sometimes.'),
  s('regex', 'Regex Centipede', 'stacks', 'uncommon', 'rain', 'centipede', '#a04a6a #f4c4d4', [5, 50], 'You had a problem. Now you have a centipede.'),
  s('locust', 'Stack Overflow Locust', 'stacks', 'rare', 'day', 'hopper', '#e07a2a #f8dcb8', [6, 12], 'Closed as a duplicate of another locust.'),
  s('heisenbug', 'Heisenbug', 'stacks', 'rare', 'night', 'beetle', '#8a7fe0 #e8e4ff', [1, 9], 'Goes away when you look closely. Do not look closely.'),
  s('firstbug', 'The First Actual Bug', 'stacks', 'epic', 'any', 'moth', '#b09a70 #6a5535', [5, 5.1], 'Found in a relay in 1947 and taped into the logbook.'),
  s('segfault', 'Segfault Stag', 'stacks', 'legendary', 'any', 'beetle', '#1f2430 #ff5a4f', [11, 13.9], 'Core dumped. It has a lovely core.'),

  s('ellipsis', 'Ellipsis Fireflies', 'garden', 'common', 'night', 'firefly', '#4a4038 #ffd98a', [1, 3], 'Three of them, going on about something...'),
  s('quotemoth', 'Quotation Moth', 'garden', 'common', 'any', 'moth', '#c4a4c9 #f6e8f8', [3, 6], 'Always arrives in twos, with something in between.'),
  s('dashdragon', 'Dashing Dragonfly', 'garden', 'uncommon', 'any', 'dragonfly', '#4f7fd0 #cfe0ff', [5, 9], 'A long one can hold a sentence together.'),
  s('interro', 'Interrobanger', 'garden', 'uncommon', 'any', 'beetle', '#c94f7a #ffe0ea', [2, 4], 'It did what?!'),
  s('ligature', 'Ligature Luna', 'garden', 'rare', 'night', 'moth', '#9fe0b8 #f0fff4', [8, 12], 'Two moths that fit together so well nobody separates them.'),
  s('lorem', 'Lorem Ipsum', 'garden', 'epic', 'any', 'butterfly', '#e8dcc0 #a08a60', [6, 12], 'Standing in for a butterfly that will be written later.'),
  s('finalmoth', 'The Last Full Stop', 'garden', 'legendary', 'night', 'firefly', '#1c1a2e #ffffff', [0.1, 0.2], 'Very small, very bright, and always at the end.'),
];
export const speciesById = Object.fromEntries(SPECIES.map((q) => [q.id, q]));

export const available = (q, night, rain) =>
  q.when === 'any' || (q.when === 'day' && !night) || (q.when === 'night' && night) || (q.when === 'rain' && rain);

// luck 0 is plain. Each step up in rarity gains more from luck than the one before.
export function rollSpecies(zone, { night, rain, luck, random }) {
  const order = Object.keys(RARITIES);
  const pool = SPECIES.filter((q) => q.zone === zone && available(q, night, rain));
  const weights = pool.map((q) => {
    const peers = pool.filter((o) => o.rarity === q.rarity).length;
    return (RARITIES[q.rarity].weight * (1 + luck) ** (0.6 * order.indexOf(q.rarity))) / peers;
  });
  let roll = random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) if ((roll -= weights[i]) < 0) return pool[i];
  return pool[pool.length - 1];
}
// Bigger is worth more, a flawless catch more again.
export const valueOf = (c) => {
  const q = speciesById[c.s], span = q.size[1] - q.size[0];
  const big = span ? (c.size - q.size[0]) / span : 0.5;
  return Math.max(1, Math.round(RARITIES[q.rarity].value * (0.75 + big * 0.75) * (c.flawless ? 1.5 : 1)));
};
