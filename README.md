# Castle Siege

A 3D physics game about siege engineering. Build a trebuchet, catapult, giant crossbow or ram, test it, then work out what is holding the castle up and take that away.

**Play: https://zach-shirley.github.io/castle-siege/** (desktop or phone browser, no install, no account)

Status: playable and still being improved.

![A tower coming down](docs/collapse.png)

## What is in it

- **Five regions**, each with its own ground, stone, light and weather: the Barley Marches, snowbound Whitefell, the drowned Saltmere, the canyon of the Red Cut and the volcanic Cinderlands.
- **18 castles**, each with its own shape and purpose and each asking a different question: what holds up an arch, what a buttress does, which way a tower falls, what the least is that works.
- **Four engines** with real parts to tune: arm, counterweight, hanger, sling, release hook, bracing, timber thickness, rope twist, ammunition. A bad design wobbles, throws short or snaps. A crew works each one: calling the shot, pulling the pin, manning the winch.
- **Defenders on every wall.** They duck when a stone comes in, go down with the tower they stand on, jump from burning timber, and give up when the castle is lost. Each castle remembers the most you have beaten and the furthest one was thrown. They never change how a castle falls.
- **Four castles shoot back**, starting with the fourth. Their catapult loads during one of your shots and answers the next. If its stone reaches your engine, the repairs cost you one shot. You can knock it out, stand beyond its reach (there is always a warning, and flags mark the line where there is room to step behind it), or win before it fires. It never takes your last shot, and the sandbox is peaceful.
- **Test shots** that cost nothing and leave a traced path. The path moves with the engine, and a ring and a plain sentence show what the shot would hit from where you stand now.
- **A stress view** that shows which stones are working hardest, **slow motion**, and a **comparison table** for every design you have tested.
- **Sandbox**: any castle, any engine, no budget.
- **Build a castle** from ten kinds of parts with a fixed purse, then hold out against ten shots, attack it yourself, or copy a link so a friend can.

## How to play

1. **Click or tap the castle** where you want to hit it. The engine takes a free test shot, then moves so that its path meets that spot, or says why it can't. Click the ring to fire.
2. Fine-tune with **Distance** and **Sideways** if you like. A dotted path and a ring show where the shot goes.
3. Turn on the **stress view** to see what is carrying the weight. **Fire**.
4. Change the engine in the **workshop** whenever you like. Stay inside the budget.

Drag to look around, scroll or pinch to zoom. Keys: Space fire, T test, S slow motion, X stress view, C camera, P pause, M mute.

## How it works

- **Engines** are timber frames simulated 6,000 times a second. Every beam stretches, bends and breaks at the strength of oak, and the picture is drawn straight from those beams.
- **Castles** are made of separate stones. The game works out the force in every mortar joint of the standing walls. When a joint is overloaded it opens, its load moves to its neighbours, and the failure spreads from there. Nothing is scripted to fall.
- **Rubble** is handled by [Rapier](https://rapier.rs). A piece becomes a moving body only once no path of joints connects it to the ground.
- Everything runs on a fixed 1/60 s step, so the same shot gives the same collapse every time on the same machine.

Strengths are chosen for play, not taken from surveys: blows hit harder than life, because real sieges took weeks.

## Run it

```
npm install
npm run dev
npm test
```

`npm test` checks that shots repeat exactly, defenders do not change a collapse by a single stone, every castle stands untouched, test shots do no harm, the largest collapse stays within limits, pointing at a stone aims the engine at it (or gives a reason), and the "would hit" line agrees with the real shot (49 of 51 aims at the last run; the test asks for 95%). `node tools/solve.ts all 0.6 32` is the longer proof that castles can be won: it tries many designs with aim that is off by up to 0.6 m. The [latest results](docs/solver.md) show at least two different winning designs, and at least one plan worth three stars, for every castle. `node tools/play.mjs` plays the game with real clicks at desktop and phone sizes.

TypeScript, three.js, Rapier, Vite.

## Known limits

- Needs WebGL 2. Older phones may run slowly; Settings has lighter graphics.
- Progress is kept in your browser only.
- Difficulty was set by a solver, plus AI testers playing the first three castles without help. No person's play has been measured yet.
- Tested in Chrome on Windows, at desktop size and at phone size with simulated touch. Not yet tested on a real phone, or in Safari or Firefox.

## Credits

Designed and directed by Zach Shirley. Code, castles, shading and sound were made with Claude (Anthropic). All models and textures are generated in code and every sound is shaped noise; there are no downloaded assets. Third-party notices are in [THIRD-PARTY.md](THIRD-PARTY.md).

All rights reserved; source is public to read.
