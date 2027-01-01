// The dashboard and the center console, drawn from photos. The sizes and positions are estimates.
import { buildCluster } from './cluster.js';
import { buildRadio } from './radio.js';
import { skin } from './skin.js';
import { buildCupBottle, buildGloveBox, DOOR, faceAt } from './stowage.js';

const PI = Math.PI;
const mix = (a, b, t) => a + (b - a) * t;
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n));

function tools(THREE, { add, extrude, round }, looks) {
  const named = (o, piece) => {
    o.userData.piece = piece;
    return o;
  };
  // a flat piece that faces the people in the cabin: z is the side you see
  const plate = (g, w, h, d, material, x, y, z, r = 6) => {
    const o = add(g, extrude(round(w, h, r), d, Math.min(2, d / 4), 4).rotateY(PI), material, x, y, z);
    return o;
  };
  // round things that face the people
  const knob = (g, r, d, material, x, y, z, seg = 36) =>
    add(g, new THREE.CylinderGeometry(r * 0.94, r, d, seg).rotateX(-PI / 2), material, x, y, z);
  const vent = (g, w, h, x, y, z, piece = 'vent') => {
    named(plate(g, w, h, 10, looks.deep, x, y, z, 8), piece);
    for (const v of steps(-0.36, 0.36, 4))
      add(g, new THREE.BoxGeometry(w - 14, 2.5, 8), looks.dark, x, y + v * h, z - 11);
    add(g, new THREE.BoxGeometry(5, h - 12, 7), looks.dark, x, y, z - 10);
    add(g, new THREE.BoxGeometry(22, 7, 9), looks.silver, x, y, z - 14);
  };
  return { named, plate, knob, vent };
}

export function buildDash(THREE, k, looks) {
  const { part, add, m } = k,
    { dark, lower, wood, silver, deep, screen, red, mark } = looks,
    dash = new THREE.Group(),
    { named, plate, knob, vent } = tools(THREE, k, looks);
  // everything here is drawn from the floor up and then raised to the height in the side photo
  const UP = 130;
  dash.userData = { id: 'dashboard' };
  dash.position.y = UP;
  part('dashboard', 0, 300, 420).add(dash);
  // the outline from the knees up to the windshield, as [z, y]; the ends sweep forward a little
  const sheet = (points, material, a = -745, b = 745, n = 30, out = 0) =>
    add(
      dash,
      skin(
        THREE,
        steps(a, b, n).map((x) => {
          // the sweep fades toward the windshield
          const sweep = 46 * Math.abs(x / 745) ** 5;
          return points.map(([z, y]) => [x, y, z + sweep * Math.min(1, Math.max(0, (1180 - z) / 200)) - out]);
        }),
      ),
      material,
    );
  // the knees, with an opening for the glove box
  const knees = [
    [1010, 372],
    [948, 392],
    [902, 440],
    [880, 505],
    [872, 566],
  ];
  sheet(knees, lower, -745, DOOR.left, 6);
  sheet(knees, lower, DOOR.right, 745, 20);
  sheet([...knees.slice(0, 2), [faceAt(DOOR.low), DOOR.low]], lower, DOOR.left, DOOR.right, 6);
  sheet([[faceAt(DOOR.high), DOOR.high], knees[4]], lower, DOOR.left, DOOR.right, 6);
  sheet(
    [
      [872, 566],
      [866, 572],
      [866, 640],
      [872, 646],
    ],
    silver,
  );
  sheet(
    [
      [872, 646],
      [872, 690],
      [882, 724],
      [906, 750],
      [950, 760],
      [1060, 752],
      [1180, 704],
      [1270, 655],
    ],
    dark,
  );
  // the back, which shows through the windshield and an open hood
  sheet(
    [
      [1270, 655],
      [1010, 372],
    ],
    dark,
  );
  for (const s of [-1, 1]) {
    // the closed ends, which an open door shows
    const end = [
      [1270, 655],
      [1180, 704],
      [1060, 752],
      [950, 760],
      [906, 750],
      [872, 690],
      [866, 606],
      [880, 505],
      [948, 392],
      [1010, 372],
    ];
    add(
      dash,
      skin(
        THREE,
        end.map(([z, y]) => [
          [s * 745, y, z + 46 * Math.min(1, Math.max(0, (1180 - z) / 200))],
          [s * 745, 560, 1100],
        ]),
      ),
      dark,
    );
  }
  // wood set into the silver strip: a long piece for the passenger and a short one for the driver
  for (const [a, b] of [
    [-620, -160],
    [540, 636],
  ])
    named(
      sheet(
        [
          [865, 580],
          [861, 586],
          [861, 626],
          [865, 632],
        ],
        wood,
        a,
        b,
        12,
        1,
      ),
      'wood',
    );
  for (const s of [-1, 1]) vent(dash, 104, 66, s * 672, 690, 894);
  buildGloveBox(THREE, k, looks, UP);
  // the light switch
  knob(dash, 32, 20, m.black, 655, 500, 892);
  knob(dash, 20, 30, dark, 655, 500, 888);

  // the hood over the gauges
  const arch = (r, up) =>
    steps(0, PI, 24).map((a) => [
      372 - Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.7 * r,
      640 + Math.sin(a) ** 0.62 * up,
    ]);
  const [rim, top] = [arch(196, 158), arch(180, 138)];
  add(
    dash,
    skin(THREE, [
      rim.map(([x, y]) => [x, y - 6, 1010]),
      rim.map(([x, y]) => [x, y, 900]),
      rim.map(([x, y]) => [x, y, 812]),
      top.map(([x, y]) => [x, y + 8, 802]),
      top.map(([x, y]) => [x, y, 814]),
      top.map(([x, y]) => [x, y - 4, 870]),
    ]),
    dark,
  );
  buildCluster(THREE, k, looks, [372, 700 + UP, 868]);

  // the middle: vents, the radio, a row of switches and the climate controls, between two silver sides
  const stack = new THREE.Group();
  stack.userData = { id: 'dashboard' };
  stack.position.set(0, 560, 838);
  stack.rotation.x = -0.16;
  dash.add(stack);
  plate(stack, 262, 376, 40, silver, 0, -2, 20, 30);
  plate(stack, 240, 362, 10, dark, 0, -2, -19, 24);
  for (const s of [-1, 1]) vent(stack, 104, 56, s * 56, 146, -28);
  // the radio and the climate controls each come out on their own, toward the seats
  const own = (id) => {
    const g = new THREE.Group();
    g.userData = { id };
    g.position.copy(stack.position);
    g.position.y += UP;
    g.rotation.copy(stack.rotation);
    part(id, 0, 340, 180).add(g);
    return g;
  };
  buildRadio(THREE, k, looks, { named, plate, knob }, own);
  for (const x of steps(-88, 88, 5)) plate(stack, 30, 18, 5, Math.abs(x) < 20 ? red : deep, x, -32, -28, 4);
  const climate = own('climate-front');
  plate(climate, 212, 98, 6, deep, 0, -98, -28, 10);
  plate(climate, 92, 24, 3, screen, 0, -70, -33, 3);
  // REST, the button that keeps the heater running after the engine is off. Its place in the row is an estimate
  named(plate(climate, 30, 15, 5, dark, 0, -126, -33, 4), 'rest button');
  const word = new THREE.Group();
  word.userData = { id: 'climate-front' };
  word.position.set(0, -126, -38.6);
  word.rotation.y = PI;
  climate.add(word);
  for (const [x, strokes] of Object.entries({
    '-9': [
      [-2, 0, 0.9, 6],
      [0, 2.6, 4, 0.9],
      [0, 0, 4, 0.9],
      [2, 1.3, 0.9, 2.6],
      [1, -1.6, 0.9, 3],
    ],
    '-3': [
      [-2, 0, 0.9, 6],
      [0, 2.6, 4, 0.9],
      [-0.4, 0, 3, 0.9],
      [0, -2.6, 4, 0.9],
    ],
    3: [
      [0, 2.6, 4, 0.9],
      [-1.8, 1.3, 0.9, 2.6],
      [0, 0, 4, 0.9],
      [1.8, -1.3, 0.9, 2.6],
      [0, -2.6, 4, 0.9],
    ],
    9: [
      [0, 2.6, 4.6, 0.9],
      [0, 0, 0.9, 6],
    ],
  }))
    for (const [dx, y, w, h] of strokes) add(word, new THREE.BoxGeometry(w, h, 0.4), mark, +x + dx, y, 0);
  for (const s of [-1, 1]) {
    for (const x of [22, 52]) for (const y of [-100, -124]) plate(climate, 26, 16, 5, dark, s * x, y, -33, 4);
    knob(climate, 31, 14, silver, s * 92, -128, -38);
    named(knob(climate, 24, 24, m.black, s * 92, -128, -44), 'climate knob');
  }
}

export function buildConsole(THREE, k, looks) {
  const { part, add, m } = k,
    { dark, lower, leather, wood, woodTurned, silver, deep, screen, mark } = looks,
    c = new THREE.Group(),
    { named, plate, knob, vent } = tools(THREE, k, looks);
  // raised to the height in the side photo, with its sides reaching down to the carpet
  const UP = 110;
  c.userData = { id: 'console' };
  c.position.y = UP;
  part('console', 0, 360, 0).add(c);
  // the body, from the dash back to the rear seat: [z, half width, height]
  const along = [
    [872, 118, 396],
    [800, 122, 399],
    [700, 126, 408],
    [520, 126, 402],
    [330, 124, 402],
    [120, 122, 418],
    [-60, 118, 430],
    [-104, 112, 424],
  ];
  add(
    c,
    skin(
      THREE,
      along.map(([z, w, y]) => [
        [-w + 8, 15, z],
        [-w, 250, z],
        [-w, y - 16, z],
        [-w + 5, y - 5, z],
        [-w + 16, y, z],
        [w - 16, y, z],
        [w - 5, y - 5, z],
        [w, y - 16, z],
        [w, 250, z],
        [w - 8, 15, z],
      ]),
    ),
    lower,
  );
  // things that lie on top: w across, d front to back
  const lie = (w, d, h, material, x, y, z, r = 8) =>
    add(c, k.flat(k.extrude(k.round(w, d, r), h, Math.min(2, h / 4), 4)), material, x, y, z);
  const turned = (r, h, material, x, y, z, seg = 36) =>
    add(c, new THREE.CylinderGeometry(r * 0.94, r, h, seg), material, x, y, z);
  named(lie(226, 424, 8, woodTurned, 0, 406, 524, 26), 'wood');
  lie(150, 166, 8, silver, 0, 412, 640, 16);
  lie(104, 128, 6, deep, 0, 417, 640, 10);
  for (const z of steps(600, 680, 4)) add(c, new THREE.BoxGeometry(9, 2, 9), mark, 40, 421, z);
  // the shifter leans back a little, with a handle across the top
  const shift = new THREE.Group();
  shift.userData = { id: 'console' };
  shift.position.set(-6, 416, 646);
  shift.rotation.x = -0.16;
  c.add(shift);
  add(shift, new THREE.CylinderGeometry(9, 12, 104, 20), silver, 0, 52, 0);
  named(add(shift, new THREE.SphereGeometry(1, 28, 18), leather, 0, 118, -10), 'shifter').scale.set(27, 25, 46);
  add(shift, new THREE.BoxGeometry(56, 24, 62), leather, 0, 16, 0);
  // range selector and suspension knobs, with the lock buttons between them
  lie(206, 88, 8, silver, 0, 412, 500, 30);
  for (const s of [-1, 1]) {
    turned(34, 14, silver, s * 62, 421, 500);
    named(turned(26, 30, m.black, s * 62, 430, 500), 'knob');
    add(c, new THREE.BoxGeometry(4, 2, 18), mark, s * 62, 446, 508);
  }
  for (const z of [476, 500, 524]) lie(28, 17, 6, deep, 0, 418, z, 4);
  // the cup holders
  lie(214, 114, 8, silver, 0, 411, 384, 20);
  lie(208, 106, 4, deep, 0, 416, 384, 18);
  for (const s of [-1, 1])
    named(add(c, new THREE.TorusGeometry(48, 2.5, 8, 36).rotateX(PI / 2), dark, s * 51, 419, 384), 'cup holder');
  buildCupBottle(THREE, k, [-51, 419 + UP, 384]);
  // the armrest, a padded lid with a rounded front
  named(add(c, k.extrude(k.round(232, 92, 26), 372, 20, 6), leather, 0, 462, 126), 'armrest');

  // the back of it faces the rear seat and leans: y runs up the face
  const face = new THREE.Group();
  face.userData = { id: 'console' };
  face.position.set(0, 322, -106);
  face.rotation.x = 0.16;
  c.add(face);
  plate(face, 222, 236, 14, lower, 0, 0, 6, 16);
  named(plate(face, 204, 220, 5, wood, 0, 0, -6, 20), 'wood');
  plate(face, 176, 198, 5, deep, 0, -2, -9, 10);
  for (const s of [-1, 1]) {
    vent(face, 82, 50, s * 43, 66, -12, 'rear vent');
    plate(face, 78, 15, 5, dark, s * 43, 30, -12, 3);
    knob(face, 7, 6, silver, s * 43, 30, -18, 16);
  }

  // four-zone climate: each side of the back seat sets its own temperature, and has its own seat heater button
  const climate = part('rear-climate', 0, 360, -160),
    panel = new THREE.Group();
  panel.userData = { id: 'rear-climate' };
  panel.position.copy(face.position);
  panel.position.y += UP;
  panel.rotation.copy(face.rotation);
  climate.add(panel);
  plate(panel, 172, 104, 5, dark, 0, -36, -13, 8);
  for (const s of [-1, 1]) {
    plate(panel, 50, 20, 3, screen, s * 56, 2, -17, 3);
    knob(panel, 20, 9, silver, s * 60, -34, -20, 32);
    named(knob(panel, 15, 18, m.black, s * 60, -34, -25, 32), 'temperature knob');
    for (const y of [2, -18, -38]) plate(panel, 19, 15, 5, deep, s * 13, y, -17, 3);
    named(plate(panel, 26, 17, 6, deep, s * 64, -74, -17, 3), 'seat heater button');
    add(panel, new THREE.BoxGeometry(8, 2, 1), looks.red, s * 64, -69, -23.5);
  }
  plate(panel, 84, 22, 4, deep, 0, -74, -17, 3);
}
