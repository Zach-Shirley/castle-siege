# Castle Siege: status

Updated 2 January 2027. Branch `shoot-back`, not pushed. The live game is `main` at `eaccc58`.

## Open it
`npm run dev`, then http://localhost:5341/ and castle 4, The Round Keep. Live version: https://zach-shirley.github.io/castle-siege/

## New in this round
- **Four castles shoot back**: The Round Keep (it teaches it), Keystone, The Mended Wall and The Crown Fortress (two catapults). The catapult loads during one of your shots and answers the next. A hit smashes your engine and costs one shot.
- Three answers, each with a price: hit it twice (the first hit also makes it lose a turn), stand beyond its reach (lighter stones or a dearer engine), or win first. It is announced when it loads, a line under the aim says what the next shot risks, and it never takes your last shot. Off in the sandbox.
- **Sturdier castles**: Behind the Curtain, Spare the Chapel and The Hollow Keep typically fell to 1 shot and now take about 5. Crag Castle and The Crown Fortress were strengthened too.
- **A clipped flag no longer wins.** One stone could knock the flag off a standing tower and count as a win. Fixed on The Round Keep, Crag Castle, The Hollow Keep, and checked on Behind the Curtain and The Crown Fortress.
- Changed castles keep the old stars and say "Rebuilt since". Once the new castle is won with as many stars, its own best shots and cost replace the old ones. The two are never mixed.
- The flag and the foot of the castle are no longer hidden by panels on desktop. Defenders no longer stand just outside a round wall.

## Tested
- `npm test`: all 150 checks pass, including the new rules, old saves, and that their catapults never change how a castle falls.
- The solver wins all 18 castles with imperfect aim: `docs/solver.md`.
- Two fresh AI players on castle 4, from pictures only. The first found the catapult too easy to remove, so it was redesigned. The second won by standing back (3 shots, 3 stars), then by knocking it out (6 shots, 2 stars), and would keep it. The reach was then raised from 150 to 175 m and the loading warning added; nobody has played that last version.
- `SLOW=5 node tools/play.mjs` (real clicks at desktop, phone and sideways): 47 of 50. The three misses are frame rate (2 to 9 a second) on a PC at 100%.
- Two catapults add under 1 ms a frame while firing and almost nothing otherwise (simulation only, not drawing).

## Not tested
- Smoothness: the PC stayed at 100%, so frame rate was not measured.
- A real phone, Safari, Firefox. Nobody has listened to the new sounds (their catapult being cocked, your engine breaking).

## Weak spots
- One stone at the flag can still win The Standing Stones, The Foot of the Tower and The Empty Purse. Three Arches often falls to one good shot.
- Neither fresh player was ever hit, so the smashed engine has only been seen in my own test pictures.
