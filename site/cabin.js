// cabin.js: what is inside the doors. Millimeters, same axes as driveline.js.
// The parking brake and the chassis switches come from VW Self-Study Program 302. Every size and position is an estimate.
import { badge } from './corners.js';
import { buildConsole, buildDash } from './dash.js';
import { buildFloor } from './floor.js';
import { AHEAD, buildSeats, LEATHER } from './seats.js';
import { walnut } from './wood.js';

const PI = Math.PI;

export function buildCabin(THREE, k) {
  const { part, add, extrude, round, pipe, mat, m, hang } = k;
  // black leather and dark walnut, as in the owner's truck
  const leather = mat(LEATHER, 0, 0.66),
    dark = mat(0x232527, 0, 0.85),
    heat = mat(0xb5533a, 0, 0.7),
    silver = mat(0xb9bcbd, 0.6, 0.35);
  const looks = {
    leather,
    dark,
    silver,
    lower: mat(0x303234, 0, 0.85),
    deep: mat(0x101112, 0, 0.6),
    wood: walnut(THREE, mat),
    woodTurned: walnut(THREE, mat, true),
    dial: mat(0x17191b, 0, 0.5),
    screen: mat(0x1d2a33, 0.1, 0.15),
    mark: mat(0xe6e8e8, 0, 0.6),
    red: mat(0xa8231c, 0, 0.5),
  };
  const rod = (r, len, seg = 32) => new THREE.CylinderGeometry(r, r, len, seg);
  buildSeats(THREE, k, looks);
  buildFloor(THREE, k);
  // thin wires in the cushion and the backrest
  const warmFront = hang(part('seat-heaters', 0, 760, 60), 'heaters');
  for (const s of [-1, 1]) {
    const x = s * 372,
      warm = new THREE.Group();
    warm.userData = { id: 'seat-heaters' };
    warm.position.z = AHEAD;
    (s > 0 ? hang(warmFront, 'driver-seat') : warmFront).add(warm);
    pipe(
      warm,
      heat,
      Array.from({ length: 17 }, (_, i) => [
        x + (Math.floor((i + 1) / 2) % 2 ? 130 : -130),
        408 + i * 1.6,
        60 + i * 20,
      ]),
      3.5,
      100,
      5,
    );
    pipe(
      warm,
      heat,
      Array.from({ length: 17 }, (_, i) => [
        x + (Math.floor((i + 1) / 2) % 2 ? 120 : -120),
        470 + i * 22,
        60 - i * 5.3,
      ]),
      3.5,
      100,
      5,
    );
  }
  // the outer two rear seats, wired like the front ones
  const warmRear = hang(part('seat-heaters-rear', 0, 760, -140), 'heaters');
  for (const x of [-342, 345]) {
    const zigzag = (place) =>
      pipe(
        warmRear,
        heat,
        Array.from({ length: 17 }, (_, i) => place(x + (Math.floor((i + 1) / 2) % 2 ? 130 : -130), i)),
        3.5,
        100,
        5,
      );
    zigzag((q, i) => [q, 425 + i * 0.9, -690 + i * 20]);
    zigzag((q, i) => [q, 500 + i * 20, -838 - i * 6.2]);
  }

  buildDash(THREE, k, looks);
  buildConsole(THREE, k, looks);

  const wheel = part('steering-wheel', 0, 220, -260);
  const held = new THREE.Group();
  held.userData = { id: 'steering-wheel' };
  held.position.set(372, 800, 690);
  held.rotation.x = 0.42;
  wheel.add(held);
  add(held, new THREE.TorusGeometry(186, 16, 24, 90), leather);
  // a wide pad with the badge in the middle, two spokes across and two below
  add(held, extrude(round(206, 142, 50), 46, 16, 8), dark, 0, -8, -22).rotation.x = 0;
  add(held, badge(THREE, 27, 4).rotateY(PI), silver, 0, 0, -46);
  for (const [a, w] of [
    [0, 56],
    [PI, 56],
    [-PI / 2 - 0.42, 30],
    [-PI / 2 + 0.42, 30],
  ]) {
    const spoke = add(held, new THREE.BoxGeometry(92, w, 16), dark, Math.cos(a) * 136, Math.sin(a) * 136, 4);
    spoke.rotation.z = a;
  }
  for (const q of [-1, 1]) add(held, extrude(round(34, 74, 9), 6, 2, 4), looks.deep, q * 122, 0, -8);
  add(held, rod(28, 300).rotateX(PI / 2), m.steel, 0, 0, 170);

  // a thin wire wound around the rim, under the leather
  const warmWheel = hang(part('steering-heater', 0, 220, -260), 'heaters');
  const wound = new THREE.Group();
  wound.userData = { id: 'steering-heater' };
  wound.position.copy(held.position);
  wound.rotation.copy(held.rotation);
  warmWheel.add(wound);
  const turns = 30;
  pipe(
    wound,
    heat,
    Array.from({ length: turns * 8 + 1 }, (_, i) => {
      const t = (i / (turns * 8)) * PI * 2,
        r = 186 + 17 * Math.cos(t * turns);
      return [Math.cos(t) * r, Math.sin(t) * r, 17 * Math.sin(t * turns)];
    }),
    1.8,
    480,
    5,
  );

  // the pedal at the far left, which pulls the cable to the rear drums
  const brake = part('parking-brake', 200, 120, 0);
  pipe(
    brake,
    m.steel,
    [
      [640, 470, 1150],
      [640, 380, 1130],
      [636, 290, 1070],
      [630, 230, 1010],
    ],
    12,
    40,
  );
  const pedal = add(brake, extrude(round(90, 60, 10), 14, 4), m.rubber, 628, 222, 996);
  pedal.rotation.x = -0.6;
  pipe(
    brake,
    m.black,
    [
      [640, 440, 1150],
      [600, 160, 900],
      [420, 30, 300],
      [300, 20, -400],
      [420, -20, -860],
      [700, -20, -960],
    ],
    5,
    90,
  );
}
