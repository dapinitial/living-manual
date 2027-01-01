// The sunroof, the antenna and the headliner. Drawn from photos, so the sizes are estimates.
// roofAt(x, z) is the height of the paint, and roofHalf(z) is how far the roof reaches from the middle.
const PI = Math.PI;
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

// two side photos put the back edge here
export const SUNROOF = { front: 500, back: -20, half: 425, r: 75 };
// how far a point is inside the opening, in mm; below zero is outside
const within = (x, z, more = 0) => {
  const { front, back, half, r } = SUNROOF,
    a = Math.abs(x) - (half + more - r),
    b = Math.abs(z - (front + back) / 2) - ((front - back) / 2 + more - r);
  return r - Math.hypot(Math.max(a, 0), Math.max(b, 0)) - Math.min(Math.max(a, b), 0);
};
export const sunroofHole = (v) => within(v[0], v[2]);

export function buildRoof(THREE, k, hang, { mesh, carve, roofAt, roofHalf }) {
  const { part, add, extrude, round, flat, pipe, mat, m } = k,
    { front, back, half, r } = SUNROOF;
  const glass = mat(0x14191c, 0.1, 0.12),
    black = mat(0x0c0d0e, 0, 0.7),
    cloth = mat(0xb4b1aa, 0, 0.95),
    trim = mat(0xa9a69f, 0, 0.8),
    lamp = mat(0xe9e6da, 0, 0.4);

  const sun = part('sunroof', 0, 900, 0),
    lid = hang(sun, 'sunroof');
  const wide = (z, inset) => {
    const past = Math.max(0, z - (front - r), back + r - z);
    return half - r + Math.sqrt(Math.max(0, r * r - past * past)) - inset;
  };
  const rows = [
    ...steps(0, PI / 2, 8).map((a) => back + r - r * Math.cos(a)),
    ...steps(back + r + 40, front - r - 40, 8),
    ...steps(PI / 2, 0, 8).map((a) => front - r + r * Math.cos(a)),
  ];
  mesh(
    lid,
    rows.map((z) => steps(-1, 1, 20).map((q) => [q * wide(z, 7), roofAt(q * wide(z, 7), z) + 1, z])),
    glass,
  );
  // the rubber seal around the glass, and the dark frame under the edge of the roof
  const around = [...rows.map((z) => [wide(z, 2), z]), ...rows.toReversed().map((z) => [-wide(z, 2), z])];
  pipe(
    lid,
    black,
    [...around, around[0]].map(([x, z]) => [x, roofAt(x, z), z]),
    5,
    90,
    6,
  );
  mesh(
    sun,
    [...around, around[0]].map(([x, z]) => [0, 46].map((d) => [x * 1.006, roofAt(x, z) - 2 - d, z])),
    black,
  );

  // the whip leans back over the hatch
  const antenna = part('roof-antenna', 0, 1000, -200),
    foot = -1235,
    at = roofAt(0, foot);
  add(antenna, new THREE.SphereGeometry(1, 24, 14, 0, 2 * PI, 0, PI / 2), black, 0, at - 2, foot).scale.set(21, 24, 38);
  const whip = add(antenna, new THREE.CylinderGeometry(2, 3.4, 140, 12), black, 0, at + 70, foot - 47);
  whip.rotation.x = -0.64;

  // the headliner shows only from below, so you can still look down into the cabin
  const lining = part('headliner', 0, 800, 0);
  const seen = cloth.clone();
  seen.side = THREE.BackSide;
  const low = (x, z) => roofAt(x, z) - 48;
  const along = steps(640, -1060, 34);
  carve(
    along.map((z) => steps(-1, 1, 24).map((q) => [q * (roofHalf(z) - 22), low(q * (roofHalf(z) - 22), z), z])),
    along.map(() => steps(-1, 1, 24).map((q) => [q, 0])),
    [{ where: [(v) => within(v[0], v[2], -30)] }],
    [[lining, seen]],
  );
  const hung = (w, d, h, material, x, z, drop, tilt = 0, corner = 14) => {
    const o = add(
      lining,
      flat(extrude(round(w, d, corner), h, Math.min(3, h / 4), 4)),
      material,
      x,
      low(x, z) - drop,
      z,
    );
    o.rotation.x = tilt;
    return o;
  };
  for (const s of [-1, 1]) {
    hung(390, 140, 16, trim, s * 345, 560, 26, 0.2, 34);
    for (const z of [300, -420]) {
      const x = s * (roofHalf(z) - 48),
        y = low(x, z);
      pipe(
        lining,
        trim,
        [
          [x, y + 2, z + 92],
          [x - s * 12, y - 32, z + 72],
          [x - s * 12, y - 34, z - 72],
          [x, y + 2, z - 92],
        ],
        9,
        24,
        8,
      );
    }
  }
  // the lamps and the sunroof dial, between the visors
  hung(170, 150, 14, trim, 0, 580, 16, 0.2);
  for (const x of [-48, 48]) hung(44, 40, 4, lamp, x, 606, 24, 0.2, 18);
  const dial = add(lining, new THREE.CylinderGeometry(21, 21, 12, 28), m.black, 0, low(0, 552) - 18, 552);
  dial.rotation.x = 0.2;
  dial.userData.piece = 'sunroof dial';
}
