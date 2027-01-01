// timing.js: the toothed belt at the front of the engine, what it turns, what keeps it tight and what covers it. Millimeters,
// on the engine's own line, seen from the front: +x is the driver's side and y is up from the crankshaft.
// Which pieces there are and how they are arranged follows the parts catalog drawings for engine AXQ. The sizes and positions
// were judged by eye from those drawings, so they are estimates. The number of teeth is an estimate too; the 2 to 1 ratio is not.
const PI = Math.PI;
const CAM = { x: 270.1, y: 219.2, r: 64 },
  TEETH = 20;

// in the order the belt reaches them. inside: the pulley is inside the loop. Otherwise the smooth back of the belt runs over it.
export const PULLEYS = [
  { name: 'crankshaft', x: 0, y: 0, r: 32, inside: true },
  { name: 'flanged roller', x: 54, y: 72, r: 35, inside: false },
  { name: 'driver side camshaft', x: CAM.x, y: CAM.y, r: CAM.r, inside: true },
  { name: 'water pump', x: 20, y: 162, r: 42, inside: false },
  { name: 'small roller', x: -152, y: 248, r: 27, inside: false },
  { name: 'passenger side camshaft', x: -CAM.x, y: CAM.y, r: CAM.r, inside: true },
  { name: 'tensioner roller', x: -58, y: 88, r: 35, inside: false },
];
const THICK = 5;

export function buildTiming(THREE, k, { inLine, ribbon, rod, wheel, profile, FACE, belt, cover }) {
  const { add, S, extrude, hole, hex, m } = k;
  const at = (name) => PULLEYS.find((p) => p.name === name);
  const named = (mesh, piece) => {
    mesh.userData.piece = piece;
    return mesh;
  };
  const bolt = (g, size, x, y, z) => add(g, extrude(hex(size), 7, 0), m.zinc, x, y, z);

  add(inLine('timing-belt', 0, 0, 260), ribbon(PULLEYS, THICK, 28), belt, 0, 0, FACE);

  // the sprockets: square teeth, and open spokes on the two camshafts
  const sprockets = inLine('timing-sprockets', 0, 0, 180);
  const toothed = (r, teeth) => {
    const s = S(),
      pitch = (PI * 2) / teeth;
    for (let i = 0; i < teeth; i++)
      for (const [turn, out] of [
        [-0.3, -3.5],
        [-0.22, 0],
        [0.22, 0],
        [0.3, -3.5],
      ]) {
        const a = (i + turn) * pitch;
        s[i || turn !== -0.3 ? 'lineTo' : 'moveTo'](Math.cos(a) * (r + out), Math.sin(a) * (r + out));
      }
    s.closePath();
    return s;
  };
  const crank = at('crankshaft'),
    small = toothed(crank.r, TEETH);
  for (let i = 0; i < 6; i++) hole(small, Math.cos((i * PI) / 3) * 20, Math.sin((i * PI) / 3) * 20, 3);
  named(add(sprockets, extrude(small, 32, 0, 6), m.steel, 0, 0, FACE), 'crankshaft sprocket').userData.teeth = TEETH;
  for (const side of [1, -1]) {
    const s = toothed(CAM.r, TEETH * 2);
    for (let i = 0; i < 5; i++) {
      const a = (i * PI * 2) / 5,
        gap = S();
      gap.absarc(0, 0, 50, a + 0.16, a + 1.1, false);
      gap.absarc(0, 0, 24, a + 0.96, a + 0.3, true);
      gap.closePath();
      s.holes.push(gap);
    }
    const g = add(sprockets, extrude(s, 30, 0, 8), m.steel, side * CAM.x, CAM.y, FACE);
    named(g, 'camshaft sprocket').userData.teeth = TEETH * 2;
    // the oval washer and the bolt that hold it
    const plate = S();
    plate.absellipse(0, 0, 26, 13, 0, PI * 2);
    add(sprockets, extrude(plate, 4, 0, 10), m.zinc, side * CAM.x, CAM.y, FACE + 17);
    bolt(sprockets, 16, side * CAM.x, CAM.y, FACE + 22);
  }

  // three rollers, none of them alike
  const tight = inLine('timing-tensioner', 0, 0, 220);
  const roller = (name, wide, lip) => {
    const { x, y, r } = at(name),
      real = r - THICK;
    named(add(tight, wheel(real, wide, 9, 14), m.zinc, x, y, FACE), name);
    for (const dz of lip ? [-1, 1] : []) add(tight, wheel(real + 5, 2.5, 9, 14), m.steel, x, y, FACE + (dz * wide) / 2);
    add(tight, wheel(real * 0.62, wide + 1, 6, 12), m.black, x, y, FACE); // the bearing's seal
    bolt(tight, 13, x, y, FACE + wide / 2 + 3);
  };
  roller('flanged roller', 30, true);
  roller('small roller', 34, false);
  roller('tensioner roller', 30, false);
  // the lever turns on a bolt below its roller, and the damper pushes up on its outer end
  const t = at('tensioner roller'),
    lever = profile([
      [t.x - 14, t.y + 14],
      [t.x + 14, t.y + 10],
      [-26, 46],
      [-34, 30],
      [-50, 34],
      [-94, 52],
      [-92, 66],
    ]);
  add(tight, extrude(lever, 8, 0), m.cast, 0, 0, FACE - 19);
  bolt(tight, 13, -40, 42, FACE - 12);
  const damper = named(new THREE.Group(), 'tensioner damper');
  damper.position.set(-84, 0, FACE - 9);
  tight.add(damper);
  add(damper, rod(13, 66), m.cast, 0, 4, 0);
  add(damper, rod(5, 16), m.steel, 0, 44, 0);
  for (const [x, y] of [
    [-17, 28],
    [17, 28],
    [-17, -6],
  ]) {
    add(damper, wheel(7, 12, 3, 8), m.cast, x, y, -4);
    named(bolt(damper, 10, x, y, 5), 'damper bolt');
  }

  const pump = inLine('water-pump', 0, 0, 150),
    p = at('water pump');
  add(pump, wheel(p.r - THICK, 30, 8, 20), m.steel, p.x, p.y, FACE);
  add(pump, wheel(20, 31, 0, 12), m.black, p.x, p.y, FACE);
  add(pump, wheel(50, 16, 0, 20), m.cast, p.x, p.y, FACE - 24);
  // the thermostat housing reaches over to the passenger's side and ends in the hose neck
  add(
    pump,
    extrude(
      profile([
        [p.x, p.y + 50],
        [p.x - 20, p.y - 20],
        [-120, 178],
        [-128, 212],
      ]),
      14,
      0,
    ),
    m.cast,
    0,
    0,
    FACE - 25,
  );

  // the plates behind the camshaft sprockets stay on the cylinder heads when the covers come off
  const around = [
    [232, 108],
    [340, 139],
    [390, 197],
    [372, 269],
    [266, 308],
    [196, 290],
    [150, 234],
  ];
  const mirrored = (pts) => pts.map(([x, y]) => [-x, y]);
  const plates = inLine('timing-plates', 0, 0, 120);
  for (const side of [1, -1]) {
    const s = profile(side > 0 ? around : mirrored(around));
    hole(s, side * CAM.x, CAM.y, 30);
    named(add(plates, extrude(s, 3, 0, 12), cover, 0, 0, FACE - 19), 'backing plate');
    for (const [x, y] of [
      [326, 156],
      [346, 262],
      [204, 276],
    ])
      bolt(plates, 10, side * x, y, FACE - 15);
  }

  // three covers: one over each camshaft and one in the middle that arches over the crankshaft pulley
  const covers = inLine('timing-covers', 0, 0, 320);
  const arch = Array.from({ length: 9 }, (_, i) => {
    const a = PI * 1.1 - (i * PI * 1.2) / 8;
    return [Math.cos(a) * 26, Math.sin(a) * 26 - 74];
  });
  const shapes = [
    mirrored(around),
    [
      [-150, 234],
      [-232, 108],
      [-130, 40],
      [-100, -62],
      ...arch,
      [72, -62],
      [110, 20],
      [129, 80],
      [129, 106],
      [-26, 106],
      [-26, 204],
    ],
    [[-26, 106], [129, 106], [129, 80], [240, 100], ...around.slice(1), [70, 214], [-26, 214]],
  ];
  for (const s of shapes) named(add(covers, extrude(profile(s), 12, 2), cover, 0, 0, FACE + 30), 'timing cover');
  // a raised panel on the two camshaft covers
  for (const side of [1, -1]) {
    const face = [
      [262, 150],
      [322, 168],
      [338, 228],
      [286, 268],
      [226, 236],
    ];
    add(covers, extrude(profile(side > 0 ? face : mirrored(face)), 4, 2), cover, 0, 0, FACE + 38);
  }
  for (const [x, y, turn] of [
    [-178, 262, 0.8],
    [-222, 302, 0.4],
    [-310, 292, -0.4],
    [-206, 112, 0.5],
    [-26, 190, PI / 2],
    [110, 222, 0.25],
    [310, 292, 0.4],
    [384, 226, 1.3],
  ])
    named(add(covers, new THREE.BoxGeometry(26, 7, 16), m.zinc, x, y, FACE + 30), 'spring clip').rotation.z = turn;
}
