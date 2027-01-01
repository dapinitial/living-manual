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
    low: (s) => 552 + corner(s - 1.47, 0.08, 14),
    high: (s) => 740 - 9 * (2.56 - s) - corner(s - 1.47, 0.26, 44),
    round: 2.02,
  },
  {
    s: [2.64, 4.5],
    low: (s) => 552 + corner(4.5 - s, 0.12, 14),
    high: (s) => 740 - corner(4.5 - s, 0.6, 46),
    round: 3.5,
  },
];
const STRIP = 46; // the clear part along the bottom
const PLATE = { y: 413, wide: 305, tall: 152 };

// how far the opening for the hitch reaches to each side and up
export const NOTCH = { s: 0.5, x: 150, top: 100 };

export function buildTail(
  THREE,
  { tail, backlight, mesh, panel, frame, line, place, add, hang, extrude, round },
  looks,
  parts,
) {
  const { tails, gate, shell } = parts;
  const piece = (o, name) => Object.assign(o, { userData: { ...o.userData, piece: name } });
  for (const side of [1, -1]) {
    const on = (s, y, out) => tail(s * side, y, out).p.toArray();
    for (const lamp of LAMPS) {
      const g = lamp.gate ? hang(tails, 'liftgate') : tails,
        across = steps(...lamp.s, 22);
      const strip = (from, to, out, material) =>
        mesh(
          g,
          across.map((s) => steps(0, 1, 3).map((v) => on(s, mix(from(s), to(s), v), out))),
          material,
        );
      const split = (s) => 552 + STRIP + 3 * (s - 2.6);
      strip(split, lamp.high, 6, looks.red);
      piece(strip(lamp.low, split, 6, looks.clear), 'clear strip');
      const edge = [...across.map((s) => [s, lamp.low(s)]), ...across.toReversed().map((s) => [s, lamp.high(s)])];
      line(
        g,
        tail,
        [...edge, edge[0]].map(([s, y]) => [s * side, y]),
        looks.dark,
        3,
        4,
        70,
      );
      // the round lamp follows the curve of the body: rings that step up to a shallow dome
      const [a, b] = [on(lamp.round - 0.05, 668, 0), on(lamp.round + 0.05, 668, 0)],
        perMm = 0.1 / Math.hypot(...a.map((v, i) => v - b[i]));
      const RINGS = [
        [64, 6],
        [62, 11],
        [55, 11],
        [53, 8],
        [47, 8],
        [45, 12],
        [22, 14],
        [1, 15],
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
    // the reflector in the black part of the bumper
    panel(
      tails,
      tail,
      [
        [2.3, 163],
        [4.05, 165],
        [4.05, 187],
        [2.3, 185],
      ].map(([s, y]) => [s * side, y]),
      looks.red,
      5,
      14,
      2,
    );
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

  // the plate sits in a recess the color of the body, under a raised edge that hides the handle
  const recess = [
    [-0.6, 330],
    [0.6, 330],
    [0.6, 496],
    [-0.6, 496],
  ];
  piece(panel(gate, tail, recess, looks.shade, 1), 'plate recess');
  frame(gate, tail, recess, looks.paint, 5, 1);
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
    place(add(gate, extrude(round(PLATE.wide, PLATE.tall, 10), 3, 1), looks.plate), tail, 0, PLATE.y, 5),
    'license plate',
  );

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
  const [LOW, TOP, EDGE] = [68, 150, 1.85];
  for (const [a, b, low] of [
    [-EDGE, -NOTCH.s, LOW],
    [-NOTCH.s, NOTCH.s, NOTCH.top],
    [NOTCH.s, EDGE, LOW],
  ])
    piece(
      panel(
        shell,
        tail,
        [
          [a, low],
          [b, low],
          [b, TOP],
          [a, TOP],
        ],
        looks.trim,
        7,
        12,
      ),
      'bumper panel',
    );
  const outline = [
    [-NOTCH.s, LOW],
    [-EDGE, LOW],
    [-EDGE + 0.12, TOP],
    [EDGE - 0.12, TOP],
    [EDGE, LOW],
    [NOTCH.s, LOW],
    [NOTCH.s, NOTCH.top],
    [-NOTCH.s, NOTCH.top],
    [-NOTCH.s, LOW],
  ];
  const along = outline
    .slice(1)
    .flatMap(([s, y], k) => steps(0, 1, 8).map((t) => [mix(outline[k][0], s, t), mix(outline[k][1], y, t)]));
  line(shell, tail, along, looks.trim, 5, 6, 90);
  // the round plugs along its top edge
  for (const s of [-1.5, -0.75, 0.75, 1.5])
    place(add(shell, new THREE.CylinderGeometry(7, 7, 3, 16).rotateX(Math.PI / 2), looks.trim), tail, s, 136, 9);
}
