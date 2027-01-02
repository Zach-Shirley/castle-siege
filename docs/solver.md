# Can every castle be won?

Measured on 2027-01-02 with `node tools/solve.ts all 0.6 32`. The solver samples up to 32 pairings of engine design and aim point per castle, repeats the same aim until the shots run out (with several banners it also tries plans that move on to the next tower), and throws every shot off by up to 0.6 m. It does not learn from a miss, so a thinking player should do better.

| Castle | Plans that won | Different designs that won | Fewest shots | Typical shots | Cheapest winner | Plans worth three stars |
|---|---|---|---|---|---|---|
| The Watchtower | 23 of 32 | 4 | 1 | 2 | 217 crowns | 4 |
| Palisade | 12 of 32 | 7 | 2 | 4 | 164 crowns | 3 |
| The Propped Granary | 8 of 32 | 4 | 2 | 3 | 136 crowns | 2 |
| The Round Keep | 28 of 32 | 5 | 1 | 4 | 217 crowns | 16 |
| Behind the Curtain | 22 of 32 | 5 | 1 | 1 | 217 crowns | 13 |
| Crag Castle | 18 of 32 | 5 | 1 | 2 | 217 crowns | 7 |
| Three Arches | 16 of 32 | 5 | 1 | 2 | 136 crowns | 4 |
| Spare the Chapel | 12 of 32 | 4 | 1 | 1 | 217 crowns | 11 |
| The Fen Village | 13 of 32 | 7 | 2 | 2 | 136 crowns | 5 |
| The Twins | 18 of 32 | 10 | 1 | 3 | 137 crowns | 6 |
| Keystone | 4 of 32 | 2 | 2 | 3 | 396 crowns | 3 |
| The Great Hall | 12 of 32 | 6 | 2 | 6 | 137 crowns | 5 |
| The Standing Stones | 8 of 32 | 4 | 1 | 3 | 217 crowns | 1 |
| The Foot of the Tower | 3 of 8 | 3 | 1 | 1 | 274 crowns | 2 |
| The Empty Purse | 6 of 14 | 3 | 1 | 2 | 137 crowns | 5 |
| The Mended Wall | 10 of 32 | 5 | 3 | 5 | 217 crowns | 8 |
| The Hollow Keep | 9 of 32 | 5 | 1 | 1 | 136 crowns | 8 |
| The Crown Fortress | 23 of 32 | 11 | 1 | 3 | 137 crowns | 18 |
