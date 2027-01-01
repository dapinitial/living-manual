// intake.js: the intake manifold, its throttle and the vacuum parts that move its flaps. Millimeters, on the engine's own line:
// x = 0 is the middle, y is up from the crankshaft, z runs from the gearbox (0) to the timing belt (420).
// The layout follows the owner's photos of the manifold on and off the truck. Nothing has been measured, so every size is an estimate.
const PI = Math.PI;
const BACK = 12,
  FACE = 396, // the front wall, where the vacuum parts bolt on
  DRUM = { y: 262, r: 106 };
// the two flap shafts, where the ball on each lever sits, and the vacuum unit that pulls it
const FLAPS = [
  { shaft: [45, 335], ball: [12, 290], pod: [86, 252], turn: -0.6 },
  { shaft: [-56, 230], ball: [-12, 264], pod: [-82, 346], turn: 0.6 },
];

export function buildIntake(THREE, k, { inLine, banks, rod, along, wheel, CYL, MID }) {
  const { add, S, extrude, round, hole, spin, pipe, hex, mat, m } = k;
  const casting = mat(0x85898b, 0.5, 0.55),
    metal = mat(0x7d8182, 0.5, 0.6),
    machined = mat(0xc9cdd0, 0.85, 0.3),
    black = mat(0x202224, 0.1, 0.5),
    gasket = mat(0x4a3a34, 0, 0.8),
    seal = mat(0x7a3a2a, 0, 0.7),
    white = mat(0xe4e2d8, 0, 0.5),
    tan = mat(0xc2ab82, 0.1, 0.5);
  casting.userData.finish = true; // a build can paint the casting
  const vec = (p) => new THREE.Vector3(...p);

  // the outline around a few circles, like a band pulled tight over them: [x, y, radius]
  const band = (circles) => {
    const points = circles
      .flatMap(([x, y, r]) =>
        Array.from({ length: 28 }, (_, i) => [x + Math.cos((i * PI) / 14) * r, y + Math.sin((i * PI) / 14) * r]),
      )
      .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const side = (list) => {
      const out = [];
      for (const p of list) {
        while (out.length > 1) {
          const [a, b] = out.slice(-2);
          if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
          out.pop();
        }
        out.push(p);
      }
      return out.slice(0, -1);
    };
    return new THREE.Shape([...side(points), ...side(points.toReversed())].map((p) => new THREE.Vector2(...p)));
  };

  // The casting. Eight runners cross over the top, four from each side, and each one dives into the drum past the middle.
  // It is two halves, sealed together: the top lifts off like a lid, and the flap shafts lie in the bottom half.
  const lid = inLine('intake-manifold', 0, 330, 0),
    body = inLine('manifold-lower', 0, 0, 0);
  const arch = (t, out = 0) => {
    const a = (t * PI) / 2,
      s = Math.sin(a),
      c = Math.cos(a);
    return [Math.sign(s) * Math.abs(s) ** 0.72 * 166 + s * out, 284 + 158 * c ** 0.8 + c * out];
  };
  const runner = (z, t) => {
    let high = 0;
    for (const side of [1, -1])
      for (const at of CYL) {
        const u = t * side, // 1 at this runner's own port, -1 across the engine
          from = at + (side < 0 ? 18 : 0),
          center = from - side * 21 * (1 - Math.max(0, u)) + (side > 0 ? 9 : -9) * (1 - Math.max(0, u)),
          here = Math.min(1, Math.max(0, (u + 0.85) / 0.5)),
          off = (z - center) / (24 + 8 * Math.max(0, u));
        if (Math.abs(off) < 1) high = Math.max(high, Math.sqrt(1 - off * off) * here);
      }
    return high * 25;
  };
  const skin = (rows) => {
    const wide = rows[0].length,
      index = [];
    for (let i = 0; i + 1 < rows.length; i++)
      for (let j = 0; j + 1 < wide; j++) {
        const a = i * wide + j;
        index.push(a, a + 1, a + wide, a + wide, a + 1, a + wide + 1);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(rows.flat(2), 3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    return geo;
  };
  const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
  add(lid, skin(range(BACK, FACE, 88).map((z) => range(-1, 1, 44).map((t) => [...arch(t, runner(z, t)), z]))), casting);
  add(
    body,
    skin(
      [BACK, FACE].map((z) =>
        range(-0.08, PI + 0.08, 30).map((a) => [Math.cos(a) * DRUM.r, DRUM.y - Math.sin(a) * DRUM.r, z]),
      ),
    ),
    casting,
  );
  const wall = () => {
    const s = S();
    range(-1, 1, 30).forEach((t, i) => {
      s[i ? 'lineTo' : 'moveTo'](...arch(t));
    });
    range(0, PI, 24).forEach((a) => {
      s.lineTo(Math.cos(a) * DRUM.r, DRUM.y - Math.sin(a) * DRUM.r);
    });
    s.closePath();
    return s;
  };
  const back = wall();
  hole(back, 0, DRUM.y, 45);
  add(body, extrude(back, 10, 1), casting, 0, 0, BACK + 4);
  add(body, extrude(wall(), 10, 1), casting, 0, 0, FACE - 4);
  // the sealant between the halves runs around the seam
  const bead = inLine('manifold-sealant', 0, 180, 0),
    seam = mat(0x9aa0a3, 0, 0.7);
  for (const z of [BACK, FACE])
    pipe(
      bead,
      seam,
      range(-1, 1, 20).map((t) => [...arch(t, -1), z]),
      2.2,
      60,
    );
  for (const t of [-1, 1])
    pipe(
      bead,
      seam,
      range(BACK, FACE, 4).map((z) => [...arch(t, -1), z]),
      2.2,
      20,
    );
  // ribs and bosses on the front wall
  for (const [x, y, w, h] of [
    [-14, 268, 5, 200],
    [20, 262, 5, 190],
    [0, 300, 150, 5],
    [-10, 246, 180, 5],
  ])
    add(body, new THREE.BoxGeometry(w, h, 9), casting, x, y, FACE + 4);
  for (const [x, y, r] of [
    [62, 300, 8],
    [-34, 300, 8],
    [100, 286, 9],
    [-96, 292, 9],
    [40, 216, 8],
    [-20, 196, 8],
    [-40, 362, 11],
  ])
    add(body, along(r, 18), casting, x, y, FACE + 9);
  add(body, along(5, 34), metal, 2, 372, FACE + 14);
  // where the throttle bolts on, and the vacuum fittings above it
  // four bolts, and a small air passage in a lobe at the bottom, as the parts catalog draws them
  const ears = [0.25, 0.75, 1.25, 1.75].map((a) => [Math.cos(a * PI) * 64, DRUM.y + Math.sin(a * PI) * 64, 9]),
    lobe = [18, DRUM.y - 70, 13];
  const ring = band([[0, DRUM.y, 58], ...ears, lobe]);
  hole(ring, 0, DRUM.y, 45);
  for (const [x, y] of ears) hole(ring, x, y, 3.6);
  add(body, extrude(ring, 14, 1), machined, 0, 0, 3);
  for (const [x, r, long] of [
    [-16, 7, 46],
    [16, 4, 38],
  ])
    add(lid, rod(r, long), tan, x, 392 + long / 2, 34);
  // both flanges that sit on the cylinder heads, with a tall post over each bolt
  const sides = (g, draw) => {
    for (const side of [1, -1]) {
      const w = new THREE.Group(),
        b = new THREE.Group();
      w.userData = b.userData = g.userData;
      w.scale.x = side;
      w.position.z = side < 0 ? 18 : 0;
      b.rotation.z = -PI / 4;
      w.add(b);
      g.add(w);
      draw(b);
    }
  };
  const flange = (wide, thick, bevel) => {
    const s = round(wide, 366, 14);
    for (const z of CYL) {
      const port = new THREE.Path();
      port.absellipse(0, MID - z, 15, 25, 0, PI * 2, true);
      s.holes.push(port);
    }
    for (const [z, y] of BOLTS) hole(s, y - 292, MID - z, 3.6);
    return extrude(s, thick, bevel, 10)
      .rotateX(PI / 2)
      .rotateZ(PI / 2);
  };
  // seven on each side: four along the bottom edge and three along the top
  const SEAT = -99; // where the bolt heads sit
  const BOLTS = [22, 110, 290, 378].map((z) => [z, 256]).concat([110, 200, 290].map((z) => [z, 330]));
  sides(body, (b) => {
    add(b, flange(94, 11, 1.5), casting, -83, 292, MID);
    // each bolt sits down inside a hollow post, and the two at the ends sit on low ones
    for (const [z, y] of BOLTS) {
      const top = z < 50 || z > 350 ? 16 : 32;
      const post = new THREE.LatheGeometry(
        [
          [3.5, 16],
          [8, 16],
          [8, top + 0.1],
          [11, top],
          [11, 0],
        ].map(([r, h]) => new THREE.Vector2(r, h)),
        14,
      );
      add(b, post.rotateZ(PI / 2), casting, SEAT + 16, y, z);
    }
  });

  banks('manifold-gaskets', 150, (b) => add(b, flange(90, 1.8, 0.3), gasket, -76.4, 292, MID));
  banks('manifold-bolts', 170, (b) => {
    b.parent.parent.parent.userData.pieces = BOLTS.length * 2;
    for (const [z, y] of BOLTS) {
      add(b, rod(3, 35).rotateZ(PI / 2), m.zinc, SEAT + 17.5, y, z).userData.piece = 'manifold bolt';
      add(b, rod(6, 6).rotateZ(PI / 2), m.zinc, SEAT - 3, y, z);
      add(b, rod(2.5, 6.6).rotateZ(PI / 2), m.black, SEAT - 3, y, z);
    }
  });

  // the throttle, behind the manifold
  const paper = band([[0, DRUM.y, 58], ...ears, lobe]);
  hole(paper, 0, DRUM.y, 46);
  for (const [x, y] of ears) hole(paper, x, y, 4);
  hole(paper, lobe[0], lobe[1], 7);
  add(inLine('throttle-gasket', 0, 200, -120), extrude(paper, 1.6, 0.3), gasket, 0, 0, -5);
  const throttle = inLine('throttle', 0, 220, -240);
  const mouth = band([[0, DRUM.y, 54], ...ears, lobe]);
  hole(mouth, 0, DRUM.y, 44);
  add(throttle, extrude(mouth, 10, 1.5), machined, 0, 0, -12);
  add(
    throttle,
    spin(
      [
        [44, -16],
        [54, -16],
        [54, -58],
        [50, -72],
        [44, -72],
        [44, -16],
      ],
      48,
    ),
    machined,
    0,
    DRUM.y,
    0,
  );
  add(throttle, extrude(round(40, 104, 14), 46, 5), black, 74, DRUM.y + 4, -42);
  add(throttle, extrude(round(26, 30, 6), 30, 3), black, 84, DRUM.y - 30, -72);
  add(throttle, wheel(43, 2.5), tan, 0, DRUM.y, -40).rotation.x = 0.35;
  add(throttle, rod(4, 96).rotateZ(PI / 2), m.steel, 0, DRUM.y, -40);
  for (const [x, y] of ears) {
    add(throttle, along(3, 50), m.zinc, x, y, -13).userData.piece = 'throttle bolt';
    add(throttle, along(6.5, 21), machined, x, y, -27);
    add(throttle, along(5, 6), m.zinc, x, y, -41);
    add(throttle, along(2.5, 6.6), m.black, x, y, -41);
  }

  // The purge valve sends fuel vapor into the manifold. The catalog shows its bracket and hoses; where it sits is an estimate.
  const purge = inLine('purge-valve', 0, 260, -200),
    PV = [78, 396, -26];
  add(purge, rod(15, 44).rotateZ(PI / 2), black, ...PV).userData.piece = 'purge valve';
  add(purge, rod(18, 14).rotateZ(PI / 2), m.rubber, PV[0] + 4, PV[1], PV[2]);
  add(purge, extrude(round(20, 16, 3), 20, 2), black, PV[0] - 6, PV[1] + 20, PV[2]);
  for (const s of [1, -1]) {
    add(purge, rod(5, 16).rotateZ(PI / 2), black, PV[0] + s * 29, PV[1], PV[2]);
    add(purge, rod(8.6, 7).rotateZ(PI / 2), m.zinc, PV[0] + s * 34, PV[1], PV[2]);
  }
  add(purge, new THREE.BoxGeometry(44, 30, 2.5), m.zinc, PV[0] + 4, PV[1] + 8, PV[2] + 20);
  add(purge, new THREE.BoxGeometry(18, 2.5, 20), m.zinc, PV[0] + 4, PV[1] - 8, PV[2] + 12);
  add(purge, along(5, 7), m.zinc, PV[0] + 18, PV[1] + 14, PV[2] + 16);
  pipe(
    purge,
    m.hose,
    [
      [16, 424, 34],
      [16, 440, 26],
      [17, 436, -2],
      [22, 406, -24],
      [PV[0] - 30, PV[1], PV[2]],
    ],
    7.5,
    22,
    9,
  );
  pipe(
    purge,
    m.hose,
    [
      [PV[0] + 30, PV[1], PV[2]],
      [150, 394, -32],
      [186, 372, -48],
      [204, 336, -58],
    ],
    7.5,
    18,
    9,
  );
  add(purge, rod(10, 26), black, 205, 324, -60);
  add(purge, rod(8.5, 16), m.rubber, -16, 436, 34); // a cap over the fitting that is not used

  // two shafts, with a flap for each of the eight runners
  const shafts = inLine('flap-shafts', 0, 160, 0);
  for (const {
    shaft: [x, y],
    turn,
  } of FLAPS) {
    add(shafts, along(7, 400), black, x, y, 214);
    add(shafts, along(9, 14), black, x, y, 410);
    for (let i = 0; i < 8; i++) {
      const flap = add(shafts, extrude(round(40, 36, 4), 4, 0.8, 6), black, x, y, 42 + i * 44);
      flap.rotation.set(PI / 2, turn, 0);
    }
  }
  const seals = inLine('flap-seals', 0, 90, 60);
  for (const {
    shaft: [x, y],
  } of FLAPS) {
    add(seals, new THREE.TorusGeometry(19, 1.8, 8, 40), m.rubber, x, y, 402);
    const lip = wheel(14, 6, 9.5);
    add(seals, lip, seal, x, y, 408);
  }

  // the flange that holds each shaft: a diamond with two bolts, a cup for the return spring and two posts that stop it
  const flanges = (id, material) => {
    const t = inLine(id, 0, 60, 110);
    for (const {
      shaft: [x, y],
      turn,
    } of FLAPS) {
      const g = new THREE.Group();
      g.userData = t.userData;
      g.position.set(x, y, FACE + 10);
      g.rotation.z = -turn;
      t.add(g);
      const plate = band([
        [0, 0, 23],
        [34, 0, 8],
        [-34, 0, 8],
      ]);
      hole(plate, 0, 0, 10);
      for (const s of [1, -1]) hole(plate, s * 34, 0, 3.6);
      add(g, extrude(plate, 6, 0.8), material);
      const cup = S();
      cup.absarc(0, 0, 22, 0.35, PI * 2 - 0.35, false);
      cup.absarc(0, 0, 18.5, PI * 2 - 0.35, 0.35, true);
      cup.closePath();
      add(g, extrude(cup, 13, 0.4), material, 0, 0, 8);
      add(g, wheel(12.5, 15, 9.6), material, 0, 0, 8);
      add(
        g,
        spin(
          [
            [10, -13],
            [17, -13],
            [17, -9],
            [15.5, -9],
            [15.5, -6],
            [19, -6],
            [19, -2],
            [10, -2],
            [10, -13],
          ],
          40,
        ),
        material,
      );
      for (const s of [1, -1]) {
        const stop = S();
        stop.moveTo(-5, -5);
        stop.lineTo(7, -5);
        stop.lineTo(-5, 8);
        stop.closePath();
        add(g, extrude(stop, 15, 0.5), material, s * 24, s * 11, 9).rotation.z = s > 0 ? 0 : PI;
        add(g, along(6, 7), m.zinc, s * 34, 0, 6);
        add(g, along(2.6, 7.4), m.black, s * 34, 0, 6);
      }
    }
  };
  flanges('flap-flanges', metal);
  flanges('flap-flanges-cnc', machined);

  // a lever on the end of each shaft, turned by the vacuum unit across from it
  const levers = inLine('flap-levers', 0, 40, 170);
  for (const {
    shaft: [x, y],
    ball: [u, v],
  } of FLAPS) {
    const lever = band([
      [x, y, 17],
      [u, v, 8],
    ]);
    add(levers, extrude(lever, 9, 1.5), black, 0, 0, FACE + 30);
    add(levers, along(8, 5), machined, x, y, FACE + 36);
    add(levers, along(3, 5.6), m.black, x, y, FACE + 36);
    for (let i = 0; i < 3; i++) add(levers, new THREE.TorusGeometry(15, 1.3, 6, 32), m.steel, x, y, FACE + 14 + i * 4);
    add(levers, along(3, 12), m.steel, u, v, FACE + 38);
    add(levers, new THREE.SphereGeometry(5.5, 18, 12), m.steel, u, v, FACE + 45);
  }

  // Vacuum units. Each one points at the ball it pulls.
  const PULL = FACE + 45,
    pods = inLine('vacuum-pods', 0, 40, 260);
  const aims = FLAPS.map(({ ball, pod }) => {
    const from = vec([...pod, PULL + 8]),
      to = vec([...ball, PULL]);
    return { from, to, way: to.clone().sub(from).normalize() };
  });
  for (const { from, way } of aims) {
    const g = new THREE.Group();
    g.userData = pods.userData;
    g.position.copy(from);
    g.quaternion.setFromUnitVectors(vec([0, 0, 1]), way);
    pods.add(g);
    add(
      g,
      spin(
        [
          [0, -24],
          [13, -24],
          [31, -15],
          [36, -5],
          [39, -3],
          [39, 3],
          [36, 5],
          [31, 14],
          [15, 22],
          [8, 25],
          [0, 25],
        ],
        44,
      ),
      black,
    );
    add(g, along(4, 18), black, 0, 0, -32);
    add(g, along(3.4, 18), m.zinc, 18, 0, -28);
    add(g, extrude(hex(10), 6, 0.6), m.zinc, 18, 0, -25);
    add(g, extrude(round(26, 40, 5), 3, 0.5), m.zinc, 0, -24, 16);
  }
  const arms = (id, material, r, ball) => {
    const t = inLine(id, 0, 60, 215);
    for (const { from, to, way } of aims) {
      const start = from.clone().addScaledVector(way, 24);
      pipe(t, material, [start.toArray(), start.clone().lerp(to, 0.5).toArray(), to.toArray()], r, 4);
      add(t, new THREE.SphereGeometry(ball, 20, 14), material, ...to.toArray());
      if (ball > 8) add(t, new THREE.SphereGeometry(ball - 1.5, 20, 14), material, ...start.toArray());
    }
  };
  arms('pod-arms', black, 3.4, 8);
  arms('pod-arms-alu', machined, 4.6, 9);

  // two electric valves decide which vacuum unit gets vacuum
  const valves = inLine('vacuum-solenoids', 0, 0, 330),
    VALVES = [
      [128, 312, FACE + 42],
      [-14, 212, FACE + 46],
    ];
  for (const [i, [x, y, z]] of VALVES.entries()) {
    const g = new THREE.Group();
    g.userData = valves.userData;
    g.position.set(x, y, z);
    g.rotation.z = i ? 0 : -0.5;
    valves.add(g);
    add(g, extrude(round(46, 30, 5), 32, 2), black);
    for (let j = 0; j < 4; j++) add(g, extrude(round(3, 32, 1), 34, 0.4, 4), black, -14 + j * 8);
    add(g, extrude(round(24, 22, 4), 22, 2), black, 32, 2, 0);
    for (const dy of [-7, 7]) add(g, rod(3.4, 16).rotateZ(PI / 2), black, -29, dy, 4);
  }
  const check = inLine('check-valve', 0, 20, 330),
    CHECK = [24, 244, FACE + 84];
  add(check, rod(12, 9), black, CHECK[0], CHECK[1] + 5, CHECK[2]);
  add(check, rod(12, 9), white, CHECK[0], CHECK[1] - 5, CHECK[2]);
  for (const s of [1, -1]) add(check, rod(4, 12), s > 0 ? black : white, CHECK[0], CHECK[1] + s * 15, CHECK[2]);

  // rubber lines, with a right-angle rubber elbow at both ends of the line to each vacuum unit
  const lines = inLine('vacuum-lines', 0, 0, 420),
    elbows = inLine('vacuum-elbows', 0, 0, 500);
  let pieces = 0;
  const elbow = (at, out, toward) => {
    const corner = at.clone().addScaledVector(out, 12),
      end = corner.clone().addScaledVector(toward, 15);
    const curve = new THREE.CatmullRomCurve3([at, at.clone().lerp(corner, 0.62), corner.clone().lerp(end, 0.36), end]);
    add(elbows, new THREE.TubeGeometry(curve, 14, 6.6, 14), m.rubber);
    for (const [p, dir] of [
      [at, out],
      [end, toward],
    ]) {
      const lip = add(elbows, new THREE.TorusGeometry(6, 1.4, 8, 24), m.rubber, ...p.toArray());
      lip.quaternion.setFromUnitVectors(vec([0, 0, 1]), dir);
    }
    pieces++;
    return end;
  };
  const line = (points) => pipe(lines, m.hose, points, 4.6, 34);
  const joint = (p) => add(lines, rod(5.2, 12), tan, ...p);
  const nipple = ([x, y, z], turn, dy) => {
    const p = vec([-37, dy, 4]).applyAxisAngle(vec([0, 0, 1]), turn);
    return vec([x, y, z]).add(p);
  };
  const link = (aim, valve, turn, dy, down, middle) => {
    const tail = aim.from.clone().addScaledVector(aim.way, -40),
      a = elbow(tail, aim.way.clone().negate(), vec(down));
    const mouthAt = nipple(valve, turn, dy),
      b = elbow(mouthAt, vec([-1, 0, 0]).applyAxisAngle(vec([0, 0, 1]), turn), vec([0, down[1] < 0 ? 1 : -1, 0]));
    line([a.toArray(), ...middle, b.toArray()]);
    joint(middle[0]);
  };
  link(
    aims[1],
    VALVES[1],
    0,
    -7,
    [0, -1, 0],
    [
      [-134, 316, FACE + 62],
      [-104, 250, FACE + 62],
      [-72, 214, FACE + 54],
    ],
  );
  link(
    aims[0],
    VALVES[0],
    -0.5,
    -7,
    [0, 1, 0],
    [
      [132, 258, FACE + 60],
      [112, 282, FACE + 62],
    ],
  );
  line([
    [2, 372, FACE + 28],
    [4, 366, FACE + 60],
    [22, 320, FACE + 88],
    [CHECK[0], CHECK[1] + 20, CHECK[2]],
  ]);
  line([
    [CHECK[0], CHECK[1] - 20, CHECK[2]],
    [16, 206, FACE + 82],
    [-30, 192, FACE + 72],
    nipple(VALVES[1], 0, 7).toArray(),
  ]);
  line([
    [16, 208, FACE + 82],
    [58, 216, FACE + 92],
    [66, 290, FACE + 84],
    [74, 344, FACE + 66],
    nipple(VALVES[0], -0.5, 7).toArray(),
  ]);
  joint([64, 262, FACE + 90]);
  elbows.parent.userData.pieces = pieces;
}
