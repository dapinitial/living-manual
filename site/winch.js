// winch.js: the winch behind the front bumper and the plate that carries it. Millimeters, same axes as driveline.js.
// The winch is drawn to the sizes in its owner's manual: 590 x 169.5 x 253 mm, with a drum 64 mm across and 224 mm long.
// The mount is an estimate drawn from its seller's description, and so is where the two of them sit behind the bumper.
const PI = Math.PI;

// letters this file needs that the liftgate does not, as strokes in the same box, 1 wide and 1 high
const MORE = {
  0: [
    [
      [0.2, 0],
      [0, 0.2],
      [0, 0.8],
      [0.2, 1],
      [0.8, 1],
      [1, 0.8],
      [1, 0.2],
      [0.8, 0],
      [0.2, 0],
    ],
  ],
  1: [
    [
      [0.25, 0.8],
      [0.55, 1],
      [0.55, 0],
    ],
  ],
  2: [
    [
      [0, 1],
      [0.8, 1],
      [1, 0.8],
      [1, 0.5],
      [0, 0.5],
      [0, 0],
      [1, 0],
    ],
  ],
  B: [
    [
      [0, 0],
      [0, 1],
      [0.8, 1],
      [0.9, 0.9],
      [0.9, 0.6],
      [0.8, 0.5],
      [0, 0.5],
    ],
    [
      [0.8, 0.5],
      [1, 0.4],
      [1, 0.1],
      [0.9, 0],
      [0, 0],
    ],
  ],
  D: [
    [
      [0, 0],
      [0, 1],
      [0.75, 1],
      [1, 0.75],
      [1, 0.25],
      [0.75, 0],
      [0, 0],
    ],
  ],
  L: [
    [
      [0, 1],
      [0, 0],
      [1, 0],
    ],
  ],
  N: [
    [
      [0, 0],
      [0, 1],
      [0.75, 1],
      [1, 0.8],
      [1, 0],
    ],
  ],
  X: [
    [
      [0, 0],
      [1, 1],
    ],
    [
      [0, 1],
      [1, 0],
    ],
  ],
};

export function buildWinch(THREE, k, letters) {
  const { part, add, extrude, poly, round, hole, flat, spin, pipe, hex, mat, m } = k;
  const satin = mat(0x1a1c1e, 0.35, 0.45),
    rope = mat(0x34373a, 0, 0.95),
    bright = mat(0xc9cdd0, 0.85, 0.3),
    red = mat(0xa3261f, 0.1, 0.5),
    white = mat(0xe9ebec, 0, 0.7),
    powder = mat(0x232527, 0.2, 0.6);
  const AT = [0, 206, 2612],
    DRUM = 88; // the height of the drum above the feet
  const winch = part('winch', 0, 0, 420),
    body = new THREE.Group();
  body.userData = { id: 'winch' };
  body.position.set(...AT);
  winch.add(body);
  winch.userData.body = body;
  const glyphs = { ...letters, ...MORE };
  // flat letters that face +z, size high and centered on the group's own origin
  const words = (text, size, material, stroke = size * 0.2) => {
    const g = new THREE.Group(),
      wide = size * 0.8,
      step = wide + stroke + size * 0.16;
    [...text].forEach((c, i) => {
      const left = (i - (text.length - 1) / 2) * step - wide / 2;
      for (const line of glyphs[c])
        for (let j = 0; j + 1 < line.length; j++) {
          const [a, b] = [line[j], line[j + 1]].map(([u, v]) => [left + u * wide, (v - 0.5) * size]);
          const bar = new THREE.PlaneGeometry(Math.hypot(b[0] - a[0], b[1] - a[1]) + stroke * 0.8, stroke);
          const o = add(g, bar, material, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0);
          o.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]);
        }
    });
    return g;
  };
  const label = (on, id, text, size, material, x, y, z) => {
    const g = words(text, size, material);
    g.userData = { id };
    g.position.set(x, y, z);
    on.add(g);
    return g;
  };
  const across = (geo) => geo.rotateY(PI / 2);
  // an upright block at each end of the drum, the gears on one side and the motor on the other
  for (const x of [-128, 128]) add(body, across(extrude(round(169.5, 172, 22), 32, 3)), satin, x, 86, 0);
  // the gears and the motor sit in housings with eight flat sides
  const housing = (from, to) => {
    const geo = spin(
      [
        [0, from],
        [70, from],
        [91, from + 24],
        [91, to],
        [0, to],
      ],
      8,
    )
      .rotateZ(PI / 8)
      .toNonIndexed();
    geo.computeVertexNormals();
    return geo;
  };
  add(body, across(housing(-295, -142)), satin, 0, DRUM, 0);
  add(body, across(housing(-295, -142)).rotateY(PI), satin, 0, DRUM, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3;
    add(body, across(extrude(hex(8), 6, 0.6)), m.zinc, 290, DRUM + Math.cos(a) * 44, Math.sin(a) * 44);
  }
  add(body, new THREE.CylinderGeometry(15, 15, 22, 24), satin, 212, DRUM + 88, 0); // turns to let the rope run free
  add(body, extrude(round(74, 20, 7), 18, 3), bright, 200, DRUM + 110, 0);
  add(body, new THREE.CylinderGeometry(32, 32, 224, 36).rotateZ(PI / 2), m.steel, 0, DRUM, 0);
  for (let i = 0; i < 23; i++)
    add(body, new THREE.TorusGeometry(56, 4.9, 6, 28).rotateY(PI / 2), rope, -105 + i * 9.55, DRUM, 0);
  for (const [y, z] of [
    [24, -66],
    [150, -66],
  ])
    add(body, new THREE.CylinderGeometry(9, 9, 236, 20).rotateZ(PI / 2), bright, 0, y, z);
  // the cover over the drum, with the electrics inside it
  const cover = [
    [-160, 120],
    [160, 120],
    [148, 138],
    [116, 160],
    [106, 228],
    [86, 253],
  ];
  add(
    body,
    extrude(
      poly([
        ...cover,
        ...cover
          .slice(2)
          .reverse()
          .map(([x, y]) => [-x, y]),
      ]),
      118,
      6,
    ),
    satin,
    0,
    0,
    -14,
  );
  label(body, 'winch', 'BADLAND', 26, white, 0, 192, 52);
  label(body, 'winch', 'APEX', 17, white, -214, DRUM, 86);
  label(body, 'winch', '12000', 15, white, 214, DRUM, 86);
  // the rope leaves from the bottom of the drum
  const [, base, z0] = AT,
    out = 206,
    LEAD = 2782;
  pipe(
    winch,
    rope,
    [
      [20, base + DRUM - 58, z0 + 8],
      [10, out, z0 + 70],
      [0, out, z0 + 140],
      [0, out - 3, LEAD + 36],
    ],
    4.9,
    30,
  );
  // taller in the middle than at its ends
  const lead = poly([
    [-118, -31],
    [118, -31],
    [151, -14],
    [151, 20],
    [86, 47],
    [-86, 47],
    [-151, 20],
    [-151, -14],
  ]);
  lead.holes.push(round(160, 24, 11, new THREE.Path()));
  for (const x of [-127, 127]) hole(lead, x, 0, 6.4);
  // the silver plate the rope runs through bolts onto the outside of the lower grille
  const guide = part('winch-fairlead', 0, 0, 500);
  add(guide, extrude(lead, 16, 5), bright, 0, out, LEAD);
  label(guide, 'winch-fairlead', 'BADLAND', 14, m.steel, 0, out + 33, LEAD + 13.4);
  const ropeBolts = part('winch-fairlead-bolts', 0, 0, 560);
  for (const x of [-127, 127]) {
    add(ropeBolts, extrude(hex(18), 9, 1), m.zinc, x, out, LEAD + 12);
    add(ropeBolts, new THREE.CylinderGeometry(6, 6, 40, 20).rotateX(PI / 2), m.zinc, x, out, LEAD - 10);
  }
  // the hook lies across the fairlead, held by the rope. It is drawn from photos with its pin at the top and its spine at -x, then
  // turned on its side.
  const hook = part('winch-hook', 0, 0, 640),
    PIN = [22, out - 2, LEAD + 36],
    TURN = -PI / 2 + 0.1;
  const black = mat(0x33363a, 0.35, 0.5),
    turned = new THREE.Group();
  turned.userData = { id: 'winch-hook' };
  turned.position.set(...PIN);
  turned.rotation.z = TURN;
  hook.add(turned);
  const put = (geo, material, x, y, z, piece) => {
    const o = add(turned, geo, material, x, y, z);
    if (piece) o.userData.piece = piece;
    return o;
  };
  const shape = poly([
    [-30, 8],
    [-26, 12],
    [-17, 12],
    [-17, -14],
    [-10, -24],
    [10, -24],
    [17, -14],
    [17, 12],
    [26, 12],
    [30, 8],
    [32, -44],
    [22, -52],
    [-4, -58],
    [-20, -74],
    [-26, -98],
    [-20, -120],
    [-4, -132],
    [14, -130],
    [28, -112],
    [48, -116],
    [46, -134],
    [30, -156],
    [2, -166],
    [-32, -160],
    [-54, -136],
    [-59, -100],
    [-49, -66],
    [-35, -38],
  ]);
  put(extrude(shape, 12, 7), black, 0, 0, 0, 'body');
  put(new THREE.CylinderGeometry(6, 6, 84, 20).rotateZ(PI / 2), black, 2, 0, 0, 'pin');
  put(new THREE.CylinderGeometry(1.5, 1.5, 30, 8), m.zinc, 41, 0, 0); // the clip that keeps the pin in
  const latch = put(extrude(round(13, 74, 5), 16, 2), black, 36, -80, 0, 'latch');
  latch.rotation.z = 0.12;
  put(new THREE.CylinderGeometry(8, 8, 26, 20).rotateX(PI / 2), black, 32, -48, 0);
  put(new THREE.CylinderGeometry(3.5, 3.5, 28, 12).rotateX(PI / 2), m.zinc, 32, -48, 0);
  // the eye at the end of the rope, around the pin
  add(winch, new THREE.TorusGeometry(12, 4.9, 8, 24).rotateX(PI / 2), rope, ...PIN);
  // a red strap to pull the hook by: a loop of webbing around the low corner of the hook, as [height, depth]
  const [cx, cy] = [34, -126].map((v, i, a) =>
    i ? a[0] * Math.sin(TURN) + v * Math.cos(TURN) : v * Math.cos(TURN) - a[1] * Math.sin(TURN),
  );
  const loop = new THREE.CatmullRomCurve3(
    [
      [-62, -4],
      [-46, -16],
      [-10, -18],
      [20, -15],
      [25, 0],
      [20, 15],
      [-10, 18],
      [-46, 17],
      [-70, 9],
      [-120, 8],
      [-208, 6],
      [-214, 0],
      [-208, -4],
      [-120, -3],
    ].map(([y, z]) => new THREE.Vector3(0, y, z)),
    true,
  ).getPoints(56);
  const band = new THREE.PlaneGeometry(1, 1, 1, 56);
  loop.forEach((p, i) => {
    for (const e of [0, 1]) band.attributes.position.setXYZ(i * 2 + e, e ? 13 : -13, p.y, p.z);
  });
  band.computeVertexNormals();
  const webbing = mat(0xc4201f, 0, 0.85);
  webbing.side = THREE.DoubleSide;
  const [sx, sy, sz] = [PIN[0] + cx, PIN[1] + cy, PIN[2]];
  add(hook, band, webbing, sx, sy, sz).userData.piece = 'strap';
  label(hook, 'winch-hook', 'BADLAND', 15, white, sx, sy - 138, sz + 9.5).rotation.z = PI / 2;
  for (const [x, material] of [
    [-40, red],
    [-20, m.black],
  ])
    pipe(
      winch,
      material,
      [
        [x, base + 214, z0 - 72],
        [x + 60, base + 236, z0 - 120],
        [x + 280, base + 230, z0 - 200],
        [x + 420, base + 160, z0 - 330],
      ],
      6,
      40,
    );

  const mount = part('winch-mount', 0, -120, 260),
    feet = part('winch-bolts', 0, -210, 260);
  const deck = round(650, 178, 12);
  for (const x of [-127, 127]) for (const z of [-57, 57]) hole(deck, x, z, 5.5);
  add(mount, flat(extrude(deck, 9.5, 1)), powder, 0, base - 6, z0);
  const front = round(650, 96, 12);
  front.holes.push(round(176, 36, 12, new THREE.Path(), 0, 6));
  add(mount, extrude(front, 9.5, 1), powder, 0, base + 38, z0 + 96);
  for (const side of [1, -1]) {
    const wing = round(300, 120, 14);
    for (const [z, y] of [
      [-120, 30],
      [-120, -30],
      [-80, 30],
      [-80, -30],
    ])
      hole(wing, -z, y, 6.5);
    add(mount, extrude(wing, 9.5, 1).rotateY(PI / 2), powder, side * 330, base + 40, z0 - 48);
    for (const [z, y] of [
      [-168, 70],
      [-168, 10],
      [-128, 70],
      [-128, 10],
    ])
      add(mount, across(extrude(hex(17), 10, 1)), m.zinc, side * 340, base + y, z0 + z);
  }
  for (const x of [-127, 127])
    for (const z of [-57, 57]) {
      add(feet, flat(extrude(hex(16), 8, 1)), m.zinc, x, base - 15, z0 + z);
      add(feet, new THREE.CylinderGeometry(5, 5, 30, 20), m.zinc, x, base + 4, z0 + z);
    }
}
