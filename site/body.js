// body.js: the outside of the truck. Millimeters, same axes as driveline.js.
// VW publishes 4,754 x 1,928 x 1,726 mm and the wheelbase. Every curve between those points is drawn by eye from photos of
// 2004 to 2006 trucks. The body is two skins: the lower one up to the belt line, and the cabin with its windows above it.
// The hood, the doors and the liftgate are cut out of those skins, so each one opens and leaves a real hole.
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

// Cut a flat piece along the line where f is zero. A corner is a list of numbers, and every number is carried to the new corners.
export function split(piece, f) {
  const inside = [],
    outside = [],
    at = piece.map(f);
  for (let i = 0; i < piece.length; i++) {
    const j = (i + 1) % piece.length,
      [a, b] = [at[i], at[j]];
    (a >= 0 ? inside : outside).push(piece[i]);
    if (a >= 0 !== b >= 0) {
      const t = a / (a - b),
        corner = piece[i].map((v, n) => mix(v, piece[j][n], t));
      inside.push(corner);
      outside.push(corner);
    }
  }
  return [inside, outside].map((x) => (x.length > 2 ? x : null));
}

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
  const { flat, part, add, extrude, round, pipe, mat, m } = k;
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

  const skin = (rows) => {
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
    return geo;
  };
  const mesh = (g, rows, material) => add(g, skin(rows), material);
  // The same skin, cut into panels. marks gives each corner two extra numbers, u and v, that the cuts can use.
  // Each cut says where it applies (every test at or above zero) and who gets that piece: a list of [group, material, how far
  // inside the paint], or nothing for a hole. What no cut takes goes to rest.
  const U = 6,
    V = 7;
  const carve = (rows, marks, cuts, rest) => {
    const geo = skin(rows),
      { position, normal } = geo.attributes,
      flatMarks = marks.flat(),
      { array } = geo.index;
    const corner = (i) => {
      const p = [position.getX(i), position.getY(i), position.getZ(i)],
        n = [normal.getX(i), normal.getY(i), normal.getZ(i)],
        middle = [0, 300, Math.min(2300, Math.max(-1500, p[2]))],
        out = p.reduce((sum, v, j) => sum + (v - middle[j]) * n[j], 0) < 0 ? -1 : 1;
      return [...p, ...n.map((v) => v * out), ...flatMarks[i]];
    };
    // each triangle has to turn the same way its shading faces, or the paint is lit from the inside
    const outward = ([a, b, c]) => {
      const [u, w] = [b, c].map((p) => [p[0] - a[0], p[1] - a[1], p[2] - a[2]]);
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      return n[0] * a[3] + n[1] * a[4] + n[2] * a[5] < 0 ? [a, c, b] : [a, b, c];
    };
    let left = [];
    for (let i = 0; i < array.length; i += 3) left.push(outward([array[i], array[i + 1], array[i + 2]].map(corner)));
    const build = (pieces, owners) => {
      if (!pieces.length) return;
      for (const [g, material, deep = 0] of owners) {
        const p = [],
          n = [];
        for (const piece of pieces)
          for (let i = 1; i + 1 < piece.length; i++)
            for (const c of [piece[0], piece[i], piece[i + 1]]) {
              p.push(c[0] - c[3] * deep, c[1] - c[4] * deep, c[2] - c[5] * deep);
              n.push(c[3], c[4], c[5]);
            }
        const out = new THREE.BufferGeometry();
        out.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
        out.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
        add(g, out, material);
      }
    };
    for (const { where, to = [] } of cuts) {
      const taken = [];
      const next = [];
      for (const piece of left) {
        let inside = piece;
        for (const f of where) {
          const [yes, no] = split(inside, f);
          if (no) next.push(no);
          inside = yes;
          if (!inside) break;
        }
        if (inside) taken.push(inside);
      }
      left = next;
      build(taken, to);
    }
    build(left, rest);
  };
  // A panel that swings: everything put in the group turns around the hinge. Pieces from several parts can share one hinge.
  const hinges = new Map();
  const HINGE = {
    hood: { at: [0, 790, 1300], axis: 'x', angle: -0.95 },
    'door-front-left': { at: [884, 0, 1212], axis: 'y', angle: -1.08 },
    'door-front-right': { at: [-884, 0, 1212], axis: 'y', angle: 1.08 },
    'door-rear-left': { at: [892, 0, 196], axis: 'y', angle: -1.08 },
    'door-rear-right': { at: [-892, 0, 196], axis: 'y', angle: 1.08 },
    liftgate: { at: [0, 1188, -1560], axis: 'x', angle: 1.32 },
    glass: { at: [0, 1150, -1604], axis: 'x', angle: 0.95 },
    'cargo-floor': { at: [0, 266, -1186], axis: 'x', angle: 1.25 },
    emblem: { at: [0, 529, 2700], slide: [250, 10, 210] }, // off the front and to one side, so the opening shows
  };
  const hang = (g, name) => {
    const { at } = HINGE[name],
      pivot = new THREE.Group(),
      inner = new THREE.Group();
    pivot.userData = inner.userData = { id: g.userData.id };
    pivot.position.set(...at);
    inner.position.set(...at.map((v) => -v));
    pivot.add(inner);
    g.add(pivot);
    if (!hinges.has(name)) hinges.set(name, { ...HINGE[name], groups: [] });
    hinges.get(name).groups.push(pivot);
    return inner;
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
  const emblem = (g, on, a, b, r, out = 0) => {
    place(add(g, new THREE.CylinderGeometry(r, r, 10, 56).rotateX(PI / 2), trim), on, a, b, 12 + out);
    place(add(g, new THREE.TorusGeometry(r, r * 0.09, 12, 64), chrome), on, a, b, 17 + out);
    place(add(g, badge(THREE, r * 0.98, 7), chrome), on, a, b, 15 + out).userData.badge = true;
  };

  const shell = part('body-shell', 0, 700, 0),
    hoodPart = part('hood', 0, 700, 500),
    doorsPart = part('doors', 0, 0, 0),
    gatePart = part('liftgate', 0, 700, -500),
    glass = part('glass', 0, 1000, 0),
    hatchGlass = part('liftgate-glass', 0, 700, -900);
  // the two sides of a part, so a diagram can pull them apart
  const halves = (g) => {
    g.userData.wings = [];
    return [1, -1].map((side) => {
      const w = new THREE.Group();
      w.userData = { id: g.userData.id };
      g.add(w);
      g.userData.wings.push({ g: w, x: side * 700 });
      return w;
    });
  };
  const sideOf = (pair, side) => pair[side > 0 ? 0 : 1];
  const doorSides = halves(doorsPart),
    glassSides = halves(glass);
  const lid = hang(hoodPart, 'hood'),
    gate = hang(gatePart, 'liftgate'),
    hatch = hang(hang(hatchGlass, 'liftgate'), 'glass');
  const GAP = 2.5; // half of the gap around each panel
  // the doors: where the front and back edges run, in z at each height on the lower skin and in s on the cabin
  const frontEdge = (y) => 1235 - Math.max(0, y - 560) * 0.16;
  const backEdge = curve([
    [-64, -530],
    [0, -524],
    [100, -541],
    [200, -573],
    [270, -608],
    [380, -662],
    [500, -700],
    [640, -712],
    [764, -716],
  ]);
  const SILL = -64,
    PILLAR = 205;
  const DOORS = [1, -1].flatMap((side) => {
    const word = side > 0 ? 'left' : 'right';
    return [
      { name: `door-front-${word}`, side, front: frontEdge, back: () => PILLAR, s: [2.62, 4], glass: [2.76, 3.93] },
      { name: `door-rear-${word}`, side, front: () => PILLAR, back: backEdge, s: [4, 5.04], glass: [4.07, 4.97] },
    ].map((d) => ({ ...d, g: hang(sideOf(doorSides, side), d.name), window: hang(sideOf(glassSides, side), d.name) }));
  });
  // the liftgate: straight up between the tail lamps, then out to the corners of the rear window
  const gateEdge = (y) => 2.6 + Math.max(0, y - 668) * 0.0095;
  const GATE_LOW = 272,
    GATE_TOP = 6.95;
  const inTail = (v) => (v[U] === 99 ? -1 : gateEdge(v[1]) - Math.abs(v[U]));

  // the lower skin, closer together where it curves the most
  const half = [
    ...steps(0, 5.9, 34).map(atNose),
    ...steps(0, PI, 36).map((a) => atSide(FRONT + Math.cos(a) * ARCH)),
    ...steps(FRONT - ARCH - 1, REAR + ARCH + 1, 36).map(atSide),
    ...steps(0, PI, 36).map((a) => atSide(REAR + Math.cos(a) * ARCH)),
    ...steps(5.9, 0, 34).map(atTail),
  ];
  const tailMark = half.map((st, i) => (st.tail ? steps(5.9, 0, 34)[i - (half.length - 35)] : 99));
  const levels = [...steps(0, 0.88, 20), 0.91, 0.94, 0.965, 0.985, 1];
  // one skin all the way around, from the tail to the nose and back, so no seam shows down the middle
  const lap = (stops) => [...stops.toReversed().map((at) => [at, -1]), ...stops.slice(1).map((at) => [at, 1])];
  const doorCut = ({ side, front, back }, e) => [
    (v) => v[0] * side - 500,
    (v) => front(v[1]) - e - v[2],
    (v) => v[2] - back(v[1]) - e,
    (v) => v[1] - SILL - e,
  ];
  const lowerRows = lap(half.map((st, i) => ({ st, mark: tailMark[i] })));
  carve(
    lowerRows.map(([{ st }, side]) => {
      const low = bottom(st.z),
        high = belt(st.z);
      return levels.map((v) => flip(lower(st, Math.max(low, mix(sill(st.z), high, v))), side));
    }),
    lowerRows.map(([{ mark }, side]) => levels.map((v) => [mark === 99 ? 99 : mark * side, v])),
    [
      ...DOORS.flatMap((d) => [
        {
          where: doorCut(d, GAP),
          to: [
            [d.g, paint],
            [d.g, trim, 46],
          ],
        },
        { where: doorCut(d, -GAP) },
      ]),
      {
        where: [(v) => inTail(v) - 0.008, (v) => v[1] - GATE_LOW - GAP],
        to: [
          [gate, paint],
          [gate, trim, 44],
        ],
      },
      { where: [(v) => inTail(v) + 0.008, (v) => v[1] - GATE_LOW + GAP] },
    ],
    [[shell, paint]],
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
  // the top of the lower skin: the hood in front, a ledge around the cabin, and nothing where the cabin stands
  const cabinSide = (z) => baseX(find((s) => baseZ(s), 0, 9, z));
  const noseEdge = curve(
    steps(0, 5.9, 40)
      .map((s) => lower(atNose(s), belt(atNose(s).z)))
      .map(([x, , z]) => [x, z]),
  );
  const HOOD = 0.92,
    COWL = 1302;
  const inHood = (e) => [
    (v) => v[2] - COWL - e,
    (v) => HOOD - Math.abs(v[U]) - e / 850,
    (v) => noseEdge(Math.abs(v[0])) - 14 - e - v[2],
  ];
  carve(
    half.map((st) => acrossTruck.map((q) => flip(deck(st, Math.abs(q)), q))),
    half.map(() => acrossTruck.map((q) => [q, 0])),
    [
      {
        where: inHood(GAP),
        to: [
          [lid, paint],
          [lid, trim, 20],
        ],
      },
      { where: inHood(-GAP) },
      { where: [(v) => v[2] + 1900, (v) => 1284 - v[2], (v) => cabinSide(v[2]) - 8 - Math.abs(v[0])] },
      {
        where: [(v) => 782 - Math.abs(v[0]), (v) => -1690 - v[2]],
        to: [[gate, paint]],
      },
    ],
    [[shell, paint]],
  );
  // the cabin and the roof
  const around = [...steps(0, 2.5, 16), ...steps(2.6, 6.6, 34), ...steps(6.7, 9, 16)];
  const S = (v) => Math.abs(v[U]);
  const between = (a, b) => [(v) => S(v) - a, (v) => b - S(v)];
  const upright = (a, b) => [(v) => v[V] - a, (v) => b - v[V]];
  const onSide = (side) => (v) => v[U] * side;
  // the black around the side windows narrows toward the back
  const quarter = (v) => 6.42 - (v[V] - 0.1) * 0.44 - S(v);
  const cabinRows = lap(around);
  carve(
    cabinRows.map(([s, side]) => steps(0, 1, 12).map((t) => flip(cabin(s, t), side))),
    cabinRows.map(([s, side]) => steps(0, 1, 12).map((t) => [s * side, t])),
    [
      { where: [(v) => 2.17 - S(v), ...upright(0.04, 0.94)] },
      { where: [(v) => S(v) - 7.08, ...upright(0.11, 0.89)] },
      { where: [...between(5.12, 6.3), ...upright(0.13, 0.89), (v) => quarter(v) - 0.09] },
      ...DOORS.flatMap((d) => {
        const mine = onSide(d.side),
          [a, b] = d.s;
        return [
          { where: [mine, ...between(d.glass[0] + 0.02, d.glass[1] - 0.02), ...upright(0.1, 0.89)] },
          {
            where: [mine, ...between(Math.max(2.72, a + 0.01), b - 0.01), ...upright(0.07, 0.92)],
            to: [
              [d.g, trim],
              [d.g, trim, 26],
            ],
          },
          {
            where: [mine, ...between(a + 0.01, b - 0.01), ...upright(0, 0.965)],
            to: [
              [d.g, paint],
              [d.g, trim, 26],
            ],
          },
          { where: [mine, ...between(a - 0.01, b + 0.01), ...upright(0, 0.975)] },
        ];
      }),
      { where: [...between(5.05, 6.6), ...upright(0.08, 0.92), quarter], to: [[shell, trim]] },
      {
        where: [(v) => S(v) - GATE_TOP - 0.008],
        to: [
          [gate, paint],
          [gate, trim, 26],
        ],
      },
      { where: [(v) => S(v) - GATE_TOP + 0.008] },
    ],
    [[shell, paint]],
  );
  mesh(
    shell,
    around.map((s) => {
      const [x, y, z] = cabin(s, 1);
      return acrossTruck.map((q) => [x * q, y + roofCrown(z) * (1 - q * q), z]);
    }),
    paint,
  );
  // the edges you see when a panel is open: a strip from the paint toward the inside
  const edge = (g, points, deep, material = trim) =>
    mesh(
      g,
      points.map(({ p, n }) => [p.toArray(), p.clone().addScaledVector(n, -deep).toArray()]),
      material,
    );
  for (const d of DOORS) {
    const on = flank(d.side),
      up = windows(d.side),
      loop = (e, w) => [
        ...steps(SILL + e, 748, 18).map((y) => on(d.front(y) - e, y)),
        ...steps(0, 0.97 - w, 10).map((t) => up(d.s[0] + w, t)),
        ...steps(d.s[0] + w, d.s[1] - w, 10).map((s) => up(s, 0.97 - w)),
        ...steps(0.97 - w, 0, 10).map((t) => up(d.s[1] - w, t)),
        ...steps(748, SILL + e, 18).map((y) => on(d.back(y) + e, y)),
        ...steps(d.back(SILL) + e, d.front(SILL) - e, 14).map((z) => on(z, SILL + e)),
      ];
    edge(d.g, loop(GAP, 0.01), 46);
    edge(shell, loop(-GAP, -0.005), 74);
  }
  for (const [g, e, deep] of [
    [gate, GAP, 44],
    [shell, -GAP, 60],
  ])
    edge(
      g,
      [
        ...steps(752, GATE_LOW + e, 16).map((y) => tail(-gateEdge(y) + e / 400, y)),
        ...steps(-2.6 + e / 400, 2.6 - e / 400, 20).map((s) => tail(s, GATE_LOW + e)),
        ...steps(GATE_LOW + e, 752, 16).map((y) => tail(gateEdge(y) - e / 400, y)),
      ],
      deep,
    );
  for (const side of [1, -1]) {
    edge(
      lid,
      steps(COWL + GAP, 2560, 24).map((z) => hood(side)(z, HOOD - 0.003)),
      20,
    );
    edge(
      shell,
      steps(COWL - GAP, 2560, 24).map((z) => hood(side)(z, HOOD + 0.003)),
      46,
    );
  }
  edge(
    lid,
    steps(-HOOD, HOOD, 24).map((q) => hood(Math.sign(q) || 1)(COWL + GAP, Math.abs(q))),
    20,
  );
  // the inner fenders, from the edge of the hood opening down past the wheel
  for (const side of [1, -1])
    mesh(
      shell,
      steps(1256, 2330, 12).map((z) => {
        const [x, y] = hood(side)(z, HOOD + 0.01).p.toArray();
        return [
          [x, y - 40, z],
          [side * 640, 452, z],
          [side * 604, 400, z],
          [side * 590, 60, z],
        ];
      }),
      paint,
    );
  // plain floors and a wall behind the engine, so an open panel never shows the ground through the truck
  const slab = (w, tall, deep, x, y, z) => add(shell, new THREE.BoxGeometry(w, tall, deep), trim, x, y, z);
  slab(1520, 560, 8, 0, 440, 1252);
  slab(1500, 8, 2150, 0, 178, 180);
  slab(1270, 8, 246, 0, 262, -1063);
  for (const side of [1, -1]) slab(150, 8, 730, side * 635, 262, -1551);
  // the cargo floor: a stiff board with a handle at the back edge, over the spare tire well
  const board = hang(part('cargo-floor', 0, 560, 0), 'cargo-floor');
  add(board, flat(extrude(round(1112, 790, 24), 9, 2)), trim, 0, 262, -1585);
  add(board, flat(extrude(round(150, 46, 14), 5, 1)), m.black, 0, 268, -1946);
  // a lip over the rear window
  line(
    gate,
    backlight,
    steps(-1.9, 1.9, 24).map((s) => [s, 0.98]),
    paint,
    17,
    4,
  );

  for (const side of [1, -1]) {
    const on = flank(side);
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
    // the chrome strip is in three pieces, so two of them go with the doors
    for (const [g, a, b] of [
      [shell, 1395, 1240],
      [DOORS.find((d) => d.side === side).g, 1230, 210],
      [DOORS.findLast((d) => d.side === side).g, 200, -520],
    ]) {
      const strip = [
        [a, -34],
        [b, -34],
        [b, 4],
        [a, 4],
      ];
      panel(g, on, strip, chrome, 9, 14, 3);
      for (const y of [-34, 4])
        line(
          g,
          on,
          steps(a, b, 3).map((z) => [z, y]),
          chrome,
          6,
          4,
          30,
        );
    }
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
    for (const [i, z] of [330, -590].entries()) {
      const { g } = DOORS.filter((d) => d.side === side)[i];
      place(add(g, extrude(round(150, 58, 28), 4, 1), trim), on, z, 628, 1);
      place(add(g, extrude(round(196, 26, 12), 20, 7), paint), on, z, 636, 24);
    }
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
  emblem(part('grille-emblem', 0, 0, 640), nose, 0, 529, 80);
  // on a truck with the winch the emblem is a magnet over an opening; what shows inside is an estimate
  const magnetic = part('emblem-magnetic', 0, 0, 640);
  emblem(hang(magnetic, 'emblem'), nose, 0, 529, 80, 6);
  place(add(magnetic, new THREE.CylinderGeometry(76, 76, 3, 56).rotateX(PI / 2), m.black), nose, 0, 529, 14);
  place(add(magnetic, new THREE.TorusGeometry(76, 3.5, 10, 64), m.steel), nose, 0, 529, 15);
  place(add(magnetic, new THREE.CylinderGeometry(24, 24, 5, 40).rotateX(PI / 2), m.steel), nose, 0, 529, 15);
  place(add(magnetic, new THREE.CylinderGeometry(19, 19, 5, 40).rotateX(PI / 2), trim), nose, 0, 529, 16);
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
    // the lamp is in two pieces: the inner one is on the liftgate
    const onGate = hang(tails, 'liftgate');
    for (const [g, cluster] of [
      [
        onGate,
        [
          [1.32, 506],
          [2.56, 509],
          [2.56, 659],
          [1.46, 656],
        ],
      ],
      [
        tails,
        [
          [2.64, 509],
          [4.72, 516],
          [4.62, 664],
          [2.64, 659],
        ],
      ],
    ]) {
      panel(g, tail, mirror(cluster), red, 6, 22, 8);
      frame(g, tail, mirror(cluster), red, 6, 1);
    }
    panel(
      onGate,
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
  }

  // the back: liftgate, plate, badges and the dark lower bumper
  const recess = [
    [-0.8, 322],
    [0.8, 322],
    [0.8, 448],
    [-0.8, 448],
  ];
  panel(gate, tail, recess, trim, 2);
  place(add(gate, extrude(round(305, 110, 8), 4, 1), plate), tail, 0, 384, 6);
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
  emblem(gate, tail, 0, 588, 60);
  const word = (on, text, x0, y0, size) => {
    [...text].forEach((c, i) => {
      for (const stroke of LETTERS[c]) {
        const points = stroke.map(([u, v]) => {
          const x = x0 - (i * 1.32 + u) * size * 0.86;
          return [Math.sign(x) * find((s) => tailPlan.x(s), 6, 0, Math.abs(x)), y0 + v * size];
        });
        for (let j = 0; j + 1 < points.length; j++) line(on, tail, [points[j], points[j + 1]], chrome, 2.6, 2, 2);
      }
    });
  };
  // the name is its own part, so a truck can wear the same seven letters in another order
  for (const [id, text] of [
    ['name-touareg', 'TOUAREG'],
    ['name-rageout', 'RAGEOUT'],
  ])
    word(hang(part(id, 0, 700, -640), 'liftgate'), text, 640, 446, 30);
  word(gate, 'V8', -470, 446, 30);

  // 2,230 mm across both mirrors
  const mirrors = part('mirrors', 0, 700, 0);
  const mirrorSides = halves(mirrors);
  for (const s of [-1, 1]) {
    const arm = hang(sideOf(mirrorSides, s), s > 0 ? 'door-front-left' : 'door-front-right');
    const cup = add(arm, extrude(round(212, 158, 52), 92, 34), paint, s * 1007, 850, 950);
    cup.rotation.y = s * 0.1;
    add(arm, extrude(round(178, 124, 40), 6, 2), glassMat, s * 1004, 850, 902).rotation.y = s * 0.1;
    add(arm, extrude(round(190, 22, 10), 84, 8), trim, s * 1006, 774, 950).rotation.y = s * 0.1;
    pipe(
      arm,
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
    hatch,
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
    const pane = (g, a, b, low, c = a, d = b) =>
      panel(
        g,
        on,
        [
          [a, 0.09],
          [b, low],
          [d, 0.9],
          [c, 0.9],
        ],
        glassMat,
        4,
        24,
        10,
      );
    pane(glass, 5.1, 6.36, 0.12, 5.1, 6.02);
    const mine = DOORS.filter((d) => d.side === side);
    for (const d of mine) pane(d.window, ...d.glass, 0.09);
    // the chrome around the windows, in one piece per door
    for (const [g, a, b] of [
      [mine[0].window, 2.72, 3.985],
      [mine[1].window, 4.015, 5.025],
    ])
      for (const t of [0.07, 0.92])
        line(
          g,
          on,
          steps(a, b, 8).map((s) => [s, t + (t < 0.5 ? (s - 2.72) * 0.008 : 0)]),
          chrome,
          5,
          3,
          40,
        );
    line(
      mine[0].window,
      on,
      steps(0.07, 0.92, 6).map((t) => [2.72, t]),
      chrome,
      5,
      3,
      24,
    );
    line(
      glass,
      on,
      [
        ...steps(5.055, 6.36, 8).map((s) => [s, 0.07 + (s - 2.72) * 0.008]),
        ...steps(0.14, 0.88, 8).map((t) => [6.42 - (t - 0.1) * 0.44, t]),
        ...steps(6.0, 5.055, 6).map((s) => [s, 0.92]),
      ],
      chrome,
      5,
      3,
      80,
    );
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
    hatch,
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
  return hinges;
}
