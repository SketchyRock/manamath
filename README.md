# manamath

A small shared island for people who like mental arithmetic, typing and chess. You fish by doing sums, net moths by typing, sit down at a chess table with whoever is there, and everything anyone does helps the village build something. Nobody is ranked and nothing is lost by being slow.

Play: https://sketchyrock.github.io/manamath/

That copy is the solo island. The shared village is not online yet, but you can run one on your own machine (see Run it).

![Fishing at Plus Pond by answering a sum](media/fishing.gif)

| | |
|---|---|
| ![The campfire at night](media/campfire.png) | ![A chess game in the grove](media/chess.png) |
| ![The field journal](media/journal.png) | ![Two curves written in the sky](media/sky.png) |

## What there is to do

- **Six places to catch things.** Addition and subtraction at Plus Pond, multiplication and division off the pier, squares and percentages at the Moonwell. Common words in the meadow, code in the ruined library, full sentences in the Moon Garden. There are 62 creatures, and some only come out at night or in the rain.
- **Three paces.** Calm has no clock. Brisk and Wild do, and bring better luck.
- **Chess.** Three tables for two players and any number of spectators, an owl who plays when nobody else will, and 300 mate-in-one and mate-in-two puzzles.
- **The Day Stone.** Six numbers and a target, the same for everyone each day. Solve it to see how the others did.
- **Starfall.** Every fifteen minutes the whole island has ninety seconds to fill one jar together.
- **Village projects.** Everyone's catches, games and puzzles go into one meter that mends the bridge, raises the observatory and lights the lantern.
- **The Observatory.** Type an equation and it is drawn across the sky for everybody.
- **The Practice Hall.** Plain timed runs of sums or words with a rating and a chart that only you can see.
- Also a lute, a campfire, hats, familiars and a cat.

## How it is built

```
shared/   the rules: one World class with no DOM, network or clock of its own
server/   a Cloudflare Worker and one Durable Object that hosts the World
client/   three.js scene, HUD and panels, plain ES modules
```

There is no build step and no framework. The only runtime dependency is three.js, kept in `vendor/`.

- **The same rules run in two places.** `shared/world.js` decides everything: movement, bites, answers, money, chess. In the shared village it runs in a Durable Object behind a WebSocket. On the solo island it runs in the browser tab, saved to local storage. The client cannot tell which it is talking to.
- **The server does not trust the client.** It deals the questions, checks each answer and the time taken, checks every step against the map, and works out scores itself. A test feeds it 20,000 malformed messages.
- **Load.** Sixty scripted players on one local Worker for a minute: ping stayed under 19 ms at the 99th percentile, and each client received about 11 kB a second.
- **Time is shared without messages.** Day and night, rain, starfalls, daily tasks and the Day Stone are functions of the clock and a seed, so every client works them out alone and agrees.
- **Chess is written from scratch** and checked against published perft counts. The puzzles come from its own self-play, and a test proves that each has exactly one first move that forces mate in the stated number.
- **Equations are parsed, never evaluated as code.** The Day Stone uses exact fractions, so 1/3 × 3 is 1.
- **All art and sound is code.** The island, the wizards, the 62 creature icons, the music and the lute are generated at run time. The only downloads are fonts.

## Run it

```
npm install
npm run dev        # shared village and client on http://localhost:8787
npm test           # rules, chess, parser, puzzles
npm run e2e        # plays the solo island in Chrome
npm run e2e:shared # two and three browsers on one server
npm run bots       # fake players for a local village, see the notes in tools/bots.mjs
```

For the solo island alone, serve the folder with any static file server.

Pull requests run the rules, the solo test and ten fake players on a local village. A push to `main` runs the same, and publishes the solo island to GitHub Pages if the rules and solo test pass. Run `e2e:shared` by hand, since it is too heavy for the runners. Nothing deploys the Worker on its own.

## Put the shared village online

```
npx wrangler login
npm run deploy
```

The Worker serves the game itself, so its address is playable straight away. To make the GitHub Pages copy join the same village, put that address in `client/config.js`. By the published limits, a small village fits the Workers free plan.

To moderate, open the settings panel in the game, copy your recovery code, and store its SHA-256 hash with `npx wrangler secret put ADMIN_HASH`. That wizard can then type `/kick name` and `/ban name` in chat. A ban follows the saved wizard, not the person, so it will not stop someone who starts a new one.

## Credits

The drills owe their shape to Zetamac and Monkeytype, and the mood to Webfishing. Fonts are Jersey 20, Atkinson Hyperlegible and JetBrains Mono, under the SIL Open Font License. Licences are beside the files in `vendor/`.
