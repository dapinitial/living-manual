// cover.js: the molded black covers over the engine, with the window the intake manifold shows through.
// The shape and sizes are estimates from photos of T1 engine bays. x runs out from the middle, y up from the crankshaft and
// z from the back of the engine to the front.
import { wideWord } from './lettering.js';

const PI = Math.PI;
const mix = (a, b, t) => a + (b - a) * t;

// Over one bank, from the edge of the window out and down: [x, y] at the back and at the front.
const BACK = [
    [162, 424],
    [164, 452],
    [176, 462],
    [226, 460],
    [240, 444],
    [284, 346],
    [310, 268],
    [312, 236],
  ],
  FRONT = [
    [162, 418],
    [164, 446],
    [176, 456],
    [228, 452],
    [248, 430],
    [326, 322],
    [362, 236],
    [364, 200],
  ],
  LENGTH = [-26, 402];

// The piece across the front of the window, which curves down over the hoses: [z, y, how far out it reaches]
const BROW = [
  [372, 430, 166],
  [376, 450, 168],
  [392, 456, 172],
  [440, 448, 186],
  [480, 424, 182],
  [496, 396, 172],
  [498, 362, 168],
];

const UP = 40; // how far the covers stand above the cylinder heads, to clear the intake runners

export function buildCover(THREE, k, { banks, cover }) {
  const { add, extrude, round, flat, pipe, mat } = k;
  const silver = mat(0xb4b8ba, 0.7, 0.4),
    slot = mat(0x0e0f10, 0, 0.9);
  const sheet = (g, rows, material) => {
    const wide = rows[0].length,
      geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(rows.flat(2), 3));
    const index = [];
    for (let r = 0; r + 1 < rows.length; r++)
      for (let c = 0; c + 1 < wide; c++) {
        const i = r * wide + c;
        index.push(i, i + 1, i + wide, i + 1, i + wide + 1, i + wide);
      }
    geo.setIndex(index);
    geo.computeVertexNormals();
    return add(g, geo, material);
  };
  const at = (i, t) => [
    mix(BACK[i][0], FRONT[i][0], t),
    mix(BACK[i][1], FRONT[i][1], t) + UP * (i < 5 ? 1 : 0.4),
    mix(...LENGTH, t),
  ];
  let middle;
  banks('engine-cover', 420, (b, side) => {
    // the covers sit level, not along the cylinders
    const g = new THREE.Group();
    g.userData = { id: 'engine-cover' };
    g.rotation.z = PI / 4;
    b.add(g);
    middle = b.parent.parent;
    // flat faces with a crisp edge between them, so each face is its own sheet
    for (const [from, to] of [
      [0, 2],
      [2, 3],
      [3, 5],
      [5, 7],
    ]) {
      const rows = [0, 0.25, 0.5, 0.75, 1].map((t) => Array.from({ length: to - from + 1 }, (_, j) => at(from + j, t)));
      sheet(g, rows, cover);
    }
    // the ends
    for (const t of [0, 1]) {
      const top = BACK.map((_, i) => at(i, t));
      sheet(g, [top, top.map(([x, , z]) => [x, t ? 250 : 300, z + (t ? 10 : -6)])], cover);
    }
    // a grooved strip along the top, and the ribs low on the outer side
    for (let i = 0; i < 6; i++) {
      const x = 186 + i * 6.4;
      sheet(
        g,
        [0.1, 0.8].map((t) => [x, x + 2.6].map((e) => [e, mix(461, 454.5, t) + UP + 1.2, mix(...LENGTH, t)])),
        slot,
      );
    }
    for (const u of [0.3, 0.42, 0.54, 0.66])
      pipe(
        g,
        silver,
        [0.5, 0.94].map((t) => {
          const [p, q] = [at(5, t), at(6, t)];
          return [mix(p[0], q[0], u) + 2, mix(p[1], q[1], u) + 1, p[2]];
        }),
        1.8,
        1,
      );
    // the oil filler cap comes through the driver's side
    if (side > 0) {
      const [p, q] = [at(4, 0.4), at(5, 0.4)];
      const cap = add(
        g,
        new THREE.CylinderGeometry(32, 36, 18, 26),
        cover,
        mix(p[0], q[0], 0.42),
        mix(p[1], q[1], 0.42),
        p[2],
      );
      cap.rotation.z = -1.15;
      cap.userData.piece = 'oil cap';
    }
  });
  const across = [-1, -0.8, -0.5, -0.2, 0.2, 0.5, 0.8, 1];
  sheet(
    middle,
    BROW.map(([z, y, out]) => {
      const row = across.map((u) => [u * out, y + UP, z - 18 * u * u * (z > 400 ? 1 : 0)]),
        down = ([x, , back], side) => [x + side * 6, Math.min(y, 350), back - 8];
      return [down(row[0], -1), ...row, down(row.at(-1), 1)];
    }),
    cover,
  );
  // the bridge at the back of the window, with the round emblem over the oil filler
  add(middle, flat(extrude(round(330, 42, 10), 10, 3)), cover, 0, 446 + UP, -18);
  const cap = add(middle, new THREE.CylinderGeometry(36, 42, 20, 28), cover, 0, 462 + UP, -8);
  cap.userData.piece = 'emblem';
  add(middle, new THREE.TorusGeometry(25, 2.2, 6, 28).rotateX(PI / 2), silver, 0, 473 + UP, -8);
  // V8, lying on the slope at the front edge of the window
  const badge = new THREE.Group();
  badge.userData = { id: 'engine-cover' };
  badge.position.set(0, 455 + UP, 416);
  badge.rotation.x = -PI / 2 + 0.17;
  middle.add(badge);
  for (const [shape, along] of wideWord(THREE, 'V8', 30))
    add(badge, extrude(shape, 3, 0.6, 6), silver, along - 38, 0, 0);
}
