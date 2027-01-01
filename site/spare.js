// spare.js: the spare tire well under the cargo floor, the folded spare tire and the tools. Millimeters, same axes as driveline.js.
// Drawn from photos of the well with the floor lifted, and not measured. The rear air tank that lies beside the tire is in rear.js.
const PI = Math.PI;

export function buildSpare(THREE, k) {
  const { part, add, extrude, poly, hole, flat, pipe, hex, mat, m } = k;
  const TUB = { x: -20, z: -1540, r: 318 },
    RIM = 252,
    TRAYS = [
      { x: 440, w: 184, long: 390, low: 98 }, // the air tank
      { x: -440, w: 184, long: 390, low: 150 }, // the tools
    ];
  const black = mat(0x141516, 0, 0.75),
    painted = mat(0x1d1f21, 0.2, 0.45),
    label = mat(0xf0c419, 0, 0.6),
    foam = mat(0x2a2c2e, 0, 0.95);
  const turned = (points, seg = 72) =>
    new THREE.LatheGeometry(
      points.map(([r, y]) => new THREE.Vector2(r, y)),
      seg,
    );

  const well = part('spare-well', 0, -260, 0),
    back = Array.from({ length: 25 }, (_, i) => 565 - (i * 1130) / 24).map((x) => [
      x,
      -1966 - TUB.z + 78 * (Math.abs(x) / 565) ** 2.4, // it follows the liftgate
    ]),
    rim = poly([[-565, 355], [565, 355], ...back]);
  hole(rim, TUB.x, 0, TUB.r);
  for (const { x, w, long } of TRAYS) {
    const slot = new THREE.Path();
    slot.moveTo(x - w / 2, -long / 2);
    slot.lineTo(x - w / 2, long / 2);
    slot.lineTo(x + w / 2, long / 2);
    slot.lineTo(x + w / 2, -long / 2);
    rim.holes.push(slot);
  }
  add(well, flat(extrude(rim, 4, 1)), m.zinc, 0, RIM, TUB.z);
  add(
    well,
    turned([
      [0, 150],
      [280, 150],
      [306, 162],
      [TUB.r, RIM],
      [TUB.r - 4, RIM],
      [302, 166],
      [278, 154],
      [0, 154],
    ]),
    m.zinc,
    TUB.x,
    0,
    TUB.z,
  );
  for (const { x, w, long, low } of TRAYS) {
    const sheet = (wide, tall, deep, dx, y, dz) =>
      add(well, new THREE.BoxGeometry(wide, tall, deep), m.zinc, x + dx, y, TUB.z + dz);
    sheet(w, 4, long, 0, low, 0);
    for (const s of [-1, 1]) {
      sheet(4, RIM - low, long, (s * w) / 2, (low + RIM) / 2, 0);
      sheet(w, RIM - low, 4, 0, (low + RIM) / 2, (s * long) / 2);
    }
  }

  // the tire is folded flat against its wheel until it is filled with air
  const spare = part('spare-tire', 0, 330, 0),
    at = [TUB.x, 0, TUB.z];
  add(
    spare,
    turned([
      [240, 168],
      [286, 166],
      [300, 180],
      [302, 214],
      [292, 236],
      [268, 246],
      [246, 240],
      [240, 226],
    ]),
    black,
    ...at,
  );
  add(
    spare,
    turned([
      [0, 196],
      [70, 196],
      [84, 214],
      [150, 222],
      [196, 208],
      [224, 204],
      [240, 226],
      [246, 240],
      [240, 242],
      [230, 226],
      [218, 212],
      [196, 214],
      [150, 228],
      [80, 220],
      [66, 202],
      [0, 202],
    ]),
    painted,
    ...at,
  );
  const around = (r, a) => [TUB.x + r * Math.sin(a), TUB.z - r * Math.cos(a)];
  for (let i = 0; i < 14; i++) {
    const [x, z] = around(207, (i / 14) * PI * 2 + 0.22);
    add(spare, new THREE.CylinderGeometry(14, 14, 3, 24), black, x, 212, z);
  }
  for (let i = 0; i < 5; i++) {
    const [x, z] = around(52, (i / 5) * PI * 2);
    add(spare, new THREE.CylinderGeometry(8, 8, 3, 20), black, x, 203, z);
  }
  // the yellow labels that give the speed limit
  for (let i = 0; i < 4; i++) {
    const arc = new THREE.RingGeometry(118, 148, 40, 1, (i * PI) / 2 + 0.3, 0.95).rotateX(-PI / 2);
    add(spare, arc, label, TUB.x, 229.5, TUB.z);
  }
  // the star knob in the middle, and the knob that holds the wheel down
  add(spare, new THREE.CylinderGeometry(34, 38, 26, 8), black, TUB.x, 214, TUB.z);
  const [kx, kz] = around(196, 0);
  add(spare, new THREE.CylinderGeometry(30, 30, 16, 40), foam, kx, 222, kz);
  add(spare, new THREE.CylinderGeometry(9, 9, 6, 6), m.steel, kx, 233, kz);

  const tools = part('spare-tools', -240, 200, 0),
    X = TRAYS[1].x,
    TOP = 234;
  add(tools, new THREE.BoxGeometry(170, 70, 376), foam, X, TOP - 35, TUB.z);
  const rod = (points, r) =>
    pipe(
      tools,
      m.steel,
      points.map(([x, z]) => [X + x, TOP + r, TUB.z + z]),
      r,
      40,
    );
  // the wheel wrench with its bend, the screwdriver, a bar, and the tow eye
  rod(
    [
      [8, 110],
      [8, 0],
      [8, -110],
      [22, -146],
      [66, -152],
    ],
    7,
  );
  rod(
    [
      [44, 60],
      [44, -90],
    ],
    4,
  );
  rod(
    [
      [-28, 40],
      [-28, -100],
    ],
    5,
  );
  const eye = add(tools, new THREE.TorusGeometry(20, 6, 14, 40), m.steel, X - 24, TOP + 7, TUB.z + 146);
  eye.rotation.x = PI / 2;
  rod(
    [
      [-24, 124],
      [-24, 78],
    ],
    6,
  );
  // the open-end wrench
  rod(
    [
      [-60, 40],
      [-60, -70],
    ],
    4,
  );
  for (const z of [48, -78]) add(tools, flat(extrude(hex(11), 7, 1)), m.steel, X - 60, TOP + 5, TUB.z + z);
}
