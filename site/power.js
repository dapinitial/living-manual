// power.js: the alternator charger in the cargo area and its cable to the battery. Millimeters, same axes as driveline.js.
// The charger is drawn to the size in its manual: 242 x 194 x 35 mm. Where it sits and the path of the cable come from the owner's description.
import { CARGO, wallAt } from './cargo.js';
import { strokes } from './plate.js';

// the name on the charger, in thin letters a little darker than its case
function nameplate(THREE, mat) {
  const face = mat(0xffffff, 0.2, 0.5);
  if (typeof document === 'undefined') return face;
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 192;
  const c = canvas.getContext('2d');
  c.fillStyle = '#3b3d3f';
  c.fillRect(0, 0, 768, 192);
  c.strokeStyle = '#0c0d0e';
  const write = (text, box, thick) => {
    c.lineWidth = thick;
    for (const line of strokes(text, box)) {
      c.beginPath();
      for (const [x, y] of line) c.lineTo(x, y);
      c.stroke();
    }
  };
  write('ECOFLOW', { x: 20, y: 24, wide: 728, tall: 92, gap: 1 }, 15);
  write('ALTERNATOR CHARGER', { x: 20, y: 148, wide: 728, tall: 24 }, 4);
  face.map = new THREE.CanvasTexture(canvas);
  face.map.colorSpace = THREE.SRGBColorSpace;
  face.map.anisotropy = 8;
  return face;
}

export function buildPower(THREE, k) {
  const { part, add, extrude, round, pipe, mat, m } = k;
  const shell = mat(0x3b3d3f, 0.2, 0.5),
    red = mat(0xa3261f, 0, 0.6),
    black = mat(0x17181a, 0, 0.7);
  // flat on the driver's side panel, clear of its surface by half the charger's thickness
  const lean = new THREE.Matrix4().makeRotationZ(-CARGO.lean);
  const at = wallAt(490, -1330, 20);
  const unit = part('ecoflow', -260, 120, 0);
  const fix = (piece, geo, material, x, y, z) => {
    add(unit, geo.translate(x, y, z).applyMatrix4(lean), material, ...at).userData.piece = piece;
  };
  // a plain slab with round corners, its name on the front, and four plugs along the bottom: the data plug is the narrow one
  fix('charger case', extrude(round(242, 194, 32), 35, 3).rotateY(Math.PI / 2), shell, 0, 0, 0);
  fix('charger name', new THREE.PlaneGeometry(96, 24).rotateY(-Math.PI / 2), nameplate(THREE, mat), -21.5, 2, 0);
  for (const [z, wide] of [
    [-74, 30],
    [-28, 38],
    [22, 40],
    [72, 36],
  ])
    fix('charger plug', new THREE.BoxGeometry(22, 40, wide), black, 0, -109, z);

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
