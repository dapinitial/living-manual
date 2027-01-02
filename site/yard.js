// yard.js: what stands in the yard while you drive, and how it falls when the truck hits it. Each thing is one solid piece that
// can fly, tumble and land. Meters, kilograms and seconds; y is up from the ground. The weights and places are made up for fun.
import { bump, speedAt } from './drive.js';
import { GROUND } from './ground.js';
import { groundAt, spotOf, TRAIL } from './trail.js';

// round is how far it reaches from its middle and tall is its height
export const KINDS = {
  cone: { round: 0.2, tall: 0.72, weight: 5 },
  box: { round: 0.3, tall: 0.6, weight: 7 },
  barrel: { round: 0.3, tall: 0.88, weight: 45 },
  tire: { round: 0.38, tall: 0.25, weight: 22 },
  log: { round: 0.24, tall: 2.6, weight: 320 },
};
// the outside of the truck, over the ground
export const TRUCK = { half: 0.97, front: 2.82, back: -2.05, low: 0.2, hood: 1.19, roof: 1.7, hoodEnds: 1.3 };
const FEEL = 3, // a hit is felt more than it would be, so you notice it
  STEP = 1 / 120,
  FAST = 24;
const held = (v, low, high) => Math.min(high, Math.max(low, v));

// where everything starts: cones to weave through, a wall of boxes at the end, barrels and stacks of tires to the sides
export function layOut() {
  const list = [];
  const put = (kind, x, z, level = 0, on = []) => {
    const { tall } = KINDS[kind];
    list.push({
      id: list.length,
      kind,
      x,
      y: tall * (level + 0.5),
      z,
      q: [0, 0, 0, 1],
      v: [0, 0, 0],
      w: [0, 0, 0],
      on,
      asleep: true,
      calm: 0,
      busy: 0, // seconds since it was last hit
    });
    return list.length - 1;
  };
  for (let i = 0; i < 8; i++) put('cone', i % 2 ? -1.5 : 1.5, 9 + i * 4.5);
  for (const x of [-5.2, 5.2]) for (let i = 0; i < 3; i++) put('cone', x, 8 + i * 7);
  const pile = (kind, x, z, wide, gap) => {
    let under = [];
    for (let level = 0; level < wide; level++) {
      const row = [];
      for (let i = 0; i < wide - level; i++)
        row.push(put(kind, x + (i - (wide - level - 1) / 2) * gap, z, level, level ? [under[i], under[i + 1]] : []));
      under = row;
    }
  };
  pile('box', 0, 50, 6, 0.62);
  pile('barrel', 11, 24, 4, 0.64);
  pile('barrel', -14, 36, 3, 0.64);
  for (const [x, z] of [
    [-10, 12],
    [-11.5, 13],
    [-10.4, 14.4],
    [13, 8],
    [14, 9.4],
  ]) {
    let under = [];
    for (let level = 0; level < 4; level++) under = [put('tire', x, z, level, under)];
  }
  // logs lie on their sides, ready for the strap
  for (const [x, z] of [
    [0, -7],
    [7.5, TRAIL.from - 5],
  ]) {
    const t = list[put('log', x, z)];
    t.y = KINDS.log.round;
    t.q = [0, 0, Math.SQRT1_2, Math.SQRT1_2];
  }
  return list;
}

// turn a direction by the way a thing lies
const turned = ([x, y, z, w], [a, b, c]) => {
  const tx = 2 * (y * c - z * b),
    ty = 2 * (z * a - x * c),
    tz = 2 * (x * b - y * a);
  return [a + w * tx + y * tz - z * ty, b + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx];
};
const up = (t) => turned(t.q, [0, 1, 0])[1];
export const upright = (t) => up(t) > 0.8;

// the corners that can touch the ground
const HULL = Object.fromEntries(
  Object.entries(KINDS).map(([kind, { round, tall }]) => {
    const ring = (y, r, n, off = 0) =>
      Array.from({ length: n }, (_, i) => {
        const a = ((i + off) / n) * Math.PI * 2;
        return [Math.cos(a) * r, y, Math.sin(a) * r];
      });
    if (kind === 'box') return [kind, [-1, 1].flatMap((s) => ring((s * tall) / 2, round * Math.SQRT2, 4, 0.5))];
    return [
      kind,
      [...ring(-tall / 2, round, 10), ...ring(tall / 2, kind === 'cone' ? 0.04 : round, kind === 'cone' ? 3 : 10)],
    ];
  }),
);
const inertia = ({ kind }) => {
  const { round, tall, weight } = KINDS[kind];
  return (weight * (3 * round * round + tall * tall)) / 10;
};
// how wide and how tall it is the way it lies now
const size = (t) => {
  const { round, tall } = KINDS[t.kind],
    stands = Math.abs(up(t)),
    lies = Math.sqrt(Math.max(0, 1 - stands * stands));
  // a log is as thick as it is round, all along its length: coreOf says where along it
  if (t.kind === 'log') return { flat: round, half: round };
  return { flat: round * stands + ((tall / 2 + round) / 2) * lies, half: (tall / 2) * stands + round * lies };
};
// The spot inside a thing to measure a hit from: its middle, or for a log the nearest spot to p on the line down its length.
const coreOf = (t, p) => {
  if (t.kind !== 'log') return t;
  const { round, tall } = KINDS.log,
    [a, b, c] = turned(t.q, [0, 1, 0]),
    along = held((p.x - t.x) * a + (p.y - t.y) * b + (p.z - t.z) * c, round - tall / 2, tall / 2 - round);
  return { x: t.x + a * along, y: t.y + b * along, z: t.z + c * along };
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const pace = (t) => Math.hypot(...t.v) + Math.hypot(...t.w) * 0.3;
// how fast the spot r away from its middle moves, how easily that spot moves along n, and a push on it
const moving = (t, r) => cross(t.w, r).map((w, i) => w + t.v[i]);
const gives = (t, r, n) => {
  const c = cross(r, n);
  return 1 / KINDS[t.kind].weight + dot(c, c) / inertia(t);
};
const push = (t, r, j) => {
  const turn = cross(r, j);
  for (let i = 0; i < 3; i++) {
    t.v[i] += j[i] / KINDS[t.kind].weight;
    t.w[i] += turn[i] / inertia(t);
  }
};
const wake = (t) => {
  t.asleep = false;
  t.calm = 0;
};

function land(t) {
  let deep = 0;
  for (const corner of HULL[t.kind]) {
    const r = turned(t.q, corner),
      under = groundAt(t.x + r[0], t.z + r[2]) - t.y - r[1];
    if (under <= 0) continue;
    deep = Math.max(deep, under);
    const v = moving(t, r);
    if (v[1] < 0) {
      const j = ((v[1] < -1.2 ? 1.3 : 1) * -v[1]) / gives(t, r, [0, 1, 0]);
      const flat = Math.hypot(v[0], v[2]);
      push(t, r, [0, j, 0]);
      if (flat > 1e-4) {
        const way = [-v[0] / flat, 0, -v[2] / flat],
          drag = Math.min(0.55 * j, flat / gives(t, r, way));
        push(
          t,
          r,
          way.map((n) => n * drag),
        );
      }
    }
  }
  t.y += deep * 0.6;
  return deep > 0;
}

// two things in the same place push each other apart, sideways or up and down, whichever is the shorter way out
function shove(a, b) {
  if (Math.abs(b.x - a.x) > 3 || Math.abs(b.z - a.z) > 3) return;
  const q0 = coreOf(b, a),
    p0 = coreOf(a, q0),
    b0 = coreOf(b, p0),
    [dx, dy, dz] = [b0.x - p0.x, b0.y - p0.y, b0.z - p0.z];
  if (Math.abs(dx) > 1.5 || Math.abs(dz) > 1.5 || Math.abs(dy) > 1.5) return;
  const [p, q] = [size(a), size(b)],
    flat = Math.hypot(dx, dz),
    side = p.flat + q.flat - flat,
    high = p.half + q.half - Math.abs(dy);
  if (side <= 0 || high <= 0) return;
  const stacked = high < side,
    n = stacked ? [0, Math.sign(dy) || 1, 0] : flat > 1e-5 ? [dx / flat, 0, dz / flat] : [1, 0, 0],
    deep = Math.min(side, high);
  // where they touch
  const at = stacked
    ? [p0.x + held(dx / 2, -p.flat, p.flat), p0.y + n[1] * p.half, p0.z + held(dz / 2, -p.flat, p.flat)]
    : [
        p0.x + n[0] * p.flat,
        (Math.max(p0.y - p.half, b0.y - q.half) + Math.min(p0.y + p.half, b0.y + q.half)) / 2,
        p0.z + n[2] * p.flat,
      ];
  const [ra, rb] = [a, b].map((t) => [at[0] - t.x, at[1] - t.y, at[2] - t.z]),
    [va, vb] = [moving(a, ra), moving(b, rb)],
    rel = vb.map((v, i) => v - va[i]),
    close = -dot(rel, n);
  if (stacked) {
    const [low, top] = dy > 0 ? [a, b] : [b, a];
    top.under = [...(top.under || []), low.id];
  }
  if (close > 0.35) for (const t of [a, b]) if (t.asleep) wake(t);
  if (close > 0) {
    const give = (a.asleep ? 0 : gives(a, ra, n)) + (b.asleep ? 0 : gives(b, rb, n)),
      j = ((close > 1 ? 1.2 : 1) * close) / give;
    if (!a.asleep)
      push(
        a,
        ra,
        n.map((v) => -v * j),
      );
    if (!b.asleep)
      push(
        b,
        rb,
        n.map((v) => v * j),
      );
    // they rub, too
    const rub = rel.map((v, i) => v + close * n[i]),
      fast = Math.hypot(...rub);
    if (fast > 1e-3) {
      const way = rub.map((v) => v / fast),
        drag = Math.min(0.4 * j, fast / ((a.asleep ? 0 : gives(a, ra, way)) + (b.asleep ? 0 : gives(b, rb, way))));
      if (!a.asleep)
        push(
          a,
          ra,
          way.map((v) => v * drag),
        );
      if (!b.asleep)
        push(
          b,
          rb,
          way.map((v) => -v * drag),
        );
    }
  }
  const [wa, wb] = [a, b].map((t) => (t.asleep ? 0 : 1 / KINDS[t.kind].weight)),
    apart = (Math.max(0, deep - 0.004) * 0.4) / (wa + wb);
  for (const [t, by] of [
    [a, -wa * apart],
    [b, wb * apart],
  ]) {
    t.x += n[0] * by;
    t.y += n[1] * by;
    t.z += n[2] * by;
  }
}

// Everything that is moving moves on for dt seconds. Things at rest are left alone.
export function tumble(things, dt) {
  if (!(dt > 0)) return;
  const byId = new Map(things.map((t) => [t.id, t])),
    n = Math.max(1, Math.ceil(dt / STEP - 1e-6)),
    h = dt / n;
  for (let i = 0; i < n; i++) {
    for (const t of things)
      if (t.asleep && t.on.some((id) => byId.has(id) && !byId.get(id).asleep && pace(byId.get(id)) > 0.25)) wake(t);
    const live = things.filter((t) => !t.asleep);
    if (!live.length) return;
    for (const t of live) {
      t.v[1] -= 9.8 * h;
      const fast = Math.hypot(...t.v);
      if (fast > FAST) t.v = t.v.map((v) => (v * FAST) / fast);
      const spin = Math.hypot(...t.w);
      if (spin > 16) t.w = t.w.map((w) => (w * 16) / spin);
      t.x += t.v[0] * h;
      t.y += t.v[1] * h;
      t.z += t.v[2] * h;
      const [x, y, z, w] = t.q,
        [a, b, c] = t.w.map((v) => (v * h) / 2),
        q = [
          x + a * w + b * z - c * y,
          y + b * w + c * x - a * z,
          z + c * w + a * y - b * x,
          w - a * x - b * y - c * z,
        ],
        long = Math.hypot(...q);
      t.q = q.map((v) => v / long);
      t.under = [];
      t.down = land(t);
    }
    for (const t of live) for (const o of things) if (o !== t && (o.asleep || o.id > t.id)) shove(t, o);
    for (const t of live) {
      t.busy += h;
      const touching = t.down || t.under.length > 0;
      // what rolls slows down, a little more the longer it goes on
      const ease = Math.exp(-(touching ? 1 + t.busy * 0.35 : 0.05) * h);
      for (let k = 0; k < 3; k++) {
        t.w[k] *= ease;
        if (touching && k !== 1) t.v[k] *= Math.exp(-(0.3 + t.busy * 0.2) * h);
      }
      // on rough ground a thing never lies quite still, so after a while less will do
      t.calm = touching && pace(t) < 0.22 + Math.max(0, t.busy - 3) * 0.08 ? t.calm + h : 0;
      if (t.calm > 0.35) {
        t.asleep = true;
        t.on = [...new Set(t.under)];
        t.v = [0, 0, 0];
        t.w = [0, 0, 0];
      }
    }
  }
}

// the spot inside a thing that is nearest to the truck, or deepest in it
function nearTruck(at, t) {
  if (t.kind !== 'log') return t;
  const [s, c] = [Math.sin(at.yaw), Math.cos(at.yaw)],
    { tall } = KINDS.log;
  let best = null;
  for (let i = -4; i <= 4; i++) {
    const [a, b, d] = turned(t.q, [0, (i / 8) * tall, 0]),
      core = coreOf(t, { x: t.x + a, y: t.y + b, z: t.z + d }),
      [gx, gz] = [core.x - at.x, core.z - at.z],
      x = Math.abs(gx * c - gz * s) - TRUCK.half,
      along = gx * s + gz * c,
      z = Math.max(TRUCK.back - along, along - TRUCK.front),
      far = Math.hypot(Math.max(x, 0), Math.max(z, 0)) + Math.min(0, Math.max(x, z));
    // of spots as near as each other, the one closest to the middle of the log
    if (!best || far < best.far - 1e-6 || (far < best.far + 1e-6 && Math.abs(i) < best.i))
      best = { core, far, i: Math.abs(i) };
  }
  return best.core;
}
// The truck hits what is in its way: the thing is thrown the way the truck goes, and the truck feels it. Returns how hard.
export function meet(at, things) {
  let most = 0;
  const [s, c] = [Math.sin(at.yaw), Math.cos(at.yaw)],
    base = at.y ?? 0; // the truck can stand on a hill
  for (const t of things) {
    if (Math.abs(t.x - at.x) > 5 || Math.abs(t.z - at.z) > 5) continue;
    const core = nearTruck(at, t),
      [gx, gz] = [core.x - at.x, core.z - at.z];
    const { flat, half } = size(t),
      x = gx * c - gz * s,
      z = gx * s + gz * c,
      [nx, nz] = [held(x, -TRUCK.half, TRUCK.half), held(z, TRUCK.back, TRUCK.front)],
      top = z > TRUCK.hoodEnds ? TRUCK.hood : TRUCK.roof;
    if (core.y - base + half < TRUCK.low || core.y - base - half > top) continue;
    let out = [x - nx, z - nz],
      far = Math.hypot(...out),
      deep = flat - far;
    if (deep <= 0) continue;
    if (far < 1e-6) {
      // its middle is inside: the nearest side is the way out
      const ways = [
        [TRUCK.front - z, 0, 1],
        [z - TRUCK.back, 0, -1],
        [TRUCK.half - x, 1, 0],
        [x + TRUCK.half, -1, 0],
      ].sort((a, b) => a[0] - b[0]);
      out = ways[0].slice(1);
      far = 1;
      deep = flat + ways[0][0];
    }
    const over = top - (core.y - base - half);
    wake(t);
    t.busy = 0;
    if (over < deep && over < 0.35) {
      // it landed on the truck, and rides along until it slides off
      t.y += over;
      const under = speedAt(at, x, z);
      t.v[1] = Math.max(0, t.v[1]);
      t.v[0] += (under.x - t.v[0]) * 0.06;
      t.v[2] += (under.z - t.v[2]) * 0.06;
      t.w = t.w.map((w) => w * 0.94);
      continue;
    }
    const [lx, lz] = out.map((v) => v / far),
      n = [lx * c + lz * s, 0, -lx * s + lz * c];
    t.x += n[0] * deep;
    t.z += n[2] * deep;
    const mine = speedAt(at, nx, nz),
      r = [
        core.x - t.x - n[0] * flat,
        held(base + 0.6, core.y - half, core.y + half) - t.y,
        core.z - t.z - n[2] * flat,
      ],
      his = moving(t, r),
      close = (mine.x - his[0]) * n[0] + (mine.z - his[2]) * n[2];
    if (close <= 0) continue;
    const j = ((close > 1.5 ? 1.25 : 1) * close) / (gives(t, r, n) + 1 / 2400);
    push(t, r, [n[0] * j, close > 1.5 ? j * 0.22 : 0, n[2] * j]);
    bump(at, { x: -n[0] * j * FEEL, z: -n[2] * j * FEEL });
    most = Math.max(most, close);
  }
  return most;
}

// The strap goes from the hitch or the front tow point to the nearest thing that end can reach. Null when nothing is close.
const ENDS = { back: [0, TRUCK.back], front: [0, TRUCK.front] },
  REACH = 7.5;
export function hookUp(at, things) {
  let best = null;
  const [s, c] = [Math.sin(at.yaw), Math.cos(at.yaw)];
  for (const t of things) {
    const ahead = (t.x - at.x) * s + (t.z - at.z) * c;
    for (const [end, [x, z]] of Object.entries(ENDS)) {
      if (end === 'back' ? ahead > z : ahead < z) continue; // only what lies past that end
      const [px, pz] = spotOf(at, x, z),
        far = Math.hypot(t.x - px, t.z - pz);
      if (far < REACH && (!best || far < best.far)) best = { end, id: t.id, far };
    }
  }
  return best && { end: best.end, id: best.id, long: Math.max(3.4, best.far + 0.3), tight: 0 };
}
// where both ends of the strap are, as [x, y, z]
export function strapEnds(at, strap, things) {
  const t = things.find((i) => i.id === strap.id),
    [x, z] = ENDS[strap.end],
    [px, pz] = spotOf(at, x, z);
  return { t, from: [px, (at.y ?? 0) + 0.46 - z * Math.sin(at.tilt?.pitch ?? 0), pz], to: [t.x, t.y, t.z] };
}
// Once the slack is out the thing comes along, and the truck feels its weight.
export function tow(at, strap, things, dt) {
  if (!(dt > 0)) return;
  const { t, from, to } = strapEnds(at, strap, things),
    line = from.map((v, i) => v - to[i]),
    far = Math.hypot(...line),
    over = far - strap.long;
  strap.tight = held(1 + over / 0.5, 0, 1);
  if (over <= 0) return;
  const n = line.map((v) => v / far),
    mine = speedAt(at, ...ENDS[strap.end]),
    apart = (mine.x - t.v[0]) * n[0] + (mine.z - t.v[2]) * n[2] + over * 5; // and it takes up what it has stretched
  if (apart <= 0) return;
  wake(t);
  t.busy = 0;
  const { weight } = KINDS[t.kind],
    j = (apart / (1 / weight + 1 / 2400)) * Math.min(1, dt * 22);
  push(t, [n[0] * 0.1, 0, n[2] * 0.1], [n[0] * j, Math.min(n[1] * j, weight * 0.05), n[2] * j]);
  bump(at, { x: -n[0] * j, z: -n[2] * j });
}

// how much of the headlights falls on a spot, from 0 to 1
export function beam(at, { x, z }) {
  const [s, c] = [Math.sin(at.yaw), Math.cos(at.yaw)],
    [gx, gz] = [x - at.x, z - at.z],
    ahead = gx * s + gz * c - 2.4,
    side = Math.abs(gx * c - gz * s);
  if (ahead <= 0) return 0;
  return held(1.6 - side / (0.9 + ahead * 0.42), 0, 1) * held(1.15 - ahead / 42, 0, 1);
}

export function buildYard(THREE) {
  const group = new THREE.Group(),
    things = layOut();
  group.position.y = GROUND;
  group.visible = false;
  const paint = (color, roughness = 0.7) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
  const tube = (top, bottom, tall, y, n = 20) => new THREE.CylinderGeometry(top, bottom, tall, n).translate(0, y, 0);
  const SHAPES = {
    cone: [
      [new THREE.BoxGeometry(0.38, 0.035, 0.38).translate(0, -0.342, 0), paint(0x23262a)],
      [tube(0.03, 0.145, 0.685, 0.0175), paint(0xf05a1a, 0.5)],
      [tube(0.072, 0.106, 0.2, 0.06).scale(1.03, 1, 1.03), paint(0xf4f4ef, 0.4)],
    ],
    box: [
      [new THREE.BoxGeometry(0.6, 0.6, 0.6), paint(0xb98a56, 0.9)],
      [new THREE.BoxGeometry(0.07, 0.604, 0.604), paint(0xd9bd8c, 0.5)],
    ],
    barrel: [
      [tube(0.285, 0.285, 0.88, 0, 24), paint(0x1f5fae, 0.45)],
      ...[-0.42, -0.14, 0.14, 0.42].map((y) => [tube(0.3, 0.3, 0.035, y, 24), paint(0x1a4f92, 0.45)]),
    ],
    tire: [
      [
        new THREE.LatheGeometry(
          [
            [0.21, -0.1],
            [0.3, -0.125],
            [0.365, -0.1],
            [0.38, 0],
            [0.365, 0.1],
            [0.3, 0.125],
            [0.21, 0.1],
            [0.21, -0.1],
          ].map(([x, y]) => new THREE.Vector2(x, y)),
          26,
        ),
        paint(0x24262a, 0.9),
      ],
    ],
  };
  const bark = paint(0x6b4a31, 0.95),
    wood = paint(0xc79a66, 0.8);
  SHAPES.log = [
    [tube(0.24, 0.24, 2.56, 0, 18), bark],
    [tube(0.215, 0.215, 2.6, 0, 18), wood],
  ];
  for (const [, mat] of SHAPES.tire) mat.side = THREE.DoubleSide;
  const bodies = things.map((t) => {
    const g = new THREE.Group();
    for (const [geometry, material] of SHAPES[t.kind]) {
      const mine = material.clone(); // each one is lit by the headlights alone
      mine.emissive.copy(mine.color);
      mine.emissiveIntensity = 0;
      g.add(new THREE.Mesh(geometry, mine));
    }
    group.add(g);
    return g;
  });
  // a soft shadow under each one, drawn with the floor
  const shadows = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: { night: { value: 0 } },
      vertexShader:
        'varying vec2 at; void main() { at = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
      fragmentShader:
        'varying vec2 at; uniform float night; void main() { gl_FragColor = vec4(vec3(0.05), 0.5 * smoothstep(1.0, 0.25, length(at)) * (1.0 - night * 0.5)); }',
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
    things.length,
  );
  shadows.frustumCulled = false;
  shadows.visible = false;
  shadows.renderOrder = 2;
  const m = new THREE.Matrix4();
  const place = () => {
    for (const [i, t] of things.entries()) {
      bodies[i].position.set(t.x, t.y, t.z);
      bodies[i].quaternion.set(...t.q);
      const { flat, half } = size(t),
        under = groundAt(t.x, t.z),
        high = Math.max(0, t.y - half - under),
        wide = (flat * 1.45) / (1 + high * 0.8);
      shadows.setMatrixAt(i, m.makeScale(wide, 1, wide).setPosition(t.x, GROUND + under + 0.02, t.z));
    }
    shadows.instanceMatrix.needsUpdate = true;
  };
  place();
  // the strap: a flat yellow ribbon that hangs while there is slack in it
  const LINKS = 18,
    ribbon = new THREE.PlaneGeometry(1, 1, 1, LINKS),
    strapped = new THREE.Mesh(ribbon, paint(0xd9b21f, 0.85));
  strapped.material.side = THREE.DoubleSide;
  strapped.frustumCulled = strapped.visible = false;
  group.add(strapped);
  const lay = (at, strap) => {
    strapped.visible = !!strap;
    if (!strap) return;
    const { from, to } = strapEnds(at, strap, things),
      [dx, dz] = [to[0] - from[0], to[2] - from[2]],
      far = Math.hypot(dx, dz) || 1,
      wide = [(-dz / far) * 0.045, (dx / far) * 0.045],
      sag = (1 - strap.tight) * 0.9 + 0.02;
    for (let i = 0; i <= LINKS; i++) {
      const k = i / LINKS,
        [x, z] = [from[0] + dx * k, from[2] + dz * k],
        y = Math.max(groundAt(x, z) + 0.03, from[1] + (to[1] - from[1]) * k - sag * 4 * k * (1 - k));
      ribbon.attributes.position.setXYZ(i * 2, x - wide[0], y, z - wide[1]);
      ribbon.attributes.position.setXYZ(i * 2 + 1, x + wide[0], y, z + wide[1]);
    }
    ribbon.attributes.position.needsUpdate = true;
    ribbon.computeVertexNormals();
  };
  // sparks, when the bottom of the truck drags over rock
  const ROOM = 90,
    flying = Array.from({ length: ROOM }, () => ({ p: [0, -9, 0], v: [0, 0, 0], left: 0 })),
    hot = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(ROOM * 3, 3)),
    sparks = new THREE.Points(
      hot,
      new THREE.PointsMaterial({ color: 0xff9a2e, size: 0.035, transparent: true, toneMapped: false }),
    );
  sparks.frustumCulled = sparks.visible = false;
  group.add(sparks);
  let next = 0;
  const burn = (dt, at, road) => {
    if (road?.scrape && Math.abs(at.speed) > 0.1)
      for (let i = 0; i < Math.ceil(dt * 120); i++) {
        const [x, z] = road.spot,
          a = Math.random() * Math.PI * 2,
          fast = 0.6 + Math.random() * 2.6;
        flying[next] = {
          p: [x + Math.random() * 0.5 - 0.25, groundAt(x, z) + 0.03, z],
          v: [Math.sin(a) * fast, 0.5 + Math.random() * 1.6, Math.cos(a) * fast],
          left: 0.25 + Math.random() * 0.45,
        };
        next = (next + 1) % ROOM;
      }
    for (const [i, s] of flying.entries()) {
      if (s.left > 0) {
        s.left -= dt;
        s.v[1] -= 9.8 * dt;
        s.p = s.p.map((v, k) => v + s.v[k] * dt);
      }
      hot.attributes.position.setXYZ(i, s.p[0], s.left > 0 ? s.p[1] : -9, s.p[2]);
    }
    hot.attributes.position.needsUpdate = true;
    sparks.visible = flying.some((s) => s.left > 0);
  };
  return {
    group,
    shadows,
    things,
    show(on) {
      group.visible = shadows.visible = on;
    },
    // put everything back where it started
    setUp() {
      for (const [i, t] of layOut().entries()) {
        for (const k of Object.keys(things[i])) delete things[i][k];
        Object.assign(things[i], t);
      }
      place();
      strapped.visible = false;
    },
    // returns how hard the truck hit something, or 0
    step(at, dt, strap = null, road = null) {
      const hit = meet(at, things);
      if (strap) tow(at, strap, things, dt);
      tumble(things, dt);
      place();
      lay(at, strap);
      burn(dt, at, road);
      return hit;
    },
    // the headlights on what is in front of them, and how dark the rest is
    light(at, on, dark) {
      shadows.material.uniforms.night.value = dark;
      for (const [i, t] of things.entries()) {
        const much = on * beam(at, t) * 0.75;
        for (const o of bodies[i].children) o.material.emissiveIntensity = much;
      }
    },
    still: () => !sparks.visible && things.every((t) => t.asleep),
    // how many have been knocked over or moved off their pile
    down: () => {
      const was = layOut();
      const moved = (t, i) => Math.hypot(t.x - was[i].x, t.y - was[i].y, t.z - was[i].z) > 0.25;
      return things.filter((t, i) => t.kind !== 'log' && (!upright(t) || moved(t, i))).length;
    },
  };
}
