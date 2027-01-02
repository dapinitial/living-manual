// body.js: the outside of the truck. Millimeters, same axes as driveline.js.
// VW publishes 4,754 x 1,928 x 1,726 mm and the wheelbase. Every curve between those points is drawn by eye from photos of
// 2004 to 2006 trucks, and the main points are measured from one (see tests/body.test.mjs). The body is two skins: the lower one up to the belt line, and the cabin with its windows above it.
// The hood, the doors and the liftgate are cut out of those skins, so each one opens and leaves a real hole.

import { crossBar } from './bars.js';
import { buildBay } from './bay.js';
import { buildBoards } from './boards.js';
import { CAMERA_HINGES } from './cameras.js';
import { buildCargoArea, SEAT_HINGES } from './cargo.js';
import { badge } from './corners.js';
import { buildDoorPanels } from './doors.js';
import { buildFront, lampDepth } from './front.js';
import { buildHandles, HANDLE_Y, handleHole } from './handles.js';
import { wideWord } from './lettering.js';
import { buildLifts } from './lifts.js';
import { buildCargo } from './mats.js';
import { plateFace } from './plate.js';
import { buildTowEyes, RECOVERY_HINGES } from './recovery.js';
import { buildRoof, SUNROOF, sunroofHole } from './roof.js';
import { buildStickers } from './stickers.js';
import { STOWAGE_HINGES } from './stowage.js';
import { buildTail, LIP, lipTop, POCKET } from './tail.js';
import { buildWashers, WASHER_HINGE } from './washers.js';
import { frontWindow } from './windows.js';

const PI = Math.PI;
const FRONT = 1865,
  REAR = -990,
  ARCH = 462,
  ARCH_Y = 45, // the wheel openings are centered a little above the wheels, and a little ahead of them
  ARCH_F = FRONT + 30,
  ARCH_R = REAR + 30,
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
    // this runs millions of times while the truck is built, so it is a plain loop
    let i = 0;
    while (x[i + 1] <= v) i++;
    const h = x[i + 1] - x[i],
      s = (v - x[i]) / h,
      r = 1 - s;
    return (
      y[i] * (1 + 2 * s) * r * r +
      t[i] * h * s * r * r +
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
  // most cuts miss most pieces, and then there is nothing to work out
  if (at.every((v) => v >= 0)) return [piece, null];
  if (at.every((v) => v < 0)) return [null, piece];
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
  [2, 530, 66],
  [3, 672, 147],
  [4, 758, 233],
  [5, 818, 322],
  [5.5, 841, 363],
  [5.75, 852, 384],
  [6, 862, 405],
];
const TAIL_PLAN = [
  [0, 0, 0],
  [1, 300, 14],
  [2, 540, 55],
  [3, 700, 155],
  [4, 805, 290],
  [5, 888, 430],
  [5.5, 920, 500],
  [5.75, 930, 535],
  [6, 936, 570],
];
const plan = (rows) => ({ x: column(rows, 1), back: column(rows, 2) });
const nosePlan = plan(NOSE_PLAN),
  tailPlan = plan(TAIL_PLAN);
const sideX = curve([
  [-1422, 936],
  [-1300, 942],
  [-1000, 949],
  [1400, 952],
  [1900, 951],
  [2050, 943],
  [2150, 930],
  [2250, 908],
  [2310, 886],
  [2357, 862],
]);
// how far the face and the tail reach at each height
const noseAt = curve([
  [-20, 2640],
  [60, 2735],
  [180, NOSE],
  [300, 2752],
  [404, 2722],
  [498, 2682],
  [588, 2608],
  [640, 2570],
]);
const tailAt = curve([
  [-130, -1890],
  [-60, -1950],
  [60, -1988],
  [160, TAIL],
  [280, -1984],
  [330, -1960],
  [560, -1960],
  [700, -1944],
  [840, -1905],
]);
const swell = curve([
  [-130, 0.955],
  [0, 0.98],
  [200, 0.998],
  [460, 1],
  [640, 0.985],
  [840, 0.94],
]);
const belt = curve([
  [TAIL, 770],
  [-1890, 812],
  [-1700, 826],
  [-1200, 830],
  [-615, 815],
  [144, 793],
  [1289, 762],
  [1473, 732],
  [1783, 688],
  [2148, 626],
  [2340, 598],
  [2510, 593],
  [2600, 591],
  [NOSE, 590],
]);
const sill = curve([
  [TAIL, 74], // the back bumper arches over the exhaust tips, then comes down by the wheel
  [-1860, 84],
  [-1780, 52],
  [-1680, 0],
  [-1452, -25],
  [1420, -35],
  [2327, -12],
  [NOSE, 0],
]);
// the lower edge of the paint: everything below it is black plastic
const clad = curve([
  [TAIL, 240],
  [-1452, 240],
  [-1440, 128],
  [1500, 128],
  [2280, 206],
  [2380, 212],
  [2460, 198],
  [2560, 142],
  [2640, 118],
  [NOSE, 110],
]);
export const paintEdge = clad;
const bottom = (z) => {
  const d = Math.min(Math.abs(z - ARCH_F), Math.abs(z - ARCH_R));
  return Math.max(sill(z), d < ARCH ? ARCH_Y + Math.sqrt(ARCH * ARCH - d * d) : -1e9);
};

// a station is one upright line on the lower shell; ease says how much it follows the lean of the face or the tail
const ease = (s) => (s <= 3.5 ? 1 : (1 + Math.cos((PI * (s - 3.5)) / 2.5)) / 2);
// the lean of the face fades toward the wheel, slowly enough that the corner never folds back over itself
const atNose = (s) => {
  const back = nosePlan.back(Math.abs(s)),
    u = Math.min(1, (nosePlan.back(6) - back) / 345); // the lean starts and ends gently, so neither the fender nor the hood shows a bend
  return { x: nosePlan.x(Math.abs(s)), z: NOSE - back, nose: u * u * (3 - 2 * u) };
};
const atTail = (s) => ({ x: tailPlan.x(Math.abs(s)), z: TAIL + tailPlan.back(Math.abs(s)), tail: ease(Math.abs(s)) });
const atSide = (z) => ({ x: sideX(z), z });
function lower({ x, z, nose = 0, tail = 0 }, y) {
  // the sheet metal flares out around each wheel
  const d = Math.min(Math.hypot(z - ARCH_F, y - ARCH_Y), Math.hypot(z - ARCH_R, y - ARCH_Y)),
    flare = 11 * (1 - nose) * (1 - tail) * Math.exp(-(((d - ARCH - 6) / 84) ** 2));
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
  [1370, 34],
  [1700, 68],
  [2123, 82],
  [2340, 72],
  [2440, 56],
  [2510, 34],
  [2560, 13],
  [2585, 0],
]);
// the hood, and the ledge the cabin stands on. q runs from the middle (0) to the edge (1); the hood is raised between two creases
function deck(station, q) {
  const edgeY = belt(station.z),
    [x, , at] = lower(station, edgeY), // the face leans back, so the crown follows where the metal really is
    crease = mix(720, 390, Math.min(1, Math.max(0, (at - 1250) / 1330))),
    ahead = Math.min(1, Math.max(0, (2560 - at) / 400)),
    raised = at > 1000 ? (32 * ahead * (1 - q ** 8)) / (1 + Math.exp((x * q - crease) / 15)) : 0;
  return [x * q, edgeY + (crown(at) + raised) * (1 - q ** 2.6), at];
}

// The cabin: s, then half width and z at the belt line, then the same at the edge of the roof. s = 0 is the middle of the
// windshield, 2.5 the front pillar, 4 and 5 the door pillars, 6.6 the last pillar and 9 the middle of the rear window.
const CABIN = [
  [0, 0, 1368, 0, 690],
  [1, 400, 1362, 330, 686],
  [2, 700, 1352, 556, 672],
  [2.5, 840, 1335, 620, 645],
  [3, 872, 1120, 642, 470],
  [4, 880, 200, 655, 130],
  [5, 874, -778, 650, -722],
  [6, 852, -1290, 630, -1040],
  [6.6, 798, -1560, 598, -1290],
  [7.2, 712, -1690, 532, -1400],
  [8, 450, -1850, 350, -1510],
  [9, 0, -1890, 0, -1540],
];
const [baseX, baseZ, roofX, roofZ] = [1, 2, 3, 4].map((i) => column(CABIN, i));
const roofEdge = curve([
  [-1540, 1198],
  [-1260, 1253],
  [-700, 1291],
  [-330, 1300],
  [130, 1296],
  [440, 1270],
  [600, 1236],
  [690, 1210],
]);
const roofCrown = curve([
  [-1540, 0],
  [-1400, 22],
  [-700, 34],
  [0, 34],
  [400, 26],
  [690, 0],
]);
function cabin(s, t) {
  const low = belt(baseZ(s)) - 25,
    high = roofEdge(roofZ(s)),
    bulge = Math.sin(PI * t),
    end = s < 2.5 ? 1 - s / 2.5 : s > 6.6 ? -(s - 6.6) / 2.4 : 0,
    // the windshield and its pillars bow forward, and the bow fades out along the front door
    fade = Math.min(1, Math.max(0, (s - 2.3) / 1.5)),
    bow = s > 6.6 ? 26 * end : 42 * (1 - fade * fade * (3 - 2 * fade));
  return [
    mix(baseX(s), roofX(s), t) + 24 * bulge * (1 - Math.abs(end)),
    mix(low, high, t),
    mix(baseZ(s), roofZ(s), t) + bulge * bow,
  ];
}

// what the rest of the truck has to fit inside
const find = (f, a, b, goal) => {
  // f falls from a to b
  for (let i = 0; i < 28; i++) {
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
      if (z > ARCH_F + ARCH) return lower(atNose(find((s) => -lower(atNose(s), y)[2], 6, 0, -z)), y)[0];
      if (z < ARCH_R - ARCH) return lower(atTail(find((s) => lower(atTail(s), y)[2], 6, 0, z)), y)[0];
      return lower(atSide(z), y)[0];
    }
    const t = (s) => Math.min(1, Math.max(0, (y - belt(baseZ(s)) + 25) / (roofEdge(roofZ(s)) - belt(baseZ(s)) + 25)));
    const s = find((q) => cabin(q, t(q))[2], 0, 9, z);
    return cabin(s, t(s))[0];
  },
};

// the letters on the liftgate, as strokes in a box 1 wide and 1 high
export const LETTERS = {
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
  S: [
    [
      [1, 0.8],
      [0.75, 1],
      [0.25, 1],
      [0, 0.78],
      [0.2, 0.55],
      [0.8, 0.45],
      [1, 0.22],
      [0.75, 0],
      [0.25, 0],
      [0, 0.2],
    ],
  ],
  C: [
    [
      [1, 0.8],
      [0.75, 1],
      [0.25, 1],
      [0, 0.75],
      [0, 0.25],
      [0.25, 0],
      [0.75, 0],
      [1, 0.2],
    ],
  ],
  P: [
    [
      [0, 0],
      [0, 1],
      [0.75, 1],
      [1, 0.74],
      [0.75, 0.45],
      [0, 0.45],
    ],
  ],
  I: [
    [
      [0.5, 0],
      [0.5, 1],
    ],
  ],
  N: [
    [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
    ],
  ],
  L: [
    [
      [0, 1],
      [0, 0],
      [1, 0],
    ],
  ],
  1: [
    [
      [0.2, 0.8],
      [0.55, 1],
      [0.55, 0],
    ],
  ],
  2: [
    [
      [0, 0.78],
      [0.25, 1],
      [0.75, 1],
      [1, 0.75],
      [0, 0],
      [1, 0],
    ],
  ],
  5: [
    [
      [0.95, 1],
      [0.08, 1],
      [0, 0.55],
      [0.7, 0.6],
      [1, 0.32],
      [0.75, 0],
      [0.25, 0],
      [0, 0.18],
    ],
  ],
  6: [
    [
      [0.95, 0.86],
      [0.7, 1],
      [0.25, 1],
      [0, 0.72],
      [0, 0.25],
      [0.25, 0],
      [0.75, 0],
      [1, 0.28],
      [0.75, 0.55],
      [0, 0.45],
    ],
  ],
  '/': [
    [
      [0.1, 0],
      [0.9, 1],
    ],
  ],
};

export function buildBody(THREE, k) {
  const { flat, part, add, extrude, round, pipe, poly, mat, m } = k;
  const paint = new THREE.MeshPhysicalMaterial({
      color: 0x9aa1a5,
      metalness: 0.5,
      roughness: 0.42,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      side: THREE.DoubleSide,
    }),
    trim = mat(0x1d1f21, 0, 0.75),
    // clear or tinted: how much of what is behind it you see
    clearer = (color, solid, rough = 0.06) => {
      const o = mat(color, 0.1, rough);
      Object.assign(o, { transparent: true, opacity: solid, depthWrite: false, forceSinglePass: true });
      return o;
    },
    glassMat = clearer(0x0a0e10, 0.56),
    darkGlass = clearer(0x050607, 0.84), // the windows behind the front doors
    shieldGlass = clearer(0x10201c, 0.44), // the windshield, a little green
    netting = clearer(0x0b0c0d, 0.82, 0.95),
    lens = mat(0xaab3b8, 0.55, 0.16),
    clear = mat(0xe2e6e7, 0.25, 0.12),
    bulb = mat(0x4d5a63, 0.5, 0.08),
    red = mat(0xa01217, 0.1, 0.2),
    amber = mat(0xe8780c, 0, 0.35),
    plate = mat(0xd8dad8, 0, 0.6),
    chrome = mat(0xd4d8da, 0.85, 0.18),
    boxMat = mat(0x2b2e31, 0.1, 0.5);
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
  const carve = (rows, marks, cuts, rest, shading) => {
    const geo = skin(rows),
      { position, normal } = geo.attributes,
      flatMarks = marks.flat(),
      { array } = geo.index;
    if (shading) normal.array.set(shading.flat(2));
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
        const outside = [];
        for (const f of where) {
          const [yes, no] = split(inside, f);
          if (no) outside.push(no);
          inside = yes;
          if (!inside) break;
        }
        // a piece the cut misses stays whole, which saves thousands of slivers
        next.push(...(inside ? outside : [piece]));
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
    hood: { at: [0, 790, 1380], axis: 'x', angle: -0.95 },
    'door-front-left': { at: [884, 0, 1290], axis: 'y', angle: -1.08 },
    'door-front-right': { at: [-884, 0, 1290], axis: 'y', angle: 1.08 },
    'door-rear-left': { at: [892, 0, 196], axis: 'y', angle: -1.08 },
    'door-rear-right': { at: [-892, 0, 196], axis: 'y', angle: 1.08 },
    liftgate: { at: [0, 1160, -1525], axis: 'x', angle: 1.56 },
    // the glass turns on the same line as the hatch, and stops a little past it when the hatch is already open
    glass: { at: [0, 1160, -1525], axis: 'x', angle: 1.2, on: 'liftgate', limit: 1.69 },
    'cargo-floor': { at: [0, 266, -1186], axis: 'x', angle: 1.25 },
    ...SEAT_HINGES,
    ...STOWAGE_HINGES,
    ...RECOVERY_HINGES,
    ...CAMERA_HINGES,
    washers: WASHER_HINGE,
    // the mats lift out, and are out of sight when they are out
    mats: { at: [0, 134, 0], slide: [0, 90, 0], goes: true },
    'mats-cargo': { at: [0, 280, -1400], slide: [0, 130, -500], goes: true },
    panels: { at: [0, -200, 1400], slide: [0, -260, 0], goes: true }, // the underbody panels drop down
    'driver-seat': { at: [372, 150, 90], axis: 'x', angle: -0.85 }, // to reach the battery
    // the heating wires, which are inside the leather
    heaters: { at: [0, 0, 0], slide: [0, 0, 0], comes: true, indoors: true },
    // the engine covers lift off, and so do the covers over the timing belt
    covers: { at: [0, 0, 0], slide: [0, 260, 0], goes: true },
    'covers-timing': { at: [0, 0, 0], slide: [0, 220, 40], goes: true },
    beads: { at: [0, 0, 0], slide: [0, 0, 0], comes: true, indoors: true }, // the bead covers on the front seats
    party: { at: [0, 0, 0], slide: [0, 0, 0], comes: true, indoors: true }, // the stove, the mirror ball and the string lights
    blanket: { at: [0, 0, 0], slide: [0, 0, 0], comes: true, indoors: true }, // spread out with the wine
    emblem: { at: [0, 498, 2682], slide: [250, 10, 210] }, // off the front and to one side, so the opening shows
  };
  // everything on a door goes with it when the doors come off: out to the side, then out of sight
  HINGE['doors-off'] = {
    at: [0, 0, 0],
    moves: (g, open) => {
      g.position.x = g.userData.side * 800 * open;
      g.visible = open < 0.98;
    },
  };
  const hang = (g, name) => {
    if (name.startsWith('door-')) {
      g = hang(g, 'doors-off');
      g.parent.userData.side = name.endsWith('left') ? 1 : -1;
    }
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
  // put a part that is already drawn on a hinge
  const hangAll = (id, name) => {
    const g = k.parts.get(id),
      pieces = [...g.children];
    hang(g, name).add(...pieces);
  };
  hangAll('engine-cover', 'covers');
  hangAll('timing-covers', 'covers-timing');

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
        (z, q) => flip(deck(z > ARCH_F + ARCH ? atNose(find((s) => -atNose(s).z, 6, 0, -z)) : atSide(z), q), side),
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
    hatchGlass = part('liftgate-glass', 0, 700, -900),
    sunShades = part('sun-shades', 0, 900, 0);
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
    glassSides = halves(glass),
    shades = halves(sunShades);
  const lid = hang(hoodPart, 'hood'),
    gate = hang(gatePart, 'liftgate'),
    hatch = hang(hang(hatchGlass, 'liftgate'), 'glass');
  const arch = frontWindow(THREE, cabin);
  const SAIL = 962; // the black corner behind the mirror ends here, and the glass starts
  const GAP = 2.5; // half of the gap around each panel
  // the doors: where the front and back edges run, in z at each height on the lower skin and in s on the cabin
  const frontEdge = (y) => 1314 - Math.max(0, y - 600) * 0.12;
  // the back edge of the back door follows the wheel opening up to its top, then leans forward to the chrome
  const backEdge = curve([
    [-64, -487],
    [45, -476],
    [130, -483],
    [200, -502],
    [270, -534],
    [350, -616],
    [420, -706],
    [455, -780],
    [478, -852],
    [500, -869],
    [560, -862],
    [660, -838],
    [800, -806],
  ]);
  const SILL = -8,
    PILLAR = 205;
  const DOORS = [1, -1].flatMap((side) => {
    const word = side > 0 ? 'left' : 'right';
    return [
      {
        name: `door-front-${word}`,
        side,
        front: frontEdge,
        back: () => PILLAR,
        s: [2.62, 4],
        glass: [2.76, 3.93],
        handle: PILLAR + 145,
      },
      {
        name: `door-rear-${word}`,
        side,
        front: () => PILLAR,
        back: backEdge,
        s: [4, 5.04],
        glass: [4.07, 4.97],
        handle: backEdge(HANDLE_Y) + 155,
      },
    ].map((d) => ({ ...d, g: hang(sideOf(doorSides, side), d.name), window: hang(sideOf(glassSides, side), d.name) }));
  });
  // the liftgate: straight up between the tail lamps, then out to the corners of the rear window
  const gateEdge = (y) => 2.6 + Math.max(0, y - 752) * 0.0166;
  const GATE_LOW = 300,
    GATE_TOP = 6.95;
  const inTail = (v) => (v[U] === 99 ? -1 : gateEdge(v[1]) - Math.abs(v[U]));

  // the lower skin, closer together where it curves the most
  const half = [
    ...steps(0, 5.9, 76).map(atNose),
    ...steps(0, PI, 36).map((a) => atSide(ARCH_F + Math.cos(a) * ARCH)),
    ...steps(ARCH_F - ARCH - 1, ARCH_R + ARCH + 1, 36).map(atSide),
    ...steps(0, PI, 36).map((a) => atSide(ARCH_R + Math.cos(a) * ARCH)),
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
  const under = (v) => clad(v[2]) - v[1];
  // the round opening in the grille behind the emblem, wide enough for a hand. Its size is an estimate.
  const HAND = { y: 498, r: 66, lean: nose(0, 498).n.z }; // the grille leans back, so the opening is round along its slope
  const inHand = (v) => (v[2] > 2400 ? HAND.r - Math.hypot(v[0], (v[1] - HAND.y) / HAND.lean) : -1);
  // inside a headlight, by how far around the corner a point is
  const turnOf = (x, z) => Math.atan2(Math.abs(x), z - 1900);
  const inLamp = (v) => {
    if (v[2] < 2320 || v[1] < 430 || v[1] > 610) return -1;
    const s = find((q) => -turnOf(nose(q, v[1]).p.x, nose(q, v[1]).p.z), 1.2, 6, -turnOf(v[0], v[2]));
    return lampDepth(s, v[1]);
  };
  const lowerRows = lap(half.map((st, i) => ({ st, mark: tailMark[i] })));
  const heights = (st) => {
    const low = bottom(st.z),
      high = belt(st.z);
    return levels.map((v) => Math.max(low, mix(sill(st.z), high, v)));
  };
  // Which way the metal faces, from the curves themselves: the wheel openings bunch the triangles up, and shading worked out
  // from those shows a crease. Both directions follow the belt line, so they stay on the surface.
  const facing = lowerRows.map(([{ st }, side], i) =>
    heights(st).map((y) => {
      const down = belt(st.z) - y,
        at = ([row, way], drop) => new THREE.Vector3(...flip(lower(row.st, belt(row.st.z) - Math.max(0, drop)), way));
      const along = at(lowerRows[Math.min(i + 1, lowerRows.length - 1)], down).sub(
          at(lowerRows[Math.max(0, i - 1)], down),
        ),
        up = at([{ st }, side], down - 2).sub(at([{ st }, side], down + 2));
      return along.cross(up).normalize().toArray();
    }),
  );
  carve(
    lowerRows.map(([{ st }, side]) => heights(st).map((y) => flip(lower(st, y), side))),
    lowerRows.map(([{ mark }, side]) => levels.map((v) => [mark === 99 ? 99 : mark * side, v])),
    [
      ...DOORS.flatMap((d) => [
        {
          where: [...doorCut(d, GAP), ...handleHole(d.handle)],
          to: [[d.g, trim, 46]],
        },
        {
          where: [...doorCut(d, GAP), under],
          to: [[d.g, trim]],
        },
        {
          where: doorCut(d, GAP),
          to: [
            [d.g, paint],
            [d.g, trim, 46],
          ],
        },
        { where: doorCut(d, -GAP) },
      ]),
      // the pocket for the license plate
      {
        where: [
          (v) => -1850 - v[2],
          (v) => POCKET.x - Math.abs(v[0]),
          (v) => v[1] - POCKET.low,
          (v) => POCKET.high - v[1],
        ],
      },
      {
        where: [(v) => inTail(v) - 0.008, (v) => v[1] - GATE_LOW - GAP],
        to: [
          [gate, paint],
          [gate, trim, 44],
        ],
      },
      { where: [(v) => inTail(v) + 0.008, (v) => v[1] - GATE_LOW + GAP] },
      // the middle of the back bumper under its lip, which tail.js draws
      { where: [(v) => -1800 - v[2], (v) => LIP.half - Math.abs(v[0]), (v) => lipTop(v[0]) - v[1]] },
      { where: [inHand] },
      { where: [inLamp] },
      { where: [under], to: [[shell, trim]] },
    ],
    [[shell, paint]],
    facing,
  );
  // the liner over each wheel reaches the sheet metal, is open at the bottom and has a wall behind the tire
  for (const side of [1, -1])
    for (const z0 of [ARCH_F, ARCH_R]) {
      const wall = z0 === ARCH_R ? 695 : 636; // the rear one covers the top of the strut, just inside the tire
      const arch = [...steps(-0.16, PI + 0.16, 46).map((a) => [Math.cos(a) * ARCH, ARCH_Y + Math.sin(a) * ARCH])];
      const liner = mesh(
        shell,
        arch.map(([z, y]) => {
          const [x] = lower(atSide(z0 + z), y);
          return [wall, 780, x - 2].map((q) => [side * q, y, z0 + z]);
        }),
        trim,
      );
      liner.userData.liner = true;
      add(shell, new THREE.CircleGeometry(ARCH, 40, -0.2, PI + 0.4).rotateY(PI / 2), trim, side * wall, ARCH_Y, z0);
    }
  // the sill you step over, from the front door to the rear wheel: paint outside, black trim with a metal strip inside
  for (const side of [1, -1]) {
    const sillOf = (points, material) =>
      mesh(
        shell,
        [1330, 900, 400, -100, -480].map((z) => points.map(([x, y]) => [side * x, y, z])),
        material,
      );
    sillOf(
      [
        [900, -30],
        [900, 52],
        [874, 82],
        [848, 94],
      ],
      paint,
    );
    sillOf(
      [
        [848, 94],
        [842, 140],
        [828, 150],
        [760, 150],
        [700, 136],
        [690, 100],
        [848, 94], // closed underneath
      ],
      trim,
    );
    add(shell, new THREE.BoxGeometry(44, 2, 620), chrome, side * 794, 151.5, 620);
  }
  const acrossTruck = steps(-1, 1, 64);
  // the top of the lower skin: the hood in front, a ledge around the cabin, and nothing where the cabin stands
  const cabinSide = (z) => baseX(find((s) => baseZ(s), 0, 9, z));
  const noseEdge = curve(
    steps(0, 5.9, 80)
      .map((s) => lower(atNose(s), belt(atNose(s).z)))
      .map(([x, , z]) => [x, z]),
  );
  const HOOD = 0.92,
    COWL = 1382;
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
      // the black panel under the wipers, up against the windshield
      { where: [(v) => COWL - GAP - 6 - v[2], (v) => v[2] - 1296, (v) => 694 - Math.abs(v[0])], to: [[shell, trim]] },
      { where: [(v) => v[2] + 1900, (v) => 1362 - v[2], (v) => cabinSide(v[2]) - 8 - Math.abs(v[0])] },
      {
        where: [(v) => 782 - Math.abs(v[0]), (v) => -1640 - v[2]],
        to: [[gate, paint]],
      },
    ],
    [[shell, paint]],
  );
  // the cabin and the roof
  const around = [...steps(0, 2.5, 16), ...steps(2.6, 4, 24), ...steps(4.1, 6.6, 22), ...steps(6.7, 9, 16)];
  const S = (v) => Math.abs(v[U]);
  const between = (a, b) => [(v) => S(v) - a, (v) => b - S(v)];
  const upright = (a, b) => [(v) => v[V] - a, (v) => b - v[V]];
  const onSide = (side) => (v) => v[U] * side;
  // the black around the side windows narrows toward the back
  const quarter = (v) => 5.88 + (v[V] - 0.1) * 0.2 - S(v);
  const cabinRows = lap(around);
  // under the chrome over the front door window, by at least mm
  const inArch = (mm) => (v) => arch.inside(v[2], v[1]) - mm;
  carve(
    cabinRows.map(([s, side]) => steps(0, 1, 12).map((t) => flip(cabin(s, t), side))),
    cabinRows.map(([s, side]) => steps(0, 1, 12).map((t) => [s * side, t])),
    [
      { where: [(v) => 1.97 + v[V] * 0.2 - S(v), ...upright(0.04, 0.94)] },
      { where: [(v) => S(v) - (7.53 - 0.45 * v[V]), ...upright(0.03, 0.89)] }, // the rear window
      { where: [...between(5.12, 6.3), ...upright(0.13, 0.89), (v) => quarter(v) - 0.09] },
      ...DOORS.flatMap((d) => {
        const mine = onSide(d.side),
          [a, b] = d.s,
          front = a < 3;
        // the top of the door is under the chrome, which stays on the body
        const frame = (mm, e, top) =>
          front ? [mine, ...between(2, b - e), inArch(mm)] : [mine, ...between(a + e, b - e), ...upright(0, top)];
        return [
          {
            where: front
              ? [mine, ...between(2, d.glass[1] - 0.02), inArch(34), (v) => v[V] - 0.1, (v) => SAIL - 8 - v[2]]
              : [mine, ...between(d.glass[0] + 0.02, d.glass[1] - 0.02), ...upright(0.1, 0.89)],
          },
          {
            where: [...frame(6, 0.01, 0.912), (v) => v[V] - 0.07],
            to: [
              [d.g, trim],
              [d.g, trim, 26],
            ],
          },
          {
            where: frame(6, 0.01, 0.912),
            to: [
              [d.g, paint],
              [d.g, trim, 26],
            ],
          },
          { where: frame(1, -0.01, 0.922) },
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
  carve(
    around.map((s) => {
      const [x, y, z] = cabin(s, 1);
      return acrossTruck.map((q) => [x * q, y + roofCrown(z) * (1 - q * q), z]);
    }),
    around.map(() => acrossTruck.map((q) => [q, 0])),
    [{ where: [sunroofHole] }],
    [[shell, paint]],
  );
  // the edges you see when a panel is open: a strip from the paint toward the inside
  const edge = (g, points, deep, material = trim) =>
    mesh(
      g,
      points.map(({ p, n }) => [p.toArray(), p.clone().addScaledVector(n, -deep).toArray()]),
      material,
    );
  const seals = part('door-seals', 0, 0, 0);
  for (const d of DOORS) {
    const on = flank(d.side),
      up = windows(d.side),
      loop = (e, w) => [
        ...steps(SILL + e, 768, 18).map((y) => on(d.front(y) - e, y)),
        ...(d.s[0] < 3
          ? arch
              .along(w > 0 ? 6 : 1, 0.03, 0.93, 40)
              .map((p) => arch.spot(...p))
              .filter(([s]) => s < d.s[1] - w)
              .map((p) => up(...p))
          : [
              ...steps(0, 0.917 - w / 2, 10).map((t) => up(d.s[0] + w, t)),
              ...steps(d.s[0] + w, d.s[1] - w, 10).map((s) => up(s, 0.917 - w / 2)),
            ]),
        ...steps(0.917 - w / 2, 0, 10).map((t) => up(d.s[1] - w, t)),
        ...steps(786, SILL + e, 18).map((y) => on(d.back(y) + e, y)),
        ...steps(d.back(SILL) + e, d.front(SILL) - e, 14).map((z) => on(z, SILL + e)),
      ];
    edge(d.g, loop(GAP, 0.01), 46);
    edge(shell, loop(-GAP, -0.005), 74);
    // the seal around the opening. It stays on the body, behind the edge of the shut door, so no light comes through the gap
    const band = (rows) =>
      mesh(
        seals,
        rows.map((row) => row.map(({ p }) => p.toArray())),
        trim,
      );
    const across = [-26, 0, 20];
    for (const [way, at] of [
      [-1, d.front],
      [1, d.back],
    ])
      band(steps(SILL - 14, 786, 24).map((y) => across.map((e) => on(at(y) + way * e, y, -56))));
    band(steps(d.back(SILL) - 14, d.front(SILL) + 14, 14).map((z) => across.map((e) => on(z, SILL + e, -56))));
    // and up the post between the windows
    if (d.s[1] === 4) band(steps(0, 0.917, 12).map((t) => [3.96, 4, 4.04].map((s) => up(s, t, -56))));
  }
  for (const [g, e, deep] of [
    [gate, GAP, 44],
    [shell, -GAP, 60],
  ])
    edge(
      g,
      [
        ...steps(812, GATE_LOW + e, 16).map((y) => tail(-gateEdge(y) + e / 400, y)),
        ...steps(-2.6 + e / 400, 2.6 - e / 400, 20).map((s) => tail(s, GATE_LOW + e)),
        ...steps(GATE_LOW + e, 812, 16).map((y) => tail(gateEdge(y) - e / 400, y)),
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
  // a gutter under the back edge of the hood, so the gap is dark
  mesh(
    shell,
    steps(-HOOD, HOOD, 24).map((q) =>
      [COWL - 30, COWL + 30].map((z) => hood(Math.sign(q) || 1)(z, Math.abs(q), -24).p.toArray()),
    ),
    trim,
  );
  // a point just behind the painted face of the nose, this far across and this far below the hood line
  const face = (x, drop) => {
    const s = find((q) => lower(atNose(q), belt(atNose(q).z))[0], 0, 5.9, Math.abs(x));
    return nose((Math.sign(x) || 1) * s, belt(atNose(s).z) - drop, -9).p.toArray();
  };
  buildBay(k, { shell, mesh, hood, noseEdge, face, NOSE, trim, paint, HOOD });
  // a wall behind the engine (the cabin floor is in floor.js), so an open panel never shows the ground through the truck
  const slab = (w, tall, deep, x, y, z) => add(shell, new THREE.BoxGeometry(w, tall, deep), trim, x, y, z);
  slab(1520, 560, 8, 0, 440, 1332);
  slab(1270, 8, 246, 0, 262, -1063);
  for (const side of [1, -1]) slab(150, 8, 540, side * 635, 262, -1456);
  // the cargo floor: a stiff board with a handle at the back edge, over the spare tire well
  const board = hang(part('cargo-floor', 0, 560, 0), 'cargo-floor');
  const rearEdge = (x) => -1862 + 62 * (Math.abs(x) / 556) ** 2.4; // it follows the liftgate
  const rear = steps(425, -425, 20).map((x) => [x, rearEdge(x)]);
  add(board, flat(extrude(poly([[-425, -1190], [425, -1190], ...rear]), 9, 2)), mat(0x45494c, 0, 0.97), 0, 262, 0);
  add(board, flat(extrude(round(150, 46, 14), 5, 1)), m.black, 0, 269, -1822);
  buildCargo(THREE, k, hang);
  buildCargoArea(THREE, k, hang, { mesh, tail, gateEdge, windows, backlight, cabin, rearEdge, paint });
  buildStickers(THREE, k, { windows, windshield, skin });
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
    // the chrome strip is in three pieces, so two of them go with the doors
    for (const [g, a, b] of [
      [shell, 1392, 1320],
      [DOORS.find((d) => d.side === side).g, 1309, 210],
      [DOORS.findLast((d) => d.side === side).g, 200, -473],
    ]) {
      const strip = [
        [a, 128],
        [b, 128],
        [b, 162],
        [a, 162],
      ];
      panel(g, on, strip, chrome, 9, 14, 3);
      for (const y of [128, 162])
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
    for (const z0 of [ARCH_F, ARCH_R]) {
      const low = z0 === ARCH_F ? Math.asin((clad(2285) - ARCH_Y) / (ARCH + 3)) : 0.2; // the black trim is taller ahead of the front wheel
      for (const [from, to, material] of [
        [low, PI - 0.2, paint],
        [-0.14, low, trim],
        [PI - 0.2, PI + 0.14, trim],
      ])
        line(
          shell,
          on,
          steps(from, to, 24).map((a) => [z0 + Math.cos(a) * (ARCH + 3), ARCH_Y + Math.sin(a) * (ARCH + 3)]),
          material,
          7,
          0,
          material === paint ? 80 : 12,
        );
    }
  }
  buildHandles(
    THREE,
    { doors: DOORS, flank, place, mesh, add, hang, sides: (id) => halves(part(id, 0, 0, 0)) },
    { paint, trim, chrome },
  );
  const linings = halves(part('door-panels', 0, 0, 0));
  buildDoorPanels(THREE, { ...k, flank, mesh, hung: ({ side, name }) => hang(sideOf(linings, side), name) }, DOORS);
  // the fuel door on the passenger side, just behind the back door: wider at the top front and the bottom back, with big
  // round corners. The shape is from the owner's photo. The size and place are estimates from photos of three other trucks.
  const fuelDoor = part('fuel-door', -260, 200, -100),
    FUEL = { z: -1076, y: 662, r: 42 },
    fuelCorners = [
      [-95, 64],
      [136, 60],
      [94, -59],
      [-132, -66],
    ],
    fuelEdge = fuelCorners.flatMap((c, i) => {
      const toward = (q) => {
          const d = Math.hypot(q[0] - c[0], q[1] - c[1]);
          return c.map((v, k) => mix(v, q[k], FUEL.r / d));
        },
        [a, b] = [toward(fuelCorners[(i + 3) % 4]), toward(fuelCorners[(i + 1) % 4])];
      return steps(0, 1, 8).map((t) => c.map((v, k) => mix(mix(a[k], v, t), mix(v, b[k], t), t)));
    }),
    fuelLoop = [...fuelEdge, fuelEdge[0]];
  mesh(
    fuelDoor,
    fuelLoop.map(([a, b]) => steps(0.02, 1, 4).map((t) => flank(-1)(FUEL.z + a * t, FUEL.y + b * t, 1.4).p.toArray())),
    paint,
  ).userData.piece = 'door';
  line(
    fuelDoor,
    flank(-1),
    fuelLoop.map(([a, b]) => [FUEL.z + a * 1.015, FUEL.y + b * 1.02]),
    trim,
    1.9,
    0.4,
    90,
  );

  // the front: grille, lower openings, fog lights and side markers
  const grille = part('grille', 0, 0, 520);
  const front = buildFront(
    THREE,
    { nose, spot, place, panel, mesh, add, carve, find },
    {
      paint,
      trim,
      chrome,
      lens,
      bulb,
      amber,
      wire: mat(0x34383b, 0.3, 0.5),
      bright: mat(0xe4e8ea, 0.55, 0.2),
      ball: mat(0x59666e, 0.75, 0.06),
      coral: mat(0xb8806c, 0.2, 0.15),
      fogBulb: mat(0xd9b94a, 0.1, 0.25),
      cover: clearer(0xffffff, 0.1),
      fogLens: clearer(0xffffff, 0.1),
    },
    { HAND, inHand },
  );
  front.grille(grille);
  const stock = part('grille-emblem', 0, 0, 640);
  emblem(stock, nose, 0, HAND.y, 80);
  place(add(stock, new THREE.CylinderGeometry(78, 78, 6, 56).rotateX(PI / 2), trim), nose, 0, HAND.y, 5); // closes the opening
  // on a truck with the winch the emblem is a magnet, and a hand reaches through the opening to work the winch
  const magnetic = part('emblem-magnetic', 0, 0, 640);
  emblem(hang(magnetic, 'emblem'), nose, 0, HAND.y, 80, 6);
  place(add(magnetic, new THREE.TorusGeometry(HAND.r + 4, 4, 10, 64), m.steel), nose, 0, HAND.y, 9); // the magnets hold on here
  place(
    add(magnetic, new THREE.CylinderGeometry(HAND.r + 2, HAND.r + 2, 10, 64, 1, true).rotateX(PI / 2), trim),
    nose,
    0,
    HAND.y,
    2,
  );
  const heads = part('headlights', 0, 200, 420);
  const tails = part('taillights', 0, 200, -420);
  for (const side of [1, -1]) {
    front.headlight(heads, side);
  }

  buildWashers(THREE, { ...k, hang, mesh }, { nose, place, paint, door: front.washerDoor });

  // the back: liftgate, plate, badges and the dark lower bumper
  const sheetSteel = mat(0xb4b6b5, 0.6, 0.5);
  sheetSteel.side = THREE.DoubleSide;
  const sAt = (x) => find((q) => -tailPlan.x(q), 0, 6, -x);
  buildTowEyes(THREE, { ...k, hang }, { nose, tail, sAt, trim });
  buildTail(
    THREE,
    {
      tail,
      backlight,
      mesh,
      panel,
      line,
      place,
      add,
      hang,
      extrude,
      round,
      sAt,
    },
    {
      paint,
      trim,
      red,
      plate,
      print: plateFace(THREE, mat),
      dark: mat(0x6a0a10, 0.1, 0.3),
      bright: mat(0xa31219, 0.15, 0.16),
      clear: mat(0xb9b3b2, 0.45, 0.2),
      seam: mat(0x050506, 0, 0.9),
      steel: sheetSteel,
    },
    { tails, gate, shell, skid: part('rear-skid', 0, -60, -520) },
  );
  emblem(gate, tail, 0, 650, 72);
  // each letter lies flat on the metal behind it, so the word follows the curve of the liftgate
  const word = (on, text, x0, y0, size) => {
    for (const [shape, along] of wideWord(THREE, text, size)) {
      const x = x0 - along,
        letter = add(on, extrude(shape, 4, 0.8, 6), chrome);
      place(letter, tail, Math.sign(x) * find((s) => tailPlan.x(s), 6, 0, Math.abs(x)), y0 + size / 2, 2);
    }
  };
  // the name is its own part, so a truck can wear the same seven letters in another order
  for (const [id, text] of [
    ['name-touareg', 'TOUAREG'],
    ['name-rageout', 'RAGEOUT'],
  ])
    word(hang(part(id, 0, 700, -640), 'liftgate'), text, 616, 474, 30);
  word(gate, 'V8', -470, 474, 30);

  // 2,230 mm across both mirrors
  const mirrors = part('mirrors', 0, 700, 0);
  const mirrorSides = halves(mirrors);
  for (const s of [-1, 1]) {
    const arm = hang(sideOf(mirrorSides, s), s > 0 ? 'door-front-left' : 'door-front-right');
    // The shell is drawn in level slices: how far in and out it reaches at each height, and how deep it is, all from photos.
    // Heights run from 0 at the bottom to 1 at the top. The outside edge is where VW's width ends.
    const LOW = 786,
      TALL = 176,
      OUT = 1115,
      WIDE = 236,
      DEEP = 128,
      BACK = 1030;
    const near = curve([
        [0, 0.17],
        [0.03, 0.1],
        [0.1, 0.05],
        [0.3, 0.02],
        [0.62, 0.04],
        [0.8, 0.09],
        [0.91, 0.17],
        [0.97, 0.26],
        [1, 0.37],
      ]),
      far = curve([
        [0, 0.8],
        [0.03, 0.89],
        [0.1, 0.95],
        [0.3, 1],
        [0.62, 1],
        [0.8, 0.98],
        [0.91, 0.93],
        [0.97, 0.86],
        [1, 0.75],
      ]),
      depth = curve([
        [0, 0.62],
        [0.16, 0.86],
        [0.45, 1],
        [0.75, 0.96],
        [0.9, 0.83],
        [0.97, 0.65],
        [1, 0.45],
      ]);
    const reach = (t, u) => s * (OUT - WIDE + WIDE * mix(near(t), far(t), u));
    const slice = (t, deep = 1) =>
      steps(0, PI, 28).map((a) => [
        reach(t, 0.5 - Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.62 * 0.5),
        LOW + TALL * t,
        BACK + DEEP * depth(t) * deep * Math.sin(a) ** 0.5,
      ]);
    const wrap = (rows, material, name) => {
      const o = mesh(arm, rows, material);
      o.userData.mirror = name;
      return o;
    };
    // a slice squeezed to a line closes the top and the bottom
    wrap([...steps(0, PI / 2, 30).map((a) => slice(0.165 + 0.835 * Math.sin(a))), slice(1, 0)], paint, 'shell');
    wrap([slice(0, 0), ...steps(0, 0.03, 2).map((t) => slice(t))], trim, 'base');
    wrap(
      steps(0.03, 0.165, 6).map((t) => slice(t)),
      clear,
      'signal',
    );
    const face = (edge) =>
      poly([
        ...steps(0, PI, 40)
          .map((a) => 0.5 - Math.cos(a) / 2)
          .map((t) => [reach(t, edge), LOW + TALL * mix(edge, 1 - edge, t)]),
        ...steps(PI, 0, 40)
          .map((a) => 0.5 - Math.cos(a) / 2)
          .map((t) => [reach(t, 1 - edge), LOW + TALL * mix(edge, 1 - edge, t)]),
      ]);
    add(arm, extrude(face(0.005), 6, 1), trim, 0, 0, BACK);
    add(arm, extrude(face(0.05), 3, 1), chrome, 0, 0, BACK - 4).userData.mirror = 'glass';
    // the black corner piece on the window, the black arm under the shell and the short painted neck above it
    const corner = mesh(
      arm,
      arch
        .along(12, 0.05, 0.5, 40)
        .filter(([z, y]) => z > SAIL - 6 && y > 806)
        .map(([z, y]) => steps(806, y, 4).map((h) => windows(s)(...arch.spot(z, h), 7).p.toArray())),
      trim,
    );
    corner.userData.mirror = 'corner';
    pipe(
      arm,
      trim,
      [
        [s * 850, 796, 1118],
        [s * 905, 800, 1104],
        [s * 975, 806, 1090],
      ],
      17,
      20,
    );
    pipe(
      arm,
      paint,
      [
        [s * 846, 842, 1110],
        [s * 880, 846, 1100],
        [s * 930, 852, 1090],
      ],
      24,
      20,
    );
  }

  panel(
    glass,
    windshield,
    [
      [-2, 0.03],
      [2, 0.03],
      [2.2, 0.95],
      [-2.2, 0.95],
    ],
    shieldGlass,
    3,
    36,
    10,
  );
  panel(
    hatch,
    backlight,
    [
      [-1.5, 0.02],
      [1.5, 0.02],
      [1.92, 0.9],
      [-1.92, 0.9],
    ],
    darkGlass,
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
        darkGlass,
        4,
        24,
        10,
      );
    pane(glass, 5.1, 5.82, 0.1, 5.1, 5.98);
    const mine = DOORS.filter((d) => d.side === side);
    pane(mine[1].window, ...mine[1].glass, 0.09);
    // the sun shade in the back door: a mesh on a bar that pulls up out of a roller at the top of the door
    {
      const [a, b] = mine[1].glass,
        inward = (q, t) => on(q, t, -30).p.toArray(),
        name = `sunshade-${side > 0 ? 'left' : 'right'}`;
      HINGE[name] = { at: inward((a + b) / 2, 0.06), rolls: true, comes: true, indoors: true };
      const g = hang(hang(sideOf(shades, side), mine[1].name), name);
      const across = steps(a + 0.03, b - 0.03, 16);
      mesh(
        g,
        across.map((q) => steps(0.06, 0.87, 8).map((t) => inward(q, t))),
        netting,
      );
      pipe(
        g,
        trim,
        across.map((q) => inward(q, 0.87)),
        7,
        24,
      );
    }
    // the front pane follows the curve: each column runs from the chrome at the bottom up to it
    const edge = arch
      .along(26, 0.02, 0.97, 80)
      .map((p) => arch.spot(...p))
      .filter(([q, t]) => cabin(q, t)[2] < SAIL && q < mine[0].glass[1]);
    const back = [mine[0].glass[1], 0.905],
      foot = arch.spot(SAIL, 810)[0];
    mesh(
      mine[0].window,
      [...edge, back].map(([q, t], i, all) => {
        const low = [mix(foot, back[0], i / (all.length - 1)), 0.09];
        return steps(0, 1, 8).map((v) => on(mix(low[0], q, v), mix(low[1], t, v), 4).p.toArray());
      }),
      glassMat,
    );
    // the chrome: the strips along the bottom go with the doors, and the ones over the top stay on the body
    for (const [g, a, b] of [
      [mine[0].window, arch.spot(1238, 796)[0], 3.985],
      [mine[1].window, 4.015, 5.025],
    ])
      line(
        g,
        on,
        steps(a, b, 8).map((q) => [q, 0.07 + (q - 2.72) * 0.008]),
        chrome,
        5,
        3,
        40,
      );
    line(
      glass,
      on,
      [
        ...arch
          .along(1, 0.045, 0.93, 40)
          .map((p) => arch.spot(...p))
          .filter(([q]) => q < 3.95),
        ...steps(4.05, 5.03, 5).map((q) => [q, 0.92]),
      ],
      chrome,
      5.5,
      3,
      110,
    ).userData.piece = 'window arch';
    line(
      glass,
      on,
      [
        ...steps(5.055, 5.82, 8).map((s) => [s, 0.07 + (s - 2.72) * 0.008]),
        ...steps(0.14, 0.88, 8).map((t) => [5.88 + (t - 0.1) * 0.2, t]),
        ...steps(5.98, 5.055, 6).map((s) => [s, 0.92]),
      ],
      chrome,
      5,
      3,
      80,
    );
  }
  // the wipers: one curved blade each, with a clip in the middle that holds it to the arm
  const wipers = part('wipers', 0, 1160, 90);
  // where a blade of this length ends, along a line that starts at a
  const bladeEnd = (glass, a, [low, high], length) =>
    find((b) => -glass(a, low, 9).p.distanceTo(glass(b, high, 9).p), a, a - 4, -length);
  for (const [a, pivot] of [
    [2.02, 1.1],
    [0.44, -0.6],
  ]) {
    const b = bladeEnd(windshield, a, [0.13, 0.18], 650); // 26 inches
    const along = (u) => [mix(a, b, u), 0.13 + 0.05 * u],
      over = (u, t, out) => windshield(along(u)[0], along(u)[1] + t, out).p.toArray();
    mesh(
      wipers,
      steps(0, 1, 28).map((u) => {
        const full = Math.min(1, 0.35 + 3.2 * Math.min(u, 1 - u)); // thinner at both ends
        return [
          over(u, -0.011 * full, 9),
          over(u, -0.004 * full, 11 + 9 * full),
          over(u, 0.004 * full, 11 + 6 * full),
          over(u, 0.013 * full, 9),
        ];
      }),
      trim,
    ).userData.blade = true;
    // the rubber edge on the glass
    line(
      wipers,
      windshield,
      steps(0, 1, 10).map((u) => along(u)),
      m.rubber,
      3,
      6,
      40,
    );
    const clip = add(wipers, extrude(round(74, 24, 8), 16, 4), trim);
    place(clip, windshield, ...along(0.5), 24);
    pipe(
      wipers,
      trim,
      [
        windshield(pivot, 0.075, 16),
        windshield(mix(pivot, along(0.5)[0], 0.5), 0.12, 34),
        windshield(...along(0.5), 32),
      ].map(({ p }) => p.toArray()),
      7,
      24,
    );
    place(add(wipers, new THREE.CylinderGeometry(15, 17, 20, 28).rotateX(PI / 2), trim), windshield, pivot, 0.075, 12);
  }
  line(
    hatch,
    backlight,
    steps(0.1, bladeEnd(backlight, 0.1, [0.1, 0.1], 330), 8).map((s) => [s, 0.1]), // 13 inches
    trim,
    7,
    14,
  );

  // the bars slide on low tracks; these are pushed together at the back, where they make one shape in the wind
  const bars = part('cross-bars', 0, 1150, 0);
  const roofHalf = (z) => roofX(find((q) => roofZ(q), 0, 9, z));
  const roofAt = (x, z) => {
    return roofEdge(z) + roofCrown(z) * (1 - (x / roofHalf(z)) ** 2);
  };
  HINGE.sunroof = { at: [0, roofAt(0, SUNROOF.front), SUNROOF.front], axis: 'x', angle: 0.09 };
  buildRoof(THREE, k, hang, { mesh, carve, roofAt, roofHalf });
  // four grooves with round ends run along the back of the roof, each with a raised strip in the middle
  for (const x of [-345, -115, 115, 345]) {
    const along = (half, up) => {
      const [a, b] = [-70 - half, -1180 + half],
        rows = steps(b, a, 30),
        oval = [
          ...steps(0, PI, 14).map((t) => [x + half * Math.cos(t), a + half * Math.sin(t)]),
          ...rows.toReversed().map((z) => [x - half, z]),
          ...steps(PI, 2 * PI, 14).map((t) => [x + half * Math.cos(t), b + half * Math.sin(t)]),
          ...rows.map((z) => [x + half, z]),
        ];
      // rows from the front end to the back end, each running from one edge of the oval to the other
      return steps(-1, 1, 60).map((v) => {
        const z = mix(b - half, a + half, (v + 1) / 2),
          past = Math.max(0, z - a, b - z),
          w = Math.sqrt(Math.max(0, half * half - past * past));
        return { row: [1, 0.6, -0.6, -1].map((q) => [x + w * q, roofAt(x + w * q, z) + up, z]), oval };
      });
    };
    const strip = mesh(
      shell,
      along(36, 5).map(({ row }) => row),
      paint,
    );
    strip.userData.groove = true;
    const { oval } = along(44, 0)[0];
    pipe(
      shell,
      trim,
      [...oval, oval[0]].map(([u, z]) => [u, roofAt(u, z) - 1, z]),
      4,
      160,
      6,
    );
  }
  for (const side of [1, -1])
    pipe(
      bars,
      trim,
      steps(430, -1300, 20).map((z) => [side * 566, roofAt(566, z) + 3, z]),
      9,
      60,
    );
  // the small notches where a bar can lock
  for (const side of [1, -1])
    for (const [z, long] of [
      [330, 34],
      [60, 34],
      [-190, 190], // the wide slot where a bar goes in and comes out
      [-400, 34],
      [-720, 34],
    ])
      add(
        bars,
        new THREE.BoxGeometry(long > 100 ? 17 : 22, 5, long),
        long > 100 ? m.black : m.steel,
        side * 566,
        roofAt(566, z) + 11,
        z,
      );
  // the bars sit together at the back, where their feet make one fin, and slide apart along the tracks to carry a box
  const SEAM = -1000,
    APART = { 'bar-front': 28, 'bar-rear': -688 };
  for (const [name, way] of [
    ['bar-front', 1],
    ['bar-rear', -1],
  ]) {
    const y = roofAt(566, SEAM);
    HINGE[name] = { at: [0, 0, 0], slide: [0, roofAt(566, APART[name]) - y, APART[name] - SEAM] };
    const bar = hang(bars, name),
      z = SEAM + way * 0.4;
    crossBar(THREE, bar, way, {
      add,
      pipe,
      mesh,
      paint: trim,
      dark: m.black,
      steel: m.steel,
      at: [0, y, z],
      ground: (along) => roofAt(566, z + along) - y,
    });
  }

  // the roof box: 92 x 36 x 16 inches, as Yakima lists it. Seen from the back (0) to the front (1), each slice has a half width,
  // a top and a bottom, and the nose narrows and lifts.
  const gear = part('roof-box', 0, 1500, 0);
  HINGE['roof-box'] = { at: [0, 0, 0], slide: [0, -420, 0], comes: true };
  const carried = hang(gear, 'roof-box');
  const LONG = 2337,
    HALF = 457,
    HIGH = 406,
    BACK_END = -1418,
    REST_ON = 420 + 122 + Math.max(...Object.values(APART).map((z) => roofAt(566, z)));
  const wide = curve([
      [0, 0.74],
      [0.02, 0.84],
      [0.07, 0.94],
      [0.2, 1],
      [0.55, 1],
      [0.8, 0.9],
      [0.93, 0.72],
      [0.98, 0.58],
      [1, 0.44],
    ]),
    over = curve([
      [0, 0.66],
      [0.02, 0.78],
      [0.07, 0.9],
      [0.25, 1],
      [0.5, 1],
      [0.75, 0.9],
      [0.92, 0.66],
      [0.98, 0.5],
      [1, 0.4],
    ]),
    below = curve([
      [0, 0.14],
      [0.03, 0.05],
      [0.1, 0],
      [0.7, 0],
      [0.88, 0.07],
      [1, 0.26],
    ]);
  // one point on the box: v from back to front, a around it, with 0 on the driver's side and half a turn on the other
  const onBox = (v, a, k = 1) => {
    const [c, d] = [Math.cos(a), Math.sin(a)],
      middle = (over(v) + below(v)) / 2;
    return [
      HALF * wide(v) * k * Math.sign(c) * Math.abs(c) ** 0.5,
      REST_ON + HIGH * (middle + (over(v) - middle) * k * Math.sign(d) * Math.abs(d) ** 0.62),
      BACK_END + LONG * v,
    ];
  };
  const around360 = steps(-PI / 2, 1.5 * PI, 72);
  const along = steps(0, PI, 54).map((a) => 0.5 - Math.cos(a) / 2);
  const shellOf = mesh(
    carried,
    [0, ...along, 1].map((v, i, all) => around360.map((a) => onBox(v, a, i === 0 || i === all.length - 1 ? 0 : 1))),
    boxMat,
  );
  shellOf.name = 'box';
  // the line where the lid meets the base, two ribs along the lid and a lock on each side
  const seam = steps(0.01, 0.99, 60);
  pipe(carried, m.black, [...seam.map((v) => onBox(v, 0)), ...seam.toReversed().map((v) => onBox(v, PI))], 4, 160, 6);
  for (const a of [1.2, PI - 1.2])
    pipe(
      carried,
      boxMat,
      steps(0.12, 0.84, 30).map((v) => onBox(v, a)),
      9,
      60,
    );
  for (const side of [0, PI])
    for (const v of [0.3, 0.62]) {
      const [x, y, z] = onBox(v, side);
      add(carried, new THREE.BoxGeometry(10, 46, 90), m.black, x, y - 6, z);
      add(carried, new THREE.CylinderGeometry(9, 9, 14, 20).rotateZ(PI / 2), m.steel, x, y - 6, z);
    }
  // the clamps that hold it to the bars, 21 inches apart
  for (const z of [APART['bar-front'] + 32, APART['bar-rear'] - 32])
    for (const side of [1, -1]) {
      add(carried, new THREE.BoxGeometry(46, 12, 120), m.black, side * 267, REST_ON - 4, z);
      for (const end of [1, -1])
        add(carried, new THREE.BoxGeometry(34, 46, 8), m.black, side * 267, REST_ON - 26, z + end * 52);
    }
  // a bar is 66 mm wide, and its flat top is 115 mm over the track
  const resting = (name, way) => ({ z: APART[name] + way * 33, y: roofAt(566, APART[name]) + 115 });
  buildBoards(THREE, k, {
    hang,
    skin,
    HINGE,
    at: {
      front: resting('bar-front', 1),
      rear: resting('bar-rear', -1),
      door: { x: flank(1)(-330, 698).p.x, y: 698, z: -330 },
    },
  });
  for (const h of hinges.values()) for (const g of h.groups) h.moves?.(g, 0);
  return { hang, hinges, lifts: buildLifts(THREE, k, hang, HINGE) };
}
