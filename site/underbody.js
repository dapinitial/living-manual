// The black plastic panels under the truck: a tray under the radiator, a shield under the engine and transmission, and a long
// panel along each side. Their outlines follow photos. Only the length and width of the side panels come from a parts page.

// the center shield as [x, z]: notched in front, narrow in the middle, two ears, then a tail that runs back to the transfer case
const CENTER = [
  [345, 1955],
  [350, 1880],
  [318, 1810],
  [262, 1690],
  [244, 1540],
  [252, 1400],
  [292, 1290],
  [338, 1205],
  [322, 1168],
  [236, 1122],
  [172, 1080],
  [166, 900],
  [150, 880],
  [150, 700],
  [118, 690],
  [112, 636],
  [-96, 636],
  [-102, 690],
  [-136, 700],
  [-136, 1040],
  [-172, 1080],
  [-236, 1122],
  [-322, 1168],
  [-338, 1205],
  [-292, 1290],
  [-252, 1400],
  [-244, 1540],
  [-262, 1690],
  [-318, 1810],
  [-350, 1880],
  [-345, 1955],
  [-270, 1990],
  [-150, 1990],
  [-150, 1942],
  [-78, 1942],
  [-78, 1990],
  [78, 1990],
  [78, 1942],
  [150, 1942],
  [150, 1990],
  [270, 1990],
];
// how far the bumper curves back from its middle, at a distance x to the side
const bumper = (x) => 62 * (Math.abs(x) / 560) ** 2.3;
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
  // z, height, half width and how much of the bumper's curve it follows. It is wide behind the bumper, then narrows to pass
  // between the two rails of the subframe, and its back edge laps over the center shield.
  const rows = [
    [2652, 12, 640, 1],
    [2600, -22, 640, 1],
    [2480, -72, 630, 0.7],
    [2340, -122, 600, 0.2],
    [2290, -138, 420, 0],
    [2120, -192, 350, 0],
    [1960, -230, 340, 0],
  ];
  sheet(
    front,
    rows.map(([z, y, x, curve], i) =>
      [-1, -0.93, -0.7, -0.4, 0, 0.4, 0.7, 0.93, 1].map((s) => [
        s * x,
        y + (Math.abs(s) === 1 && i ? 22 : 0),
        z - curve * bumper(s * x),
      ]),
    ),
  );
  for (const x of [-190, -65, 65, 190])
    pipe(
      front,
      plastic,
      rows.slice(1).map(([z, y, , curve]) => [x, y - 3, z - curve * bumper(x)]),
      7,
      12,
    );
  // openings that let water out and air through
  for (const x of [-128, 0, 128]) add(front, new THREE.BoxGeometry(70, 3, 16), dark, x, -112, 2374).rotation.x = -0.34;
  for (const [x, y, z] of [
    // three along the bumper, one on each wing, and four where it laps over the shield
    [-300, -38, 2548],
    [0, -38, 2562],
    [300, -38, 2548],
    [-540, -116, 2340],
    [540, -116, 2340],
    [-280, -227, 1976],
    [-114, -227, 1976],
    [0, -227, 1976],
    [200, -227, 1976],
  ])
    screw(front, x, y, z);

  const center = panel('under-center', -420);
  add(center, flat(extrude(poly(CENTER), 4, 1)), plastic, 0, DEEP, 0);
  const rim = CENTER.map(([x, z]) => [x, DEEP + 8, z]);
  for (let i = 0; i < rim.length; i++) pipe(center, plastic, [rim[i], rim[(i + 1) % rim.length]], 7, 1);
  for (const [x, from, to] of [
    [-170, 1900, 1560],
    [0, 1900, 1440],
    [170, 1900, 1560],
    [-50, 1060, 720],
    [70, 1060, 720],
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
    // a square recess on each ear
    add(center, new THREE.BoxGeometry(70, 5, 70), plastic, s * 232, DEEP - 1, 1200).userData.recess = true;
    add(center, new THREE.BoxGeometry(50, 3, 50), dark, s * 232, DEEP - 3, 1200);
    for (const [x, z] of [
      [222, 1560],
      [300, 1235],
      [85, 665],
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
