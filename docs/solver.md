# Can every castle be won?

Measured on 2027-01-02 with `node tools/solve.ts all 0.6 32`; the seven castles changed last (The Round Keep, Behind the Curtain, Crag Castle, Keystone, The Mended Wall, The Hollow Keep, The Crown Fortress) were measured again in their final form. The solver samples up to 32 pairings of engine design and aim point per castle, repeats the same aim until the shots run out (with several banners it also tries plans that move on to the next tower), and throws every shot off by up to 0.6 m. It does not learn from a miss, so a thinking player should do better.

Four castles shoot back. There every pairing is played twice: once ignoring their catapult, once knocking it out first. Shots lost to their catapult are counted as used.

| Castle | Plans that won | Different designs that won | Fewest shots | Typical shots | Cheapest winner | Plans worth three stars |
|---|---|---|---|---|---|---|
| The Watchtower | 23 of 32 | 4 | 1 | 2 | 217 crowns | 4 |
| Palisade | 7 of 32 | 5 | 2 | 2 | 164 crowns | 2 |
| The Propped Granary | 10 of 32 | 4 | 2 | 3 | 136 crowns | 4 |
| The Round Keep | 31 of 64 | 6 | 1 | 5 | 217 crowns | 8 |
| Behind the Curtain | 13 of 32 | 5 | 3 | 5 | 217 crowns | 3 |
| Crag Castle | 23 of 32 | 6 | 1 | 4 | 217 crowns | 3 |
| Three Arches | 15 of 32 | 5 | 1 | 1 | 136 crowns | 3 |
| Spare the Chapel | 13 of 32 | 7 | 1 | 5 | 217 crowns | 6 |
| The Fen Village | 7 of 32 | 6 | 2 | 2 | 136 crowns | 2 |
| The Twins | 17 of 32 | 12 | 2 | 3 | 136 crowns | 7 |
| Keystone | 23 of 64 | 6 | 2 | 6 | 137 crowns | 4 |
| The Great Hall | 8 of 32 | 6 | 2 | 5 | 137 crowns | 4 |
| The Standing Stones | 7 of 32 | 4 | 2 | 3 | 217 crowns | 2 |
| The Foot of the Tower | 3 of 8 | 3 | 1 | 1 | 274 crowns | 2 |
| The Empty Purse | 7 of 14 | 3 | 1 | 2 | 137 crowns | 6 |
| The Mended Wall | 10 of 64 | 3 | 2 | 4 | 396 crowns | 9 |
| The Hollow Keep | 7 of 32 | 5 | 2 | 5 | 165 crowns | 3 |
| The Crown Fortress | 16 of 64 | 5 | 1 | 9 | 217 crowns | 7 |

## Is answering their catapult a real choice?

| Castle | Push on regardless | Knock it out first |
|---|---|---|
| The Round Keep | won 13 of 32, 4.3 shots on average, 0.6 of them lost | won 18 of 32, 6.8 shots, none lost |
| Keystone | won 12 of 32, 5.3 shots on average, 1.2 of them lost | won 11 of 32, 6.1 shots, none lost |
| The Mended Wall | won 5 of 32, 3.4 shots on average, 0.6 of them lost | won 5 of 32, 5.0 shots, none lost |
| The Crown Fortress | won 8 of 32, 6.9 shots on average, 2.5 of them lost | won 8 of 32, 9.5 shots, none lost |

Pushing on is quicker but loses shots; knocking it out is slower and loses none. Neither wins everywhere. Standing beyond its reach is a third answer at the Round Keep only, and needs a lighter stone or a dearer engine; the solver does not play that plan.
