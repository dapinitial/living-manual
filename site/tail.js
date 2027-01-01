// The back of the body: tail lights, license plate and bumper trim. Every size is read from a straight rear
// photo of a 2006 V8, using the width of the body as the ruler.
const mix = (a, b, t) => a + (b - a) * t;
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n));
// how much a round corner takes off, this far from the end
const corner = (d, wide, tall) => (d >= wide ? 0 : tall * (1 - Math.sqrt(1 - (1 - Math.max(0, d) / wide) ** 2)));

// the two pieces of a lamp, from the middle of the truck outward: where each starts and ends, its edges and its round lamp
const LAMPS = [
  {
    gate: true,
    s: [1.47, 2.56],
    low: (s) => 552 + corner(s - 1.47, 0.1, 20),
    high: (s) => 740 - 9 * (2.56 - s) - corner(s - 1.47, 0.26, 44),
    round: 2.02,
  },
  {
    s: [2.64, 4.5],
    low: (s) => 552 + corner(4.5 - s, 0.16, 20),
    high: (s) => 740 - corner(4.5 - s, 0.6, 46),
    round: 3.5,
  },
];
const STRIP = 46; // the clear part along the bottom
const PLATE = { y: 413, wide: 305, tall: 152 };

const ease = (t) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};
// The middle of the back bumper is a lip with a surface that tucks forward under it. This is the top of the lip, by how far out it
// is from the middle: level, then down to the edge of the bumper just inside the exhaust tips.
export const LIP = { half: 560, drop: 30 };
export const lipTop = (x) => 152 - 78 * ease((Math.abs(x) - 430) / (LIP.half - 430));
// the pocket the license plate sits in
export const POCKET = { x: 182, low: 328, high: 498, deep: 38 };
const NOTCH = 150; // half the gap in the tucked part, where the hitch and its plug come through

export function buildTail(
  THREE,
  { tail, backlight, mesh, panel, line, place, add, hang, extrude, round, sAt },
  looks,
  parts,
) {
  const { tails, gate, shell, skid } = parts;
  const piece = (o, name) => Object.assign(o, { userData: { ...o.userData, piece: name } });
  for (const side of [1, -1]) {
    const on = (s, y, out) => tail(s * side, y, out).p.toArray();
    for (const lamp of LAMPS) {
      const g = lamp.gate ? hang(tails, 'liftgate') : tails,
        across = steps(...lamp.s, 22);
      const strip = (from, to, out, material, along = across) =>
        mesh(
          g,
          along.map((s, i) => steps(0, 1, 3).map((v) => on(s, mix(from(s), to(s), v), out(i)))),
          material,
        );
      const split = (s) => 552 + STRIP + 3 * (s - 2.6);
      strip(split, lamp.high, () => 6, looks.red);
      // upright ribs in the clear part, so it catches the light in bands
      const ribs = steps(...lamp.s, 70);
      piece(
        strip(lamp.low, split, (i) => 5 + 2.2 * (i % 2), looks.clear, ribs),
        'clear strip',
      );
      const edge = [...across.map((s) => [s, lamp.low(s)]), ...across.toReversed().map((s) => [s, lamp.high(s)])];
      line(
        g,
        tail,
        [...edge, edge[0]].map(([s, y]) => [s * side, y]),
        looks.dark,
        2.6,
        5,
        70,
      );
      // the round lamp is behind the red cover: soft rings that barely rise, and follow the curve of the body
      const [a, b] = [on(lamp.round - 0.05, 668, 0), on(lamp.round + 0.05, 668, 0)],
        perMm = 0.1 / Math.hypot(...a.map((v, i) => v - b[i]));
      const RINGS = [
        [64, 6],
        [61, 7.6],
        [56, 7.2],
        [53, 6.6],
        [36, 7.4],
        [33, 6.8],
        [14, 8],
        [1, 8.2],
      ];
      piece(
        mesh(
          g,
          RINGS.map(([r, out]) =>
            steps(0, 2 * Math.PI, 30).map((t) => on(lamp.round + r * Math.cos(t) * perMm, 668 + r * Math.sin(t), out)),
          ),
          looks.bright,
        ),
        'round lamp',
      );
    }
    // the reflector in the black part of the bumper, with round ends
    const reflector = mesh(
      tails,
      [2.25, 2.255, 2.27, 2.29, ...steps(2.32, 3.98, 14), 4.01, 4.03, 4.045, 4.05].map((s) => {
        const half = 12 - corner(Math.min(s - 2.25, 4.05 - s), 0.07, 11);
        return [-half, 0, half].map((y) => on(s, 184 + y, 5));
      }),
      looks.red,
    );
    piece(reflector, 'reflector');
    // a crease in the paint from the plate out to the lamps, and on around the corner of the body
    for (const [g, from, to] of [
      [gate, 0.66, 2.56],
      [shell, 2.64, 4.6],
    ])
      piece(
        line(
          g,
          tail,
          steps(from, to, 14).map((s) => [s * side, 516]),
          looks.seam,
          1.5,
          0.4,
          40,
        ),
        'crease',
      );
    // inboard of it, the cover over the tow eye
    const [u, v] = [sAt(500), 184],
      c = 0.5;
    const rounded = steps(0, 2 * Math.PI, 28).map((a) => {
      const [x, y] = [Math.cos(a), Math.sin(a)];
      return [(u + 0.19 * Math.sign(x) * Math.abs(x) ** c) * side, v + 25 * Math.sign(y) * Math.abs(y) ** c];
    });
    piece(line(shell, tail, rounded, looks.seam, 1.6, 1, 56), 'tow eye cover');
  }
  piece(
    panel(
      hang(tails, 'liftgate'),
      backlight,
      [
        [-0.57, 0.925],
        [0.57, 0.925],
        [0.57, 0.96],
        [-0.57, 0.96],
      ],
      looks.red,
      8,
      16,
      2,
    ),
    'third brake light',
  );

  // the plate sits in a pocket the color of the body, under a raised edge that hides the handle
  const { x: PX, low: PL, high: PH, deep } = POCKET;
  const rim = [
    ...steps(-1, 1, 10).map((a) => [a, -1]),
    ...steps(-1, 1, 4).map((a) => [1, a]),
    ...steps(1, -1, 10).map((a) => [a, 1]),
    ...steps(1, -1, 4).map((a) => [-1, a]),
  ];
  const wall = (inset, out) =>
    rim.map(([a, b]) => {
      const x = a * (PX - inset);
      return tail(Math.sign(x) * sAt(Math.abs(x)), mix(PL + inset, PH - inset, (b + 1) / 2), out).p.toArray();
    });
  const middle = tail(0, (PL + PH) / 2, -deep).p.toArray();
  piece(mesh(gate, [wall(-3, 1), wall(2, 0), wall(16, -deep), rim.map(() => middle)], looks.paint), 'plate recess');
  line(
    gate,
    tail,
    [...steps(-0.62, 0.62, 12)].map((s) => [s, 503]),
    looks.paint,
    10,
    3,
    24,
  );
  piece(
    place(add(gate, extrude(round(PLATE.wide, PLATE.tall, 10), 3, 1), looks.plate), tail, 0, PLATE.y, 4 - deep),
    'license plate',
  );
  const print = place(
    add(gate, new THREE.PlaneGeometry(PLATE.wide - 3, (PLATE.wide - 3) / 2), looks.print.face),
    tail,
    0,
    PLATE.y,
    8.5 - deep,
  );
  print.userData.say = looks.print.say;
  piece(print, 'plate face');

  // the bumper: a painted ledge under the hatch, and a raised black panel in the middle with a notch for the hitch and its plug
  line(
    shell,
    tail,
    steps(-2.45, 2.45, 30).map((s) => [s, 287]),
    looks.paint,
    9,
    2,
    50,
  );
  // each row is one line from the top of the lip, over it and forward to the muffler
  const fold = (from, to, n, tucked, g = shell, material = looks.trim, lift = 0) =>
    mesh(
      g,
      steps(from, to, n).map((x) => {
        const s = Math.sign(x) * sAt(Math.abs(x)),
          top = lipTop(x),
          flat = Math.min(1, (top - 70) / 80), // the lip thins out toward its ends
          low = top - LIP.drop * flat,
          on = (y, out, ahead = 0) => {
            const p = tail(s, y, out + lift).p;
            p.z += ahead;
            return p.toArray();
          };
        const lip = [on(top + 3, 0), on(top - 3, 11 * flat), on(low + 3, 12 * flat), on(low - 3, 6 * flat)];
        if (!tucked) return [...lip, on(low - 6, 0, 30)];
        return [...lip, ...steps(0.25, 1, 3).map((t) => on(mix(low - 4, 26, t), 0, 130 * t))];
      }),
      material,
    );
  piece(fold(-LIP.half, -NOTCH, 24, true), 'bumper tuck');
  piece(fold(NOTCH, LIP.half, 24, true), 'bumper tuck');
  piece(fold(-NOTCH, NOTCH, 10, false), 'bumper lip');
  // the silver skid plate some trucks have: the same shape over the black panel, with a rib every so often
  const INSET = 40;
  piece(fold(-LIP.half + INSET, -NOTCH, 24, true, skid, looks.steel, 5), 'plate');
  piece(fold(NOTCH, LIP.half - INSET, 24, true, skid, looks.steel, 5), 'plate');
  piece(fold(-NOTCH, NOTCH, 10, false, skid, looks.steel, 5), 'plate');
  for (const x of [-450, -350, -250, 250, 350, 450]) piece(fold(x - 7, x + 7, 2, true, skid, looks.steel, 10), 'rib');
  add(shell, new THREE.BoxGeometry(2 * NOTCH + 40, 70, 4), looks.seam, 0, 116, -1850); // dark behind the hitch
  for (const x of [-400, -190, 190, 400])
    place(
      add(shell, new THREE.CylinderGeometry(9, 9, 3, 18).rotateX(Math.PI / 2), looks.seam),
      tail,
      Math.sign(x) * sAt(Math.abs(x)),
      137,
      12,
    );
}
