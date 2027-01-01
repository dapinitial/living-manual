// The black plastic panels under the truck: a tray under the radiator, a shield under the engine and transmission, and a long
// panel along each side. Their outlines follow photos. Only the length and width of the side panels come from a parts page.

// the center shield as [x, z]: notched in front, narrow in the middle, two ears, then a tail that ends at the crossmember
const CENTER = [
  [240, 1955],
  [244, 1880],
  [226, 1760],
  [192, 1640],
  [186, 1560],
  [196, 1480],
  [190, 1440],
  [120, 1412],
  [92, 1380],
  [86, 1278],
  [-86, 1278],
  [-92, 1380],
  [-120, 1412],
  [-190, 1440],
  [-196, 1480],
  [-186, 1560],
  [-192, 1640],
  [-226, 1760],
  [-244, 1880],
  [-240, 1955],
  [-212, 1990],
  [-150, 1990],
  [-150, 1942],
  [-78, 1942],
  [-78, 1990],
  [78, 1990],
  [78, 1942],
  [150, 1942],
  [150, 1990],
  [212, 1990],
];
// how far the bumper curves back from its middle, at a distance x to the side
const bumper = (x) => 62 * (Math.abs(x) / 560) ** 2.3;
const DEEP = -127; // tucked up close under the front differential
// behind the engine it slopes up to the crossmember
const slope = (z) => Math.max(0, 1660 - z) * 0.108;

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
  // z, height, half width and how much of the bumper's curve it follows. It is wide behind the bumper and covers the
  // front ends of the subframe's rails, then narrows to pass between them, and its back edge laps over the center shield.
  const rows = [
    [2652, 12, 640, 1],
    [2600, -16, 640, 1],
    [2480, -58, 630, 0.7],
    [2340, -94, 600, 0.2],
    [2300, -102, 560, 0],
    [2130, -128, 500, 0],
    [2080, -130, 330, 0],
    [2010, -133, 266, 0],
    [1960, -137, 252, 0],
  ];
  sheet(
    front,
    rows.map(([z, y, x, curve], i) =>
      [-1, -0.93, -0.7, -0.4, 0, 0.4, 0.7, 0.93, 1].map((s) => [
        s * x,
        y + (Math.abs(s) === 1 && i && (z > 2100 || z < 2000) ? 22 : 0),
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
  for (const x of [-128, 0, 128]) add(front, new THREE.BoxGeometry(70, 3, 16), dark, x, -90, 2374).rotation.x = -0.27;
  for (const [x, y, z] of [
    // three along the bumper, one on each wing, and four where it laps over the shield
    [-300, -30, 2548],
    [0, -30, 2562],
    [300, -30, 2548],
    [-540, -92, 2340],
    [540, -92, 2340],
    [-200, -135, 1976],
    [-114, -135, 1976],
    [0, -135, 1976],
    [160, -135, 1976],
  ])
    screw(front, x, y, z);

  const center = panel('under-center', -420);
  const plate = add(center, flat(extrude(poly(CENTER), 4, 1)), plastic, 0, DEEP, 0).geometry,
    at = plate.attributes.position;
  for (let i = 0; i < at.count; i++) at.setY(i, at.getY(i) + slope(at.getZ(i)));
  plate.computeVertexNormals();
  const rim = CENTER.map(([x, z]) => [x, DEEP + 8 + slope(z), z]);
  for (let i = 0; i < rim.length; i++) pipe(center, plastic, [rim[i], rim[(i + 1) % rim.length]], 7, 1);
  for (const [x, from, to] of [
    [-130, 1900, 1620],
    [0, 1900, 1520],
    [130, 1900, 1620],
  ])
    add(
      center,
      new THREE.CapsuleGeometry(11, from - to, 4, 12).rotateX(
        Math.PI / 2 + Math.atan((slope(to) - slope(from)) / (from - to)),
      ),
      plastic,
      x,
      DEEP - 1 + (slope(from) + slope(to)) / 2,
      (from + to) / 2,
    );
  for (const s of [-1, 1]) {
    // a square recess on each ear
    add(center, new THREE.BoxGeometry(70, 5, 70), plastic, s * 130, DEEP - 1 + slope(1474), 1474).userData.recess =
      true;
    add(center, new THREE.BoxGeometry(50, 3, 50), dark, s * 130, DEEP - 3 + slope(1474), 1474);
    for (const [x, z] of [
      [164, 1590],
      [64, 1300],
    ])
      screw(center, s * x, DEEP - 2 + slope(z), z);
  }

  // 1,960 x 290 mm, one along each side, tucked up between the door sill and the floor rail
  const sides = panel('under-sides', -300);
  const [BACK, FRONT, IN, OUT] = [-560, 1400, 545, 835];
  for (const s of [-1, 1]) {
    const along = Array.from({ length: 15 }, (_, i) => FRONT - ((FRONT - BACK) * i) / 14);
    sheet(
      sides,
      along.map((z, i) => {
        const inner = IN + (i % 7 === 3 ? 46 : 0) + (i === 0 || i === 14 ? 30 : 0); // cut back where something passes
        return [
          [inner, 28],
          [inner + 12, 0],
          [690, -6],
          [OUT - 30, 0],
          [OUT, 24],
        ].map(([x, up]) => [s * x, -10 + up, z]);
      }),
    );
    for (const x of [635, 745])
      add(
        sides,
        new THREE.CapsuleGeometry(8, 1560, 4, 10).rotateX(Math.PI / 2),
        plastic,
        s * x,
        -16,
        (FRONT + BACK) / 2,
      );
    for (const z of [1330, 880, 420, -40, -490]) screw(sides, s * 790, -11, z);
  }
}
