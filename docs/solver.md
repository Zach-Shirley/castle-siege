# Can every castle be won?

Measured on 2026-12-22 with `node tools/solve.ts all 0.6 28`. The solver samples up to 29 pairings of engine design and aim point per castle, repeats the same aim until the shots run out, and throws every shot off by up to 0.6 m. It does not learn from a miss, so a thinking player should do better.

| Castle | Plans that won | Different designs that won | Fewest shots | Typical shots | Cheapest winner | Plans worth three stars |
|---|---|---|---|---|---|---|
| The Watchtower | 24 of 24 | 4 | 1 | 2 | 217 crowns | 4 |
| Palisade | 17 of 28 | 7 | 1 | 1 | 164 crowns | 8 |
| The Leaning Granary | 18 of 29 | 4 | 1 | 2 | 136 crowns | 8 |
| Three Arches | 14 of 28 | 6 | 1 | 2 | 136 crowns | 3 |
| Behind the Curtain | 15 of 28 | 6 | 1 | 1 | 217 crowns | 8 |
| The Round Keep | 21 of 28 | 5 | 1 | 3 | 217 crowns | 14 |
| Crag Castle | 15 of 29 | 5 | 1 | 2 | 217 crowns | 9 |
| Spare the Chapel | 8 of 28 | 5 | 1 | 1 | 136 crowns | 8 |
| The Twins | 16 of 28 | 11 | 1 | 2 | 136 crowns | 9 |
| Keystone | 9 of 28 | 4 | 2 | 5 | 136 crowns | 4 |
| The Foot of the Tower | 3 of 8 | 2 | 1 | 1 | 274 crowns | 3 |
| The Fen Village | 5 of 28 | 5 | 2 | 3 | 164 crowns | 1 |
| The Great Hall | 8 of 28 | 3 | 2 | 3 | 396 crowns | 8 |
| The Mended Wall | 5 of 28 | 2 | 2 | 4 | 396 crowns | 4 |
| The Hollow Keep | 4 of 29 | 3 | 2 | 3 | 217 crowns | 4 |
| The Standing Stones | 6 of 28 | 3 | 1 | 3 | 396 crowns | 1 |
| The Empty Purse | 12 of 20 | 4 | 2 | 4 | 137 crowns | 10 |
| The Crown Fortress | 10 of 29 | 7 | 1 | 3 | 165 crowns | 8 |
