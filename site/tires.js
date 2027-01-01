// The Pirelli Scorpion All Terrain Plus: its tread and the words on its side, drawn from a photo of one.
// The pattern and the words follow the photo. The sizes, and how many times the pattern repeats, are estimates.

const PI = Math.PI;
export const PITCHES = 32; // how many times the pattern repeats around the tire
const DEEP = 10; // tread depth

// Each block is a flat shape: x across the tire in mm, and t along it, where 1 is one repeat of the pattern.
const S_BLOCK = [
  [-18, 0.07],
  [7, 0],
  [11, 0.04],
  [11, 0.29],
  [-1, 0.31],
  [22, 0.46],
  [21, 0.83],
  [14, 0.9],
  [-6, 0.93],
  [-10, 0.89],
  [-9, 0.69],
  [0, 0.65],
  [-22, 0.52],
  [-21, 0.13],
];
const Z_BLOCK = [
  [41, 0.52],
  [62, 0.59],
  [64, 0.67],
  [60, 1.08],
  [52, 1.12],
  [58, 1.16],
  [56, 1.45],
  [53, 1.48],
  [20, 1.29],
  [17, 1.06],
  [26, 1.04],
  [31, 1.1],
  [34, 1.09],
  [36, 0.59],
];
// turned half way around the middle of the S, which is how the two sides of the tread match
const across = (points) => points.map(([x, t]) => [-x, 0.93 - t]);
const shoulder = (t, long) => ({
  row: 'shoulder-right',
  long,
  points: [
    [72, t + 0.03],
    [75, t],
    [108, t + 0.03],
    [108, t + 0.4],
    [74, t + 0.4],
    [71, t + 0.36],
  ],
  cuts: [0.13, 0.27].map((d) => zigzag([74, t + d], [106, t + d + 0.03], 0.05)),
});
// the thin cuts across a block, with a step in the middle
function zigzag([x0, t0], [x1, t1], step) {
  const at = (f) => [x0 + (x1 - x0) * f, t0 + (t1 - t0) * f];
  const [ax, a] = at(0.5),
    [bx, b] = at(0.56);
  return [
    [x0, t0],
    [ax, a + step / 2],
    [bx, b - step / 2],
    [x1, t1],
  ];
}
const right = [
  {
    row: 'middle-right',
    points: Z_BLOCK,
    cuts: [
      zigzag([39, 0.66], [60, 0.78], 0.05),
      zigzag([38, 0.8], [59, 0.92], 0.05),
      zigzag([37, 0.94], [58, 1.05], 0.05),
      zigzag([22, 1.11], [55, 1.27], 0.06),
      zigzag([23, 1.23], [54, 1.39], 0.06),
    ],
  },
  shoulder(0.02, true),
  shoulder(0.52, false),
];
export const TREAD = [
  {
    row: 'center',
    points: S_BLOCK,
    cuts: [
      zigzag([-18, 0.24], [8, 0.11], -0.05),
      zigzag([-19, 0.38], [2, 0.26], -0.05),
      zigzag([-13, 0.53], [13, 0.44], 0),
      zigzag([-3, 0.67], [19, 0.55], -0.05),
      zigzag([-7, 0.82], [18, 0.7], -0.05),
    ],
  },
  ...right,
  ...right.map((b) => ({
    ...b,
    row: b.row.replace('right', 'left'),
    points: across(b.points),
    cuts: b.cuts.map(across),
  })),
];

// The words, clockwise from the top as you look at the wheel. at is the middle of the word in degrees, r is the foot of the letters.
export const MARKS = [
  { text: 'ALL TERRAIN', at: -42, r: 284, size: 27, bold: 7 },
  { text: '265/65R18', at: 54, r: 292, size: 22, bold: 5.2 },
  { text: 'SCORPION', at: 128, r: 284, size: 27, bold: 7 },
  { text: 'PIRELLI', at: 212, r: 286, size: 23, bold: 6, logo: true },
];
// small drawings on the side, in mm from their middle: the word Plus in script, the mountain and snowflake, and the scorpion
const SIGNS = [
  {
    at: 10,
    r: 303,
    bold: 1.8,
    strokes: [
      [
        [-20, -11],
        [-15, 12],
        [-7, 12],
        [-6, 5],
        [-10, 1],
        [-17, 0],
      ],
      [
        [-7, -4],
        [0, 6],
        [1, 13],
        [-2, 12],
        [-4, -6],
        [0, -9],
        [3, -6],
      ],
      [
        [3, 2],
        [2, -6],
        [5, -9],
        [9, -5],
        [10, 2],
      ],
      [
        [10, 2],
        [9, -7],
        [12, -9],
        [15, -5],
      ],
      [
        [21, 2],
        [16, 2],
        [16, -2],
        [20, -5],
        [18, -9],
        [13, -8],
      ],
    ],
  },
  {
    at: 26,
    r: 303,
    bold: 1.5,
    strokes: [
      [
        [-10, -11],
        [-4, 2],
        [-2, 0],
        [0, 12],
        [3, 1],
        [5, 3],
        [10, -11],
        [-10, -11],
      ],
      [
        [0, -9],
        [0, 1],
      ],
      [
        [-4, -7],
        [4, -1],
      ],
      [
        [-4, -1],
        [4, -7],
      ],
    ],
  },
  {
    at: 96,
    r: 303,
    bold: 2,
    strokes: [
      [
        [-4, -8],
        [0, -12],
        [4, -8],
        [3, 2],
        [0, 6],
        [-3, 2],
        [-4, -8],
      ],
      [
        [0, 6],
        [5, 10],
        [3, 15],
        [-3, 14],
      ],
      [
        [-4, -8],
        [-10, -10],
        [-8, -15],
      ],
      [
        [4, -8],
        [10, -10],
        [8, -15],
      ],
      [
        [-9, -3],
        [9, -3],
      ],
      [
        [-9, 2],
        [9, 2],
      ],
    ],
  },
];

// Returns the pieces of one tire as shapes: casing, blocks, cuts and words. ring turns a profile of [radius, x] into a shape.
export function allTerrain(THREE, ring, letters, radius, width) {
  const half = width / 2,
    floor = radius - DEEP;
  const wall = [
    [229, half - 24],
    [244, half - 7],
    [272, half - 2.5],
    [302, half - 2],
    [332, half - 2.5],
    [352, half - 5],
    [372, half - 13],
    [floor - 4, half - 27],
    [floor, half - 44],
  ];
  const wallX = (r) => {
    const i = Math.max(
      1,
      wall.findIndex(([q]) => q >= r),
    );
    const [[r0, x0], [r1, x1]] = [wall[i - 1], wall[i]];
    return x0 + ((x1 - x0) * (r - r0)) / (r1 - r0);
  };
  // triangles with flat faces, each one turned to face away from a point inside it
  const surface = () => {
    const p = [],
      [u, v, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    return {
      face(corners, inner) {
        for (let i = 1; i + 1 < corners.length; i++) {
          const [a, b, c] = [corners[0], corners[i], corners[i + 1]];
          n.crossVectors(u.subVectors(b, a), v.subVectors(c, a));
          const out = n.dot(u.subVectors(a, inner)) >= 0;
          for (const q of out ? [a, b, c] : [a, c, b]) p.push(q.x, q.y, q.z);
        }
      },
      done() {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
        geo.computeVertexNormals();
        return geo;
      },
    };
  };
  const on = (x, r, a) => new THREE.Vector3(x, r * Math.cos(a), -r * Math.sin(a)); // a turns clockwise from the top
  const top = (x) => radius - 2.5 * (x / 108) ** 2; // the tread is a little lower at its edges
  // a line with width, as flat pieces: place turns its two measures into a point
  const ribbon = (out, line, bold, place, inner) => {
    const side = line.map((q, i) => {
      const a = line[Math.max(0, i - 1)],
        b = line[Math.min(line.length - 1, i + 1)],
        closed = i === 0 || i === line.length - 1;
      const unit = ([x, y], [z, w]) => {
        const long = Math.hypot(z - x, w - y) || 1;
        return [(y - w) / long, (z - x) / long];
      };
      const [m, n] = closed ? [unit(a, b), unit(a, b)] : [unit(a, q), unit(q, b)];
      const reach = bold / 2 / Math.max(0.55, 1 + m[0] * n[0] + m[1] * n[1]);
      return [(m[0] + n[0]) * reach, (m[1] + n[1]) * reach];
    });
    for (let i = 0; i + 1 < line.length; i++) {
      const [a, b, s, t] = [line[i], line[i + 1], side[i], side[i + 1]];
      out.face(
        [
          [a[0] + s[0], a[1] + s[1]],
          [b[0] + t[0], b[1] + t[1]],
          [b[0] - t[0], b[1] - t[1]],
          [a[0] - s[0], a[1] - s[1]],
        ].map(place),
        inner,
      );
    }
  };

  const blocks = surface(),
    cuts = surface();
  const turn = (PI * 2) / PITCHES,
    long = (radius * PI * 2) / PITCHES;
  for (const b of TREAD) {
    const flat = b.points.map(([x, t]) => new THREE.Vector2(x, t * long)),
      faces = THREE.ShapeUtils.triangulateShape(flat, []),
      ends = b.row.startsWith('shoulder');
    for (let i = 0; i < PITCHES; i++) {
      const angle = (t) => (i + t) * turn,
        up = b.points.map(([x, t]) => on(x, top(x), angle(t))),
        down = b.points.map(([x, t]) => on(x, floor - 3, angle(t)));
      const inner = down.reduce((s, q) => s.add(q), new THREE.Vector3()).divideScalar(down.length);
      for (const f of faces)
        blocks.face(
          f.map((j) => up[j]),
          inner,
        );
      for (let j = 0; j < up.length; j++) {
        const next = (j + 1) % up.length;
        blocks.face([up[j], up[next], down[next], down[j]], inner);
      }
      for (const c of b.cuts)
        ribbon(
          cuts,
          c.map(([x, t]) => [x, t * long]),
          1.5,
          ([x, y]) => on(x, top(x) + 0.5, angle(y / long)),
          inner,
        );
      if (!ends) continue;
      // the shoulder block carries on over the edge and down the side; every other one is shorter
      const s = Math.sign(b.points[0][0]),
        ts = b.points.filter(([x]) => Math.abs(x) === 108).map(([, t]) => t),
        [t0, t1] = [Math.min(...ts), Math.max(...ts)];
      const fall = [
        [108, top(108), 108, floor - 6],
        [122, radius - 13, 112, floor - 14],
        [half - 1.5, radius - (b.long ? 44 : 34), half - 14, radius - 46],
      ];
      const mid = on(s * 90, radius - 40, angle((t0 + t1) / 2));
      for (let j = 0; j < 2; j++) {
        const [[ax, ar, cx, cr], [bx, br, dx, dr]] = [fall[j], fall[j + 1]];
        blocks.face(
          [on(s * ax, ar, angle(t0)), on(s * ax, ar, angle(t1)), on(s * bx, br, angle(t1)), on(s * bx, br, angle(t0))],
          mid,
        );
        for (const t of [t0, t1])
          blocks.face(
            [on(s * ax, ar, angle(t)), on(s * bx, br, angle(t)), on(s * dx, dr, angle(t)), on(s * cx, cr, angle(t))],
            mid,
          );
      }
    }
  }
  // raised pads under the shoulder, one to each repeat of the pattern
  for (let i = 0; i < PITCHES; i++)
    for (const s of [-1, 1]) {
      const a = (t) => (i + t) * turn,
        corner = (r, t, lift) => on(s * (wallX(r) + lift), r, a(t));
      const at = [
          [351, 0.06],
          [351, 0.62],
          [327, 0.56],
          [323, 0.12],
        ],
        inner = corner(338, 0.35, -30);
      blocks.face(
        at.map(([r, t]) => corner(r, t, 2)),
        inner,
      );
      at.forEach(([r, t], j) => {
        const [q, w] = at[(j + 1) % 4];
        blocks.face([corner(r, t, 2), corner(q, w, 2), corner(q, w, -1), corner(r, t, -1)], inner);
      });
    }

  // the words, on the outer side only
  const words = surface(),
    heart = new THREE.Vector3(-1e5, 0, 0);
  const write = (strokes, at, r, bold) => {
    // u runs along the arc and v away from the middle of the wheel, both in mm
    const place = ([u, v]) => on(wallX(r + v) + 1.4, r + v, at + u / (r + 12));
    for (const line of strokes) ribbon(words, line, bold, place, heart);
  };
  for (const { text, at, r, size, bold, logo } of MARKS) {
    const wide = size * 0.72;
    // the letters stand close together, and an I or a gap takes less room than the rest
    const room = [...text].map((c) => (c === 'I' ? bold : c === ' ' ? wide * 0.3 : wide) + bold * 1.45),
      full = room.reduce((n, q) => n + q, 0);
    let x = -full / 2 + bold * 0.72;
    [...text].forEach((c, i) => {
      const slot = x;
      x += room[i];
      if (c === ' ') return;
      const left = c === 'I' ? slot + bold / 2 - wide / 2 : slot;
      let strokes = letters[c].map((line) => line.map(([u, v]) => [left + u * wide, v * size]));
      // the long P: its top runs over all the other letters
      if (logo && i === 0) {
        const end = full / 2 - bold * 0.72;
        strokes = [
          [[left, -4], [left, size + 9], ...[1, 2, 3, 4, 5, 6].map((n) => [left + ((end - left) * n) / 6, size + 9])],
          [
            [left, size * 0.45],
            [left + wide, size * 0.45],
            [left + wide, size + 9],
          ],
        ];
      }
      write(strokes, (at * PI) / 180, r, bold);
    });
  }
  for (const { strokes, at, r, bold } of SIGNS) write(strokes, (at * PI) / 180, r, bold);

  const casing = ring([...wall.map(([r, x]) => [r, -x]), ...wall.toReversed()], 72);
  return { casing, blocks: blocks.done(), cuts: cuts.done(), words: words.done() };
}
