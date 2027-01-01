// The black plastic panels under the truck: a tray under the radiator, a shield under the engine and transmission, and a long
// panel along each side. Their outlines follow photos. Only the length and width of the side panels come from a parts page.

// halves of an outline as [z, x], from front to back
const CENTER = [
  [1985, 345],
  [1880, 325],
  [1700, 262],
  [1480, 246],
  [1290, 292],
  [1215, 322],
  [1130, 318],
  [1085, 168],
  [1040, 138],
  [640, 128],
];
const DEEP = -224; // under the exhaust and the transfer case

export function buildUnderbody(THREE, k, hang) {
  const { part, add, extrude, poly, flat, pipe, mat, m } = k;
  const plastic = mat(0x303437, 0, 0.8),
    dark = mat(0x17191b, 0, 0.9);
  plastic.side = THREE.DoubleSide;
  const panel = (id, drop) => hang(part(id, 0, drop, 0), 'panels');
  const screw = (g, x, y, z) => {
    add(g, new THREE.CylinderGeometry(15, 15, 3, 20), dark, x, y - 2, z);
    add(g, new THREE.CylinderGeometry(7, 7, 7, 6), m.zinc, x, y - 4, z);
  };
  // a sheet through rows of points
  const sheet = (g, rows) => {
    const p = rows.flat(2),
      wide = rows[0].length,
      index = [];
    for (let i = 0; i + 1 < rows.length; i++)
      for (let j = 0; j + 1 < wide; j++) {
        const a = i * wide + j;
        index.push(a, a + 1, a + wide, a + 1, a + wide + 1, a + wide);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    return add(g, geo, plastic);
  };

  const front = panel('under-front', -420);
  // z, height and half width, from the bumper back to the center shield; the edges turn up
  const rows = [
    [2640, -38, 330],
    [2560, -62, 430],
    [2440, -104, 560],
    [2330, -138, 610],
    [2290, -150, 420],
    [2120, -196, 372],
    [1975, -218, 352],
  ];
  sheet(
    front,
    rows.map(([z, y, x]) =>
      [-1, -0.93, -0.5, 0, 0.5, 0.93, 1].map((s) => [s * x, y + (Math.abs(s) === 1 ? 26 : 0), z]),
    ),
  );
  for (const x of [-190, -65, 65, 190])
    pipe(
      front,
      plastic,
      rows.slice(1).map(([z, y]) => [x, y - 3, z]),
      7,
      12,
    );
  // openings that let water out and air through
  for (const x of [-128, 0, 128]) add(front, new THREE.BoxGeometry(70, 3, 16), dark, x, -131, 2352).rotation.x = -0.3;
  for (const [x, y, z] of [
    [-300, -62, 2560],
    [0, -62, 2560],
    [300, -62, 2560],
    [-540, -138, 2340],
    [540, -138, 2340],
  ])
    screw(front, x, y, z);

  const center = panel('under-center', -420);
  const shape = (half) => [...half.map(([z, x]) => [x, z]), ...half.toReversed().map(([z, x]) => [-x, z])];
  add(center, flat(extrude(poly(shape(CENTER)), 4, 1)), plastic, 0, DEEP, 0);
  const rim = shape(CENTER).map(([x, z]) => [x, DEEP + 10, z]);
  for (let i = 0; i < rim.length; i++) pipe(center, plastic, [rim[i], rim[(i + 1) % rim.length]], 9, 1);
  for (const [x, from, to] of [
    [-150, 1930, 1500],
    [0, 1930, 1330],
    [150, 1930, 1500],
    [-60, 1060, 680],
    [60, 1060, 680],
  ])
    add(
      center,
      new THREE.CapsuleGeometry(11, from - to, 4, 12).rotateX(Math.PI / 2),
      plastic,
      x,
      DEEP - 1,
      (from + to) / 2,
    );
  for (const s of [-1, 1]) {
    add(center, new THREE.BoxGeometry(64, 8, 64), dark, s * 225, DEEP - 1, 1190);
    for (const [x, z] of [
      [315, 1945],
      [235, 1600],
      [285, 1265],
      [95, 670],
    ])
      screw(center, s * x, DEEP - 2, z);
  }

  // 1,960 x 290 mm, one along each side
  const sides = panel('under-sides', -300);
  const [BACK, FRONT, IN, OUT] = [-560, 1400, 470, 760];
  for (const s of [-1, 1]) {
    const along = Array.from({ length: 15 }, (_, i) => FRONT - ((FRONT - BACK) * i) / 14);
    sheet(
      sides,
      along.map((z, i) => {
        const inner = IN + (i % 7 === 3 ? 46 : 0) + (i === 0 || i === 14 ? 30 : 0); // cut back where something passes
        return [
          [inner, 28],
          [inner + 12, 0],
          [615, -6],
          [OUT - 30, 0],
          [OUT, 24],
        ].map(([x, up]) => [s * x, -74 + up, z]);
      }),
    );
    for (const x of [560, 670])
      add(
        sides,
        new THREE.CapsuleGeometry(8, 1560, 4, 10).rotateX(Math.PI / 2),
        plastic,
        s * x,
        -80,
        (FRONT + BACK) / 2,
      );
    for (const z of [1330, 880, 420, -40, -490]) screw(sides, s * 715, -75, z);
  }
}
