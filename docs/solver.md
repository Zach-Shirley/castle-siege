# Can every castle be won?

Measured on 2026-12-22 with `node tools/solve.ts all 0.6 28`. The solver samples up to 28 pairings of engine design and aim point per castle, repeats the same aim until the shots run out, and throws every shot off by up to 0.6 m in each direction. It does not learn from a miss, so a thinking player should do better.

| Castle | Plans that won | Different designs that won | Fewest shots | Typical shots | Cheapest winner |
|---|---|---|---|---|---|
| The Watchtower | 24 of 24 | 4 | 1 | 2 | 217 crowns |
| Palisade | 16 of 28 | 7 | 1 | 1 | 164 crowns |
| The Leaning Granary | 18 of 29 | 4 | 1 | 1 | 136 crowns |
| Three Arches | 20 of 28 | 5 | 1 | 3 | 165 crowns |
| Behind the Curtain | 14 of 28 | 5 | 1 | 1 | 217 crowns |
| The Round Keep | 19 of 28 | 5 | 1 | 2 | 217 crowns |
| Crag Castle | 17 of 29 | 5 | 1 | 2 | 217 crowns |
| Spare the Chapel | 12 of 28 | 4 | 1 | 2 | 217 crowns |
| The Twins | 17 of 28 | 10 | 1 | 1 | 136 crowns |
| Keystone | 10 of 28 | 4 | 2 | 2 | 217 crowns |
| Under the Arrow Slits | 3 of 8 | 2 | 1 | 1 | 274 crowns |
| The Fen Village | 7 of 28 | 7 | 1 | 2 | 137 crowns |
| The Great Hall | 4 of 28 | 3 | 2 | 4 | 217 crowns |
| The Mended Wall | 5 of 28 | 4 | 4 | 6 | 217 crowns |
| The Hollow Keep | 5 of 29 | 4 | 1 | 3 | 217 crowns |
| The Standing Stones | 5 of 28 | 3 | 1 | 2 | 396 crowns |
| The Empty Purse | 6 of 20 | 4 | 1 | 1 | 137 crowns |
| The Crown Fortress | 7 of 29 | 6 | 1 | 2 | 217 crowns |
