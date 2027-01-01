// engine.js: the 4.2 V8, its gearbox and what sits around it. Millimeters, same axes as driveline.js.
// Bore, stroke, the 90 degree V, five valves per cylinder and what the timing belt drives come from VW Self-Study Program 341.
// Every other size and position is an estimate until one is measured or photographed. The manifold is in intake.js.
import { buildCover } from './cover.js';
import { buildIntake } from './intake.js';

const PI = Math.PI;

// The path of a belt around its pulleys, in order. inside: the pulley is inside the loop. Otherwise the back of the belt runs over it.
export function beltPath(pulleys, step = 0.12) {
  const at = (i) => pulleys[(i + pulleys.length) % pulleys.length];
  const signed = (p) => (p.inside ? p.r : -p.r);
  const heading = pulleys.map((p, i) => {
    const q = at(i + 1);
    return Math.atan2(q.y - p.y, q.x - p.x) + Math.asin((signed(p) - signed(q)) / Math.hypot(q.x - p.x, q.y - p.y));
  });
  return pulleys.flatMap((p, i) => {
    const flip = p.inside ? -PI / 2 : PI / 2;
    const from = heading[(i - 1 + pulleys.length) % pulleys.length] + flip;
    const full = 2 * PI;
    const turn = p.inside
      ? (heading[i] + flip - from + 2 * full) % full
      : -((from - heading[i] - flip + 2 * full) % full);
    const n = Math.max(2, Math.ceil(Math.abs(turn) / step));
    return Array.from({ length: n + 1 }, (_, k) => {
      const a = from + (turn * k) / n;
      return [p.x + Math.cos(a) * p.r, p.y + Math.sin(a) * p.r];
    });
  });
}

export function buildEngine(THREE, k) {
  const { part, add, S, extrude, round, hole, flat, spin, pipe, hex, mat, m } = k;
  const alu = mat(0xa9adaf, 0.6, 0.5),
    magnesium = mat(0x85898b, 0.5, 0.55),
    paper = mat(0xc9a35e, 0, 0.9),
    cover = mat(0x1c1e20, 0.1, 0.55),
    red = mat(0x9c2f2a, 0.1, 0.6),
    belt = mat(0x191a1b, 0, 0.95),
    copper = mat(0x9a6a48, 0.8, 0.4),
    fins = mat(0x5a5f63, 0.6, 0.6),
    tankMat = mat(0xd9d6c6, 0, 0.5);
  // the engine and gearbox share one line, which drops toward the back
  const REAR = 1565,
    HEIGHT = 165,
    TILT = 0.12,
    LONG = 420;
  const inLine = (id, x, y, z) => {
    const g = part(id, x, y, z),
      t = new THREE.Group();
    t.userData = { id };
    t.position.set(0, HEIGHT, REAR);
    t.rotation.x = -TILT;
    g.add(t);
    return t;
  };
  // One part on both banks. Drawn for the driver's side, with y along the cylinders and +x toward the exhaust, then mirrored.
  const banks = (id, spread, draw) => {
    const t = inLine(id, 0, 0, 0),
      g = t.parent;
    g.userData.wings = [];
    for (const side of [1, -1]) {
      const w = new THREE.Group(),
        b = new THREE.Group();
      w.userData = b.userData = { id };
      w.scale.x = side;
      w.position.z = side < 0 ? 18 : 0;
      b.rotation.z = -PI / 4;
      w.add(b);
      t.add(w);
      g.userData.wings.push({ g: w, x: side * spread * Math.SQRT1_2, y: spread * Math.SQRT1_2 });
      draw(b, side);
    }
  };
  const CYL = [0, 1, 2, 3].map((i) => 65 + i * 90),
    MID = 200;
  const rod = (r, len) => new THREE.CylinderGeometry(r, r, len, 24);
  const along = (r, len) => rod(r, len).rotateX(PI / 2);
  const wheel = (r, w, bore = 0, round = 56) => {
    const s = S();
    s.absarc(0, 0, r, 0, PI * 2);
    if (bore) hole(s, 0, 0, bore);
    return extrude(s, w, 1.5, round);
  };
  const profile = (pts) => {
    const s = S();
    pts.forEach(([x, y], i) => {
      s[i ? 'lineTo' : 'moveTo'](x, y);
    });
    s.closePath();
    return s;
  };
  const ribbon = (pulleys, thick, wide) => {
    const path = beltPath(pulleys);
    const edge = (d) =>
      path.map(([x, y], i) => {
        const [ax, ay] = path.at(i - 1),
          [bx, by] = path[(i + 1) % path.length],
          n = Math.hypot(bx - ax, by - ay) || 1;
        return [x + ((by - ay) / n) * d, y - ((bx - ax) / n) * d];
      });
    const s = profile(edge(thick));
    s.holes.push(new THREE.Path(edge(0).map(([x, y]) => new THREE.Vector2(x, y))));
    return extrude(s, wide, 0);
  };

  // block, crankshaft, pistons
  const half = [
    [122, -78],
    [128, 0],
    [206, 119],
    [119, 206],
    [22, 108],
  ];
  const block = inLine('block', 0, 0, 0);
  add(block, extrude(profile([...half, ...half.map(([x, y]) => [-x, y]).reverse()]), LONG, 5), alu, 0, 0, MID);
  for (const side of [-1, 1])
    for (let i = 0; i < 5; i++) add(block, new THREE.BoxGeometry(10, 78, 12), alu, side * 129, -34, 20 + i * 90);
  for (const side of [-1, 1])
    for (const z of CYL) {
      const bore = add(block, rod(42.25, 4), m.black, side * 163, 163, z + (side < 0 ? 18 : 0));
      bore.rotation.z = (-side * PI) / 4;
    }
  const crank = inLine('crankshaft', 0, -360, 0);
  for (let i = 0; i < 5; i++) add(crank, along(32, 26), m.steel, 0, 0, 20 + i * 90);
  for (const [i, a] of [0, PI / 2, (3 * PI) / 2, PI].entries()) {
    const x = Math.sin(a) * 46.5,
      y = Math.cos(a) * 46.5,
      z = CYL[i] + 9;
    add(crank, along(27, 44), m.steel, x, y, z);
    for (const dz of [-26, 26]) {
      const web = add(crank, extrude(round(84, 150, 36), 14, 2), m.steel, -x * 0.35, -y * 0.35, z + dz);
      web.rotation.z = -a;
    }
  }
  add(crank, along(24, 70), m.steel, 0, 0, LONG + 20);
  banks('pistons', 330, (b, side) => {
    for (const [i, z] of CYL.entries()) {
      const y = 175 + [16, -14, -22, 20][side > 0 ? i : 3 - i];
      const crown = add(b, new THREE.CylinderGeometry(42.25, 42.25, 48, 48), alu, 0, y, z);
      crown.userData.crown = true;
      for (const dy of [8, 14, 20])
        add(b, new THREE.TorusGeometry(42.3, 1.1, 4, 28).rotateX(PI / 2), m.steel, 0, y + dy, z);
      add(b, extrude(round(26, 116, 10), 18, 3, 8), m.steel, 0, y - 78, z);
      add(b, wheel(38, 20, 26, 16), m.steel, 0, y - 142, z); // inside the block, so it needs few sides
    }
  });

  // heads: three inlet valves and two exhaust valves for each cylinder
  banks('head-gaskets', 60, (b) => {
    const s = round(134, 396, 8);
    for (const z of CYL) hole(s, 0, z - MID, 43.5);
    add(b, flat(extrude(s, 2.4, 0.4)), m.steel, 0, 233, MID);
  });
  banks('heads', 130, (b) => {
    add(b, extrude(round(132, 92, 8), 392, 4), alu, 0, 281, MID);
    add(b, new THREE.BoxGeometry(10, 90, 366), alu, -69.5, 292, MID); // the flat face the intake manifold bolts to
    for (const z of CYL) {
      add(b, rod(21, 14).rotateZ(PI / 2), m.cast, 68, 268, z);
      add(b, rod(23, 14).rotateZ(PI / 2), m.cast, -68, 292, z);
    }
    for (const x of [-52, 52])
      for (let i = 0; i < 5; i++) add(b, extrude(hex(10), 8, 1).rotateX(PI / 2), m.zinc, x, 328, 22 + i * 89);
  });
  const EX = [36, 346],
    IN = [-36, 346];
  banks('camshafts', 300, (b) => {
    for (const [[x, y], lobes, first] of [
      [EX, 2, true],
      [IN, 3, false],
    ]) {
      add(b, along(12, 400), m.steel, x, y, MID);
      for (const [i, z] of CYL.entries())
        for (let j = 0; j < lobes; j++) {
          const lobe = add(b, extrude(round(32, 46, 15), 11, 1, 5), m.steel, x, y, z + (j - (lobes - 1) / 2) * 24);
          lobe.rotation.z = i * 2.2 + (first ? 0.6 : 0);
        }
      add(b, wheel(27, 12, 0), m.cast, x, y, 12);
    }
    const chain = ribbon(
      [
        { x: IN[0], y: IN[1], r: 27, inside: true },
        { x: EX[0], y: EX[1], r: 27, inside: true },
      ],
      6,
      9,
    );
    add(b, chain, m.black, 0, 0, 12);
  });
  banks('cam-covers', 210, (b) => {
    const s = profile([
      [-70, 330],
      [70, 330],
      [70, 366],
      [54, 386],
      [22, 388],
      [16, 374],
      [-16, 374],
      [-22, 388],
      [-54, 386],
      [-70, 366],
    ]);
    add(b, extrude(s, 402, 4), magnesium, 0, 0, MID);
    for (const x of [-38, 38])
      for (let i = 0; i < 6; i++) add(b, new THREE.BoxGeometry(28, 5, 5), magnesium, x, 389, 60 + i * 56);
  });
  banks('spark-plugs', 330, (b) => {
    for (const z of CYL) {
      add(b, rod(6, 34), m.steel, 0, 262, z);
      add(b, extrude(hex(16), 10, 1).rotateX(PI / 2), m.zinc, 0, 282, z);
      add(b, rod(5.5, 34), tankMat, 0, 302, z);
    }
  });
  banks('coils', 420, (b) => {
    for (const z of CYL) {
      add(b, rod(10, 74), m.rubber, 0, 346, z);
      add(b, extrude(round(34, 26, 5), 46, 3), cover, 0, 392, z);
      add(b, extrude(round(20, 14, 3), 18, 2), m.plastic, 0, 396, z + 32);
    }
  });

  // fuel, air and exhaust. The rail is one steel loop: along both banks, and across the front above the vacuum units
  banks('injectors', 200, (b, side) => {
    const even = side < 0 ? -18 : 0; // the two banks are 18 mm apart, and the lines that cross have to meet
    pipe(
      b,
      m.steel,
      [
        [-88, 356, 20],
        [-88, 356, 200],
        [-88, 356, 376],
        [-104, 354, 404 + even / 2],
        [-150, 336, 412 + even],
        [-274, 274, 412 + even],
      ],
      7,
      70,
    );
    for (const z of CYL) {
      const i = new THREE.Group();
      i.userData = { ...b.userData };
      i.position.set(-84, 326, z);
      i.rotation.z = 0.12;
      b.add(i);
      const slim = (r, long) => new THREE.CylinderGeometry(r, r, long, 14);
      add(i, slim(7.4, 30), red).userData.piece = 'injector';
      add(i, slim(5, 56), m.steel);
      add(i, extrude(round(16, 12, 2), 12, 0.6, 3), red, -13, 6, 0);
      add(i, new THREE.BoxGeometry(17, 5, 15), m.zinc, 0, 18, 0).userData.piece = 'injector clip';
      for (const y of [23, -21])
        add(i, new THREE.TorusGeometry(5.5, 1.77, 6, 14).rotateX(PI / 2), m.rubber, 0, y, 0).userData.piece =
          'injector O-ring';
    }
    for (const z of [110, 290]) {
      add(b, new THREE.BoxGeometry(22, 2.5, 14), m.steel, -102, 350, z);
      add(b, extrude(hex(10), 5, 0.4, 2).rotateX(PI / 2), m.zinc, -107, 354, z).userData.piece = 'rail bolt';
    }
    // a thinner line leaves each rail halfway along, runs back beside it and crosses behind the manifold
    pipe(
      b,
      m.steel,
      [
        [-88, 356, 214],
        [-96, 369, 196],
        [-98, 371, 150],
        [-98, 371, 24],
        [-112, 367, -4 + even / 2],
        [-146, 352, -14 + even],
        [-249, 249, -14 + even],
      ],
      4.5,
      44,
      8,
    ).userData.piece = 'return line';
    // the fuel hose from the truck pushes on here
    if (side > 0)
      pipe(
        b,
        m.steel,
        [
          [-160, 338, -14],
          [-160, 340, -30],
          [-156, 346, -52],
        ],
        5.5,
        8,
        8,
      );
    for (const z of [44, 356]) add(b, new THREE.SphereGeometry(8, 18, 12), m.black, -100, 366, z); // the covers snap on here
  });
  buildIntake(THREE, k, { inLine, banks, rod, along, wheel, CYL, MID });
  // air goes in at the front corners and back along both sides to the throttle
  const air = part('air-boxes', 0, 220, 260);
  for (const side of [-1, 1]) {
    add(air, extrude(round(190, 156, 58), 250, 10), cover, side * 480, 432, 2062);
    add(air, extrude(round(200, 12, 5), 258, 3), m.plastic, side * 480, 436, 2062);
    pipe(
      air,
      m.rubber,
      [
        [side * 452, 462, 2120],
        [side * 438, 468, 2062],
        [side * 404, 484, 2016],
        [side * 372, 490, 1984],
        [side * 366, 520, 1880],
        [side * 372, 540, 1760],
        [side * 360, 545, 1600],
        [side * 272, 520, 1470],
        [side * 120, 462, 1418],
        [0, 430, 1414],
      ],
      29,
      60,
    );
  }
  pipe(
    air,
    m.rubber,
    [
      [0, 430, 1394],
      [0, 427, 1434],
      [0, 421, 1472],
    ],
    47,
    12,
  );
  const maf = part('air-meters', 0, 260, 300);
  for (const side of [-1, 1]) {
    add(maf, along(37, 52), m.plastic, side * 364, 512, 1910);
    add(maf, extrude(round(26, 34, 4), 30, 3), cover, side * 364, 556, 1910);
  }
  banks('exhaust-manifolds', -120, (b, side) => {
    for (const z of CYL) {
      add(b, extrude(round(10, 56, 4), 60, 2), m.hot, 76, 268, z);
      pipe(
        b,
        m.hot,
        [
          [78, 268, z],
          [118, 262, z - 8],
          [146, 226, z - 34],
          [150, 176, Math.min(z, 190) - 40],
        ],
        17,
        28,
      );
    }
    pipe(
      b,
      m.hot,
      [
        [150, 180, 296],
        [152, 176, 160],
        [150, 160, 20],
        [146, 146, -60],
      ],
      27,
      40,
    );
    return side;
  });
  const cats = part('catalysts', 0, -170, 0);
  const run = (pts) => pipe(cats, m.hot, pts, 27, 56);
  run([
    [-222, 165, 1494],
    [-250, 70, 1420],
    [-264, -34, 1229],
    [-296, -42, 1000],
    [-292, -48, 840],
  ]);
  run([
    [222, 165, 1494],
    [250, 60, 1420],
    [216, -36, 1290],
    [236, -40, 1200],
    [240, -42, 1000],
    [236, -52, 760],
    // across to the other pipe, behind the transfer case and under the driveshaft
    [196, -62, 640],
    [70, -72, 550],
    [-90, -68, 480],
    [-196, -54, 400],
  ]);
  for (const [x, y, z, a] of [
    [-250, 34, 1425, 0.5],
    [-282, -38, 1110, 0],
    [250, 24, 1425, 0.5],
    [240, -38, 1110, 0],
  ]) {
    const c = add(
      cats,
      spin(
        [
          [27, -62],
          [54, -44],
          [56, -36],
          [56, 36],
          [54, 44],
          [27, 62],
        ],
        40,
      ),
      m.hot,
      x,
      y,
      z,
    );
    c.rotation.x = -a;
  }

  // the front of the engine: the toothed belt turns both exhaust camshafts and the water pump
  const turn = ([x, y]) => [(x + y) * Math.SQRT1_2, (y - x) * Math.SQRT1_2];
  const [CX, CY] = turn(EX);
  const FACE = LONG + 14;
  const cams = [
    { x: 0, y: 0, r: 34, inside: true },
    { x: 66, y: 74, r: 25, inside: false },
    { x: CX, y: CY, r: 62, inside: true },
    { x: 0, y: 150, r: 34, inside: false },
    { x: -CX, y: CY, r: 62, inside: true },
    { x: -66, y: 74, r: 25, inside: false },
  ];
  const tb = inLine('timing-belt', 0, 0, 260);
  add(tb, ribbon(cams, 5, 28), belt, 0, 0, FACE);
  const sprockets = inLine('timing-sprockets', 0, 0, 180);
  for (const { x, y, r } of [cams[0], cams[2], cams[4]]) {
    add(sprockets, wheel(r - 1, 32, 12), m.steel, x, y, FACE);
    if (r > 50)
      for (let i = 0; i < 5; i++) {
        const a = (i * PI * 2) / 5;
        add(sprockets, wheel(11, 34, 0, 10), m.black, x + Math.cos(a) * 36, y + Math.sin(a) * 36, FACE);
      }
  }
  const tension = inLine('timing-tensioner', 0, 0, 220);
  for (const { x, y, r } of [cams[1], cams[5]]) {
    add(tension, wheel(r - 1, 30, 9, 28), m.zinc, x, y, FACE);
    add(tension, extrude(hex(15), 12, 1), m.zinc, x, y, FACE + 20);
  }
  add(tension, rod(11, 74), m.steel, -112, 34, FACE).rotation.z = 0.25;
  const pump = inLine('water-pump', 0, 0, 150);
  add(pump, wheel(33, 30, 0), m.steel, 0, 150, FACE);
  add(pump, wheel(52, 26), m.cast, 0, 150, FACE - 30);
  add(pump, extrude(round(150, 34, 12), 16, 2), m.cast, 0, 142, FACE - 26);
  const covers = inLine('timing-covers', 0, 0, 320);
  for (const side of [-1, 1]) {
    const s = profile(
      [
        [40, 118],
        [84, 60],
        [CX + 70, CY - 78],
        [CX + 118, CY - 22],
        [CX + 100, CY + 50],
        [CX - 6, CY + 88],
        [CX - 70, CY + 44],
        [58, 176],
      ].map(([x, y]) => [x * side, y]),
    );
    add(covers, extrude(s, 12, 3), cover, 0, 0, FACE + 30);
  }
  // and the middle one, between them and behind the crank pulley
  add(
    covers,
    extrude(
      profile([
        [-90, 58],
        [-62, 180],
        [62, 180],
        [90, 58],
        [56, -52],
        [-56, -52],
      ]),
      10,
      3,
    ),
    cover,
    0,
    0,
    FACE + 24,
  );
  const damper = inLine('crank-pulley', 0, 0, 380);
  add(damper, wheel(80, 30, 34), m.black, 0, 0, FACE + 52);
  for (let i = 0; i < 4; i++) add(damper, new THREE.TorusGeometry(80, 1.6, 5, 56), m.steel, 0, 0, FACE + 42 + i * 6);
  add(damper, wheel(36, 20), m.steel, 0, 0, FACE + 46);
  add(damper, extrude(hex(24), 16, 1.5), m.zinc, 0, 0, FACE + 66);
  const drive = [
    { x: 0, y: 0, r: 80, inside: true },
    { x: 226, y: 22, r: 56, inside: true },
    { x: 78, y: 122, r: 30, inside: false },
    { x: 0, y: 176, r: 34, inside: true },
    { x: -92, y: 122, r: 30, inside: false },
    { x: -226, y: 30, r: 31, inside: true },
  ];
  const ribbed = inLine('drive-belt', 0, 0, 440);
  add(ribbed, ribbon(drive, 5, 24), belt, 0, 0, FACE + 52);
  for (const i of [2, 3, 4]) {
    const { x, y, r } = drive[i];
    add(ribbed, wheel(r - 1, 26, 8, 28), m.zinc, x, y, FACE + 52);
    add(ribbed, extrude(hex(15), 14, 1), m.zinc, x, y, FACE + 70);
  }
  const alternator = (id, body, big) => {
    const t = inLine(id, -110, 0, 170),
      { x, y } = drive[5],
      R = big ? 72 : 66;
    add(
      t,
      spin(
        [
          [0, -86],
          [R - 14, -86],
          [R, -70],
          [R, 60],
          [R - 16, 78],
          [20, 84],
          [0, 84],
        ],
        56,
      ),
      body,
      x,
      y,
      FACE - 52,
    );
    add(t, along(R + 1.5, 44), copper, x, y, FACE - 58);
    for (let i = 0; i < 14; i++) {
      const a = (i * PI) / 7;
      add(
        t,
        new THREE.BoxGeometry(5, 26, 6),
        m.black,
        x + Math.cos(a) * (R - 26),
        y + Math.sin(a) * (R - 26),
        FACE + 28,
      ).rotation.z = a;
    }
    for (const dy of [-1, 1]) add(t, extrude(round(26, 34, 8), 30, 3), body, x + 30, y + dy * (R + 6), FACE - 30);
    pipe(
      t,
      red,
      [
        [x - 20, y + 30, FACE - 140],
        [x - 40, y + 70, FACE - 200],
        [x - 60, y + 60, FACE - 300],
      ],
      7,
      30,
    );
  };
  alternator('alternator', alu, false);
  alternator('alternator-190', m.black, true);
  // the pulley and its nut, the two long mounting bolts, and the coolant pipe with its three O-rings
  const ALT = drive[5];
  const pulley = inLine('alternator-pulley', -110, 0, 210);
  add(pulley, wheel(ALT.r - 1, 30, 8), m.steel, ALT.x, ALT.y, FACE + 52);
  add(pulley, extrude(hex(22), 14, 1.5), m.zinc, ALT.x, ALT.y, FACE + 72);
  const mounts = inLine('alternator-bolts', -110, 0, 270);
  for (const s of [-1, 1]) {
    add(mounts, along(5, 120), m.zinc, ALT.x + 30, ALT.y + s * 74, FACE - 38);
    add(mounts, along(9, 10), m.zinc, ALT.x + 30, ALT.y + s * 74, FACE + 27);
    add(mounts, extrude(hex(6), 1.5, 0), m.black, ALT.x + 30, ALT.y + s * 74, FACE + 33);
  }
  const water = inLine('alternator-pipe', -110, 200, 0);
  for (const dz of [0, 34])
    pipe(
      water,
      alu,
      [
        [ALT.x + 6, ALT.y + 68, FACE - 60 - dz],
        [ALT.x + 6, ALT.y + 100, FACE - 60 - dz],
        [ALT.x + 34, ALT.y + 122, FACE - 100 - dz],
        [ALT.x + 74, ALT.y + 126, FACE - 150 - dz],
      ],
      8,
      40,
    );
  for (const dz of [0, 34]) {
    const ring = add(water, new THREE.TorusGeometry(9, 2.2, 10, 32), m.rubber, ALT.x + 6, ALT.y + 74, FACE - 60 - dz);
    ring.rotation.x = PI / 2;
  }
  const ac = inLine('ac-compressor', 300, 0, 120);
  add(ac, wheel(55, 28, 20), m.steel, drive[1].x, drive[1].y, FACE + 52);
  add(ac, wheel(30, 30), m.black, drive[1].x, drive[1].y, FACE + 54);
  add(
    ac,
    spin(
      [
        [0, -150],
        [44, -150],
        [56, -136],
        [56, 10],
        [46, 26],
        [0, 26],
      ],
      48,
    ),
    alu,
    drive[1].x,
    drive[1].y,
    FACE,
  );
  for (const dz of [-110, -70]) add(ac, rod(12, 40), alu, drive[1].x, drive[1].y + 64, FACE + dz);

  // oil pan in two pieces, with the axle shaft passing through the upper one
  const upper = inLine('oil-pan-upper', 0, -170, 0);
  add(
    upper,
    extrude(
      profile([
        [-124, -82],
        [124, -82],
        [116, -136],
        [-112, -136],
      ]),
      LONG - 10,
      5,
    ),
    alu,
    0,
    0,
    MID,
  );
  for (let i = 0; i < 7; i++)
    for (const s of [-1, 1]) add(upper, extrude(hex(10), 7, 1).rotateX(PI / 2), m.zinc, s * 118, -140, 20 + i * 60);
  const pan = inLine('oil-pan', 0, -280, 0);
  add(pan, extrude(round(200, 70, 22), 96, 10), m.black, 10, -170, 58); // short, so the steering rack passes ahead of it
  const plug = inLine('oil-drain-plug', 0, -130, 0);
  add(plug, rod(12, 10), m.zinc, 60, -210, 60);
  add(plug, rod(16, 2), m.steel, 60, -205, 60); // the sealing washer
  add(plug, rod(7, 22), m.zinc, 60, -196, 60);
  add(plug, extrude(hex(10), 1, 0).rotateX(PI / 2), m.black, 60, -215, 60);
  const filter = inLine('oil-filter', 200, -60, 140);
  add(filter, rod(38, 50), alu, 172, -52, 330);
  // the cap screws up into the housing and holds the paper filter; a small plug in its middle lets the oil out first
  const cap = inLine('oil-filter-cap', 0, -170, 0);
  add(cap, rod(38, 46), m.black, 172, -101, 330);
  add(cap, extrude(hex(36), 12, 2).rotateX(PI / 2), m.black, 172, -128, 330);
  const seal = add(cap, new THREE.TorusGeometry(37, 2.4, 10, 48), m.rubber, 172, -80, 330);
  seal.rotation.x = PI / 2;
  const small = inLine('oil-filter-plug', 0, -230, 0);
  add(small, rod(8, 6), m.zinc, 172, -137, 330);
  add(small, rod(4, 16), m.zinc, 172, -128, 330);
  add(small, extrude(hex(5), 1, 0).rotateX(PI / 2), m.black, 172, -140, 330);
  const element = inLine('oil-filter-element', 0, -85, 0);
  add(element, rod(26, 76), paper, 172, -76, 330);
  for (const y of [-113, -39]) add(element, rod(28, 4), m.black, 172, y, 330);
  add(filter, extrude(round(80, 46, 10), 86, 4), alu, 146, -18, 330);
  buildCover(THREE, k, { banks, cover });

  // gearbox
  const flex = inLine('flexplate', 0, 0, -60);
  add(flex, wheel(148, 8, 20), m.steel, 0, 0, -18);
  for (let i = 0; i < 10; i++) {
    const a = (i * PI) / 5;
    add(flex, extrude(hex(17), 8, 1), m.zinc, Math.cos(a) * 36, Math.sin(a) * 36, -10);
  }
  const box = inLine('gearbox', 0, 0, -160);
  add(
    box,
    spin(
      [
        [0, -584],
        [84, -584],
        [90, -560],
        [104, -440],
        [128, -400],
        [134, -160],
        [150, -120],
        [186, -34],
        [186, -24],
        [40, -24],
        [0, -40],
      ],
      64,
    ),
    alu,
  );
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6;
    add(box, new THREE.BoxGeometry(7, 16, 250), alu, Math.cos(a) * 134, Math.sin(a) * 134, -280).rotation.z =
      a - PI / 2;
    add(box, extrude(hex(16), 10, 1), m.zinc, Math.cos(a + 0.2) * 178, Math.sin(a + 0.2) * 178, -40);
  }
  add(box, extrude(round(230, 52, 14), 300, 6), m.black, 0, -142, -280);
  pipe(
    box,
    m.steel,
    [
      [120, -70, -200],
      [190, -80, -60],
      [196, -90, 200],
      [200, -60, 420],
    ],
    7,
    50,
  );

  // the rest of the engine bay, and two things under the seats
  const radiator = part('radiator', 0, 0, 260);
  add(radiator, extrude(round(700, 430, 8), 34, 3), fins, 0, 150, 2330);
  for (let i = 0; i < 26; i++) add(radiator, new THREE.BoxGeometry(690, 2.5, 38), alu, 0, -48 + i * 16, 2330);
  for (const s of [-1, 1]) add(radiator, extrude(round(48, 440, 12), 58, 5), m.plastic, s * 366, 150, 2330);
  pipe(
    radiator,
    m.hose,
    [
      [-330, 300, 2310],
      [-250, 330, 2240],
      [-130, 300, 2180],
      [-60, 270, 2060],
    ],
    19,
    50,
  );
  pipe(
    radiator,
    m.hose,
    [
      [330, 0, 2310],
      [260, 0, 2240],
      [140, 60, 2130],
      [70, 190, 2040],
    ],
    19,
    50,
  );
  const fans = part('fans', 0, 0, 130);
  for (const s of [-1, 1]) {
    add(fans, new THREE.TorusGeometry(166, 9, 8, 56), m.plastic, s * 176, 150, 2282);
    add(fans, along(42, 40), m.plastic, s * 176, 150, 2278);
    for (let i = 0; i < 7; i++) {
      const a = (i * PI * 2) / 7;
      const blade = add(
        fans,
        new THREE.BoxGeometry(118, 44, 4),
        m.black,
        s * 176 + Math.cos(a) * 100,
        150 + Math.sin(a) * 100,
        2282,
      );
      blade.rotation.set(0, 0, a);
      blade.rotateX(0.45);
    }
  }
  const coolant = part('coolant-tank', -160, 200, 0);
  // The fluid tanks stand on the shelf over each strut. The coolant tank is molded in lobes and has a blue cap.
  const blue = mat(0x2f6fb5, 0, 0.5);
  for (const [x, z] of [-34, 34].flatMap((x) => [-46, 0, 46].map((z) => [x, z])))
    add(coolant, extrude(round(74, 92, 26), 36, 10), tankMat, x - 496, 624, 1806 + z - 18);
  add(coolant, rod(28, 20), blue, -496, 678, 1806);
  add(coolant, new THREE.BoxGeometry(8, 9, 50), blue, -496, 690, 1806);
  const steering = part('steering-tank', 160, 200, 0);
  add(steering, extrude(round(118, 84, 22), 92, 12), mat(0xd9cf94, 0, 0.5), 512, 620, 1822);
  add(steering, rod(24, 22), mat(0x3f8a4c, 0, 0.5), 494, 672, 1858);
  add(steering, rod(11, 26), m.black, 548, 672, 1880);
  const washer = part('washer-filler', -220, 200, 0);
  pipe(
    washer,
    tankMat,
    [
      [-566, 560, 1972],
      [-566, 596, 1966],
      [-562, 622, 1950],
    ],
    21,
    12,
  );
  const flip = add(washer, rod(34, 12), blue, -561, 632, 1945);
  flip.rotation.x = 0.35;
  const battery = part('battery', 160, 200, 0);
  add(battery, extrude(round(175, 180, 8), 340, 4), m.black, 400, 30, 390);
  for (const z of [260, 520]) add(battery, rod(9, 20), m.steel, 450, 126, z);
  const compressor = part('air-compressor', -200, -60, 0);
  add(compressor, along(48, 170), m.black, -390, -14, 220);
  add(compressor, rod(40, 110), alu, -390, 4, 340);
  add(compressor, along(30, 150), m.plastic, -326, 4, 240);
  pipe(
    compressor,
    m.hose,
    [
      [-390, 62, 340],
      [-400, 76, 420],
      [-420, 76, 700],
      [-430, 90, 1100],
      [-470, 240, 1600],
    ],
    4,
    60,
  );
}
