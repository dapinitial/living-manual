// The side windows. The chrome over the front door window is one curve from the mirror to the roof line, and it stays on the
// body when the door opens. The open door hid the lowest part in the photo, so that part is an estimate. Measured from a square side photo; the wheelbase sets the scale.

// the curve as [z, y], from the bottom corner at the mirror back to the pillar between the doors
const POINTS = [
  [1290, 740],
  [1240, 795],
  [1172, 850],
  [1088, 918],
  [982, 990],
  [860, 1066],
  [710, 1134],
  [554, 1188],
  [398, 1223],
  [243, 1245],
  [87, 1256],
  [-60, 1259],
];

const mix = (a, b, t) => a + (b - a) * t;
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n));

// cabin(s, t) is a point on the cabin's side, and its z falls as s grows
export function frontWindow(THREE, cabin) {
  const ARCH = new THREE.CatmullRomCurve3(POINTS.map(([z, y]) => new THREE.Vector3(0, y, z)))
    .getSpacedPoints(90)
    .map((p) => [p.z, p.y]);
  // how far a point is from the curve, in mm: above zero is under it, where the window is
  const inside = (z, y) => {
    let best = Infinity,
      sign = 1;
    for (let i = 0; i + 1 < ARCH.length; i++) {
      const [az, ay] = ARCH[i],
        [bz, by] = [ARCH[i + 1][0] - az, ARCH[i + 1][1] - ay],
        t = Math.min(1, Math.max(0, ((z - az) * bz + (y - ay) * by) / (bz * bz + by * by))),
        [dz, dy] = [z - az - t * bz, y - ay - t * by],
        d = Math.hypot(dz, dy);
      if (d < best) {
        best = d;
        sign = bz * dy - by * dz > 0 ? 1 : -1;
      }
    }
    return best * sign;
  };
  // the curve moved toward the window by mm, between two places along it
  const along = (mm, from = 0, to = 1, n = 48) =>
    steps(from, to, n).map((u) => {
      const at = u * (ARCH.length - 1),
        i = Math.min(ARCH.length - 2, Math.floor(at)),
        [a, b] = [ARCH[i], ARCH[i + 1]],
        long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [
        mix(a[0], b[0], at - i) - (mm * (a[1] - b[1]) * -1) / long,
        mix(a[1], b[1], at - i) - (mm * (a[0] - b[0])) / long,
      ];
    });
  // the place on the cabin, as [s, t], that lies at z and y
  const spot = (z, y) => {
    let [a, b] = [1.6, 6];
    const t = (s) => {
      const [low, high] = [cabin(s, 0)[1], cabin(s, 1)[1]];
      return (y - low) / (high - low);
    };
    for (let i = 0; i < 40; i++) {
      const s = (a + b) / 2;
      if (cabin(s, t(s))[2] > z) a = s;
      else b = s;
    }
    return [a, t(a)];
  };
  return { inside, along, spot };
}
