// shifter.js: the motor that shifts the transfer case, and what it bolts to. Millimeters, same axes as driveline.js.
// Drawn from photos of the motor, loose and on the truck, and checked against the layout in the VW workshop manual: it lies across the truck and points to the passenger side, in front of the round ribbed cover.
// Its size and its exact place on the case are estimates until one is measured. Each part is built along its own z, then turned to point sideways.
export function buildShifter(THREE, k, tc) {
  const { part, add, S, extrude, round, hole, hex, spin, pipe, mat, m } = k,
    PI = Math.PI,
    X = -98,
    Y = -4,
    Z = 716;
  const orange = mat(0xd9692a, 0, 0.6),
    red = mat(0xa8322a, 0, 0.6),
    black = mat(0x1d1f21, 0, 0.6),
    EARS = [
      [-49, 23],
      [53, -9],
      [0, -54],
    ];
  const turned = (g) => {
    const t = new THREE.Group();
    t.userData = { id: g.userData.id };
    t.position.set(X, Y, Z);
    t.rotation.y = PI / 2;
    g.add(t);
    return t;
  };
  const put = (g, geo, mt, x, y, z) => add(g, geo, mt, x, y, z);
  // an arm from the middle out to a bolt hole
  const arm = (x, y, r, wide, bore) => {
    const s = S(),
      a = Math.atan2(y, x);
    s.absarc(x, y, r, a - PI / 2, a + PI / 2);
    s.lineTo(Math.cos(a + PI / 2) * wide, Math.sin(a + PI / 2) * wide);
    s.lineTo(Math.cos(a - PI / 2) * wide, Math.sin(a - PI / 2) * wide);
    s.closePath();
    if (bore) hole(s, x, y, bore);
    return s;
  };
  const circle = (r, bore) => {
    const s = S();
    s.absarc(0, 0, r, 0, PI * 2);
    if (bore) hole(s, 0, 0, bore);
    return s;
  };

  // the pad on the transfer case
  const pad = turned(tc);
  put(pad, extrude(circle(50, 17), 26, 2), m.cast, 0, 0, 16);
  put(pad, extrude(circle(46), 60, 2), m.cast, 0, 0, 54);
  for (const [x, y] of EARS) put(pad, extrude(arm(x, y, 13, 26, 4), 24, 2), m.cast, 0, 0, 16);

  // splines all the way around, with one wide one, so it fits only one way
  const spline = (hi, lo) => {
    const s = S(),
      N = 12;
    for (let i = 0; i <= N * 12; i++) {
      const n = Math.floor(i / 12) % N,
        f = i % 12,
        a = PI / 2 - PI / 3 + ((i - 3) / (N * 12)) * PI * 2,
        up = f < 6 || n === 0;
      s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * (up ? hi : lo), Math.sin(a) * (up ? hi : lo));
    }
    return s;
  };
  const shaft = turned(part('shift-shaft', 0, 0, 0));
  put(shaft, extrude(spline(11.2, 9), 26, 0.6), m.steel, 0, 0, -10);
  put(shaft, extrude(circle(8), 34, 1), m.steel, 0, 0, 14);
  for (const [x, y] of EARS.slice(1))
    put(pad, new THREE.CylinderGeometry(6, 6, 10, 24, 1, true).rotateX(PI / 2), m.zinc, x, y, 1); // dowel sleeves
  const seal = turned(part('motor-seal', -45, 0, 0));
  put(seal, new THREE.TorusGeometry(33, 1.8, 14, 72), black, 0, 0, 2);

  // the motor: black cover, cast gear housing with four ears, round motor held by a strap, two connectors on a bracket
  const g = turned(part('shift-motor', -150, 0, 0));
  put(g, extrude(circle(42, 17), 3, 0.4), black, 0, 0, 0.5);
  for (const [x, y] of EARS) put(g, extrude(arm(x, y, 11, 22, 5), 3, 0.4), black, 0, 0, 0.5);
  const core = circle(17);
  core.holes.push(new THREE.Path(spline(11.8, 9.6).getPoints()));
  put(g, extrude(core, 12, 0.6), m.steel, 0, 0, -5);
  for (const [x, y] of EARS) put(g, extrude(arm(x, y, 11.5, 22, 4.6), 13, 1.4), m.cast, 0, 0, -8);
  put(g, extrude(circle(43, 16.5), 13, 1.4), m.cast, 0, 0, -8);
  const barrel = new THREE.LatheGeometry(
    [
      [0, -14],
      [41, -14],
      [38, -30],
      [36, -72],
      [34, -76],
      [0, -76],
    ].map(([r, z]) => new THREE.Vector2(r, z)),
    64,
  ).rotateX(PI / 2);
  put(g, barrel, m.cast, 0, 0, 0);
  put(g, extrude(round(46, 44, 9), 66, 3), m.cast, 0, 34, -39); // the pocket for the position sensor
  for (let i = 0; i < 5; i++) {
    const a = -2.6 + i * 0.5,
      rib = put(g, new THREE.BoxGeometry(3, 8, 54), m.cast, Math.cos(a) * 38, Math.sin(a) * 38, -42);
    rib.rotation.z = a - PI / 2;
  }
  put(g, extrude(round(80, 72, 16), 4, 0.8), m.zinc, 2, 2, -78);
  for (const [x, y] of [
    [-30, 26],
    [34, 28],
    [30, -26],
    [-28, -26],
  ]) {
    const s = put(g, extrude(circle(3.6), 4, 0.8), m.zinc, x, y, -82);
    s.userData.part = 'shift-motor';
  }
  put(
    g,
    spin([
      [0, -80],
      [31, -80],
      [31, -152],
      [29, -157],
      [24, -159],
      [11, -159],
      [11, -160],
      [10, -168],
      [0, -168],
    ]),
    m.zinc,
    0,
    0,
    0,
  );
  // the bracket and the two connectors
  put(g, new THREE.BoxGeometry(3, 34, 46), m.zinc, 12, 55, -66);
  put(g, new THREE.BoxGeometry(44, 3, 46), m.zinc, 32, 71, -66);
  for (const [x, w] of [
    [26, 24],
    [51, 20],
  ]) {
    put(g, extrude(round(w, 24, 5), 40, 1.4), black, x, 56, -72);
    const mouth = round(w + 4, 28, 7);
    mouth.holes.push(round(w - 3, 21, 4, new THREE.Path()));
    put(g, extrude(mouth, 20, 0.8), black, x, 56, -98);
  }
  const wire = (mt, dx, r = 1.7) =>
    pipe(
      g,
      mt,
      [
        [20 + dx, 36, -26],
        [24 + dx, 54, -28],
        [28 + dx, 58, -40],
        [30 + dx, 57, -54],
      ],
      r,
      30,
    );
  wire(orange, 0);
  wire(red, 4);
  wire(black, -5, 2.6);

  // what holds it
  // two bolts can be seen from below and behind; the third is on the far side
  const bolts = turned(part('motor-bolts', -190, 0, 0)),
    hidden = turned(part('motor-bolts-hidden', -120, 0, 0));
  EARS.forEach(([x, y], i) => {
    const b = i ? bolts : hidden;
    put(b, extrude(circle(6.6), 2.4, 0.4), m.zinc, x, y, -16);
    put(b, extrude(hex(10), 6, 0.9), m.zinc, x, y, -20);
    put(b, new THREE.CylinderGeometry(3, 3, 34, 20).rotateX(PI / 2), m.zinc, x, y, 2);
  });
  // the strap around the motor: two feet, two bolts into the case
  const holder = turned(part('motor-holder', -90, -70, 30));
  put(
    holder,
    spin([
      [31.2, -90],
      [34, -90],
      [36, -94],
      [34, -98],
      [33, -101],
      [34, -104],
      [36, -108],
      [34, -112],
      [31.2, -112],
    ]),
    m.zinc,
    0,
    0,
    0,
  );
  for (const [x, y] of [
    [-38, -40],
    [-30, 47],
  ]) {
    put(holder, extrude(arm(x, y, 11, 9, 4.4), 3.5, 0.6), m.zinc, 0, 0, -88);
    put(holder, extrude(circle(5.4), 2, 0.4), m.zinc, x, y, -90.8);
    put(holder, extrude(hex(8), 5, 0.8), m.zinc, x, y, -94.5);
    put(pad, new THREE.CylinderGeometry(9, 12, 84, 28).rotateX(PI / 2), m.cast, x - 1, y, -44);
    put(pad, extrude(round(26, 12, 4), 80, 1), m.cast, x - 14, y, -42);
  }
  const plugs = turned(part('motor-plugs', -110, 30, -30));
  for (const [x, w] of [
    [26, 20],
    [51, 16],
  ]) {
    put(plugs, extrude(round(w, 20, 4), 34, 1.4), black, x, 56, -112);
    put(plugs, extrude(round(w - 5, 14, 5), 10, 1), black, x, 56, -133);
    put(plugs, extrude(round(9, 4, 1.5), 22, 0.6), black, x, 68, -114);
    pipe(
      plugs,
      black,
      [
        [x, 56, -134],
        [x + 2, 62, -165],
        [x + 14, 92, -178],
        [x + 20, 130, -150],
      ],
      w / 4,
      40,
    );
  }
  // the third connector, low on the case, and its hose
  put(pad, new THREE.CylinderGeometry(13, 16, 62, 28).rotateZ(PI / 2), m.cast, -44, -118, -8);
  put(plugs, new THREE.CylinderGeometry(11, 11, 34, 28).rotateZ(PI / 2), black, 2, -118, -8);
  put(plugs, extrude(hex(26), 8, 1).rotateY(PI / 2), black, -12, -118, -8);
  put(plugs, new THREE.CylinderGeometry(8, 9, 24, 24), black, 14, -104, -8);
  pipe(
    plugs,
    black,
    [
      [14, -94, -8],
      [16, -78, -22],
      [30, -62, -40],
      [44, -40, -58],
      [44, 0, -80],
      [40, 34, -96],
    ],
    6,
    60,
  );
}
