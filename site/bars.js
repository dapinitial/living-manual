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
  // u runs along the bar from the driver's side, v from the seam (0) to the sloped end (1), face is 1 outside and -1 inside
  const on = (u, v, face, out = 0) => {
    const p = path.getPointAt(u),
      t = path.getTangentAt(u),
      up = Math.min(1, Math.max(0, p.y / HIGH)),
      deep = WIDE + (LONG - WIDE) * (1 - up ** 1.9),
      thick = 23 - 14 * up * up * (3 - 2 * up),
      away = face * (thick * Math.sqrt(1 - v ** 4) + out);
    return [
      at[0] + p.x + t.y * -away,
      at[1] + p.y + t.x * away * -1 + ground(way * deep * v) * (1 - up),
      at[2] + way * deep * v,
    ];
  };
  const rows = [...steps(0, 0.17, 14), ...steps(0.21, 0.79, 14), ...steps(0.83, 1, 14)],
    around = [...steps(0, 1, 9).map((q) => [q ** 0.6, 1]), ...steps(1, 0, 9).map((q) => [q ** 0.6, -1])];
  const skin = mesh(
    g,
    rows.map((u) => [...around, around[0]].map(([v, face]) => on(u, v, face))),
    paint,
  );
  skin.userData.piece = 'bar';
  for (const u of [0.018, 0.982]) {
    const end = (q) => (u < 0.5 ? u + q : u - q);
    // the cover over the lock, beside the seam
    pipe(
      g,
      dark,
      [
        on(end(0.075), 0.36, 1, 0.5),
        on(end(0.04), 0.32, 1, 0.5),
        on(end(0.006), 0.3, 1, 0.5),
        on(end(0.006), 0.02, 1, 0.5),
      ],
      1.3,
      20,
      5,
    );
    const [x, y, z] = on(end(0), 0.4, 1);
    // the metal shoe that runs in the track
    add(g, new THREE.BoxGeometry(14, 10, LONG - 110), steel, Math.sign(x) * 566, y - 1, z);
  }
}
