// winch.js: the winch behind the front bumper and the plate that carries it. Millimeters, same axes as driveline.js.
// The winch is drawn to the sizes in its owner's manual: 590 x 169.5 x 253 mm, with a drum 64 mm across and 224 mm long.
// The mount is an estimate drawn from its seller's description, and so is where the two of them sit behind the bumper.
const PI = Math.PI;

export function buildWinch(THREE, k) {
  const { part, add, extrude, round, hole, flat, spin, pipe, hex, mat, m } = k;
  const satin = mat(0x1a1c1e, 0.35, 0.45),
    rope = mat(0x3f7fb5, 0, 0.85),
    bright = mat(0xc9cdd0, 0.85, 0.3),
    red = mat(0xa3261f, 0.1, 0.5),
    powder = mat(0x232527, 0.2, 0.6);
  const AT = [0, 206, 2612],
    DRUM = 88; // the height of the drum above the feet
  const winch = part('winch', 0, 0, 420),
    body = new THREE.Group();
  body.userData = { id: 'winch' };
  body.position.set(...AT);
  winch.add(body);
  winch.userData.body = body;
  const across = (geo) => geo.rotateY(PI / 2);
  // an upright block at each end of the drum, the gears on one side and the motor on the other
  for (const x of [-128, 128]) add(body, across(extrude(round(169.5, 172, 22), 32, 3)), satin, x, 86, 0);
  const lathe = (points) => across(spin(points, 48));
  add(
    body,
    lathe([
      [0, -295],
      [58, -295],
      [74, -282],
      [78, -262],
      [78, -142],
      [0, -142],
    ]),
    satin,
    0,
    DRUM,
    0,
  );
  add(
    body,
    lathe([
      [0, 142],
      [70, 142],
      [70, 270],
      [62, 288],
      [40, 295],
      [0, 295],
    ]),
    satin,
    0,
    DRUM,
    0,
  );
  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3;
    add(body, across(extrude(hex(8), 6, 0.6)), m.zinc, -290, DRUM + Math.cos(a) * 44, Math.sin(a) * 44);
  }
  add(body, new THREE.CylinderGeometry(15, 15, 22, 24), bright, -212, DRUM + 82, 0); // turns to let the rope run free
  add(body, extrude(round(40, 12, 5), 14, 2), red, -212, DRUM + 92, 0);
  add(body, new THREE.CylinderGeometry(32, 32, 224, 36).rotateZ(PI / 2), m.steel, 0, DRUM, 0);
  for (let i = 0; i < 23; i++)
    add(body, new THREE.TorusGeometry(56, 4.9, 8, 36).rotateY(PI / 2), rope, -105 + i * 9.55, DRUM, 0);
  for (const [y, z] of [
    [24, -66],
    [150, -66],
  ])
    add(body, new THREE.CylinderGeometry(9, 9, 236, 20).rotateZ(PI / 2), bright, 0, y, z);
  add(body, extrude(round(330, 70, 14), 118, 6), satin, 0, 218, -14);
  for (const x of [-100, 100]) add(body, extrude(round(26, 24, 4), 60, 2), satin, x, 178, -14);
  for (let i = 0; i < 4; i++) add(body, extrude(round(200, 4, 1.5), 120, 0.5), powder, 0, 200 + i * 12, -14);
  // the rope leaves from the bottom of the drum
  const [, base, z0] = AT,
    out = base + 46;
  pipe(
    winch,
    rope,
    [
      [20, base + DRUM - 58, z0 + 8],
      [10, out, z0 + 70],
      [0, out, z0 + 120],
      [0, out, z0 + 188],
    ],
    4.9,
    30,
  );
  const lead = round(306, 62, 28);
  lead.holes.push(round(160, 24, 11, new THREE.Path()));
  for (const x of [-127, 127]) hole(lead, x, 0, 6.4);
  add(winch, extrude(lead, 16, 5), bright, 0, out, 2734);
  const ropeBolts = part('winch-fairlead-bolts', 0, 0, 560);
  for (const x of [-127, 127]) {
    add(ropeBolts, extrude(hex(18), 9, 1), m.zinc, x, out, 2746);
    add(ropeBolts, new THREE.CylinderGeometry(6, 6, 40, 20).rotateX(PI / 2), m.zinc, x, out, 2724);
  }
  const hook = new THREE.Group();
  hook.userData = { id: 'winch' };
  hook.position.set(0, out - 30, z0 + 222);
  winch.add(hook);
  add(hook, new THREE.TorusGeometry(20, 6.5, 12, 36, PI * 1.45), red, 0, 0, 0).rotation.set(0, PI / 2, 0);
  add(hook, new THREE.CylinderGeometry(9, 9, 26, 20).rotateX(PI / 2), red, 0, 26, -8);
  for (const [x, material] of [
    [-40, red],
    [-20, m.black],
  ])
    pipe(
      winch,
      material,
      [
        [x, base + 214, z0 - 72],
        [x + 60, base + 236, z0 - 120],
        [x + 280, base + 230, z0 - 200],
        [x + 420, base + 160, z0 - 330],
      ],
      6,
      40,
    );

  const mount = part('winch-mount', 0, -120, 260),
    feet = part('winch-bolts', 0, -210, 260);
  const deck = round(650, 178, 12);
  for (const x of [-127, 127]) for (const z of [-57, 57]) hole(deck, x, z, 5.5);
  add(mount, flat(extrude(deck, 9.5, 1)), powder, 0, base - 6, z0);
  const front = round(650, 96, 12);
  front.holes.push(round(176, 36, 12, new THREE.Path(), 0, 6));
  add(mount, extrude(front, 9.5, 1), powder, 0, base + 38, z0 + 96);
  for (const side of [1, -1]) {
    const wing = round(300, 120, 14);
    for (const [z, y] of [
      [-120, 30],
      [-120, -30],
      [-80, 30],
      [-80, -30],
    ])
      hole(wing, -z, y, 6.5);
    add(mount, extrude(wing, 9.5, 1).rotateY(PI / 2), powder, side * 330, base + 40, z0 - 48);
    for (const [z, y] of [
      [-168, 70],
      [-168, 10],
      [-128, 70],
      [-128, 10],
    ])
      add(mount, across(extrude(hex(17), 10, 1)), m.zinc, side * 340, base + y, z0 + z);
  }
  for (const x of [-127, 127])
    for (const z of [-57, 57]) {
      add(feet, flat(extrude(hex(16), 8, 1)), m.zinc, x, base - 15, z0 + z);
      add(feet, new THREE.CylinderGeometry(5, 5, 30, 20), m.zinc, x, base + 4, z0 + z);
    }
}
