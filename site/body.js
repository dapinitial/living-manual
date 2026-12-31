// body.js: the outside of the truck. Millimeters, same axes as driveline.js.
// VW publishes 4,754 x 1,928 x 1,726 mm and the wheelbase. Every curve between those points is drawn by eye from photos of
// 2004 to 2006 trucks. The body is two shells: the lower one up to the belt line, and the cabin with its windows above it.
import { badge } from './corners.js';

const PI = Math.PI;
const FRONT = 1865,
  REAR = -990,
  ARCH = 432,
  TAIL = -1992,
  NOSE = 2762;

// A smooth line through points that never overshoots them (monotone cubic)
function curve(points) {
  const x = points.map((p) => p[0]),
    y = points.map((p) => p[1]);
  const slope = x.slice(1).map((v, i) => (y[i + 1] - y[i]) / (v - x[i]));
  const t = x.map((_, i) => {
    if (i === 0) return slope[0];
    if (i === x.length - 1) return slope.at(-1);
    const [a, b] = [slope[i - 1], slope[i]];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  return (v) => {
    if (v <= x[0]) return y[0];
    if (v >= x.at(-1)) return y.at(-1);
    const i = x.findIndex((q) => q > v) - 1,
      h = x[i + 1] - x[i],
      s = (v - x[i]) / h;
    return (
      y[i] * (1 + 2 * s) * (1 - s) ** 2 +
      t[i] * h * s * (1 - s) ** 2 +
      y[i + 1] * s * s * (3 - 2 * s) +
      t[i + 1] * h * s * s * (s - 1)
    );
  };
}
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
const column = (rows, i) => curve(rows.map((r) => [r[0], r[i]]));
const mix = (a, b, t) => a + (b - a) * t;

// The corners seen from above: s, distance from the middle, distance back from the bumper. s = 6 is the edge of the wheel arch.
const NOSE_PLAN = [
  [0, 0, 0],
  [1, 300, 15],
  [2, 560, 62],
  [3, 740, 142],
  [4, 850, 240],
  [5, 913, 356],
  [6, 943, 465],
];
const TAIL_PLAN = [
  [0, 0, 0],
  [1, 300, 10],
  [2, 560, 36],
  [3, 740, 84],
  [4, 852, 158],
  [5, 920, 290],
  [6, 946, 570],
];
const plan = (rows) => ({ x: column(rows, 1), back: column(rows, 2) });
const nosePlan = plan(NOSE_PLAN),
  tailPlan = plan(TAIL_PLAN);
const sideX = curve([
  [-1422, 946],
  [-600, 952],
  [1400, 952],
  [2297, 943],
]);
// how far the face and the tail reach at each height
const noseAt = curve([
  [-130, 2560],
  [-30, 2690],
  [60, 2750],
  [180, NOSE],
  [330, 2752],
  [450, 2730],
  [560, 2702],
  [640, 2676],
]);
const tailAt = curve([
  [-130, -1890],
  [-60, -1950],
  [60, -1988],
  [160, TAIL],
  [250, -1984],
  [285, -1960],
  [520, -1960],
  [660, -1946],
  [790, -1915],
]);
const swell = curve([
  [-130, 0.955],
  [0, 0.98],
  [200, 0.998],
  [430, 1],
  [600, 0.982],
  [800, 0.94],
]);
const belt = curve([
  [TAIL, 752],
  [-1890, 788],
  [-1700, 792],
  [-1000, 772],
  [0, 752],
  [1250, 748],
  [1900, 726],
  [2300, 692],
  [2557, 654],
  [2700, 632],
  [NOSE, 622],
]);
const sill = curve([
  [TAIL, -60],
  [-1850, -95],
  [-1422, -110],
  [-560, -128],
  [1420, -128],
  [2297, -84],
  [2600, -52],
  [NOSE, -28],
]);
const bottom = (z) => {
  const d = Math.min(Math.abs(z - FRONT), Math.abs(z - REAR));
  return Math.max(sill(z), d < ARCH ? Math.sqrt(ARCH * ARCH - d * d) : -1e9);
};

// a station is one upright line on the lower shell; ease says how much it follows the lean of the face or the tail
const ease = (s) => (s <= 3.5 ? 1 : (1 + Math.cos((PI * (s - 3.5)) / 2.5)) / 2);
const atNose = (s) => ({ x: nosePlan.x(Math.abs(s)), z: NOSE - nosePlan.back(Math.abs(s)), nose: ease(Math.abs(s)) });
const atTail = (s) => ({ x: tailPlan.x(Math.abs(s)), z: TAIL + tailPlan.back(Math.abs(s)), tail: ease(Math.abs(s)) });
const atSide = (z) => ({ x: sideX(z), z });
function lower({ x, z, nose = 0, tail = 0 }, y) {
  // the sheet metal flares out around each wheel
  const d = Math.min(Math.hypot(z - FRONT, y), Math.hypot(z - REAR, y)),
    flare = 13 * (1 - nose) * (1 - tail) * Math.max(0, 1 - Math.abs(d - 446) / 90) ** 0.7;
  // the shoulder rolls over into the hood and the windows
  const c = Math.min(1, Math.max(0, (y - belt(z) + 95) / 95)),
    roll = 1 - Math.sqrt(1 - c * c * 0.96);
  return [
    x * (swell(y) - 0.055 * roll) + flare,
    y,
    z + nose * (noseAt(y) - NOSE - 26 * roll) + tail * (tailAt(y) - TAIL + 16 * roll),
  ];
}
const crown = curve([
  [TAIL, 0],
  [-1700, 8],
  [900, 20],
  [1250, 74],
  [2000, 62],
  [2500, 34],
  [NOSE, 10],
]);
// the hood, and the ledge the cabin stands on. q runs from the middle (0) to the edge (1); the hood is raised between two creases
function deck(station, q) {
  const { z } = station,
    edgeY = belt(z),
    [x, , at] = lower(station, edgeY),
    crease = mix(720, 390, Math.min(1, Math.max(0, (z - 1250) / 1430))),
    raised = z > 1000 ? 12 / (1 + Math.exp((x * q - crease) / 34)) : 0;
  return [x * q, edgeY + (crown(z) + raised) * (1 - q ** 2.6), at];
}

// The cabin: s, then half width and z at the belt line, then the same at the edge of the roof. s = 0 is the middle of the
// windshield, 2.5 the front pillar, 4 and 5 the door pillars, 6.6 the last pillar and 9 the middle of the rear window.
const CABIN = [
  [0, 0, 1290, 0, 520],
  [1, 400, 1262, 330, 508],
  [2, 716, 1172, 556, 462],
  [2.5, 812, 1080, 612, 392],
  [3, 856, 800, 634, 262],
  [4, 872, 200, 652, 130],
  [5, 871, -690, 650, -600],
  [6, 858, -1330, 632, -1130],
  [6.6, 828, -1640, 606, -1390],
  [7.2, 752, -1822, 556, -1512],
  [8, 460, -1892, 350, -1562],
  [9, 0, -1908, 0, -1574],
];
const [baseX, baseZ, roofX, roofZ] = [1, 2, 3, 4].map((i) => column(CABIN, i));
const roofEdge = curve([
  [-1580, 1190],
  [-1200, 1236],
  [-600, 1264],
  [0, 1264],
  [300, 1238],
  [520, 1200],
]);
const roofCrown = curve([
  [-1580, 0],
  [-1450, 26],
  [-600, 56],
  [0, 56],
  [350, 32],
  [520, 0],
]);
function cabin(s, t) {
  const low = belt(baseZ(s)) - 25,
    high = roofEdge(roofZ(s)),
    bulge = Math.sin(PI * t),
    end = s < 2.5 ? 1 - s / 2.5 : s > 6.6 ? -(s - 6.6) / 2.4 : 0;
  return [
    mix(baseX(s), roofX(s), t) + 24 * bulge * (1 - Math.abs(end)),
    mix(low, high, t),
    mix(baseZ(s), roofZ(s), t) + 26 * bulge * end,
  ];
}

// what the rest of the truck has to fit inside
const find = (f, a, b, goal) => {
  // f falls from a to b
  for (let i = 0; i < 40; i++) {
    const c = (a + b) / 2;
    if (f(c) > goal) a = c;
    else b = c;
  }
  return a;
};
export const hull = {
  belt,
  bottom,
  top(z) {
    const hood = belt(z) + crown(z);
    if (z > baseZ(0) || z < baseZ(9)) return hood;
    if (z <= roofZ(0) && z >= roofZ(9)) return roofEdge(z) + roofCrown(z);
    const s = z > 0 ? 0 : 9,
      sign = s ? -1 : 1;
    return Math.max(
      hood,
      cabin(
        s,
        find((t) => sign * cabin(s, t)[2], 0, 1, sign * z),
      )[1],
    );
  },
  side(z, y) {
    if (y <= belt(z)) {
      if (z > 2297) return lower(atNose(find((s) => -lower(atNose(s), y)[2], 6, 0, -z)), y)[0];
      if (z < -1422) return lower(atTail(find((s) => lower(atTail(s), y)[2], 6, 0, z)), y)[0];
      return lower(atSide(z), y)[0];
    }
    const t = (s) => Math.min(1, Math.max(0, (y - belt(baseZ(s)) + 25) / (roofEdge(roofZ(s)) - belt(baseZ(s)) + 25)));
    const s = find((q) => cabin(q, t(q))[2], 0, 9, z);
    return cabin(s, t(s))[0];
  },
};

// the letters on the liftgate, as strokes in a box 1 wide and 1 high
const LETTERS = {
  T: [
    [
      [0, 1],
      [1, 1],
    ],
    [
      [0.5, 1],
      [0.5, 0],
    ],
  ],
  O: [
    [
      [0.25, 0],
      [0, 0.25],
      [0, 0.75],
      [0.25, 1],
      [0.75, 1],
      [1, 0.75],
      [1, 0.25],
      [0.75, 0],
      [0.25, 0],
    ],
  ],
  U: [
    [
      [0, 1],
      [0, 0.25],
      [0.25, 0],
      [0.75, 0],
      [1, 0.25],
      [1, 1],
    ],
  ],
  A: [
    [
      [0, 0],
      [0.5, 1],
      [1, 0],
    ],
    [
      [0.2, 0.36],
      [0.8, 0.36],
    ],
  ],
  R: [
    [
      [0, 0],
      [0, 1],
      [0.75, 1],
      [1, 0.76],
      [0.75, 0.5],
      [0, 0.5],
    ],
    [
      [0.5, 0.5],
      [1, 0],
    ],
  ],
  E: [
    [
      [1, 1],
      [0, 1],
      [0, 0],
      [1, 0],
    ],
    [
      [0, 0.5],
      [0.8, 0.5],
    ],
  ],
  G: [
    [
      [1, 0.8],
      [0.75, 1],
      [0.25, 1],
      [0, 0.75],
      [0, 0.25],
      [0.25, 0],
      [1, 0],
      [1, 0.48],
      [0.6, 0.48],
    ],
  ],
  V: [
    [
      [0, 1],
      [0.5, 0],
      [1, 1],
    ],
  ],
  8: [
    [
      [0.25, 0.52],
      [0, 0.76],
      [0.25, 1],
      [0.75, 1],
      [1, 0.76],
      [0.75, 0.52],
      [0.25, 0.52],
      [0, 0.25],
      [0.25, 0],
      [0.75, 0],
      [1, 0.25],
      [0.75, 0.52],
    ],
  ],
};

export function buildBody(THREE, k) {
  const { part, add, extrude, round, pipe, mat, m } = k;
  const paint = new THREE.MeshPhysicalMaterial({
      color: 0x9aa1a5,
      metalness: 0.5,
      roughness: 0.42,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      side: THREE.DoubleSide,
    }),
    trim = mat(0x1d1f21, 0, 0.75),
    glassMat = mat(0x14191d, 0.3, 0.12),
    lens = mat(0xaab3b8, 0.55, 0.16),
    bulb = mat(0x4d5a63, 0.5, 0.08),
    red = mat(0xa01217, 0.1, 0.2),
    pale = mat(0xd9a3a0, 0.1, 0.2),
    amber = mat(0xe8780c, 0, 0.35),
    plate = mat(0xd8dad8, 0, 0.6),
    chrome = mat(0xd4d8da, 0.85, 0.18);
  paint.userData.paint = '#9aa1a5'; // stage.js puts the owner's color here

  const mesh = (g, rows, material) => {
    const cols = rows[0].length,
      index = [];
    for (let i = 0; i + 1 < rows.length; i++)
      for (let j = 0; j + 1 < cols; j++) {
        const a = i * cols + j,
          b = a + cols;
        index.push(a, a + 1, b, b, a + 1, b + 1);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(rows.flat(2), 3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    // make the shading meet in the middle, where the ends of a skin touch
    const { position, normal } = geo.attributes;
    for (let i = 0; i < position.count; i++)
      if (Math.abs(position.getX(i)) < 0.01) {
        const n = new THREE.Vector3(0, normal.getY(i), normal.getZ(i)).normalize();
        normal.setXYZ(i, n.x, n.y, n.z);
      }
    return add(g, geo, material);
  };

  // Surfaces to draw on. Each takes two coordinates and how far to stand off the paint. A negative s is the passenger's side.
  const flip = (p, s) => (s < 0 ? [-p[0], p[1], p[2]] : p);
  const surface =
    (at, away) =>
    (a, b, out = 0) => {
      const p = at(a, b),
        e = 0.004,
        [u, v] = [at(a + e * (Math.abs(a) > 20 ? 250 : 1), b), at(a, b + e * (Math.abs(b) > 1 ? 250 : 1))].map((q) =>
          new THREE.Vector3(...q).sub(new THREE.Vector3(...p)),
        );
      const n = u.cross(v).normalize();
      if (n.dot(away(p)) < 0) n.negate();
      return { p: new THREE.Vector3(...p).addScaledVector(n, out), n };
    };
  const nose = surface(
      (s, y) => flip(lower(atNose(s), y), s),
      (p) => new THREE.Vector3(p[0], 0, 900),
    ),
    tail = surface(
      (s, y) => flip(lower(atTail(s), y), s),
      (p) => new THREE.Vector3(p[0], 0, -900),
    ),
    windshield = surface(
      (s, t) => flip(cabin(Math.abs(s), t), s),
      () => new THREE.Vector3(0, 1, 1),
    ),
    backlight = surface(
      (s, t) => flip(cabin(9 - Math.abs(s), t), s),
      () => new THREE.Vector3(0, 1, -1),
    );
  const flank = (side) =>
      surface(
        (z, y) => flip(lower(atSide(z), y), side),
        () => new THREE.Vector3(side, 0, 0),
      ),
    windows = (side) =>
      surface(
        (s, t) => flip(cabin(s, t), side),
        () => new THREE.Vector3(side, 0.2, 0),
      ),
    hood = (side) =>
      surface(
        (z, q) => flip(deck(z > 2297 ? atNose(find((s) => -atNose(s).z, 6, 0, -z)) : atSide(z), q), side),
        () => new THREE.Vector3(0, 1, 0),
      );

  // a panel between four corners: bottom left, bottom right, top right, top left
  const spot = ([bl, br, tr, tl], u, v) => [0, 1].map((i) => mix(mix(bl[i], br[i], u), mix(tl[i], tr[i], u), v));
  const panel = (g, on, corners, material, out = 3, n = 24, rows = 6) =>
    mesh(
      g,
      steps(0, 1, n).map((u) => steps(0, 1, rows).map((v) => on(...spot(corners, u, v), out).p.toArray())),
      material,
    );
  const line = (g, on, points, material, r, out = 0, seg = 60) =>
    pipe(
      g,
      material,
      points.map(([a, b]) => on(a, b, out).p.toArray()),
      r,
      seg,
    );
  // four straight sides joined by small round corners
  const frame = (g, on, corners, material, r, out = 3) => {
    const c = 0.06,
      side = (a, b) => steps(c, 1 - c, 10).map((t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)]);
    const loop = corners.flatMap((p, i) => side(p, corners[(i + 1) % 4]));
    return line(g, on, [...loop, loop[0]], material, r, out, 96);
  };
  const place = (o, on, a, b, out) => {
    const { p, n } = on(a, b, out);
    o.position.copy(p);
    o.lookAt(p.clone().add(n));
    return o;
  };
  const emblem = (g, on, a, b, r) => {
    place(add(g, new THREE.CylinderGeometry(r, r, 10, 56).rotateX(PI / 2), trim), on, a, b, 12);
    place(add(g, new THREE.TorusGeometry(r, r * 0.09, 12, 64), chrome), on, a, b, 17);
    place(add(g, badge(THREE, r * 0.98, 7), chrome), on, a, b, 15).userData.badge = true;
  };

  // the lower shell, closer together where it curves the most
  const shell = part('body-shell', 0, 700, 0);
  const half = [
    ...steps(0, 5.9, 34).map(atNose),
    ...steps(0, PI, 36).map((a) => atSide(FRONT + Math.cos(a) * ARCH)),
    ...steps(FRONT - ARCH - 1, REAR + ARCH + 1, 36).map(atSide),
    ...steps(0, PI, 36).map((a) => atSide(REAR + Math.cos(a) * ARCH)),
    ...steps(5.9, 0, 34).map(atTail),
  ];
  const levels = [...steps(0, 0.88, 20), 0.91, 0.94, 0.965, 0.985, 1];
  // one skin all the way around, from the tail to the nose and back, so no seam shows down the middle
  const lap = (stops) => [...stops.toReversed().map((at) => [at, -1]), ...stops.slice(1).map((at) => [at, 1])];
  mesh(
    shell,
    lap(half).map(([st, side]) => {
      const low = bottom(st.z),
        high = belt(st.z);
      return levels.map((v) => flip(lower(st, Math.max(low, mix(sill(st.z), high, v))), side));
    }),
    paint,
  );
  // the liner over each wheel reaches the sheet metal, is open at the bottom and has a wall behind the tire
  for (const side of [1, -1])
    for (const z0 of [FRONT, REAR]) {
      const arch = [
        [ARCH, -84],
        ...steps(0, PI, 40).map((a) => [Math.cos(a) * ARCH, Math.sin(a) * ARCH]),
        [-ARCH, -84],
      ];
      const liner = mesh(
        shell,
        arch.map(([z, y]) => {
          const [x] = lower(atSide(z0 + z), y);
          return [636, 780, x - 2].map((q) => [side * q, y, z0 + z]);
        }),
        trim,
      );
      liner.userData.liner = true;
      add(shell, new THREE.CircleGeometry(ARCH, 40, -0.2, PI + 0.4).rotateY(PI / 2), trim, side * 636, 0, z0);
    }
  const acrossTruck = steps(-1, 1, 28);
  mesh(
    shell,
    half.map((st) => acrossTruck.map((q) => flip(deck(st, Math.abs(q)), q))),
    paint,
  );
  // the cabin and the roof
  const around = [...steps(0, 2.5, 16), ...steps(2.6, 6.6, 34), ...steps(6.7, 9, 16)];
  mesh(
    shell,
    lap(around).map(([s, side]) => steps(0, 1, 12).map((t) => flip(cabin(s, t), side))),
    paint,
  );
  mesh(
    shell,
    around.map((s) => {
      const [x, y, z] = cabin(s, 1);
      return acrossTruck.map((q) => [x * q, y + roofCrown(z) * (1 - q * q), z]);
    }),
    paint,
  );
  // a lip over the rear window
  line(
    shell,
    backlight,
    steps(-1.9, 1.9, 24).map((s) => [s, 0.98]),
    paint,
    17,
    4,
  );

  for (const side of [1, -1]) {
    const on = flank(side);
    const gap = (points) => line(shell, on, points, trim, 2.6, 0.5, 70);
    gap(steps(-64, 742, 16).map((y) => [1235 - Math.max(0, y - 560) * 0.16, y]));
    gap(steps(-64, 748, 16).map((y) => [205, y]));
    gap([
      [-770, 764],
      [-748, 640],
      [-712, 500],
      [-660, 380],
      [-610, 270],
    ]);
    gap(steps(1235, -545, 20).map((z) => [z, -64]));
    panel(
      shell,
      on,
      [
        [1415, -124],
        [-545, -124],
        [-545, -68],
        [1415, -68],
      ],
      trim,
      2,
      30,
      2,
    );
    const strip = [
      [1395, -34],
      [-535, -34],
      [-535, 4],
      [1395, 4],
    ];
    panel(shell, on, strip, chrome, 9, 30, 3);
    for (const y of [-34, 4])
      line(
        shell,
        on,
        [1395, 700, 0, -535].map((z) => [z, y]),
        chrome,
        6,
        4,
      );
    // the lip around each wheel
    for (const z0 of [FRONT, REAR])
      line(
        shell,
        on,
        steps(0.03, PI - 0.03, 24).map((a) => [z0 + Math.cos(a) * (ARCH + 3), Math.sin(a) * (ARCH + 3)]),
        paint,
        7,
        0,
        80,
      );
    for (const z of [330, -590]) {
      place(add(shell, extrude(round(150, 58, 28), 4, 1), trim), on, z, 628, 1);
      place(add(shell, extrude(round(196, 26, 12), 20, 7), paint), on, z, 636, 24);
    }
    // where the hood meets the fender
    line(
      shell,
      hood(side),
      steps(1290, 2560, 26).map((z) => [z, 0.92]),
      trim,
      2.4,
      0.5,
    );
  }
  frame(
    shell,
    flank(-1),
    [
      [-1240, 590],
      [-1105, 590],
      [-1105, 715],
      [-1240, 715],
    ],
    trim,
    2,
    0.5,
  );

  // the front: grille, lower openings, fog lights and side markers
  const grille = part('grille', 0, 0, 520);
  const mouth = [
    [-1.2, 458],
    [1.2, 458],
    [1.44, 600],
    [-1.44, 600],
  ];
  const bar = (g, corners, v, material, r, out = 8) =>
    line(
      g,
      nose,
      steps(0.02, 0.98, 24).map((u) => spot(corners, u, v)),
      material,
      r,
      out,
    );
  panel(grille, nose, mouth, trim, 3);
  frame(grille, nose, mouth, chrome, 8, 7);
  for (const v of [0.26, 0.5, 0.74]) bar(grille, mouth, v, chrome, 5.5);
  emblem(grille, nose, 0, 529, 80);
  const intake = [
    [-1.3, 236],
    [1.3, 236],
    [1.46, 356],
    [-1.46, 356],
  ];
  panel(grille, nose, intake, trim, 3);
  frame(grille, nose, intake, chrome, 5, 5);
  for (const v of [0.25, 0.5, 0.75]) bar(grille, intake, v, m.black, 4, 4);
  panel(
    grille,
    nose,
    [
      [-1.9, 40],
      [1.9, 40],
      [2.0, 104],
      [-2.0, 104],
    ],
    trim,
    3,
  );
  const heads = part('headlights', 0, 200, 420);
  const tails = part('taillights', 0, 200, -420);
  for (const side of [1, -1]) {
    const mirror = (corners) => corners.map(([s, y]) => [s * side, y]);
    const vent = mirror([
      [1.95, 236],
      [3.95, 244],
      [4.05, 372],
      [1.85, 362],
    ]);
    panel(grille, nose, vent, trim, 3);
    bar(grille, vent, 0.55, chrome, 5, 5);
    bar(grille, vent, 0.02, chrome, 4, 4);
    place(add(grille, new THREE.TorusGeometry(40, 5, 12, 40), trim), nose, 2.5 * side, 138, 4);
    place(add(grille, new THREE.CylinderGeometry(38, 38, 8, 40).rotateX(PI / 2), lens), nose, 2.5 * side, 138, 3);
    panel(
      grille,
      nose,
      mirror([
        [4.5, 270],
        [5.35, 274],
        [5.35, 306],
        [4.5, 304],
      ]),
      amber,
      5,
      10,
      2,
    );

    // one clear lens around the corner, with two round lamps behind it
    const lamp = mirror([
      [1.4, 474],
      [4.45, 492],
      [4.95, 630],
      [1.66, 602],
    ]);
    panel(heads, nose, lamp, lens, 4, 36, 8);
    frame(heads, nose, lamp, trim, 4, 3);
    for (const [s, y, r] of [
      [2.12, 541, 53],
      [3.02, 550, 53],
    ]) {
      place(add(heads, new THREE.CylinderGeometry(r, r, 6, 48).rotateX(PI / 2), trim), nose, s * side, y, 5);
      place(add(heads, new THREE.TorusGeometry(r, 5, 12, 48), chrome), nose, s * side, y, 9);
      place(add(heads, new THREE.SphereGeometry(r * 0.68, 32, 20), bulb), nose, s * side, y, 2).scale.z = 0.5;
    }
    const cluster = mirror([
      [1.32, 506],
      [4.72, 516],
      [4.62, 664],
      [1.46, 656],
    ]);
    panel(tails, tail, cluster, red, 6, 36, 8);
    frame(tails, tail, cluster, red, 7, 1);
    panel(
      tails,
      tail,
      mirror([
        [1.62, 522],
        [2.42, 524],
        [2.42, 566],
        [1.62, 566],
      ]),
      pale,
      8,
      10,
      2,
    );
    panel(
      tails,
      tail,
      mirror([
        [2.9, 170],
        [4.3, 172],
        [4.3, 196],
        [2.9, 194],
      ]),
      red,
      5,
      14,
      2,
    );
    // the side of the liftgate
    line(
      shell,
      tail,
      steps(272, 750, 16).map((y) => [side * (2.6 - (y > 660 ? (y - 660) * 0.001 : 0)), y]),
      trim,
      3,
      1,
    );
  }

  // the back: liftgate, plate, badges and the dark lower bumper
  const gate = (points, r = 3) => line(shell, tail, points, trim, r, 1);
  gate(steps(-2.6, 2.6, 24).map((s) => [s, 272]));
  const recess = [
    [-0.8, 322],
    [0.8, 322],
    [0.8, 448],
    [-0.8, 448],
  ];
  panel(shell, tail, recess, trim, 2);
  place(add(shell, extrude(round(305, 110, 8), 4, 1), plate), tail, 0, 384, 6);
  panel(
    shell,
    tail,
    [
      [-5.6, -84],
      [5.6, -84],
      [5.6, 26],
      [-5.6, 26],
    ],
    trim,
    3,
    50,
    4,
  );
  emblem(shell, tail, 0, 588, 60);
  const word = (text, x0, y0, size) => {
    [...text].forEach((c, i) => {
      for (const stroke of LETTERS[c]) {
        const points = stroke.map(([u, v]) => {
          const x = x0 - (i * 1.32 + u) * size * 0.86;
          return [Math.sign(x) * find((s) => tailPlan.x(s), 6, 0, Math.abs(x)), y0 + v * size];
        });
        for (let j = 0; j + 1 < points.length; j++) line(shell, tail, [points[j], points[j + 1]], chrome, 2.6, 2, 2);
      }
    });
  };
  word('TOUAREG', 640, 446, 30);
  word('V8', -470, 446, 30);

  // 2,230 mm across both mirrors
  const mirrors = part('mirrors', 0, 700, 0);
  for (const s of [-1, 1]) {
    const cup = add(mirrors, extrude(round(212, 158, 52), 92, 34), paint, s * 1007, 850, 950);
    cup.rotation.y = s * 0.1;
    add(mirrors, extrude(round(178, 124, 40), 6, 2), glassMat, s * 1004, 850, 902).rotation.y = s * 0.1;
    add(mirrors, extrude(round(190, 22, 10), 84, 8), trim, s * 1006, 774, 950).rotation.y = s * 0.1;
    pipe(
      mirrors,
      trim,
      [
        [s * 850, 768, 985],
        [s * 925, 780, 970],
        [s * 990, 800, 955],
      ],
      20,
      20,
    );
  }

  const glass = part('glass', 0, 1000, 0);
  panel(
    glass,
    windshield,
    [
      [-2.2, 0.03],
      [2.2, 0.03],
      [2.2, 0.95],
      [-2.2, 0.95],
    ],
    glassMat,
    3,
    36,
    10,
  );
  panel(
    glass,
    backlight,
    [
      [-1.95, 0.1],
      [1.95, 0.1],
      [1.95, 0.9],
      [-1.95, 0.9],
    ],
    glassMat,
    3,
    36,
    10,
  );
  for (const side of [1, -1]) {
    const on = windows(side);
    const opening = [
      [2.72, 0.07],
      [6.42, 0.1],
      [6.06, 0.92],
      [2.72, 0.92],
    ];
    panel(glass, on, opening, trim, 1.5, 40, 10);
    for (const [a, b, c = a, d = b] of [
      [2.76, 3.93],
      [4.07, 4.93],
      [5.09, 6.36, 5.09, 6.02],
    ])
      panel(
        glass,
        on,
        [
          [a, 0.09],
          [b, b > 6 ? 0.12 : 0.09],
          [d, 0.9],
          [c, 0.9],
        ],
        glassMat,
        4,
        24,
        10,
      );
    frame(glass, on, opening, chrome, 5, 3);
  }
  // wipers
  for (const [a, b] of [
    [1.9, 0.5],
    [0.2, -1.2],
  ])
    line(
      glass,
      windshield,
      steps(0, 1, 8).map((t) => [mix(a, b, t), 0.13 + 0.05 * t]),
      trim,
      6,
      12,
    );
  line(
    glass,
    backlight,
    steps(0, 1.1, 8).map((s) => [-s, 0.16]),
    trim,
    7,
    14,
  );

  // the bars slide on low tracks; these are pushed together at the back, where they make one shape in the wind
  const bars = part('cross-bars', 0, 1150, 0);
  const roofAt = (x, z) => {
    const s = find((q) => roofZ(q), 0, 9, z);
    return roofEdge(z) + roofCrown(z) * (1 - (x / roofX(s)) ** 2);
  };
  for (const side of [1, -1])
    pipe(
      bars,
      trim,
      steps(260, -1400, 20).map((z) => [side * 566, roofAt(566, z) + 3, z]),
      9,
      60,
    );
  for (const z of [-1196, -1292]) {
    const y = roofAt(566, z);
    for (const side of [1, -1]) {
      const foot = add(bars, extrude(round(94, 62, 24), 44, 12), trim, side * 566, y + 36, z);
      foot.rotation.y = PI / 2;
    }
    const top = steps(-566, 566, 20).map((x) => [x, 62 + 22 * (1 - (x / 566) ** 2), 0]);
    // flat and wide, like a wing
    const wing = pipe(bars, trim, top, 17, 40);
    wing.position.set(0, y, z);
    wing.scale.z = 2.5;
  }
}
