// What you are asked to work out or type. Every prompt is {q, a}; a is the exact string that answers it.
import { int, pick } from './rng.js';

export const WORDS = `the of and to in is you that it he was for on are as with his they at be this have from or one had by word but not what all
were we when your can said there use an each which she do how their if will up other about out many then them these so some her would
make like him into time has look two more write go see number no way could people my than first water been call who oil its now find
long down day did get come made may part over new sound take only little work know place year live me back give most very after thing
our just name good sentence man think say great where help through much before line right too mean old any same tell boy follow came
want show also around form three small set put end does another well large must big even such because turn here why ask went men read
need land different home us move try kind hand picture again change off play spell air away animal house point page letter mother
answer found study still learn should world high every near add food between own below country plant last school father keep tree
never start city earth eye light thought head under story saw left late run while close night real life few north garden river cloud
stone field quiet morning evening winter summer spring autumn kettle teapot biscuit blanket window harbour boat island village bridge
path meadow flower grass moss leaf root branch seed acorn pebble shell tide wave rain snow frost mist breeze storm sunset sunrise
shadow glow ember candle lantern fire smoke wood log bench table chair book shelf map compass key door gate roof chimney bread honey
jam soup pie apple pear plum berry mushroom fern reed lily frog duck owl cat fox moth snail newt fish crab turtle heron sparrow robin
wren hare badger hedgehog magic wizard rune scroll potion charm star moon comet sky dream wish song lute drum bell whistle tale riddle
puzzle chess pawn knight bishop rook queen king check mate board piece square sum count prime digit angle curve circle line point
graph proof gentle cosy warm soft bright slow calm kind merry odd tiny round golden silver green amber violet crimson wander stroll
gather build mend catch float drift hum sleep wake share bake brew plant water paint carve weave knit fold row sail climb rest nap
smile laugh wave cheer dance sit sing listen wonder notice borrow lend keep friend neighbour helper visitor hello thanks please
together perhaps almost quite rather slightly nearly always sometimes often seldom today tomorrow yesterday tonight`.split(/\s+/);

export const CODE = [
  'git status -sb', 'git commit -m "fix typo"', 'git log --oneline --graph', 'git rebase main', 'git stash pop',
  'git checkout -b feature/owl', 'git push --force-with-lease', 'git bisect start', 'git diff --staged', 'git blame -L 10,20 main.c',
  'ls -la | grep ".js"', 'cd .. && make clean', 'chmod +x build.sh', 'tar -xzf backup.tar.gz', 'grep -rn "TODO" src/',
  'find . -name "*.log" -delete', 'ssh pi@raspberry.local', 'curl -sS localhost:8080', 'echo $PATH | tr ":" "\\n"', 'sudo make me a sandwich',
  'ps aux | grep node', 'kill -9 $(lsof -ti :3000)', 'du -sh * | sort -h', 'history | tail -n 20', 'man 7 regex | less',
  '#include <vector>', 'std::vector<int> v(n, 0);', 'for (auto& x : xs) sum += x;', 'if (p != nullptr) delete p;', 'return a < b ? a : b;',
  'constexpr int N = 1 << 20;', 'std::sort(v.begin(), v.end());', 'while (lo < hi) { ++lo; }', 'auto [q, r] = std::div(a, b);', 'int main() { return 0; }',
  'def add(a, b): return a + b', 'print(f"{x:.2f}")', '[n * n for n in range(10)]', 'import this  # zen', 'with open(path) as f:',
  'if __name__ == "__main__":', 'sorted(d, key=d.get)', 'x, y = y, x + y', 'assert 0.1 + 0.2 != 0.3', 'from math import gcd, isqrt',
  'const sum = (a, b) => a + b;', 'await Promise.all(tasks);', 'console.log(0.1 + 0.2);', 'xs.filter(Boolean).length', 'export default class Owl {}',
  'const { x, y } = point;', 'typeof null === "object"', 'for (let i = 0; i < n; i++)', 'document.querySelector("#app")', 'JSON.parse(JSON.stringify(o))',
  'SELECT * FROM fish LIMIT 10;', 'SELECT COUNT(*) FROM moths;', 'WHERE size > 40 ORDER BY name', 'GROUP BY rarity HAVING n > 1', "DROP TABLE students; -- oh no",
  'UPDATE bag SET full = 0;', 'LEFT JOIN owls USING (tree_id)', '^[A-Za-z0-9_]+$', 's/colour/color/g', '\\b\\d{4}-\\d{2}-\\d{2}\\b',
  '(?<year>\\d{4})', 's/^\\s*#.*$//g', 'ping -c 1 127.0.0.1', 'vim +:q! notes.txt', 'rm -i draft_final_v2.txt',
];

export const SENTENCES = [
  'The island is small, but it takes a pleasantly long time to cross.',
  'A warm mug of tea fixes most things, though not off-by-one errors.',
  'The owl claims it was only resting its eyes between moves.',
  'Seven times eight is fifty-six, no matter how long you stare at it.',
  'Somebody has left a knight on the rim again, looking very sorry.',
  'Rain on the pond is just the sky practising its long division.',
  'If you sit by the fire long enough, someone will play the lute.',
  'The fish do not mind your mistakes; they have nowhere else to be.',
  'A good proof, like a good biscuit, should not crumble too early.',
  'Type gently: the moths can hear every key you press.',
  "The lantern is not lit yet, but we're getting there, spark by spark.",
  'There is no hurry here, only a clock that you may choose to race.',
  'Every prime past three sits next to a multiple of six.',
  'He sacrificed his queen on purpose, or so he would like you to think.',
  'The bridge creaks politely whenever a wizard walks across it.',
  'Tonight the stars are falling, and somebody has to catch them.',
  'My rubber duck has heard the whole bug and offers no comment.',
  'Morning fog makes the far shore look like an unsolved problem.',
  'She counted the stones twice and got two perfectly good answers.',
  'A pawn that keeps walking will one day surprise everybody.',
  'The kettle boils at one hundred degrees and whistles at any excuse.',
  'Autumn leaves fall at random, but they always manage to find the path.',
  "Please don't feed the dangling pointer; it forgets where it lives.",
  'Zero is a fine number to bring to a party, but it adds nothing.',
  'The village gets built one small favour at a time.',
  'When in doubt, develop a piece and put the kettle on.',
  'The meadow is full of letters that nobody has bothered to post.',
  'Nine out of ten wizards agree; the tenth is still counting.',
  'You can square a number, but you cannot persuade it to be round.',
  'The sea keeps its own time and has never once been asked for it.',
  'Old books on the hill turn their own pages when the wind is bored.',
  'A stalemate is just two friends agreeing to stop for supper.',
  'Some days the words come easily, and some days the cat sits on them.',
  'The cloud shaped like a torus is, naturally, also shaped like a mug.',
  'Half of the fun is the walk to the pond; the other half is also fun.',
  'Clear skies are forecast, followed by a brief shower of integers.',
  'The bishop only ever sees half the board and is perfectly content.',
  'Leave the campfire warmer than you found it, and take a biscuit.',
  'Pi goes on forever, which is more than can be said for the pie.',
  'A quiet afternoon is worth at least a dozen loud ones.',
  "The notice board says: lost, one semicolon; answers to ';'.",
  'Fast fingers are nice, but the right keys are nicer.',
  'The turtle drew a perfect square and was rather pleased with itself.',
  'Snow settles on the chess tables and the game politely waits.',
  'Nobody keeps score by the fire, which is why the songs run long.',
  'The square root of a sleepy afternoon is roughly one good nap.',
  'Borrow a ten from your neighbour, and do try to give it back.',
  'On a windy day the pier hums a note somewhere near middle C.',
  'It is never too late to learn the fork, the pin, or how to make soup.',
  'The moon was very nearly round, which upset the geometers.',
  'Work it out on your fingers; they have been waiting all day.',
  'Frogs sit on the lily pads and judge your spelling in silence.',
  'Good neighbours share their catches, even the smelly ones.',
  'The map says you are here, which is hard to argue with.',
  'Castle early, sleep early, and never trust a free pawn.',
  'A little drizzle never stopped anyone from doing sums.',
  'The observatory is for looking up things, mostly upwards.',
  'Three wrong turns and a right one still count as exploring.',
  'The tea has gone cold again, proof that time was passing.',
  'Everyone is welcome, including people who count in base twelve.',
];

const LISTS = { words: WORDS, code: CODE, sentences: SENTENCES };
const ZONE_LIST = { stacks: 'code', garden: 'sentences' };

const sum = (a, b) => ({ q: a + ' + ' + b, a: String(a + b) });
const diff = (a, b) => ({ q: a + b + ' − ' + a, a: String(b) });
const times = (a, b) => ({ q: a + ' × ' + b, a: String(a * b) });
const over = (a, b) => ({ q: a * b + ' ÷ ' + a, a: String(b) });
const SUPER = { 2: '²', 3: '³' };

const SUMS = [[5, 20], [10, 49], [15, 99], [25, 250], [100, 899]];
function pond(r, t) {
  const [lo, hi] = SUMS[t];
  const a = int(r, lo, hi), b = t === 4 ? int(r, 10, 99) : int(r, lo, hi);
  return (r() < 0.5 ? sum : diff)(a, b);
}
function tide(r, t) {
  const f = r() < 0.5 ? times : over;
  if (t === 0) return f(int(r, 2, 10), int(r, 2, 10));
  if (t === 1) return f(int(r, 2, 12), int(r, 3, 12));
  if (t === 2) return f(int(r, 3, 12), int(r, 4, 25));
  if (t === 3) return f(int(r, 3, 12), int(r, 12, 60));
  return r() < 0.6 ? f(int(r, 3, 9), int(r, 13, 99)) : f(pick(r, [11, 12, 15, 20, 25]), int(r, 12, 40));
}
function moonwell(r, t) {
  switch (int(r, 0, 4)) {
    case 0: { const n = int(r, 3, 12 + t * 3); return { q: n + SUPER[2], a: String(n * n) }; }
    case 1: { const n = int(r, 3, 12 + t * 3); return { q: '√' + n * n, a: String(n) }; }
    case 2: {
      const p = pick(r, [10, 20, 25, 50, 75, 5, 15, 30, 40, 60].slice(0, 5 + t));
      // the smallest n that keeps p percent of n whole
      let unit = 1;
      while ((p * unit) % 100) unit++;
      const n = unit * int(r, 2, Math.ceil((60 + t * 80) / unit));
      return { q: p + '% of ' + n, a: String((p * n) / 100) };
    }
    case 3: {
      const [b, e] = pick(r, [[2, 3], [2, 4], [3, 3], [2, 5], [5, 3], [2, 6], [4, 3], [3, 4], [2, 7], [6, 3], [2, 8], [7, 3], [2, 9], [2, 10]].slice(0, 6 + t * 2));
      return { q: e === 3 ? b + SUPER[3] : b + '^' + e, a: String(b ** e) };
    }
    default: {
      const a = int(r, 3, 6 + t * 2), b = int(r, 3, 9), c = int(r, 2, a * b - 1);
      return r() < 0.5 ? { q: `${a} × ${b} − ${c}`, a: String(a * b - c) } : { q: `${a} × ${b} + ${c}`, a: String(a * b + c) };
    }
  }
}
const MATH = { pond, tide, moonwell };

// Zetamac's default ranges.
const OPS = {
  '+': (r) => sum(int(r, 2, 100), int(r, 2, 100)),
  '-': (r) => diff(int(r, 2, 100), int(r, 2, 100)),
  '*': (r) => times(int(r, 2, 12), int(r, 2, 100)),
  '/': (r) => over(int(r, 2, 12), int(r, 2, 100)),
};

const same = (q) => ({ q, a: q });

export function makePrompts({ zone, list, ops, tier = 0, count, random }) {
  const t = Math.max(0, Math.min(4, Math.floor(tier)));
  let make;
  if (ops) make = () => OPS[pick(random, ops)](random);
  else if (Object.hasOwn(MATH, zone)) make = () => MATH[zone](random, t);
  else if (zone === 'meadow') make = () => same(Array.from({ length: int(random, 3, 6) }, () => pick(random, WORDS)).join(' '));
  else {
    const from = LISTS[list ?? ZONE_LIST[zone]] ?? WORDS;
    make = () => same(pick(random, from));
  }
  const out = [];
  while (out.length < count) {
    let p = make();
    // shortcut: bounded retries, so a constant random() cannot hang the server
    for (let i = 0; i < 20 && p.q === out.at(-1)?.q; i++) p = make();
    out.push(p);
  }
  return out;
}
