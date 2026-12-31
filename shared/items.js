// The shop, the wardrobe, and the things the village builds together.
export const COLORS = ['#3f6f9f', '#c8553d', '#4f8a5b', '#8a5aa0', '#e0a63a', '#2f3a4a', '#d98aa0', '#5a4636', '#e9e2d0', '#3fa39a'];
export const SKINS = ['#f6d7b8', '#e5b48a', '#c98f62', '#96623f', '#5f3d2a', '#9fc48a'];

// price 0 is owned from the start. stamps means it is earned with the daily card and not sold.
export const ITEMS = [
  { id: 'wizard', slot: 'hat', name: 'Pointed hat', price: 0, note: 'The usual.' },
  { id: 'none', slot: 'hat', name: 'No hat', price: 0, note: 'Brave.' },
  { id: 'brim', slot: 'hat', name: 'Wide brim', price: 60, note: 'Keeps the sun off your working.' },
  { id: 'beanie', slot: 'hat', name: 'Wool beanie', price: 60, note: 'Slightly too warm.' },
  { id: 'mushroom', slot: 'hat', name: 'Mushroom cap', price: 140, note: 'Not a wild guess. A cultivated one.' },
  { id: 'propeller', slot: 'hat', name: 'Propeller cap', price: 180, note: 'Provides no lift. This has been tested.' },
  { id: 'mortar', slot: 'hat', name: 'Mortarboard', price: 220, note: 'Flat, square, and slightly smug.' },
  { id: 'phones', slot: 'hat', name: 'Headphones', price: 260, note: 'Lo-fi beats to do long division to.' },
  { id: 'frog', slot: 'hat', name: 'Frog hood', price: 320, note: 'Ribbit, quod erat demonstrandum.' },
  { id: 'tophat', slot: 'hat', name: 'Top hat', price: 400, note: 'For the discerning integral.' },
  { id: 'queen', slot: 'hat', name: "Queen's crown", price: 700, note: 'Moves any number of squares in any direction.' },
  { id: 'halo', slot: 'hat', name: 'Orbiting torus', price: 0, stamps: 14, note: 'Topologically, also a mug.' },

  { id: 'none', slot: 'familiar', name: 'No familiar', price: 0, note: 'Just you.' },
  { id: 'duck', slot: 'familiar', name: 'Rubber duck', price: 120, note: 'Explain the bug to it, slowly.' },
  { id: 'cat', slot: 'familiar', name: 'Cat', price: 250, note: 'Sits on the keyboard.' },
  { id: 'frogling', slot: 'familiar', name: 'Frog', price: 250, note: 'Hops along the number line.' },
  { id: 'turtle', slot: 'familiar', name: 'Logo turtle', price: 350, note: 'Forward 10, right 90.' },
  { id: 'slime', slot: 'familiar', name: 'Slime', price: 350, note: 'A sphere, to a first approximation.' },
  { id: 'owl', slot: 'familiar', name: 'Owlet', price: 500, note: 'Thinks two moves ahead, both of them naps.' },
  { id: 'ghost', slot: 'familiar', name: 'Dangling pointer', price: 600, note: 'Points at something that used to be there.' },
  { id: 'star', slot: 'familiar', name: 'Small star', price: 0, stamps: 7, note: 'Fell and decided to stay.' },

  { id: 'rod0', slot: 'rod', name: 'Twig rod', price: 0, luck: 0, note: 'A stick with ambitions.' },
  { id: 'rod1', slot: 'rod', name: 'Slide rule', price: 150, luck: 0.15, note: 'Extends. Accurate to three figures.' },
  { id: 'rod2', slot: 'rod', name: 'Vernier rod', price: 500, luck: 0.3, note: 'For very precise fish.' },
  { id: 'rod3', slot: 'rod', name: 'The Golden Ratio', price: 1618, luck: 0.5, note: 'Pleasing to hold.' },
  { id: 'net0', slot: 'net', name: 'Cheesecloth net', price: 0, luck: 0, note: 'Smells faintly of brie.' },
  { id: 'net1', slot: 'net', name: 'Membrane net', price: 150, luck: 0.15, note: 'Quiet. A bit mushy.' },
  { id: 'net2', slot: 'net', name: 'Clicky net', price: 500, luck: 0.3, note: 'The whole meadow can hear you.' },
  { id: 'net3', slot: 'net', name: 'Thock net', price: 1618, luck: 0.5, note: 'Lubed by hand. You will be told about it.' },
  { id: 'bag0', slot: 'bag', name: 'Satchel', price: 0, room: 20, note: 'Holds 20.' },
  { id: 'bag1', slot: 'bag', name: 'Knapsack', price: 200, room: 40, note: 'Holds 40. Packing it well is a hard problem.' },
  { id: 'bag2', slot: 'bag', name: "Hilbert's satchel", price: 900, room: 100, note: 'Holds 100. There is always room for one more, up to 100.' },
];
export const item = (slot, id) => ITEMS.find((q) => q.slot === slot && q.id === id);
export const FREE_LOOK = { hat: 'wizard', hatColor: 0, robeColor: 0, skin: 1, familiar: 'none' };

// Titles are earned by doing things. test gets the player's profile.
export const TITLES = [
  { id: 'newcomer', name: 'Newcomer', how: 'Arrive.', test: () => true },
  { id: 'carry', name: 'Carrier of the One', how: 'Catch 25 fish.', test: (p) => p.counts.fish >= 25 },
  { id: 'homerow', name: 'Keeper of the Home Row', how: 'Catch 25 winged things.', test: (p) => p.counts.bugs >= 25 },
  { id: 'patzer', name: 'Cheerful Patzer', how: 'Finish 3 games of chess.', test: (p) => p.counts.games >= 3 },
  { id: 'tactician', name: 'Stump Tactician', how: 'Solve 20 chess puzzles.', test: (p) => p.counts.puzzles >= 20 },
  { id: 'giver', name: 'Good Neighbour', how: 'Give away 5 catches.', test: (p) => p.counts.gifts >= 5 },
  { id: 'daystone', name: 'Stone Reader', how: 'Solve the Day Stone 5 times.', test: (p) => p.counts.daystones >= 5 },
  { id: 'stargazer', name: 'Stargazer', how: 'Help with 5 starfalls.', test: (p) => p.counts.starfalls >= 5 },
  { id: 'plotter', name: 'Sky Plotter', how: 'Write 10 curves in the sky.', test: (p) => p.counts.skies >= 10 },
  { id: 'half', name: 'Field Naturalist', how: 'Fill half the journal.', test: (p) => Object.keys(p.journal).length >= 31 },
  { id: 'full', name: 'Completionist', how: 'Fill the whole journal.', test: (p) => Object.keys(p.journal).length >= 62 },
];

// Village projects. Everything anyone does adds to the current one.
export const PROJECTS = [
  { id: 'bridge', name: 'Mend the bridge', need: 400, done: 'The bridge is mended. Lantern Isle is open.', why: 'Opens Lantern Isle, with the Moonwell and the Moon Garden.' },
  { id: 'observatory', name: 'Raise the Observatory', need: 1500, done: 'The Observatory is open. You can write equations in the sky.', why: 'Lets anyone draw an equation across the sky.' },
  { id: 'lantern', name: 'Light the Great Lantern', need: 4000, done: 'The Great Lantern is lit. Everyone finds rarer things.', why: 'Lights the plaza at night and brings everyone better luck.' },
  { id: 'festival', name: 'Hold a festival', need: 2500, done: 'The festival has begun.', why: 'Twenty minutes of fireworks and much better luck. Can be held again and again.' },
];
export const FESTIVAL_MS = 20 * 60_000;
export const project = (stage) => PROJECTS[Math.min(stage, PROJECTS.length - 1)];

export const PACES = {
  calm: { name: 'Calm', luck: 0, math: 0, wpm: 0, note: 'No clock.' },
  brisk: { name: 'Brisk', luck: 0.25, math: 6, wpm: 35, note: '6 seconds a sum, or 35 words a minute.' },
  wild: { name: 'Wild', luck: 0.6, math: 3, wpm: 70, note: '3 seconds a sum, or 70 words a minute.' },
};
export const EMOTES = ['wave', 'cheer', 'dance', 'sit', 'think', 'heart'];
export const levelOf = (xp) => 1 + Math.floor(Math.sqrt(xp / 60));
export const xpFor = (level) => 60 * (level - 1) ** 2;
