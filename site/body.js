// body.js: the outside of the truck. Millimeters, same axes as driveline.js.
// VW publishes 4,754 x 1,928 x 1,726 mm and the wheelbase. The split between the front and rear overhang, and every
// curve between those points, is an estimate. No badges are drawn.
const PI = Math.PI;
const FRONT = 1865,
  REAR = -990,
  ARCH = 432;

// A smooth line through points that never overshoots them (monotone cubic)
function curve(points) {
  const x = points.map((p) => p[0]),
    y = points.map((p) => p[1]);
  const slope = x.slice(1).map((v, i) => (y[i + 1] - y[i]) / (v - x[i]));
  const t = x.map((_, i) => {
    if (i === 0) return slope[0];
    if (i === x.length - 1) return slope.at(-1);
    const [a, b] = [slope[i - 1], slope[i]];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  return (v) => {
    if (v <= x[0]) return y[0];
    if (v >= x.at(-1)) return y.at(-1);
    const i = x.findIndex((q) => q > v) - 1,
      h = x[i + 1] - x[i],
      s = (v - x[i]) / h;
    return (
      y[i] * (1 + 2 * s) * (1 - s) ** 2 +
      t[i] * h * s * (1 - s) ** 2 +
      y[i + 1] * s * s * (3 - 2 * s) +
      t[i + 1] * h * s * s * (s - 1)
    );
  };
}
const TAIL = -1992,
  NOSE = 2762;
const top = curve([
  [TAIL, 640],
  [-1965, 745],
  [-1900, 850],
  [-1810, 975],
  [-1580, 1228],
  [-1450, 1290],
  [-1000, 1328],
  [-100, 1345],
  [380, 1320],
  [540, 1262],
  [1140, 872],
  [1260, 834],
  [1900, 792],
  [2300, 744],
  [2540, 676],
  [2680, 566],
  [2738, 440],
  [NOSE, 310],
]);
const belt = curve([
  [TAIL, 570],
  [-1900, 735],
  [-1700, 775],
  [0, 742],
  [1200, 716],
  [1900, 684],
  [2300, 632],
  [2540, 556],
  [2680, 430],
  [2738, 300],
  [NOSE, 190],
]);
const wide = curve([
  [TAIL, 800],
  [-1940, 872],
  [-1800, 920],
  [-1400, 946],
  [-900, 952],
  [1900, 952],
  [2250, 936],
  [2480, 892],
  [2620, 820],
  [2710, 715],
  [NOSE, 600],
]);
const roof = curve([
  [TAIL, 710],
  [-1850, 730],
  [-1500, 645],
  [-1000, 658],
  [0, 668],
  [430, 660],
  [1140, 780],
  [1900, 800],
  [2320, 770],
  [2620, 660],
  [NOSE, 470],
]);
const sill = curve([
  [TAIL, -40],
  [-1850, -60],
  [-1450, -90],
  [-560, -128],
  [1420, -128],
  [2300, -90],
  [2600, -60],
  [NOSE, -10],
]);
const bottom = (z) => {
  const d = Math.min(Math.abs(z - FRONT), Math.abs(z - REAR));
  return Math.max(sill(z), d < ARCH ? Math.sqrt(ARCH * ARCH - d * d) : -1e9);
};
const edge = (z) => top(z) - (z > 1140 ? 34 : 70); // where the side turns into the roof or the hood
// half the width of the truck at a height
function side(z, y) {
  const w = wide(z),
    b = belt(z);
  if (y <= b) {
    const u = (y - sill(z)) / (b - sill(z));
    return w * (0.955 + 0.045 * Math.sin(PI * Math.min(1, Math.max(0, u)) ** 0.8));
  }
  const u = Math.min(1, (y - b) / (edge(z) - b));
  return w * 0.955 + (roof(z) - w * 0.955) * u + 16 * Math.sin(PI * u);
}
export const hull = { top, belt, bottom, side, edge };

// v runs from the sill (0) to the belt line (1), the roof edge (2) and the middle of the roof (3)
function skin(z, v, out = 0) {
  if (v <= 2) {
    const y = v <= 1 ? bottom(z) + (belt(z) - bottom(z)) * v : belt(z) + (edge(z) - belt(z)) * (v - 1);
    return [side(z, y) + out, y, z];
  }
  const a = ((v - 2) * PI) / 2;
  return [side(z, edge(z)) * Math.cos(a), edge(z) + (top(z) - edge(z)) * Math.sin(a) + out, z];
}

export function buildBody(THREE, k) {
  const { part, add, extrude, round, pipe, mat } = k;
  const paint = mat(0x8c9398, 0.35, 0.42),
    trim = mat(0x2a2c2e, 0, 0.75),
    glassMat = mat(0x20272c, 0.2, 0.18),
    lamp = mat(0xdfe4e6, 0.1, 0.2),
    red = mat(0x9b1c1c, 0, 0.3),
    chrome = mat(0xc4c8ca, 0.8, 0.25);
  for (const x of [paint, trim, glassMat, lamp, red]) x.side = THREE.DoubleSide;

  const mesh = (rows, material, g, flip) => {
    const cols = rows[0].length,
      index = [];
    for (let i = 0; i + 1 < rows.length; i++)
      for (let j = 0; j + 1 < cols; j++) {
        const a = i * cols + j,
          b = a + cols;
        index.push(...(flip ? [a, b, a + 1, b, b + 1, a + 1] : [a, a + 1, b, b, a + 1, b + 1]));
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(rows.flat(2), 3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    return add(g, geo, material);
  };
  const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
  const mirrored = (row) =>
    [...row, ...row.slice(0, -1).reverse()].map((p, i) => (i < row.length ? p : [-p[0], p[1], p[2]]));

  // the shell, closer together where it curves the most
  const shell = part('body-shell', 0, 700, 0);
  const stations = [
    ...steps(TAIL, -1880, 8),
    ...steps(-1860, REAR - ARCH - 1, 18),
    ...steps(0, PI, 40).map((a) => REAR - Math.cos(a) * ARCH),
    ...steps(REAR + ARCH + 1, FRONT - ARCH - 1, 60),
    ...steps(0, PI, 40).map((a) => FRONT - Math.cos(a) * ARCH),
    ...steps(FRONT + ARCH + 1, 2600, 12),
    ...steps(2612, NOSE, 14),
  ];
  const heights = [...steps(0, 1, 14), ...steps(1, 2, 8).slice(1), ...steps(2, 3, 10).slice(1)];
  mesh(
    stations.map((z) => mirrored(heights.map((v) => skin(z, v)))),
    paint,
    shell,
  );
  for (const z of [TAIL, NOSE]) {
    const row = heights.map((v) => skin(z, v));
    mesh(
      row.map(([x, y]) => steps(x, -x, 12).map((q) => [q, y, z])),
      paint,
      shell,
      z === TAIL,
    );
  }
  // black trim around the wheels and along the sills
  for (const s of [-1, 1]) {
    // the liner over each wheel, open at the bottom
    for (const z0 of [FRONT, REAR]) {
      const liner = new THREE.CylinderGeometry(ARCH, ARCH, 300, 48, 1, true, 0, PI).rotateZ(PI / 2);
      add(shell, liner, trim, s * 760, 0, z0).userData.liner = true;
    }
    for (const z0 of [FRONT, REAR])
      pipe(
        shell,
        trim,
        steps(0.02, PI - 0.02, 24).map((a) => {
          const z = z0 - Math.cos(a) * (ARCH + 14),
            y = Math.sin(a) * (ARCH + 14);
          return [s * (side(z, y) - 6), y, z];
        }),
        19,
        80,
      );
    pipe(
      shell,
      trim,
      steps(REAR + ARCH + 20, FRONT - ARCH - 20, 20).map((z) => [s * (side(z, sill(z) + 24) - 8), sill(z) + 20, z]),
      26,
      60,
    );
    // the gaps around the doors and the hood
    const gap = (points) =>
      pipe(
        shell,
        trim,
        points.map(([z, y]) => [s * (side(z, y) + 0.5), y, z]),
        2.6,
        90,
      );
    gap(steps(-70, 712, 14).map((y) => [1330 - Math.max(0, y - 470) * 0.25, y]));
    gap(steps(-70, 1200, 24).map((y) => [220 - Math.max(0, y - 735) * 0.08, y]));
    gap(steps(-70, 750, 14).map((y) => [y < 430 ? -640 - Math.max(0, y) * 0.16 : -709 - (y - 430) * 0.5, y]));
    gap(steps(1200, 2560, 24).map((z) => [z, belt(z) + 26]));
    for (const z of [330, -590]) {
      const y = 612;
      const grip = add(shell, extrude(round(190, 26, 12), 16, 6), paint, s * (side(z, y) + 16), y, z);
      grip.rotation.y = PI / 2;
    }
  }

  // 2,230 mm across both mirrors
  const mirrors = part('mirrors', 0, 700, 0);
  for (const s of [-1, 1]) {
    const shellOf = add(mirrors, extrude(round(212, 158, 52), 92, 34), paint, s * 1007, 826, 930);
    shellOf.rotation.y = s * 0.1;
    add(mirrors, extrude(round(178, 124, 40), 6, 2), glassMat, s * 1004, 826, 882).rotation.y = s * 0.1;
    pipe(
      mirrors,
      trim,
      [
        [s * 880, 745, 955],
        [s * 935, 770, 945],
        [s * 990, 795, 935],
      ],
      17,
      20,
    );
  }

  const glass = part('glass', 0, 1000, 0);
  // a pane follows the body between two lines, 3 mm above the paint
  const pane = (g, z0, z1, low, high, material, out = 3) => {
    for (const s of [-1, 1])
      mesh(
        steps(z0, z1, 28).map((z) =>
          steps(0, 1, 8).map((t) => {
            const y = low(z) + (high(z) - low(z)) * t;
            return [s * (side(z, y) + out), y, z];
          }),
        ),
        material,
        g,
        s < 0,
      );
  };
  const lowGlass = (z) => belt(z) + 34,
    highGlass = (z) => edge(z) - 26;
  pane(glass, 262, 985, lowGlass, (z) => Math.max(lowGlass(z) + 2, highGlass(z)), glassMat);
  pane(glass, -700, 170, lowGlass, highGlass, glassMat);
  pane(glass, -1540, -780, lowGlass, (z) => Math.max(lowGlass(z) + 2, highGlass(z)), glassMat);
  const across = (z0, z1, v0) =>
    mesh(
      steps(z0, z1, 24).map((z) => mirrored(steps(v0, 3, 14).map((v) => skin(z, v, 3)))),
      glassMat,
      glass,
    );
  across(575, 1118, 2.14);
  across(-1815, -1580, 2.16);

  const heads = part('headlights', 0, 200, 420);
  const lampLow = (z) => belt(z) - 150,
    lampHigh = (z) => belt(z) + 14;
  pane(heads, 2380, 2690, lampLow, lampHigh, lamp, 4);
  for (const s of [-1, 1])
    for (const [z, r] of [
      [2650, 44],
      [2570, 40],
    ]) {
      const y = belt(z) - 66;
      const ringed = add(heads, new THREE.TorusGeometry(r, 5, 12, 40), chrome, s * (side(z, y) + 7), y, z);
      ringed.rotation.y = s * (z > 2600 ? 0.75 : 1.05);
    }
  const tails = part('taillights', 0, 200, -420);
  pane(
    tails,
    -1978,
    -1790,
    (z) => belt(z) - 215,
    (z) => belt(z) + 20,
    red,
    4,
  );
  // the lines around the liftgate and the plate
  const back = (points) =>
    pipe(
      shell,
      trim,
      points.map(([x, y]) => [x, y, TAIL - 1]),
      2.6,
      60,
    );
  back([
    [-690, 300],
    [-300, 290],
    [300, 290],
    [690, 300],
  ]);
  add(shell, extrude(round(560, 150, 16), 10, 3), trim, 0, 420, TAIL - 2);
  add(shell, extrude(round(1380, 120, 30), 16, 5), trim, 0, 40, TAIL - 2);

  const grille = part('grille', 0, 0, 520);
  // the nose leans back, so each bar sits a little farther back than the one below it
  const nose = (y) => {
    let z = NOSE;
    while (top(z) < y + 12) z -= 2;
    return z;
  };
  add(grille, extrude(round(760, 176, 30), 20, 4), trim, 0, 396, nose(396) + 2).rotation.x = -0.27;
  for (let i = 0; i < 4; i++) {
    const y = 336 + i * 40;
    add(grille, extrude(round(690 + i * 14, 15, 7), 18, 3), chrome, 0, y, nose(y) + 12);
  }
  add(grille, extrude(round(900, 120, 30), 18, 4), trim, 0, 108, NOSE + 1);
  for (const s of [-1, 1]) {
    const vent = add(grille, extrude(round(200, 104, 26), 14, 4), trim, s * 660, 112, 2738);
    vent.rotation.y = s * 0.62;
  }

  const rails = part('roof-rails', 0, 1150, 0);
  for (const s of [-1, 1])
    pipe(
      rails,
      chrome,
      [-1350, -1310, -900, -400, 100, 330, 370].map((z, i) => [
        s * (roof(z) - 34),
        top(z) - (i === 0 || i === 6 ? 60 : 12) + (i === 0 || i === 6 ? 0 : 18),
        z,
      ]),
      13,
      90,
    );
}
