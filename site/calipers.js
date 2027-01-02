// The Brembo brake calipers and what holds the pads in them, drawn from photos and VW's pictures. The number of pistons is from VW;
// the sizes are estimates, apart from the bolts that a parts catalog gives a size for.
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

  // One pin crosses the middle, through both pads. In front a bolt holds its inner end, and at the back a clip does.
  const pin = (w, x, { r }) => {
    put(w, along(5, 118, 16), m.zinc, x, r + 9, 0);
    for (const s of [-1, 1]) put(w, along(6.5, 14, 16), m.zinc, x + s * 52, r + 9, 0);
  };
  const pinBolt = (w, x, { r }) => {
    put(w, along(4, 16, 12), m.zinc, x - 62, r + 9, 0); // M8 x 16
    put(w, along(8.5, 2, 20), m.zinc, x - 70, r + 9, 0);
    put(w, across(extrude(hex(13), 6, 1)), m.zinc, x - 77, r + 9, 0);
  };
  // the spring is a plate that the pin holds down, with a rod across each end of the window
  const spring = (w, x, { r, pistons }) => {
    const end = (pistons.length > 2 ? 0.84 : 0.72) - 0.42;
    add(w, block(r + 4.6, r + 6, -end, end, 30), m.steel, x);
    for (const t of [-end, end]) put(w, along(3.5, 104, 12), m.zinc, x, r + 8, t);
  };
  // the wire that warns of thin pads: from the outer pad, under the spring's tab, and up the inside to its plug
  const sensor = (w, x, { r }) => {
    const p = (px, pr, t) => [px, pr * Math.sin(t), pr * Math.cos(t)];
    pipe(
      w,
      m.black,
      [
        p(x + 30, r + 4, 0.1),
        p(x + 34, r + 14, 0.02),
        p(x + 20, r + 17, -0.08),
        p(x - 30, r + 18, -0.08),
        p(x - 64, r + 16, 0.04),
        p(x - 72, r + 10, 0.4),
        p(x - 84, r + 2, 0.72),
      ],
      2.2,
      28,
      6,
    );
    put(w, across(extrude(hex(15), 34, 2)), m.black, x - 116, r + 2, 0.72);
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
  return { body, bolts, pin, pinBolt, spring, sensor, mounts };
}
