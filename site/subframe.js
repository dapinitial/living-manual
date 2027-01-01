// The front subframe, the crossmember under the transmission and the steering rack, drawn from photos of trucks on a lift.
// VW's specification book gives 1,068 mm from corner to corner for the subframe. Every other size is an estimate.
import { AXLE } from './corners.js';

const F = AXLE.front;
const MOUNT = { front: [425, -56, 2190], back: [340, -62, 1445] };
// ahead of the axle the rails rise, so their front ends are tucked above the plastic tray, and behind it they rise to the floor
const rise = (z) => Math.max(0, z - 1960) * 0.25 + Math.max(0, 1610 - z) * 0.32;
// one rail seen from above as [x, z]: wide where the front crossbar joins, bent in behind the axle, then out to its rear mount
const RAIL = [
  [345, 2236],
  [412, 2236],
  [420, 2212],
  [392, 2120],
  [378, 1960],
  [374, 1800],
  [346, 1690],
  [300, 1590],
  [300, 1530],
  [352, 1496],
  [352, 1400],
  [292, 1410],
  [212, 1492],
  [206, 1570],
  [248, 1700],
  [284, 1810],
  [292, 1960],
  [300, 2090],
  [330, 2205],
];

// with a point at least every 40 mm, so the rise bends only the part ahead of the axle
const outline = RAIL.flatMap(([x, z], i) => {
  const [nx, nz] = RAIL[(i + 1) % RAIL.length],
    n = Math.ceil(Math.hypot(nx - x, nz - z) / 40);
  return Array.from({ length: n }, (_, k) => [x + ((nx - x) * k) / n, z + ((nz - z) * k) / n]);
});

export function buildSubframe(THREE, { part, add, extrude, poly, flat, pipe, mat, m }) {
  const rod = (r, len, seg = 24) => new THREE.CylinderGeometry(r, r, len, seg);
  const steel = mat(0x3b4045, 0.35, 0.6),
    dark = mat(0x0f1011, 0, 1);
  // a plate lies flat with its middle at height y
  const plate = (g, points, y, thick, bevel = 7) => add(g, flat(extrude(poly(points), thick, bevel)), steel, 0, y, 0);

  const frame = part('subframe-front', 0, -200, 0);
  for (const s of [1, -1]) {
    const rail = plate(
      frame,
      outline.map(([x, z]) => [s * x, z]),
      -133,
      36,
    ).geometry;
    const at = rail.attributes.position;
    for (let i = 0; i < at.count; i++) at.setY(i, at.getY(i) + rise(at.getZ(i)));
    rail.computeVertexNormals();
    for (const [x, z] of [
      [352, 2130],
      [330, 1880],
      [256, 1560],
    ])
      add(frame, rod(13, 2, 20), dark, s * x, -152 + rise(z), z);
    for (const [x, y, z] of Object.values(MOUNT)) {
      const mount = add(frame, rod(50, 62, 36), steel, s * x, y, z);
      mount.userData.piece = 'mount';
      add(frame, rod(41, 64, 32), m.bush, s * x, y, z);
      add(frame, rod(15, 72, 20), m.zinc, s * x, y, z);
    }
  }
  // the front crossbar, which spreads out where it meets each rail
  plate(
    frame,
    [
      [350, 2245],
      [262, 2224],
      [200, 2212],
      [-200, 2212],
      [-262, 2224],
      [-350, 2245],
      [-330, 2110],
      [-262, 2152],
      [-200, 2166],
      [200, 2166],
      [262, 2152],
      [330, 2110],
    ],
    -102,
    24,
  );
  // a thin brace across the back
  plate(
    frame,
    [
      [236, 1556],
      [-236, 1556],
      [-236, 1516],
      [236, 1516],
    ],
    -95,
    8,
    2,
  );

  // the crossmember runs under the exhaust and carries the back of the transmission
  const cross = part('gearbox-crossmember', 0, -200, 0);
  plate(
    cross,
    [
      [470, 1262],
      [-470, 1262],
      [-470, 1196],
      [470, 1196],
    ],
    -79,
    12,
    3,
  );
  for (const s of [1, -1]) {
    pipe(
      cross,
      steel,
      [
        [s * 440, -72, 1229],
        [s * 470, -44, 1229],
        [s * 485, 46, 1229],
      ],
      17,
      16,
    );
    add(cross, rod(12, 5, 6), m.zinc, s * 410, -87, 1229);
  }

  // the rack sits behind the axle, in front of the deep part of the oil pan
  const rack = part('steering-rack', 0, -90, -120);
  add(rack, rod(22, 640).rotateZ(Math.PI / 2), m.cast, 0, -85, F - 140);
  add(rack, rod(28, 74), m.cast, 176, -69, F - 140);
}
