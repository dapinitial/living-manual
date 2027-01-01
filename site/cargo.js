// cargo.js: the back seat and everything behind it: the side walls, the floor strips, the sill, the shade and the trim around
// the opening. Millimeters, same axes as driveline.js. The layout follows photos of first-generation trucks. Nothing here has
// been measured, and how the seat folds is an estimate.
import { LEATHER } from './seats.js';

const PI = Math.PI;

// The side walls: they start at the edge of the floor and lean out a little on the way up to the ledge under the windows.
export const CARGO = { foot: 570, floor: 266, lean: 0.06, ledge: 800 };
// a point on the driver's side wall at this height, moved off its surface into the cargo area
export const wallAt = (y, z, off = 0) => [
  CARGO.foot + (y - CARGO.floor) * Math.tan(CARGO.lean) - off * Math.cos(CARGO.lean),
  y + off * Math.sin(CARGO.lean),
  z,
];
const mixed = (a, b, t) => a + (b - a) * t;
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

// The seat backs lean back from this line. v is the distance up the seat, and w is the distance toward the front of the truck.
const SEAT = { y: 285, z: -890, lean: 0.3, tall: 560, split: 125, half: 560 };
const onSeat = (v, w) => [
  SEAT.y + v * Math.cos(SEAT.lean) + w * Math.sin(SEAT.lean),
  SEAT.z - v * Math.sin(SEAT.lean) + w * Math.cos(SEAT.lean),
];
// The backs fold all the way down to level, with the carpet on them at the height of the cargo floor.
const FOLD = [270, -855],
  FLAT = PI / 2 + SEAT.lean;
export const SEAT_HINGES = {
  ...Object.fromEntries(
    ['left', 'right'].flatMap((side) => [
      [`seat-back-${side}`, { at: [0, ...FOLD], axis: 'x', angle: FLAT }],
      [`seat-base-${side}`, { at: [0, 322, -300], axis: 'x', angle: 1.5 }],
    ]),
  ),
  // the bottoms come out of the truck, which leaves room for a longer bed
  'seat-bottoms': { at: [0, 322, -300], slide: [0, 260, 120], goes: true },
  armrest: { at: [0, ...onSeat(175, 70)], axis: 'x', angle: 1.82 },
  'ski-door': { at: [0, ...onSeat(88, 2)], axis: 'x', angle: -1.25 },
  shade: { at: [0, 830, -1125], slide: [0, 0, -470] },
  'shade-cloth': { at: [0, 830, -1120], stretch: 48 },
};

// surfaces are the ones body.js cuts the panels from, so the trim meets the edge of the opening
export function buildCargoArea(THREE, k, hang, { mesh, tail, gateEdge, windows, backlight, cabin, rearEdge, paint }) {
  const { part, add, extrude, round, poly, flat, pipe, mat, m } = k;
  const leather = mat(LEATHER, 0, 0.66),
    seam = mat(0x0b0b0c, 0, 0.9),
    carpet = mat(0x54585c, 0, 0.97),
    lid = mat(0x45494c, 0, 0.97),
    dark = mat(0x2c3033, 0, 0.78),
    light = mat(0xc2c4c0, 0, 0.85),
    black = mat(0x0c0d0e, 0, 0.7),
    chrome = mat(0xd4d8da, 0.85, 0.18),
    white = mat(0xf2f4f4, 0, 0.6),
    green = mat(0x1f8a5b, 0, 0.6),
    label = mat(0xe8b92c, 0, 0.6),
    glow = mat(0xffc978, 0, 0.5);
  const mark = (o, is) => Object.assign(o, { userData: { ...o.userData, is } });
  const block = (g, w, h, d, material, x, y, z, r = Math.min(w, h) * 0.3, bevel = Math.min(18, d * 0.28)) =>
    add(g, extrude(round(w, h, r), d, bevel, 6), material, x, y, z);

  // ---- the back seat ----
  const seats = part('seats-rear', 0, 420, -200),
    ski = part('ski-door', 0, 430, -560),
    panel = part('seat-panel', 0, 430, -560);
  // a group that leans with the seat: x across, y up the seat back, z toward the front
  const leaned = (g) => {
    const o = new THREE.Group();
    o.userData = { id: g.userData.id };
    o.position.set(0, SEAT.y, SEAT.z);
    o.rotation.x = -SEAT.lean;
    g.add(o);
    return o;
  };
  const DOOR = { x: -3, w: 218, low: 86, high: 446 };
  for (const [side, a, b] of [
    ['left', SEAT.split + 5, SEAT.half],
    ['right', -SEAT.half, SEAT.split - 5],
  ]) {
    const back = leaned(hang(seats, `seat-back-${side}`)),
      w = b - a,
      mid = (a + b) / 2;
    const board = round(w, SEAT.tall, 22, undefined, mid, SEAT.tall / 2);
    if (side === 'right') {
      const gap = new THREE.Path();
      round(DOOR.w, DOOR.high - DOOR.low, 14, gap, DOOR.x, (DOOR.low + DOOR.high) / 2);
      board.holes.push(gap);
    }
    mark(add(back, extrude(board, 26, 4, 6), carpet, 0, 0, 13), `seat-board-${side}`);
    // the hook in the middle of each section, and the low one under the door
    const hook = (x, v) =>
      pipe(
        back,
        m.steel,
        [
          [x - 17, v - 18, -2],
          [x - 17, v + 8, -9],
          [x, v + 17, -11],
          [x + 17, v + 8, -9],
          [x + 17, v - 18, -2],
        ],
        3,
        18,
      );
    hook(side === 'left' ? mid : -390, 318);
    if (side === 'right') {
      hook(DOOR.x, 40);
      // the slot near each top corner, where a cargo net hooks in
      for (const x of [62, -480]) {
        block(back, 92, 34, 8, black, x, 522, -1, 5, 1);
        block(back, 74, 9, 6, dark, x, 527, -4, 3, 1);
      }
    }
    // the cushions: one wide place by each door, with raised sides and stitched channels
    const x = side === 'left' ? mid : -342,
      wide = 428;
    block(back, wide - 90, 500, 96, leather, x, 286, 74, 44);
    for (const s of [-1, 1]) block(back, 70, 510, 112, leather, x + (s * (wide - 76)) / 2, 290, 78, 30);
    for (const v of [130, 210, 290, 370, 450]) block(back, wide - 130, 5, 4, seam, x, v, 123, 2, 1);
    const base = hang(hang(seats, 'seat-bottoms'), `seat-base-${side}`);
    for (const [px, pw] of side === 'left'
      ? [[x, wide]]
      : [
          [x, wide],
          [DOOR.x, 226],
        ]) {
      const cushion = add(base, extrude(round(pw - 4, 118, 40), 446, 22, 6), leather, px, 384, -526);
      cushion.rotation.x = -0.05;
      // the cover hangs down in front to just above the floor
      add(base, extrude(round(pw - 10, 172, 14), 16, 5, 6), leather, px, 252, -322);
      for (const z of [-400, -490, -580])
        add(base, new THREE.BoxGeometry(pw - 130, 3, 5), seam, px, 446 + (z + 526) * 0.05, z);
    }
    // the headrests: tall ones over the outer places, a low one in the middle
    for (const [hx, hw, hh, v] of side === 'left'
      ? [[x, 250, 178, 712]]
      : [
          [x, 250, 178, 712],
          [DOOR.x, 214, 92, 632],
        ]) {
      mark(block(back, hw, hh, 92, leather, hx, v, 66, 34), 'headrest');
      for (const s of [-1, 1])
        add(
          back,
          new THREE.CylinderGeometry(6, 6, v - hh / 2 - 520, 16),
          chrome,
          hx + s * hw * 0.26,
          (v - hh / 2 + 540) / 2,
          66,
        );
    }
    if (side === 'right') {
      block(back, 226, 130, 92, leather, DOOR.x, 494, 74, 30); // above the armrest
      block(back, 226, 84, 92, leather, DOOR.x, 46, 74, 24);
      const arm = leaned(hang(hang(seats, 'seat-back-right'), 'armrest'));
      block(arm, 206, 336, 78, leather, DOOR.x, 262, 82, 24);
      block(arm, 120, 10, 5, seam, DOOR.x, 408, 122, 3, 1);
    }
  }
  // the door in the seat back for skis, and the plain panel a truck without it has there
  const door = leaned(hang(hang(ski, 'seat-back-right'), 'ski-door'));
  const middle = (DOOR.low + DOOR.high) / 2;
  mark(block(door, DOOR.w - 8, DOOR.high - DOOR.low - 8, 20, carpet, DOOR.x, middle, 11, 12, 3), 'door');
  block(door, 54, 26, 7, black, DOOR.x, DOOR.high - 30, 0, 5, 1);
  block(door, 40, 8, 6, dark, DOOR.x, DOOR.high - 26, -3, 3, 1);
  const frame = leaned(hang(ski, 'seat-back-right'));
  const rim = round(DOOR.w + 16, DOOR.high - DOOR.low + 16, 18, undefined, DOOR.x, middle),
    inner = new THREE.Path();
  round(DOOR.w - 4, DOOR.high - DOOR.low - 4, 12, inner, DOOR.x, middle);
  rim.holes.push(inner);
  add(frame, extrude(rim, 6, 1, 6), dark, 0, 0, 0);
  const plain = leaned(hang(panel, 'seat-back-right'));
  block(plain, DOOR.w + 1, DOOR.high - DOOR.low + 1, 26, carpet, DOOR.x, middle, 13, 13, 0);

  // ---- the trim around the opening ----
  const trim = part('cargo-trim', 0, 420, -520);
  // the edge of the opening on the driver's side, from the bumper up to the middle of the roof
  const edge = [
    ...steps(306, 800, 20).map((y) => tail(gateEdge(y), y).p),
    ...steps(0.04, 1, 14).map((t) => windows(1)(6.95, t).p),
    ...steps(7.1, 9, 12).map((s) => new THREE.Vector3(...cabin(s, 1))),
  ];
  const TOP = 1068;
  // evens out a line of points, and leaves its two ends where they are
  const even = (line, times) => {
    let now = line;
    for (let n = 0; n < times; n++)
      now = now.map((p, i) =>
        i && i < now.length - 1
          ? p
              .clone()
              .multiplyScalar(2)
              .add(now[i - 1])
              .add(now[i + 1])
              .multiplyScalar(0.25)
          : p,
      );
    return now;
  };
  // the smooth inside edge of the trim: up the wall, then around the corner and across under the roof
  const inside = even(
    edge.map((p) => {
      const wall = wallAt(Math.min(p.y, CARGO.ledge), 0)[0],
        up = Math.max(0, (Math.min(p.y, TOP) - CARGO.ledge) / (TOP - CARGO.ledge)),
        side = wall - 84 * up ** 2.2;
      return new THREE.Vector3(Math.min(side, p.x * 0.95), Math.min(p.y - 8, TOP + 10), p.z + 84);
    }),
    5,
  );
  // The line of the rubber seal, one smooth loop. The metal outside it steps in and out around the tail lamps and the glass.
  const seal = even(
    edge.map((p, i) => new THREE.Vector3(Math.min(p.x - 16, inside[i].x + 34), Math.min(p.y - 14, 1138), p.z + 30)),
    5,
  ).map((p, i) => new THREE.Vector3(Math.min(p.x, edge[i].x - 12), p.y, Math.max(p.z, edge[i].z + 20)));
  const LINE = 23; // dark trim below this point, light trim above it
  for (const s of [1, -1]) {
    const side = (p) => [s * p.x, p.y, p.z];
    mesh(
      trim,
      edge.map((p, i) => [[s * (p.x - 4), p.y - 3, p.z + 12], side(seal[i])]),
      paint,
    );
    const all = edge.map((_, i) =>
      [0, 0.3, 0.65, 1].map((t) => {
        const p = seal[i].clone().lerp(inside[i], t);
        const puff = Math.sin(PI * t) * 7;
        return [s * (p.x + puff), p.y + (i > 32 ? puff : 0), p.z];
      }),
    );
    mesh(trim, all.slice(0, LINE + 1), dark);
    mesh(trim, all.slice(LINE), light);
    // the last pillar, from that trim to the edge of the small side window
    const pillar = steps(0.02, 0.97, 10).map((t) => {
      const q = windows(s)(5.86 + (t - 0.1) * 0.2, t, -24).p,
        b = inside.reduce((best, p) => (Math.abs(p.y - q.y) < Math.abs(best.y - q.y) ? p : best)),
        y = Math.min(q.y, TOP + 8);
      return [
        [s * b.x, Math.min(b.y, y), b.z],
        [s * mixed(b.x, Math.abs(q.x), 0.55), y, mixed(b.z, q.z, 0.45)],
        [q.x, y, q.z],
      ];
    });
    mesh(trim, pillar, light);
    // the pillar between the door and that window
    mesh(
      trim,
      steps(0.02, 0.97, 8).map((t) => steps(4.98, 5.13, 3).map((q) => windows(s)(q, t, -26).p.toArray())),
      light,
    );
    // the lamp low in the trim
    const at = seal[5].clone().lerp(inside[5], 0.6);
    const lamp = mark(add(trim, extrude(round(24, 92, 5), 8, 2, 4), glow, s * (at.x - 4), at.y + 4, at.z - 2), 'light');
    lamp.rotation.y = -s * 1.1;
  }
  // the back of the headliner, over the cargo area. The struts are above it.
  const roofTrim = inside.filter((p) => p.y > TOP - 6);
  mesh(
    trim,
    [
      ...roofTrim,
      ...roofTrim
        .toReversed()
        .slice(1)
        .map((p) => new THREE.Vector3(-p.x, p.y, p.z)),
    ].map((p) => steps(0, 1, 4).map((t) => [p.x, mixed(p.y, TOP + 14, t), mixed(p.z, -1060, t)])),
    light,
  );
  // the rubber seal the hatch closes on
  pipe(
    trim,
    black,
    [
      ...seal.map((p) => p.toArray()),
      ...seal
        .toReversed()
        .slice(1)
        .map((p) => [-p.x, p.y, p.z]),
    ],
    7.9,
    150,
  );

  // ---- the lining inside the hatch ----
  const lining = hang(part('hatch-trim', 0, 620, -620), 'liftgate');
  const across = (reach, n = 24) => steps(-1, 1, n).map((q) => q * reach);
  mesh(
    lining,
    [318, 330, 420, 520, 620, 700, 752, 776].map((y, i) =>
      across(gateEdge(y) - 0.05).map((q) => tail(q, y, i ? -50 : -30).p.toArray()),
    ),
    light,
  );
  // around the glass, with a hump in the middle over the wiper motor
  const hump = (q) => 0.1 + 0.13 * Math.exp(-((q / 0.62) ** 4));
  mesh(
    lining,
    [0, 0.5, 1].map((t) =>
      across(1.9, 36).map((q) => backlight(q, 0.01 + (hump(q) - 0.01) * t, -40 + 14 * t).p.toArray()),
    ),
    light,
  );
  for (const s of [1, -1])
    mesh(
      lining,
      steps(0.08, 0.95, 10).map((t) =>
        steps(1.26 + 0.42 * t, 1.45 + 0.42 * t, 3).map((q) => backlight(s * q, t, -34).p.toArray()),
      ),
      light,
    );
  mesh(
    lining,
    [0.9, 0.96].map((t) => across(1.9).map((q) => backlight(q, t, -32).p.toArray())),
    light,
  );
  // the latch at the bottom edge, and the lamp beside it that lights the ground behind the truck
  const low = (q, y, out) => tail(q, y, out).p.toArray();
  block(lining, 84, 66, 34, black, ...low(0, 344, -62), 8, 4);
  for (const s of [1, -1]) block(lining, 16, 30, 20, m.steel, ...low(s * 0.07, 322, -66), 4, 2);
  mark(block(lining, 92, 40, 8, mat(0xe0483a, 0, 0.45), ...low(1.35, 372, -54), 6, 2), 'lamp');

  // ---- the side walls ----
  const sides = part('cargo-sides', 0, 300, 0),
    outlet = part('outlet-115', 0, 300, 140),
    flashlight = part('socket-flashlight', -220, 300, 140);
  // where the walls meet the seat back, at this height
  const front = (y) => SEAT.z - (y - SEAT.y) * Math.tan(SEAT.lean) + 30;
  for (const s of [1, -1]) {
    const heights = steps(CARGO.floor - 4, CARGO.ledge, 8);
    mesh(
      sides,
      heights.map((y) => {
        const i = Math.max(0, Math.min(20, Math.round(((y - 306) / 494) * 20)));
        return steps(front(y), inside[i].z, 8).map((z) => {
          const [x] = wallAt(y, z);
          return [s * x, y, z];
        });
      }),
      dark,
    );
    // its front edge turns out to the body, so you cannot see in behind the wall when the seat is down
    mesh(
      sides,
      heights.map((y) => {
        const [x] = wallAt(y, 0);
        return [x, y < 440 ? 694 : x + 130].map((v) => [s * v, y, front(y)]);
      }),
      dark,
    );
    // and its foot turns in under the edge of the liner
    mesh(
      sides,
      [front(282), -1300, -1700].map((z) => [wallAt(282, z)[0] + 4, 544].map((v) => [s * v, 282, z])),
      dark,
    );
    // the ledge on top, out to the windows
    mesh(
      sides,
      steps(4.9, 6.35, 10).map((q) => {
        const [x, , z] = windows(1)(q, 0.06).p.toArray();
        return steps(wallAt(CARGO.ledge, 0)[0], x - 26, 3).map((v, i) => [s * v, CARGO.ledge + i * 3, z]);
      }),
      dark,
    );
    // Something flat on the wall. a runs toward the back of the truck, b up the wall, and off is how far it stands out.
    const lean = CARGO.lean,
      N = new THREE.Vector3(-s * Math.cos(lean), Math.sin(lean), 0),
      up = new THREE.Vector3(s * Math.sin(lean), Math.cos(lean), 0),
      along = new THREE.Vector3().crossVectors(up, N);
    const turned = new THREE.Matrix4().makeBasis(along, up, N);
    const onWall = (g, geo, material, z, b, off) => {
      const o = add(g, geo.applyMatrix4(turned), material);
      o.position
        .set(s * CARGO.foot, CARGO.floor, z)
        .addScaledVector(up, b)
        .addScaledVector(N, off);
      return o;
    };
    // a carpeted panel: lower and upper edge at the front and the back, with the top back corner rounded
    const carpeted = (z0, z1, top0, top1, r) => {
      const f = (z) => z * along.z,
        shape = new THREE.Shape();
      shape.moveTo(f(0), 12);
      shape.lineTo(f(0), top0);
      shape.lineTo(f(z1 - z0 + r), top1);
      shape.quadraticCurveTo(f(z1 - z0), top1, f(z1 - z0), top1 - r);
      shape.lineTo(f(z1 - z0), 12);
      shape.closePath();
      onWall(sides, extrude(shape, 6, 2, 8), carpet, z0, 0, 2);
    };
    if (s > 0) {
      carpeted(front(700) - 14, -1712, 462, 420, 86);
      // the vent at the top of the driver's side wall
      onWall(sides, extrude(round(138, 50, 6), 6, 1, 4), dark, -1140, 424, 5);
      for (const z of [-48, -16, 16, 48]) onWall(sides, new THREE.BoxGeometry(24, 36, 3), black, -1140 + z, 424, 8);
    } else {
      // this side has the access door, behind a seam in the carpet
      carpeted(front(700) - 14, -1296, 462, 446, 3);
      carpeted(-1302, -1712, 446, 420, 86);
      // the pull in the access door: a pocket in the carpet with a lip over it. The sticker below marks the first aid kit.
      onWall(sides, extrude(round(84, 44, 10), 4, 1, 4), black, -1560, 296, 4);
      onWall(sides, extrude(round(92, 26, 6), 12, 3, 4), dark, -1560, 324, 8);
      onWall(sides, new THREE.CylinderGeometry(11, 11, 1.6, 28).rotateX(PI / 2), white, -1566, 236, 6);
      for (const [w, h] of [
        [14, 4.4],
        [4.4, 14],
      ])
        onWall(sides, new THREE.BoxGeometry(w, h, 1.4), green, -1566, 236, 7);
      // two round 12 volt sockets at the top of the passenger's side wall, one open and one with its cap on
      onWall(sides, new THREE.CylinderGeometry(20, 20, 8, 32).rotateX(PI / 2), black, -1200, 408, 6);
      onWall(sides, new THREE.TorusGeometry(15, 2.6, 8, 28), chrome, -1200, 408, 10);
      onWall(sides, new THREE.CylinderGeometry(21, 21, 13, 32).rotateX(PI / 2), dark, -1254, 408, 9);
      onWall(sides, extrude(round(16, 18, 5), 12, 2, 4), dark, -1232, 408, 9);
      // the owner's flashlight, which charges in the open socket: a chrome body and a black head with the lens facing out
      for (const [r, long, off, material] of [
        [10.5, 16, 16, chrome],
        [11.8, 20, 33, black],
        [9, 1, 43.4, white],
      ])
        onWall(flashlight, new THREE.CylinderGeometry(r, r, long, 20).rotateX(PI / 2), material, -1200, 408, off);
      // the household outlet beside them: a square frame with a cover that flips up
      onWall(outlet, extrude(round(78, 78, 5), 6, 1.5, 4), dark, -1128, 410, 6);
      onWall(outlet, extrude(round(52, 50, 5), 9, 2, 4), black, -1128, 408, 10);
      for (const [b, w] of [
        [420, 20],
        [411, 15],
      ])
        onWall(outlet, new THREE.BoxGeometry(w, 3, 1), label, -1128, b, 15);
    }
  }

  // ---- the floor strips, the rings and the sill ----
  const strips = part('cargo-strips', 0, 360, 0);
  const LID = 425;
  add(
    strips,
    flat(
      extrude(
        poly([
          [-566, -1184],
          [566, -1184],
          [566, -884],
          [-566, -884],
        ]),
        9,
        2,
        6,
      ),
    ),
    lid,
    0,
    262,
    0,
  );
  for (const s of [1, -1]) {
    const back = steps(LID + 3, 548, 8).map((x) => [s * x, rearEdge(x)]);
    add(
      strips,
      flat(extrude(poly([[s * 566, -1188], [s * (LID + 3), -1188], ...back, [s * 566, rearEdge(548) + 26]]), 9, 2, 6)),
      lid,
      0,
      262,
      0,
    );
    for (const z of [-1236, -1776]) {
      // a recessed plate with a D-shaped ring lying in it
      add(strips, flat(extrude(round(74, 52, 8), 4, 1, 4)), black, s * 494, 270, z);
      const ring = pipe(
        strips,
        chrome,
        [
          [s * 466, 276, z - 15],
          [s * 498, 276, z - 15],
          [s * 517, 276, z],
          [s * 498, 276, z + 15],
          [s * 466, 276, z + 15],
        ],
        3.4,
        24,
      );
      mark(ring, 'ring');
      add(strips, new THREE.BoxGeometry(9, 7, 44), m.steel, s * 466, 275, z);
    }
  }
  const sill = part('cargo-sill', 0, 300, -420);
  // a ribbed metal strip between the floor and the edge of the opening, with a plain end at each side
  const outer = (x) => rearEdge(x) - 84 + 14 * (Math.abs(x) / 560) ** 2;
  const ribs = 96,
    WIDE = 470;
  mesh(
    sill,
    steps(-WIDE, WIDE, ribs * 2).map((x, i) => [
      [x, 271 + (i % 2) * 3.4, rearEdge(x) - 5],
      [x, 268 + (i % 2) * 3.4, outer(x) + 10],
      [x, 258, outer(x)],
    ]),
    mat(0x777c80, 0.75, 0.34),
  );
  for (const s of [1, -1])
    mesh(
      sill,
      steps(WIDE, 604, 6).map((x) => [
        [s * x, 270, rearEdge(Math.min(x, 548)) - 3 + Math.max(0, x - 548) * 0.9],
        [s * x, 266, outer(x) + 10],
        [s * x, 256, outer(x)],
      ]),
      dark,
    );
  // the latch in the middle
  const z = (rearEdge(0) + outer(0)) / 2;
  add(sill, flat(extrude(round(104, 62, 7), 9, 2, 4)), m.steel, 0, 274, z);
  add(sill, flat(extrude(round(78, 42, 4), 4, 1, 4)), black, 0, 279, z);
  pipe(
    sill,
    chrome,
    [
      [-11, 276, z - 12],
      [-11, 292, z - 2],
      [0, 297, z],
      [11, 292, z - 2],
      [11, 276, z - 12],
    ],
    4,
    18,
  );

  // ---- the shade ----
  const shade = part('cargo-shade', 0, 430, -120);
  const tube = add(shade, extrude(round(64, 54, 16), 1120, 3, 6).rotateY(PI / 2), dark, 0, 822, -1092);
  mark(tube, 'case');
  for (const s of [1, -1]) block(shade, 22, 40, 70, black, s * 571, 818, -1092, 6, 2);
  // the cloth is drawn 10 mm long, and pulling it out stretches it
  mark(add(hang(shade, 'shade-cloth'), new THREE.BoxGeometry(1070, 2.5, 10), dark, 0, 833, -1125), 'cloth');
  const pull = hang(shade, 'shade');
  const wave = (x) => -148 - 24 * Math.cos((x / 540) * PI * 2) * -1 - 20 * (1 - (Math.abs(x) / 540) ** 6);
  const board = poly([[-540, 0], [540, 0], ...steps(540, -540, 36).map((x) => [x, wave(x)])]);
  const end = mark(add(pull, flat(extrude(board, 4, 1, 4)), dark, 0, 832, -1126), 'end');
  end.rotation.x = -0.3;
  const grip = (w, d, h, material, y) => {
    const o = add(pull, flat(extrude(round(w, d, d * 0.4), h, 1, 6)), material, 0, 832 + y - 15, -1126 - 52);
    o.rotation.x = -0.3;
  };
  grip(122, 24, 5, black, 2);
  grip(100, 9, 5, m.steel, 4);
  return { LID };
}
