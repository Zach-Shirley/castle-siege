# Castle Siege: status

Updated 2 January 2027. Branch `next-round`, not pushed. The live game is still the older `main`.

## Open it
`npm run dev`, then http://localhost:5341/. Live (older) version: https://zach-shirley.github.io/castle-siege/

## New in this round
- **Defenders** on all 18 castles and on castles players build. They fall with the walls, jump from fire and surrender at the end. The result shows how many were beaten and the longest throw, and the castle list keeps the best count.
- **The fall is the show:** panels clear away while a shot flies, the view leans in on the falling stones, and the win screen circles the ruin.
- Click the ring to fire. Leaving or restarting a siege asks first. Clicks just beside open timber still count.
- Changing ammunition no longer swings the view away from the castle. Castles open on the castle, with the banner in sight.
- Palisade now has two towers and the Granary has more legs, because a newcomer won both with the first shot.
- Fewer numbers, and the buttons at the top have names on desktop.

## Tested
- `npm test`: all 88 checks pass. Collapses are identical with and without defenders (Watchtower, Palisade, Twins).
- All 18 castles won by the solver with imperfect aim: `docs/solver.md`.
- `tools/play.mjs` (real clicks at desktop, phone and sideways): 46 of 50. Three misses were frame rate, one was the desktop pause check; pause was then checked on its own with a pretend clock and works. A later re-run timed out because the PC was at 100%. Damaged and older saves load.
- Screens looked at in headless Chrome: desktop, 390x844, 360x640, 844x390, 1024x600.

## Not tested
- A real phone, Safari, Firefox. Nobody has listened to the new sounds (armour clank, thud).
- Smoothness: the PC was fully busy, so frame rates measured low (5 to 22 a second) with or without defenders. They cost about 1 ms a frame.
- A second newcomer on the changed castles 2 and 3.

## Weak spots
- Later castles can still fall to one good shot (Behind the Curtain, Spare the Chapel, The Hollow Keep). Only castles 2 and 3 were made harder.
- Defenders never fight back. They are there to fall.

## Question for Zach
Should defenders shoot back, for example by damaging your engine if you stand too close?
