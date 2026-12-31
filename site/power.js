// power.js: the alternator charger in the cargo area and its cable to the battery. Millimeters, same axes as driveline.js.
// The charger is drawn to the size in its manual: 242 x 194 x 35 mm. Where it sits and the path of the cable come from the owner's description.
export function buildPower(THREE, k) {
  const { part, add, extrude, round, pipe, mat, m } = k;
  const shell = mat(0x2b2e31, 0.3, 0.5),
    red = mat(0xa3261f, 0, 0.6),
    black = mat(0x17181a, 0, 0.7);
  const AT = [600, 600, -1200];
  const side = (geo) => geo.rotateY(Math.PI / 2);
  const unit = part('ecoflow', -260, 120, 0);
  add(unit, side(extrude(round(242, 194, 14), 35, 3)), shell, ...AT);
  for (let i = 0; i < 9; i++)
    add(unit, new THREE.BoxGeometry(6, 130, 5), black, AT[0] - 20, AT[1], AT[2] - 80 + i * 20);
  for (const z of [-60, 0, 60]) add(unit, new THREE.BoxGeometry(18, 16, 26), black, AT[0], AT[1] - 103, AT[2] + z);

  const cable = part('ecoflow-cable', 0, 260, 0);
  // down the rear wall, along the floor by the doors, then in under the carpet to the battery
  const run = (material, shift, end) =>
    pipe(
      cable,
      material,
      [
        [600, 492, -1200 + shift * 3],
        [600, 380, -1180 + shift],
        [625 + shift, 270, -1000],
        [650 + shift, 244, -760],
        [655 + shift, 240, -300],
        [650 + shift, 240, -40],
        ...end,
      ],
      5.5,
      160,
    );
  run(red, 9, [
    [600, 240, 70],
    [540, 240, 110],
  ]);
  run(black, -9, [
    [590, 236, 230],
    [500, 236, 300],
    [450, 216, 310],
  ]);
  const fuse = part('ecoflow-fuse', 0, 420, 0);
  add(fuse, extrude(round(64, 26, 6), 30, 2), black, 508, 240, 110);
  pipe(
    fuse,
    red,
    [
      [476, 240, 110],
      [456, 236, 80],
      [450, 214, 50],
    ],
    5.5,
    24,
  );
  add(fuse, new THREE.CylinderGeometry(12, 12, 5, 24), m.steel, 450, 216, 50);
}
