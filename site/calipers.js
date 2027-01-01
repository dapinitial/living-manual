// The Brembo brake calipers, drawn from photos. The number of pistons is from VW; the sizes are estimates.
// A place on a caliper is [radius, angle]: 0 points straight ahead from the middle of the wheel, and up is positive.

const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
const EARS = [0.62, -0.62]; // the two mounting ears
const EAR_R = 106;

export function caliperTools({ add, S, extrude, hex, pipe, m }, { across, rod, caliper }) {
  const at = (r, t) => [-r * Math.cos(t), r * Math.sin(t)]; // across() turns -x into ahead
  const shape = (points) => {
    const s = S();
    s.moveTo(...points[0]);
    for (const p of points.slice(1)) s.lineTo(...p);
    s.closePath();
    return s;
  };
  const along = (r, len, seg = 16) => rod(r, len, seg).rotateZ(Math.PI / 2); // a rod that points out of the wheel
  const put = (g, geo, material, x, r, t, piece) => {
    const o = add(g, geo, material, x, r * Math.sin(t), r * Math.cos(t));
    if (piece) o.userData.piece = piece;
    return o;
  };
  const block = (r0, r1, a0, a1, thick) =>
    across(
      extrude(
        shape([...steps(a0, a1, 8).map((t) => at(r1, t)), ...steps(a1, a0, 8).map((t) => at(r0, t))]),
        thick,
        2,
        2,
      ),
    );

  // x is the middle of the rotor
  const body = (w, x, { r, pistons }) => {
    const long = pistons.length > 2 ? 0.84 : 0.72,
      out = r + 22;
    // a crescent: full in the middle, blunt at the top, and narrow at the bottom
    const inner = (t) => 110 + (t > 0 ? 34 : 50) * Math.abs(t / long) ** 3.2;
    const outer = (t) => out - (t > 0 ? 6 : 16) * Math.abs(t / long) ** 3;
    const half = [
      ...steps(-long, long, 20).map((t) => at(outer(t), t)),
      ...steps(long - 0.05, -long + 0.05, 20).map((t) => at(inner(t), t)),
    ];
    for (const s of [-1, 1]) add(w, across(extrude(shape(half), 22, 4, 2)), caliper, x + s * 46);
    // the raised face outside swells toward the hub at each piston
    const swell = (t) => Math.max(...pistons.map((p) => Math.exp(-(((t - p) / 0.13) ** 2))));
    const face = [
      ...steps(-long + 0.14, long - 0.16, 18).map((t) => at(outer(t) - 15, t)),
      ...steps(long - 0.12, -long + 0.2, 30).map((t) => at(inner(t) + 17 - 9 * swell(t), t)),
    ];
    add(w, across(extrude(shape(face), 7, 2, 2)), caliper, x + 59);
    for (const t of [long - 0.25, -long + 0.28]) put(w, along(8, 4), m.black, x + 63, r - 12, t);

    // the two ends join over the rotor, and the back between them is open
    const open = long - 0.3;
    add(w, block(r + 5, out - 3, open, long - 0.02, 76), caliper, x);
    add(w, block(r + 5, out - 10, -long + 0.03, -open, 76), caliper, x);
    // two pins hold the pads and a flat spring presses on them
    for (const t of [open - 0.12, -open + 0.12]) put(w, along(4, 104, 12), m.zinc, x, r + 12, t);
    add(w, block(r + 13, r + 15, -open + 0.1, open - 0.1, 14), m.steel, x);
    // one bolt ties the halves together in the middle
    put(w, along(7, 100, 16), m.zinc, x, r + 9, 0);
    put(w, across(extrude(hex(18), 12, 1.5)), m.zinc, x + 58, r + 9, 0);

    // a bleeder with a rubber cap at the top of each half
    for (const s of [-1, 1]) {
      const b = put(w, rod(6, 24, 14), m.black, x + s * 46, out + 2, long - 0.09, 'bleeder');
      b.rotation.x = 0.5;
    }
    // a pipe around the bottom carries fluid from one half to the other
    const low = (px, pr, t) => [px, pr * Math.sin(t), pr * Math.cos(t)];
    pipe(
      w,
      m.steel,
      [
        low(x + 56, out - 24, -long + 0.16),
        low(x + 60, out - 10, -long - 0.02),
        low(x + 30, out - 6, -long - 0.07),
        low(x - 30, out - 6, -long - 0.07),
        low(x - 58, out - 10, -long - 0.02),
        low(x - 56, out - 24, -long + 0.16),
      ],
      3,
      24,
    );
    // the ears that bolt to the knuckle are on the inner half
    for (const t of EARS) {
      put(w, along(19, 22, 28), caliper, x - 46, EAR_R, t, 'ear');
      add(w, block(EAR_R, 132, t - 0.14, t + 0.14, 20), caliper, x - 46);
    }
  };

  const bolts = (w, x) => {
    for (const t of EARS) {
      put(w, along(7, 50), m.zinc, x - 66, EAR_R, t, 'bolt');
      put(w, along(14, 4, 28), m.zinc, x - 89, EAR_R, t);
      put(w, across(extrude(hex(21), 12, 1.5)), m.zinc, x - 97, EAR_R, t);
    }
  };
  // where the knuckle reaches for each ear: height and distance ahead
  const mounts = EARS.map((t) => [EAR_R * Math.sin(t), EAR_R * Math.cos(t)]);
  return { body, bolts, mounts };
}
