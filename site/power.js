// power.js: the alternator charger in the cargo area and its cable to the battery. Millimeters, same axes as driveline.js.
// The charger is drawn to the size in its manual: 242 x 194 x 35 mm. Where it sits and the path of the cable come from the owner's description.
import { CARGO, wallAt } from './cargo.js';

export function buildPower(THREE, k) {
  const { part, add, extrude, round, pipe, mat, m } = k;
  const shell = mat(0x2b2e31, 0.3, 0.5),
    red = mat(0xa3261f, 0, 0.6),
    black = mat(0x17181a, 0, 0.7);
  // flat on the driver's side panel, clear of its surface by half the charger's thickness
  const lean = new THREE.Matrix4().makeRotationZ(-CARGO.lean);
  const at = wallAt(490, -1330, 20);
  const unit = part('ecoflow', -260, 120, 0);
  const fix = (geo, material, x, y, z) => add(unit, geo.translate(x, y, z).applyMatrix4(lean), material, ...at);
  fix(extrude(round(242, 194, 14), 35, 3).rotateY(Math.PI / 2), shell, 0, 0, 0);
  for (let i = 0; i < 9; i++) fix(new THREE.BoxGeometry(6, 130, 5), black, -20, 0, -80 + i * 20);
  for (const z of [-60, 0, 60]) fix(new THREE.BoxGeometry(18, 16, 26), black, 0, -103, z);

  const cable = part('ecoflow-cable', 0, 260, 0);
  // down the side panel, past the strut and under the rear seat, along the floor by the doors, then in under the carpet to the battery
  const run = (material, shift, end) =>
    pipe(
      cable,
      material,
      [
        wallAt(380, -1330 + shift * 3, 20),
        wallAt(330, -1310 + shift * 2, 14),
        [548 + shift, 277, -1276],
        [486 + shift, 277, -1200],
        [462 + shift, 276, -1140],
        [462 + shift, 276, -910],
        [600 + shift, 250, -720],
        [655 + shift, 240, -360],
        [655 + shift, 122, -270],
        [650 + shift, 120, -40],
        ...end,
      ],
      5.5,
      160,
    );
  run(red, 9, [
    [630, 120, 240],
    [560, 142, 320],
  ]);
  run(black, -9, [
    [620, 120, 400],
    [500, 146, 510],
    [450, 134, 520],
  ]);
  const fuse = part('ecoflow-fuse', 0, 420, 0);
  add(fuse, extrude(round(64, 26, 6), 30, 2), black, 508, 148, 320);
  pipe(
    fuse,
    red,
    [
      [476, 148, 320],
      [456, 150, 290],
      [450, 132, 260],
    ],
    5.5,
    24,
  );
  add(fuse, new THREE.CylinderGeometry(12, 12, 5, 24), m.steel, 450, 134, 260);
}
