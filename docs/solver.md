# Can every castle be won?

Measured on 2026-12-22 with `node tools/solve.ts all 0.6 28`. The solver samples up to 29 pairings of engine design and aim point per castle, repeats the same aim until the shots run out, and throws every shot off by up to 0.6 m. It does not learn from a miss, so a thinking player should do better.

| Castle | Plans that won | Different designs that won | Fewest shots | Typical shots | Cheapest winner | Plans worth three stars |
|---|---|---|---|---|---|---|
| The Watchtower | 24 of 24 | 4 | 1 | 2 | 217 crowns | 4 |
| Palisade | 16 of 28 | 7 | 1 | 1 | 164 crowns | 8 |
| The Leaning Granary | 18 of 29 | 4 | 1 | 2 | 136 crowns | 10 |
| Three Arches | 20 of 28 | 5 | 1 | 3 | 165 crowns | 1 |
| Behind the Curtain | 16 of 28 | 6 | 1 | 2 | 217 crowns | 8 |
| The Round Keep | 22 of 28 | 5 | 1 | 4 | 217 crowns | 11 |
| Crag Castle | 15 of 29 | 5 | 1 | 2 | 217 crowns | 9 |
| Spare the Chapel | 12 of 28 | 5 | 1 | 2 | 136 crowns | 3 |
| The Twins | 14 of 21 | 6 | 1 | 2 | 217 crowns | 5 |
| Keystone | 11 of 28 | 4 | 2 | 3 | 217 crowns | 1 |
| The Foot of the Tower | 3 of 8 | 2 | 1 | 1 | 274 crowns | 3 |
| The Fen Village | 5 of 28 | 5 | 2 | 2 | 164 crowns | 1 |
| The Great Hall | 11 of 28 | 5 | 1 | 3 | 217 crowns | 10 |
| The Mended Wall | 9 of 28 | 4 | 5 | 7 | 217 crowns | 2 |
| The Hollow Keep | 5 of 29 | 4 | 1 | 2 | 217 crowns | 1 |
| The Standing Stones | 5 of 28 | 3 | 1 | 2 | 396 crowns | 2 |
| The Empty Purse | 11 of 20 | 4 | 1 | 2 | 137 crowns | 9 |
| The Crown Fortress | 9 of 24 | 6 | 1 | 2 | 165 crowns | 6 |
