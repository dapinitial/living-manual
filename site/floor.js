// The cabin floor: flat carpet on each side, a tunnel over the transmission, a slope up to the pedals and a step up under the back
// seat. Drawn from photos. The heights are read from a side photo, and the rest is an estimate.
import { skin } from './skin.js';

export const FLOOR = 130;
export const WELL = { x: [300, 540], z: [208, 572] }; // where the battery sits, under the driver's seat
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

export function buildFloor(THREE, { part, add, mat }) {
  const floor = part('cabin-floor', 0, -160, 0),
    carpet = mat(0x1e1f21, 0, 0.98),
    metal = mat(0x2b2e30, 0.1, 0.7);
  const ROWS = [
    1350,
    1310,
    1260,
    1210,
    1160,
    1120,
    1080,
    1000,
    940,
    900,
    860,
    700,
    WELL.z[1],
    390,
    WELL.z[0],
    0,
    -110,
    -170,
    -232,
    -334,
  ];
  const rows = [
    ...ROWS.map((z) => [z, 0]),
    [-344, 0.9],
    [-352, 1],
    [-600, 1],
    [-780, 1],
    [-800, 4.6],
    [-880, 4.6],
    [-930, 5.4],
  ]; // a low step under the back seat, and the edge of the cargo floor behind it
  const at = rows.map(([z, step]) => {
    // the tunnel is wide and high by the transmission, and narrow under the console
    const big = ease((z - 850) / 100),
      top = mix(mix(215, 290, big), FLOOR, ease((-110 - z) / 120)), // and level under the back seat,
      [inner, outer] = [mix(108, 218, big), mix(132, 262, big)],
      low = FLOOR + 28 * step + 285 * Math.max(0, (z - 1080) / 270) ** 1.15;
    const half = [
      [0, top],
      [inner - 24, top],
      [inner, top - 14],
      [outer, low],
      [WELL.x[0], low],
      [420, low],
      [WELL.x[1], low],
      [690, low],
      [700, low + 24],
    ].map(([x, y]) => [x, Math.max(y, low), z]);
    return [
      ...half
        .slice(1)
        .reverse()
        .map(([x, y, q]) => [-x, y, q]),
      ...half,
    ];
  });
  const index = [],
    wide = at[0].length,
    first = WELL.x[0];
  for (let i = 0; i + 1 < at.length; i++)
    for (let j = 0; j + 1 < wide; j++) {
      const [x, , z] = at[i][j];
      if (x >= first && x < WELL.x[1] && z <= WELL.z[1] && z > WELL.z[0]) continue;
      const a = i * wide + j,
        b = a + wide;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(at.flat(2), 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  carpet.side = THREE.DoubleSide;
  add(floor, geo, carpet);
  // the plastic trim beside the back seat, down the step to the door sill: wires run inside it. [z, floor, top]
  const trim = mat(0x191b1d, 0, 0.75);
  trim.side = THREE.DoubleSide;
  for (const side of [1, -1]) {
    const rows = [
      [-892, 250, 254],
      [-886, 250, 290],
      [-800, 250, 292],
      [-780, 158, 290],
      [-735, 158, 250],
      [-690, 158, 200],
      [-500, 158, 194],
      [-482, 158, 192, 752],
      [-430, 158, 190, 752],
      [-405, 158, 168, 752],
    ].map(([z, low, top, out = 708]) =>
      [
        [640, low],
        [645, top - 8],
        [654, top],
        [706, top + 2],
        [out, out > 708 ? 151 : Math.min(low, 182)],
      ].map(([x, y]) => [side * x, y, z]),
    );
    add(floor, skin(THREE, rows), trim).userData.piece = 'seat side trim';
  }
  // The steel under the carpet, and a box rail along each side that the crossmember bolts to. The one on the driver's side
  // stops at the battery well.
  const pan = part('floor-pan', 0, -240, 0),
    steel = mat(0x26292c, 0.25, 0.8);
  steel.side = THREE.DoubleSide;
  const sheet = geo.clone();
  sheet.translate(0, -10, 0);
  add(pan, sheet, steel);
  for (const [x, from, to] of [
    [-485, -330, 1400],
    [485, -330, WELL.z[0] - 6],
    [485, WELL.z[1] + 6, 1400],
  ])
    add(pan, new THREE.BoxGeometry(70, 82, to - from), steel, x, 79, (from + to) / 2).userData.piece = 'rail';
  // the walls of the well
  const [x0, x1] = WELL.x,
    [z0, z1] = WELL.z,
    deep = 150;
  for (const [w, x, z] of [
    [x1 - x0, (x0 + x1) / 2, z0],
    [x1 - x0, (x0 + x1) / 2, z1],
  ])
    add(floor, new THREE.BoxGeometry(w, deep, 3), metal, x, FLOOR - deep / 2, z);
  add(pan, new THREE.BoxGeometry(x1 - x0, 3, z1 - z0), steel, (x0 + x1) / 2, FLOOR - deep, (z0 + z1) / 2);
  for (const x of [x0, x1])
    add(floor, new THREE.BoxGeometry(3, deep, z1 - z0), metal, x, FLOOR - deep / 2, (z0 + z1) / 2);
}
