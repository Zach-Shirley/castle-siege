# Can every castle be won?

Measured on 2026-12-22 with `node tools/solve.ts all 0.6 28`. The solver samples up to 29 pairings of engine design and aim point per castle, repeats the same aim until the shots run out, and throws every shot off by up to 0.6 m. It does not learn from a miss, so a thinking player should do better.

| Castle | Plans that won | Different designs that won | Fewest shots | Typical shots | Cheapest winner | Plans worth three stars |
|---|---|---|---|---|---|---|
| The Watchtower* | 23 of 32 | 4 | 1 | 2 | 217 crowns | 4 |
| Palisade | 13 of 28 | 7 | 1 | 1 | 164 crowns | 4 |
| The Propped Granary | 17 of 29 | 4 | 1 | 1 | 136 crowns | 11 |
| The Round Keep | 23 of 28 | 5 | 1 | 3 | 217 crowns | 12 |
| Behind the Curtain | 21 of 29 | 7 | 1 | 2 | 217 crowns | 14 |
| Crag Castle | 15 of 28 | 5 | 1 | 2 | 217 crowns | 7 |
| Three Arches | 17 of 29 | 5 | 1 | 2 | 136 crowns | 4 |
| Spare the Chapel | 10 of 29 | 4 | 1 | 4 | 217 crowns | 7 |
| The Fen Village | 11 of 29 | 7 | 2 | 3 | 137 crowns | 3 |
| The Twins | 12 of 28 | 9 | 1 | 3 | 136 crowns | 6 |
| Keystone | 6 of 29 | 4 | 2 | 3 | 165 crowns | 5 |
| The Great Hall | 8 of 28 | 3 | 1 | 3 | 396 crowns | 7 |
| The Standing Stones | 5 of 28 | 3 | 1 | 2 | 396 crowns | 2 |
| The Foot of the Tower | 3 of 8 | 3 | 1 | 1 | 274 crowns | 2 |
| The Empty Purse | 6 of 14 | 3 | 1 | 2 | 137 crowns | 6 |
| The Mended Wall | 11 of 28 | 5 | 2 | 6 | 217 crowns | 6 |
| The Hollow Keep | 12 of 28 | 7 | 1 | 2 | 136 crowns | 11 |
| The Crown Fortress | 19 of 28 | 10 | 1 | 3 | 136 crowns | 14 |

\* Measured again on 2026-12-24 with `node tools/solve.ts watch 0.6 32`, after its goal changed from the banner to half of the tower's stones losing half their height, toppling or shattering.
