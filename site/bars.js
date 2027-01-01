// One sliding roof bar, drawn from photos: a flat wing that bends down into a foot at each end. Each foot is upright on the side
// where the two bars meet and slopes away on the other side, so the pair looks like one fin when it is together.
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
const LONG = 190, // a foot, from front to back
  WIDE = 64, // the bar
  HIGH = 96;

// way is 1 for the front bar and -1 for the rear one. ground is how high the track is at a distance from the seam.
export function crossBar(THREE, g, way, { add, pipe, mesh, paint, dark, steel, at, ground }) {
  const half = [
    [566, 2],
    [564, 30],
    [555, 58],
    [536, 81],
    [500, 95],
    [430, 100],
    [220, 106],
  ];
  const path = new THREE.CatmullRomCurve3(
    [...half, [0, 108], ...half.toReversed().map(([x, y]) => [-x, y])].map(([x, y]) => new THREE.Vector3(x, y, 0)),
    false,
    'centripetal',
  );
  const shape = (u) => {
    const p = path.getPointAt(u),
      t = path.getTangentAt(u),
      up = Math.min(1, Math.max(0, p.y / HIGH));
    return { p, t, up, deep: WIDE + (LONG - WIDE) * (1 - up ** 1.7), thick: 21 - 12 * up * up * (3 - 2 * up) };
  };
  // u runs along the bar from the driver's side, along is how far from the seam, and out is how far from the middle of the metal
  const on = (u, along, out) => {
    const { p, t, up } = shape(u);
    return [at[0] + p.x + t.y * out, at[1] + p.y + t.x * -out + ground(way * along) * (1 - up), at[2] + way * along];
  };
  const rows = [...steps(0, 0.17, 16), ...steps(0.21, 0.79, 12), ...steps(0.83, 1, 16)];
  // flat outside, rounded only at the sloped end, and flat inside
  const skin = mesh(
    g,
    rows.map((u) => {
      const { deep, thick } = shape(u),
        r = Math.min(9, thick * 0.8),
        turn = (from) =>
          steps(0, Math.PI / 2, 4).map((a) => [
            deep - r + r * Math.sin(from + a),
            (thick - r) * (from ? -1 : 1) + r * Math.cos(from + a),
          ]);
      const loop = [
        [0, thick],
        [deep * 0.5, thick],
        [deep - r - 2, thick],
        ...turn(0),
        ...turn(Math.PI / 2),
        [deep - r - 2, -thick],
        [0, -thick],
      ];
      return loop.map(([along, out]) => on(u, along, out));
    }),
    paint,
  );
  skin.userData.piece = 'bar';
  const seam = mesh(
    g,
    rows.map((u) => [1, -1].map((q) => on(u, 0, q * shape(u).thick))),
    paint,
  );
  seam.userData.piece = 'seam';
  const fine = (points) => pipe(g, dark, points, 1.1, points.length * 3, 5);
  for (const flip of [(u) => u, (u) => 1 - u]) {
    const face = (u, along) => on(flip(u), along, shape(u).thick + 0.3);
    // the cover over the lock: a narrow panel beside the seam, with a line near the bottom
    fine(steps(0.004, 0.078, 8).map((u) => face(u, 56)));
    fine(steps(1, 56, 3).map((along) => face(0.017, along)));
    fine(steps(1, 56, 3).map((along) => face(0.064, along)));
    // where the foot ends and the bar starts
    fine(steps(1, 66, 4).map((along) => face(0.1, along)));
  }
  // the metal shoe that runs in the track
  for (const s of [1, -1])
    add(g, new THREE.BoxGeometry(14, 10, LONG - 90), steel, s * 566, at[1] - 1 + ground(way * 75), at[2] + way * 75);
}
