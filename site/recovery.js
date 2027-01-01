// recovery.js: what gets the truck out when it is stuck: the two screw-in tow eyes, and a recovery kit that packs into the spare tire well.
// Millimeters, same axes as driveline.js. The sides the eyes go in come from the covers VW sells. The exact places are estimates.
const PI = Math.PI;
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
export const RECOVERY_HINGES = {
  'tow-eyes': { at: [0, 0, 0], slide: [0, 0, 0], comes: true },
};
const named = (o, piece) => {
  o.userData.piece = piece;
  return o;
};

export function buildTowEyes(THREE, { part, add, hang, mat, m }, { nose, tail, sAt, trim }) {
  const g = hang(part('tow-eyes', 0, -40, 0), 'tow-eyes'),
    hole = mat(0x050606, 0, 0.95);
  for (const [piece, on, at] of [
    ['front eye', nose, [-0.95, 62]],
    ['rear eye', tail, [-sAt(500), 184]],
  ]) {
    const { p, n } = on(...at, 0),
      way = Math.sign(n.z),
      holder = new THREE.Group();
    holder.userData = { id: 'tow-eyes' };
    holder.position.copy(p);
    if (way < 0) holder.rotation.y = PI;
    g.add(holder);
    // the open hole, and its cover hanging under it
    add(holder, new THREE.CylinderGeometry(23, 23, 3, 28).rotateX(PI / 2), hole, 0, 0, 1);
    add(holder, new THREE.BoxGeometry(96, 3, 38), trim, 0, -25, 20).rotation.x = 0.5;
    named(add(holder, new THREE.CylinderGeometry(10, 10, 130, 24).rotateX(PI / 2), m.steel, 0, 0, -12), piece);
    named(add(holder, new THREE.CylinderGeometry(17, 17, 8, 28).rotateX(PI / 2), m.steel, 0, 0, 14), piece);
    named(add(holder, new THREE.TorusGeometry(24, 8, 14, 36).rotateY(PI / 2), m.steel, 0, 0, 80), piece);
  }
}

// the floor of the well, which is clear on a truck without its spare tire
const FLOOR = 154.5;
export function buildRecovery(THREE, { part, add, pipe, mat, m }) {
  const g = part('recovery-kit', -80, 420, -200);
  const orange = mat(0xe2601b, 0, 0.85),
    yellow = mat(0xd9b21f, 0, 0.85),
    grey = mat(0x42474a, 0, 0.9),
    red = mat(0xb8271f, 0.3, 0.4);
  // webbing rolled up and lying on its side, with the sewn eye sticking out
  const rolled = (piece, x, z, r, wide, color, turns) => {
    const y = FLOOR;
    const points = [];
    for (const t of steps(0, 1, turns * 20)) {
      const a = t * turns * 2 * PI,
        q = 14 + (r - 14) * t;
      points.push([x + q * Math.cos(a), z + q * Math.sin(a)]);
    }
    const geo = new THREE.BufferGeometry(),
      at = [],
      index = [];
    points.forEach(([px, pz], i) => {
      at.push(px, y, pz, px, y + wide, pz);
      if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1);
    });
    geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    named(add(g, geo, color), piece);
    // the darker core between the layers, so it reads as one roll
    named(add(g, new THREE.CylinderGeometry(r - 7, r - 7, wide - 5, 32), grey, x, y + wide / 2 - 1, z), piece);
  };
  const Z = -1540;
  rolled('tow strap', -165, Z + 150, 78, 50, yellow, 7);
  rolled('tree strap', 130, Z + 155, 66, 76, orange, 5);
  // the snatch block: two plates that swing open around a grooved wheel
  const bx = -20,
    bz = Z - 8,
    by = FLOOR;
  for (const [y, turn] of [
    [3, 0],
    [41, 0.32],
  ]) {
    const plate = new THREE.Shape();
    plate.absarc(0, 0, 62, PI * 0.12, PI * 0.88, true);
    plate.lineTo(-22, 84);
    plate.absarc(0, 84, 22, PI, 0, true);
    plate.holes.push(new THREE.Path().absarc(0, 84, 12, 0, 2 * PI, true));
    const o = add(
      g,
      new THREE.ExtrudeGeometry(plate, { depth: 6, bevelEnabled: false, curveSegments: 20 }).rotateX(PI / 2),
      red,
      bx,
      by + y + 4,
      bz,
    );
    o.rotation.y = turn;
    named(o, 'snatch block');
  }
  const groove = [
    [10, 9],
    [54, 9],
    [54, 13],
    [42, 20],
    [42, 28],
    [54, 35],
    [54, 39],
    [10, 39],
  ];
  named(
    add(
      g,
      new THREE.LatheGeometry(
        groove.map(([r, y]) => new THREE.Vector2(r, y)),
        36,
      ),
      m.steel,
      bx,
      by,
      bz,
    ),
    'snatch block',
  );
  named(add(g, new THREE.CylinderGeometry(13, 13, 56, 24), m.zinc, bx, by + 27, bz), 'snatch block');
  // soft shackles: a loop of rope with a knot that goes through its own eye
  for (const [x, z, color] of [
    [-205, Z - 50, orange],
    [165, Z - 40, grey],
  ]) {
    const y = FLOOR + 6,
      loop = steps(0, 2 * PI, 24).map((a) => [x + 42 * Math.sin(a), y, z + 76 * Math.cos(a)]);
    const shackle = named(new THREE.Group(), 'soft shackle');
    shackle.userData.id = 'recovery-kit';
    g.add(shackle);
    pipe(shackle, color, loop, 5.5, 60, 8);
    add(shackle, new THREE.SphereGeometry(13, 16, 12), color, x, y + 4, z + 76);
  }
  // the line damper, folded: it hangs over the rope so that a broken rope drops
  const dz = Z - 205,
    dy = FLOOR;
  for (const i of [0, 1, 2])
    named(
      add(g, new THREE.BoxGeometry(210 - i * 6, 9, 92), i === 1 ? grey : orange, -20, dy + 5 + i * 10, dz),
      'line damper',
    );
  named(add(g, new THREE.BoxGeometry(150, 1, 16), mat(0xd6dadb, 0.2, 0.4), -20, dy + 30.2, dz), 'line damper');
}
