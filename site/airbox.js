// airbox.js: the two air filter boxes, the filters inside them, and the pipes back to the throttle. Millimeters, same axes as driveline.js.
// The shapes follow the parts drawing and photos of the engine bay: a ribbed half against the fender, a tall paper filter, and a
// smooth half with a round barrel along the top. The sizes are estimates.
const PI = Math.PI;
const SPLIT = 486, // where the two halves meet
  Z = 2068, // the middle of the box
  DEEP = 172,
  LOW = 226,
  TOP = 528,
  BARREL = { x: 414, y: 462, r: 60 };

export function buildAirbox(THREE, k, { rod, along, profile }) {
  const { part, add, extrude, round, pipe, mat, m } = k;
  const black = mat(0x1c1e20, 0.1, 0.55),
    paper = mat(0xe6e4da, 0, 0.95),
    seal = mat(0x141516, 0, 0.9);
  paper.side = THREE.DoubleSide;
  // each side is a group of its own, so the halves come apart to the left and the right
  const pair = (id, y, z, spread, draw) => {
    const g = part(id, 0, y, z);
    g.userData.wings = [];
    for (const side of [-1, 1]) {
      const w = new THREE.Group();
      w.userData = { id };
      g.add(w);
      g.userData.wings.push({ g: w, x: side * spread });
      draw(w, side);
    }
    return g;
  };
  // part of the outline has to run the other way around on the passenger's side, or the faces point inward
  const slab = (side, pts) => profile((side > 0 ? pts : [...pts].reverse()).map(([x, y]) => [side * x, y]));
  const frame = (w, side, x) => {
    const edge = extrude(round(DEEP + 22, TOP - LOW + 16, 12), 9, 2);
    edge.rotateY(PI / 2);
    add(w, edge, black, side * x, (TOP + LOW) / 2, Z);
  };

  pair('air-boxes', 120, 60, 260, (w, side) => {
    // the outer half: deep at the top, and narrow at the bottom where the wheel well comes in
    const back = [
      [SPLIT + 24, LOW],
      [SPLIT + 24, TOP],
      [SPLIT + 92, TOP - 6],
      [SPLIT + 100, TOP - 74],
      [SPLIT + 84, TOP - 110],
      [SPLIT + 62, LOW + 70],
      [SPLIT + 44, LOW + 6],
    ];
    add(w, extrude(slab(side, back), DEEP, 4), black, 0, 0, Z);
    frame(w, side, SPLIT + 24);
    const wide = (y) => (y > TOP - 90 ? 96 : 50 + ((y - LOW) / (TOP - 90 - LOW)) * 36);
    for (let y = LOW + 22; y < TOP - 16; y += 27) {
      const out = wide(y) - 20;
      add(w, new THREE.BoxGeometry(out, 4, DEEP + 20), black, side * (SPLIT + 24 + out / 2), y, Z);
    }
    for (const z of [-62, 0, 62])
      add(w, new THREE.BoxGeometry(34, 10, 14), m.zinc, side * (SPLIT + 12), TOP + 10, Z + z).userData.piece = 'clip';
    // fresh air comes in low at the front
    pipe(
      w,
      m.rubber,
      [
        [side * (SPLIT + 52), LOW + 62, Z + DEEP / 2 - 12],
        [side * (SPLIT + 54), LOW + 66, Z + DEEP / 2 + 26],
        [side * (SPLIT + 66), LOW + 84, Z + DEEP / 2 + 52],
      ],
      30,
      10,
      18,
    );
  });

  pair('air-filters', 120, 60, 130, (w, side) => {
    // one folded sheet: a fold every 8 mm, and a rubber rim around it
    const at = [],
      index = [],
      n = Math.floor((TOP - LOW - 30) / 4);
    for (let i = 0; i <= n; i++)
      for (const z of [-1, 1])
        at.push(side * (SPLIT + 12) + (i % 2 ? 15 : -15), LOW + 15 + i * 4, Z + z * (DEEP / 2 - 10));
    for (let i = 0; i < n; i++) index.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
    const folds = new THREE.BufferGeometry();
    folds.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    folds.setIndex(index);
    const sheet = folds.toNonIndexed(); // sharp folds
    sheet.computeVertexNormals();
    add(w, sheet, paper).userData.piece = 'folds';
    for (const z of [-1, 1])
      add(
        w,
        new THREE.BoxGeometry(34, TOP - LOW, 12),
        seal,
        side * (SPLIT + 12),
        (TOP + LOW) / 2,
        Z + z * (DEEP / 2 - 6),
      );
    for (const y of [LOW + 6, TOP - 6]) add(w, new THREE.BoxGeometry(34, 12, DEEP), seal, side * (SPLIT + 12), y, Z);
  });

  pair('air-box-covers', 120, 60, 0, (w, side) => {
    const front = [
      [SPLIT, LOW],
      [SPLIT, TOP],
      [BARREL.x, BARREL.y + BARREL.r],
      [BARREL.x - 42, BARREL.y + 42],
      [BARREL.x - BARREL.r, BARREL.y],
      [BARREL.x - 44, BARREL.y - 44],
      [BARREL.x + 22, LOW + 90],
      [SPLIT - 30, LOW + 8],
    ].reverse();
    add(w, extrude(slab(side, front), DEEP, 4), black, 0, 0, Z);
    frame(w, side, SPLIT);
    add(w, along(BARREL.r, DEEP + 26), black, side * BARREL.x, BARREL.y, Z);
    // the round lid on the front of the barrel
    add(w, along(BARREL.r - 12, 6), m.plastic, side * BARREL.x, BARREL.y, Z + DEEP / 2 + 15);
    for (let i = 0; i < 4; i++) {
      const a = PI / 4 + (i * PI) / 2;
      add(
        w,
        new THREE.BoxGeometry(12, 12, 10),
        black,
        side * BARREL.x + Math.cos(a) * 56,
        BARREL.y + Math.sin(a) * 56,
        Z + DEEP / 2 + 15,
      );
    }
    add(w, along(40, 34), black, side * BARREL.x, BARREL.y + 8, Z - DEEP / 2 - 26);
    add(w, rod(15, 26).rotateZ(PI / 2), m.rubber, side * (BARREL.x - 6), LOW + 92, Z + 20).userData.piece = 'mount';
  });

  const maf = part('air-meters', 0, 260, 120);
  for (const side of [-1, 1]) {
    const z = Z - DEEP / 2 - 64;
    add(maf, along(37, 46), m.plastic, side * BARREL.x, BARREL.y + 8, z);
    add(maf, extrude(round(106, 30, 12), 8, 2), black, side * BARREL.x, BARREL.y + 8, z + 21); // the two ears it is screwed on by
    add(maf, extrude(round(26, 34, 4), 30, 3), black, side * BARREL.x, BARREL.y + 52, z);
  }

  const pipes = part('air-pipes', 0, 260, -60);
  for (const side of [-1, 1]) {
    const start = Z - DEEP / 2 - 84;
    pipe(
      pipes,
      m.rubber,
      [
        [side * BARREL.x, BARREL.y + 8, start],
        [side * (BARREL.x - 2), BARREL.y + 14, start - 50],
        [side * 404, 512, 1770],
        [side * 372, 540, 1640],
        [side * 300, 530, 1510],
        [side * 200, 492, 1436],
        [side * 96, 452, 1414],
        [0, 430, 1414],
      ],
      32,
      40,
      14,
    );
    // the soft folds near the sensor
    for (let i = 0; i < 5; i++)
      add(
        pipes,
        new THREE.TorusGeometry(34, 4, 5, 18),
        m.rubber,
        side * (BARREL.x - 1),
        BARREL.y + 11,
        start - 22 - i * 9,
      );
    add(pipes, along(39, 9), m.zinc, side * BARREL.x, BARREL.y + 8, start - 8).userData.piece = 'clamp';
  }
  // both pipes meet here, in front of the wall behind the engine, and go into the throttle
  pipe(
    pipes,
    m.rubber,
    [
      [0, 430, 1394],
      [0, 427, 1434],
      [0, 421, 1472],
    ],
    47,
    12,
  );
}
