// bay.js: what the body puts around the engine: the inner fenders, the shelf over each front air strut and the
// black panel over the radiator. The sizes are estimates from photos of T1 engine bays. Millimeters, same axes as driveline.js.
const PI = Math.PI;
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

// How high the shelf beside the engine is. It steps up over the top of the strut, and the fluid tanks stand on that step.
export const SHELF = { low: 404, high: 574 };
const ease = (t) => {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
};
const shelf = (z) => SHELF.low + (SHELF.high - SHELF.low) * ease((z - 1690) / 60);

export function buildBay(k, { shell, mesh, hood, noseEdge, face, NOSE, trim, paint, HOOD }) {
  for (const side of [1, -1]) {
    // from the edge of the hood opening down to a shelf over the wheel, then down beside the engine
    mesh(
      shell,
      [1336, 1450, 1579, 1580, ...steps(1690, 1750, 6), 1850, 1950, 2026].map((z) => {
        const [x, y] = hood(side)(z, HOOD + 0.01).p.toArray(),
          high = shelf(z);
        return [
          [x, y - 40, z],
          ...[
            [646, high + 30],
            [622, high],
            [406, high - 4],
            [394, high - 18],
            [z < 1580 ? 340 : 384, 90],
          ].map(([a, b]) => [side * a, b, z]),
        ];
      }),
      paint,
    );
    // ahead of the shelf it goes straight down, which leaves room for the air filter box
    mesh(
      shell,
      steps(2030, 2330, 6).map((z) => {
        const [x, y] = hood(side)(z, HOOD + 0.01).p.toArray();
        return [
          [x, y - 40, z],
          ...[
            [640, 530],
            [604, 500],
            [590, 210],
            [400, 180],
            [390, 60],
          ].map(([a, b]) => [side * a, b, z]),
        ];
      }),
      paint,
    );
    // the front of the step, behind the air filter box
    mesh(
      shell,
      [
        [394, 90, 556],
        [406, 90, 570],
        [622, 200, 574],
        [646, 200, 604],
      ].map(([x, low, high]) => [
        [side * x, low, 2026],
        [side * x, high, 2026],
      ]),
      paint,
    );
  }
  // the foot of the wall behind the engine, on each side of the throttle
  for (const side of [1, -1])
    mesh(
      shell,
      [110, 345].map((x) => [
        [side * x, 330, 1338],
        [side * x, 285, 1512],
      ]),
      trim,
    );
  // the height of the closed hood over a point. Near the nose the hood is drawn in rings, so look for the ring first
  const ring = (z) => {
    let [a, b] = z < 2200 ? [z, z] : [2200, NOSE];
    for (let i = 0; i < 30; i++) {
      const at = (a + b) / 2;
      if (hood(1)(at, 0).p.z < z) a = at;
      else b = at;
    }
    return { a, x: hood(1)(a, 1).p.x };
  };
  const lid = (x, z) => {
    const at = ring(z);
    return hood(1)(at.a, Math.min(1, x / Math.max(1, at.x))).p.y;
  };
  // the edge of the hood opening in a given direction, seen from above
  const MID = 1400,
    edge = (dx, dz) => {
      let [a, b] = [300, 1400];
      for (let i = 0; i < 24; i++) {
        const t = (a + b) / 2,
          [x, z] = [Math.abs(dx * t), MID + dz * t];
        if (z < noseEdge(x) - 15 && x < ring(z).x * HOOD) a = t;
        else b = t;
      }
      return [dx * a, MID + dz * a];
    };
  // the panel the hood latch sits in: over the radiator, then back along both sides, just under the closed hood
  const WIDE = 704,
    DEEP = 972,
    ROUND = 0.42,
    inner = steps(-PI / 2, PI / 2, 56).map((a) => [
      Math.sign(a) * WIDE * Math.abs(Math.sin(a)) ** ROUND,
      MID + DEEP * Math.max(0, Math.cos(a)) ** ROUND,
    ]);
  const panel = mesh(
    shell,
    inner.map(([x, z]) => {
      const far = Math.hypot(x, z - MID),
        [dx, dz] = [x / far, (z - MID) / far],
        [ox, oz] = edge(dx, dz),
        row = steps(0, 1, 6).map((t) => {
          const [a, c] = [x + (ox - x) * t, z + (oz - z) * t];
          return [a, lid(Math.abs(a), c) - 46 + 18 * t, c];
        });
      const [, y] = row[0],
        last = row.at(-1)[1];
      // the outer edge tucks in behind the painted metal: along the front it follows the back of the nose
      const tuck = oz > 2270 ? [face(ox, 12), face(ox, 24)] : [1, 2].map((i) => [ox + dx * 8, last - 20 * i, oz]);
      return [[x, y - 44, z], ...row, ...tuck];
    }),
    trim,
  );
  panel.userData.piece = 'radiator panel';
  // the rubber seal the hood closes on
  const seal = k.pipe(
    shell,
    k.m.rubber,
    inner.map(([x, z]) => [x, lid(Math.abs(x), z) - 42, z]),
    7,
    110,
  );
  seal.userData.piece = 'bay seal';
}
