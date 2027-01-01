// mats.js: the grooved rubber floor mats, the cargo liner and the lock on the spare tire cover. Millimeters, same axes as
// driveline.js. The patterns follow photos of the mats and the liner. Every size and position is an estimate.
const PI = Math.PI;

const inside = (outline, x, z) => {
  let odd = false;
  outline.forEach(([ax, az], i) => {
    const [bx, bz] = outline[(i + 1) % outline.length];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) odd = !odd;
  });
  return odd;
};
// how far a point is from the nearest edge
const fromEdge = (outline, x, z) =>
  Math.min(
    ...outline.map(([ax, az], i) => {
      const [bx, bz] = outline[(i + 1) % outline.length],
        [dx, dz] = [bx - ax, bz - az],
        t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(x - ax - t * dx, z - az - t * dz);
    }),
  );

// Outlines for the driver's side of the truck, [distance from the middle, z], from above. The passenger's side is mirrored.
const DRIVER = [
  [172, 505],
  [590, 485],
  [566, 800],
  [474, 806],
  [466, 950],
  [240, 950],
  [232, 806],
  [176, 800],
];
const PASSENGER = [
  [244, 545],
  [560, 485],
  [588, 980],
  [560, 1030],
  [176, 1050],
  [186, 830],
  [238, 690],
];
const BACK = [
  [172, -330],
  [230, -322],
  [430, -268],
  [590, -270],
  [600, 20],
  [520, 24],
  [512, 74],
  [290, 74],
  [282, 24],
  [172, 24],
];

export function buildMats(THREE, k, letters, hang) {
  const { part, add, extrude, poly, flat, mat } = k;
  const rubber = mat(0x1f2123, 0, 0.82),
    rib = mat(0x2b2e30, 0, 0.7),
    silver = mat(0xbfc3c4, 0.3, 0.5);
  const FLOOR = 133; // on the carpet
  const mats = hang(part('floor-mats', 0, 260, 0), 'mats');
  // a low rib along a line on the floor
  const ridge = (points, w, h, y, material) => {
    const p = [],
      index = [];
    points.forEach(([x, z], i) => {
      const [ax, az] = points[Math.max(0, i - 1)],
        [bx, bz] = points[Math.min(points.length - 1, i + 1)],
        long = Math.hypot(bx - ax, bz - az) || 1,
        [nx, nz] = [((bz - az) / long) * (w / 2), (-(bx - ax) / long) * (w / 2)];
      p.push(
        x + nx,
        y,
        z + nz,
        x + nx * 0.5,
        y + h,
        z + nz * 0.5,
        x - nx * 0.5,
        y + h,
        z - nz * 0.5,
        x - nx,
        y,
        z - nz,
      );
      if (i)
        for (let j = 0; j < 3; j++) {
          const a = (i - 1) * 4 + j,
            b = i * 4 + j;
          index.push(a, a + 1, b, b, a + 1, b + 1);
        }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    return add(mats, geo, material);
  };
  const lay = (outline, side, { posts, center, dots, word }) => {
    const at = (points) => points.map(([x, z]) => [x * side, z]);
    add(mats, flat(extrude(poly(at(outline)), 5, 1)), rubber, 0, FLOOR, 0);
    // the raised edge that holds the water in
    const edge = outline.flatMap((a, i) => {
      const b = outline[(i + 1) % outline.length];
      return [0.04, 0.5, 0.96].map((t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    });
    ridge(at([...edge, edge[0]]), 13, 11, FLOOR, rubber);
    const clear = ([x, z]) =>
      inside(outline, x, z) &&
      fromEdge(outline, x, z) > 16 &&
      posts.every(([px, pz]) => Math.hypot(x - px, z - pz) > 32) &&
      !(dots && z > dots - 14) &&
      !(word && x > word.x - 16 && z > word.z - 24 && z < word.z + word.long + 12);
    // grooves in circles around one corner
    for (let r = 44; r < 760; r += 15) {
      const n = Math.ceil((2 * PI * r) / 20);
      let run = [];
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * 2 * PI,
          p = [center[0] + Math.cos(a) * r, center[1] + Math.sin(a) * r];
        if (clear(p)) run.push(p);
        if (!clear(p) || i === n) {
          if (run.length > 2) ridge(at(run), 7, 4.5, FLOOR + 2, rib).userData.groove = true;
          run = [];
        }
      }
    }
    // small studs where the feet rest at the front
    if (dots)
      for (let z = dots; z < 1050; z += 21)
        for (let x = 176; x < 600; x += 21)
          if (inside(outline, x, z) && fromEdge(outline, x, z) > 15)
            add(mats, new THREE.BoxGeometry(9, 4, 9), rib, x * side, FLOOR + 4, z).rotation.y = PI / 4;
    for (const [x, z] of posts) {
      add(mats, new THREE.CylinderGeometry(19, 22, 9, 32), rib, x * side, FLOOR + 6, z);
      add(mats, new THREE.CylinderGeometry(5, 5, 2, 20), rubber, x * side, FLOOR + 11, z);
    }
    // the name runs along the outside edge, and reads from the outside
    if (word) {
      const text = [...'TOUAREG'],
        step = word.long / text.length,
        size = step * 0.74;
      text.forEach((c, i) => {
        for (const stroke of letters[c])
          ridge(
            stroke.map(([u, v]) => [
              (word.x + (1 - v) * 30) * side,
              side > 0 ? word.z + word.long - (i * step + u * size) : word.z + i * step + u * size,
            ]),
            6,
            3,
            FLOOR + 3,
            silver,
          );
      });
    }
  };
  lay(DRIVER, 1, {
    posts: [
      [545, 528],
      [215, 545],
    ],
    center: [215, 545],
    dots: 822,
    word: { x: 530, z: 575, long: 190 },
  });
  lay(PASSENGER, -1, {
    posts: [
      [285, 575],
      [528, 530],
    ],
    center: [285, 575],
    dots: 890,
    word: { x: 528, z: 575, long: 190 },
  });
  for (const side of [1, -1])
    lay(BACK, side, {
      posts: [
        [555, -228],
        [215, -262],
      ],
      center: [620, -330],
    });
}

// The liner lies over the whole cargo floor and comes out on its own. The lock is in the lid and lifts with it.
export function buildCargo(THREE, k, hang) {
  const { part, add, extrude, poly, flat, pipe, hole, mat, m } = k;
  const rubber = mat(0x1b1d1f, 0, 0.8),
    tile = mat(0x26292b, 0, 0.72),
    chrome = mat(0xd4d8da, 0.85, 0.18);
  const TOP = 268;
  // It covers the whole floor, wall to wall: straight at the seats, curved along the sill. It stands a little off the floor, because
  // the charger's wires run under it.
  const HALF = 546,
    SHEET = TOP + 19;
  const back = (x) => -1850 + 56 * (Math.abs(x) / HALF) ** 2.4;
  const across = Array.from({ length: 25 }, (_, i) => HALF - (i * HALF) / 12);
  const outline = [[-HALF, -916], [HALF, -916], ...across.map((x) => [x, back(x)])];
  const liner = hang(part('cargo-liner', 0, 760, 0), 'mats-cargo');
  add(liner, flat(extrude(poly(outline), 5, 1)), rubber, 0, SHEET, 0);
  const rim = [...outline, outline[0]];
  for (const [y, r] of [
    [TOP + 12, 9],
    [SHEET + 7, 8],
  ])
    for (let i = 0; i + 1 < rim.length; i++)
      pipe(
        liner,
        rubber,
        [
          [rim[i][0], y, rim[i][1]],
          [rim[i + 1][0], y, rim[i + 1][1]],
        ],
        r,
        1,
      );
  // low blocks in rows, each row moved over by half a block
  const LONG = 72,
    WIDE = 98;
  for (let row = 0; row < 14; row++)
    for (let i = -7; i <= 7; i++) {
      // the last block in a row is cut short, so the pattern stops in a straight line at each side
      const mid = (i + (row % 2) / 2) * WIDE,
        z = -974 - row * LONG,
        [a, b] = [Math.max(-HALF + 20, mid - WIDE / 2 + 4), Math.min(HALF - 20, mid + WIDE / 2 - 4)];
      if (b - a < 20 || z - LONG / 2 < back(Math.max(-a, b)) + 14) continue;
      add(liner, new THREE.BoxGeometry(b - a, 3, LONG - 8), tile, (a + b) / 2, SHEET + 4, z).userData.tile = true;
    }

  // a round key lock through the lid, under the liner, with a tongue that turns under the edge of the well
  const lock = hang(part('floor-lock', 0, 860, 0), 'cargo-floor');
  const [x, z] = [128, -1826];
  const ring = new THREE.Shape();
  ring.absarc(0, 0, 19, 0, PI * 2);
  hole(ring, 0, 0, 13);
  add(lock, flat(extrude(ring, 5, 1)), chrome, x, TOP + 3, z);
  add(lock, new THREE.CylinderGeometry(13, 13, 44, 36), chrome, x, TOP - 19, z);
  add(lock, new THREE.BoxGeometry(3, 1.5, 13), m.black, x, TOP + 3.6, z);
  const tongue = add(lock, new THREE.BoxGeometry(18, 4, 62), m.steel, x, TOP - 40, z - 20);
  tongue.userData.tongue = true;
}
