# What VW's 2006 specification book says

Source: Volkswagen of America, _2006 Touareg Quick Reference Specification Book_, August 2006. All 86 pages of the owner's copy were read as pictures on 2026-12-31. Page numbers are the ones printed in the book. The book is VW's copyright, so it is not in this repository.

The values in use are in `site/data/touareg-t1.json` under the source `vwbook`. The rear suspension notes are in `rear-suspension.json`.

## Where the book corrected the manual

| Fastener                               | The manual said              | The book says                             | Page |
| -------------------------------------- | ---------------------------- | ----------------------------------------- | ---- |
| Front air strut to lower control arm   | 78 ft-lbs (106 Nm), Eurowise | 150 Nm, then 90 degrees, new bolt and nut | 44   |
| Front upper control arm to strut mount | 50 Nm, then 180 degrees      | 50 Nm, then 90 degrees, new bolt and nut  | 44   |
| Front upper ball joint nut             | 63 ft-lbs (85 Nm), Eurowise  | 95 Nm, new nut                            | 44   |
| Transfer case motor, three bolts       | 27 Nm or 20 Nm               | 27 Nm                                     | 42   |
| Wheel bolts                            | No value                     | 160 Nm                                    | 43   |

## Read, but not in the manual yet

| Fastener or part                                       | The book says                                  | Page |
| ------------------------------------------------------ | ---------------------------------------------- | ---- |
| Transmission pan drain plug, pan bolts, strainer bolts | 28, 8 and 10 Nm                                | 42   |
| Transfer case oil plug, damper                         | 20 and 32 Nm                                   | 42   |
| Transmission carrier to body, console to carrier       | 50 Nm, then 90 degrees                         | 42   |
| Transmission to V8 engine                              | 80 Nm; M12 x 80 at 4 o'clock 65; M10 x 205 45  | 41   |
| Engine mount to its bracket, bracket to block          | 75 and 60 Nm                                   | 28   |
| V8 cylinder head bolts                                 | 35 Nm, 60 Nm, 90 degrees, 90 degrees, in order | 21   |
| V8 cylinder head covers                                | 10 Nm                                          | 21   |
| V8 upper oil pan to engine, lower pan to upper         | 22 and 10 Nm                                   | 24   |
| Coolant pump, thermostat housing (engine not stated)   | 14 and 10 Nm                                   | 25   |
| Exhaust manifold nuts, oxygen sensors                  | 25 and 50 Nm                                   | 27   |
| Battery hold-down M8, seat frame to body               | 23 and 45 Nm                                   | 28   |
| Front axle to final drive flange                       | M10: 50 Nm, then 90 degrees. M12: 90, then 90  | 44   |
| Rear axle to final drive flange                        | 50 Nm, then 90 degrees                         | 46   |
| Air supply unit to body, air lines to valve block      | 20 and 4 Nm                                    | 46   |
| Brake line to Brembo caliper                           | 14 Nm                                          | 49   |
| Front seat to floor, rear seat to floor                | 45 and 50 Nm                                   | 68   |
| Roof rail bolts                                        | 10 Nm                                          | 65   |
| Front bumper carrier, rear bumper carrier              | 65 and 150 Nm                                  | 66   |
| Wiper arm nuts, front and rear                         | 32 and 12 Nm                                   | 75   |
| Alignment, air suspension: front camber, caster        | -10' within 20', +8 degrees 35'                | 47   |
| Diagonals: front subframe, rear subframe               | 1068 and 1439 mm                               | 57   |

## Open questions

- Engine code. The book lists AXQ for the EU4 standard and BHX for the LEV standard with leak detection (page 18). A US truck may be a BHX. Check the sticker on the timing belt cover.
- One oil system table prints the engine mount bolts as 50 Nm plus half a turn and calls it 90 degrees (page 24). It contradicts itself, so do not use it.
- Front sway bar link: 110 Nm in one table and 100 Nm in another (page 43).
- Front rotors: the book lists 330 x 32 mm for the 17 inch Brembo brakes. VW's program 302 says 350 mm for the V8. Measure one.
- The rear control arm value does not say which arm (page 46).

## What the book does not cover

Bolt part numbers, most bolt sizes, O-ring sizes, vacuum hose routing, and the rear control arms at the subframe.
