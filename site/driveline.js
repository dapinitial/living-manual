// driveline.js: the Touareg's driveshaft, its center bearing and what holds it. Millimetres; +z is the front, -x is the truck's right, y is up.
// The shaft's centre line is y = 0 and the bearing sits at z = 0. Drawn from the carrier maker's pictures and video.
// Nothing here has been measured on a truck: every size is an estimate until one is.
import { buildBody, LETTERS } from './body.js';
import { buildCabin } from './cabin.js';
import { buildCameras } from './cameras.js';
import { buildCamp } from './camp.js';
import { buildCorners } from './corners.js';
import { buildEngine } from './engine.js';
import { buildMats } from './mats.js';
import { buildPower } from './power.js';
import { buildRear } from './rear.js';
import { buildRecovery } from './recovery.js';
import { buildShifter } from './shifter.js';
import { buildSpare } from './spare.js';
import { buildSubframe } from './subframe.js';
import { buildUnderbody } from './underbody.js';
import { buildWinch } from './winch.js';

export function buildDriveline(THREE) {
  const root = new THREE.Group(),
    parts = new Map(),
    PI = Math.PI;
  const mat = (color, metalness, roughness) =>
    new THREE.MeshStandardMaterial({ color, metalness, roughness, side: THREE.DoubleSide });
  const paint = mat(0x24272a, 0.35, 0.5),
    black = mat(0x26282a, 0.25, 0.42),
    bush = mat(0x3a3d40, 0, 0.72),
    rubber = mat(0x2b2b2c, 0, 0.9),
    rust = mat(0x7d5a43, 0.45, 0.72),
    zinc = mat(0xc4c7c9, 0.9, 0.3),
    gold = mat(0xb89a55, 0.85, 0.35),
    cast = mat(0x9ea2a3, 0.6, 0.6),
    steel = mat(0x8d9092, 0.8, 0.45),
    hot = mat(0x86705f, 0.7, 0.5),
    body = mat(0x6f7f8c, 0.2, 0.7),
    plastic = mat(0x2c3034, 0, 0.75),
    hose = mat(0x1e2022, 0, 0.8);
  const part = (id, x, y, z) => {
    const g = new THREE.Group();
    g.userData = { id, off: new THREE.Vector3(x, y, z) };
    root.add(g);
    parts.set(id, g);
    return g;
  };
  const add = (g, geo, m, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.userData.part = g.userData.id;
    g.add(o);
    return o;
  };
  const S = () => new THREE.Shape(),
    extrude = (s, depth, bevel = 1, seg = 12) => {
      const g = new THREE.ExtrudeGeometry(s, {
        depth: depth - bevel * 2,
        bevelEnabled: bevel > 0,
        bevelSize: bevel,
        bevelThickness: bevel,
        bevelOffset: -bevel,
        bevelSegments: bevel > 2 ? 3 : bevel > 1 ? 2 : 1, // a small edge needs few facets
        curveSegments: seg,
      });
      g.translate(0, 0, -depth / 2 + bevel);
      return g;
    };
  const hole = (s, x, y, r) => {
    const p = new THREE.Path();
    p.absarc(x, y, r, 0, PI * 2, true);
    s.holes.push(p);
  };
  const round = (w, h, r, at = S(), x = 0, y = 0) => {
    const a = w / 2,
      b = h / 2;
    at.moveTo(x - a + r, y - b);
    at.lineTo(x + a - r, y - b);
    at.quadraticCurveTo(x + a, y - b, x + a, y - b + r);
    at.lineTo(x + a, y + b - r);
    at.quadraticCurveTo(x + a, y + b, x + a - r, y + b);
    at.lineTo(x - a + r, y + b);
    at.quadraticCurveTo(x - a, y + b, x - a, y + b - r);
    at.lineTo(x - a, y - b + r);
    at.quadraticCurveTo(x - a, y - b, x - a + r, y - b);
    return at;
  };
  const slot = (s, x, y, w = 30, h = 20) => s.holes.push(round(w, h, 7, new THREE.Path(), x, y));
  const flat = (geo) => geo.rotateX(PI / 2); // a shape drawn in x and z, given thickness in y (shape y becomes +z)
  const spin = (points, seg = 64) =>
    new THREE.LatheGeometry(
      points.map(([r, z]) => new THREE.Vector2(r, z)),
      seg,
    ).rotateX(PI / 2); // [radius, z] turned round the shaft
  const pipe = (g, m, pts, r, seg = 60, sides = r < 8 ? 10 : 16) =>
    add(
      g,
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, sides),
      m,
    );
  const poly = (points) => {
    const s = S();
    points.forEach(([x, y], i) => void s[i ? 'lineTo' : 'moveTo'](x, y));
    s.closePath();
    return s;
  };
  const hex = (af) => {
    const s = S();
    for (let i = 0; i < 6; i++) {
      const a = (i * PI) / 3,
        r = af / Math.sqrt(3);
      s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    s.closePath();
    return s;
  };
  const disc = (r, r2, h) => {
    const s = S();
    s.absarc(0, 0, r, 0, PI * 2);
    if (r2) hole(s, 0, 0, r2);
    return flat(extrude(s, h, Math.min(0.8, h / 4)));
  };
  // a bolt seen from below: washer face, hex head, shank going up
  const bolt = (g, x, y, z, af, d, len, m = zinc) => {
    add(g, disc(af * 0.68, 0, 2.6), m, x, y - 1.3, z);
    add(g, flat(extrude(hex(af), af * 0.5, 1.2)), m, x, y - 2.6 - af * 0.25, z);
    add(g, new THREE.CylinderGeometry(d / 2, d / 2, len, 24), m, x, y + len / 2, z);
  };

  // the shaft, front to back
  const front = part('shaft-front', 0, 0, 160);
  add(
    front,
    spin([
      [0, 66],
      [26, 66],
      [26, 84],
      [34, 96],
      [34, 570],
      [26, 590],
      [26, 612],
    ]),
    paint,
  );
  add(
    front,
    spin([
      [26, 14],
      [26, 66],
    ]),
    steel,
  );
  add(
    front,
    spin([
      [34.4, 118],
      [36, 120],
      [36, 134],
      [34.4, 136],
    ]),
    steel,
  );
  const flex = part('flex', 0, 0, 230),
    lobes = S();
  for (let i = 0; i <= 96; i++) {
    const a = (i / 96) * PI * 2,
      r = 74 + 7 * Math.cos(6 * a);
    lobes[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  hole(lobes, 0, 0, 27);
  add(flex, extrude(lobes, 34, 4), rubber, 0, 0, 632);
  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3,
      x = Math.cos(a) * 58,
      y = Math.sin(a) * 58,
      n = add(flex, extrude(hex(18), 12, 1.4), zinc, x, y, i % 2 ? 608 : 656);
    n.rotation.z = a;
    add(flex, new THREE.CylinderGeometry(12, 12, 38, 28).rotateX(PI / 2), steel, x, y, 632);
  }
  const yoke = S();
  for (let i = 0; i <= 90; i++) {
    const a = (i / 90) * PI * 2 + PI / 6,
      r = 50 + 24 * Math.cos(3 * (a - PI / 3));
    yoke[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  add(front, extrude(yoke, 10, 2), steel, 0, 0, 609);
  const joint = part('joint', 0, 0, -170);
  add(
    joint,
    spin([
      [30, -34],
      [36, -38],
      [44, -46],
      [50, -56],
      [54, -60],
      [54, -104],
      [50, -108],
      [40, -112],
      [36, -122],
    ]),
    cast,
  );
  add(
    joint,
    spin([
      [28, -18],
      [33, -22],
      [29, -26],
      [35, -30],
      [31, -34],
    ]),
    hose,
  );
  add(
    joint,
    spin([
      [54.5, -70],
      [57, -72],
      [57, -78],
      [54.5, -80],
    ]),
    steel,
  );
  const rear = part('shaft-rear', 0, 0, -260);
  add(
    rear,
    spin([
      [34, -112],
      [38, -128],
      [38, -770],
      [30, -794],
      [30, -806],
    ]),
    paint,
  );
  add(
    rear,
    spin([
      [30, -806],
      [60, -808],
      [60, -822],
      [30, -824],
    ]),
    steel,
  );

  // the bearing: an outer race with a thin layer of rubber left on it
  const bearing = part('bearing', 0, 0, 0);
  add(
    bearing,
    spin([
      [26, -11],
      [33, -11],
      [33, -9],
      [38, -9],
      [38, -11],
      [42, -11],
      [42, 11],
      [38, 11],
      [38, 9],
      [33, 9],
      [33, 11],
      [26, 11],
    ]),
    zinc,
  );
  add(
    bearing,
    spin([
      [42, -13],
      [45, -12],
      [45, 12],
      [42, 13],
    ]),
    rubber,
  );

  // the factory carrier: a thin wave of rubber inside a pressed steel ring on a foot
  const wave = part('rubber', 0, -120, 60);
  add(
    wave,
    spin([
      [45, 10],
      [48, 14],
      [52, 14],
      [55, 6],
      [57, -8],
      [60, -14],
      [64, -12],
      [66, -4],
      [66, 10],
      [64, 12],
      [61, 9],
      [58, 2],
      [55, 14],
      [50, 19],
      [45, 16],
    ]),
    rubber,
  );
  add(
    wave,
    spin([
      [45, -4],
      [50, -5],
      [50, 5],
      [45, 4],
    ]),
    rubber,
  );
  const frame = part('frame', 0, -120, 40);
  add(
    frame,
    spin([
      [67, -16],
      [70, -17],
      [70, 17],
      [67, 16],
      [67, -16],
    ]),
    cast,
  );
  add(
    frame,
    spin([
      [70, 14],
      [76, 15],
      [76, 17],
      [70, 17],
    ]),
    cast,
  );
  const foot = S();
  foot.moveTo(-58, -84);
  foot.lineTo(58, -84);
  foot.lineTo(58, -76);
  foot.quadraticCurveTo(54, -46, 62, -31);
  foot.absarc(0, 0, 69.5, -0.46, -PI + 0.46, true);
  foot.quadraticCurveTo(-54, -46, -58, -76);
  add(frame, extrude(foot, 5, 1), cast, 0, 0, -13);
  add(frame, extrude(foot, 5, 1), cast, 0, 0, 13);
  const sole = round(124, 44, 8);
  hole(sole, -36, 0, 5.5);
  hole(sole, 36, 0, 5.5);
  add(frame, flat(extrude(sole, 5, 1)), cast, 0, -86.5, 0);
  const oldBolts = part('old-bolts', 0, -70, 0);
  for (const x of [-36, 36]) bolt(oldBolts, x, -109, 0, 13, 8, 26);

  // a brace: a trough under the shaft, a lip each side up to the body. Six bolts: two front, two middle, two rear.
  const holes = [
      [-88, 92],
      [88, 92],
      [-112, 0],
      [112, 0],
      [-88, -92],
      [88, -92],
    ],
    MID = -109,
    LIP = -58,
    POSTS = [
      [-26, -33],
      [26, 33],
    ];
  function brace(id, m, ours) {
    const g = part(id, 0, ours ? -120 : -130, 0),
      plate = round(252, 148, 8),
      T = 5;
    for (const [x, z] of holes.slice(2, 4)) slot(plate, x, z, 22, 20);
    if (ours) {
      for (const [x, z] of POSTS) hole(plate, x, z, 10);
      for (const [x, z] of [
        [-50, 36],
        [50, -36],
      ])
        hole(plate, x, z, 7);
      for (const x of [-60, 60]) hole(plate, x, 0, 8);
    } else {
      for (const x of [-36, 36]) hole(plate, x, 0, 6);
      hole(plate, 0, 40, 9);
      hole(plate, -64, -38, 6);
    }
    add(g, flat(extrude(plate, T, 1)), m, 0, MID + T / 2, 0);
    for (const s of [1, -1]) {
      const wall = S(),
        dip = s > 0 ? 6 : 16;
      wall.moveTo(-124, MID + T - 0.6);
      wall.lineTo(124, MID + T - 0.6);
      wall.lineTo(124, LIP);
      wall.lineTo(70, LIP);
      wall.quadraticCurveTo(0, LIP - dip * 2, -70, LIP);
      wall.lineTo(-124, LIP);
      add(g, extrude(wall, T, 1), m, 0, 0, s * 71);
      const lip = S(),
        out = 112;
      lip.moveTo(-124, 70);
      lip.lineTo(124, 70);
      lip.lineTo(124, out - 10);
      lip.quadraticCurveTo(124, out, 114, out);
      lip.lineTo(62, out);
      if (s > 0) lip.lineTo(-62, out);
      else {
        lip.bezierCurveTo(34, out, 30, 82, 0, 82);
        lip.bezierCurveTo(-30, 82, -34, out, -62, out);
      }
      lip.lineTo(-114, out);
      lip.quadraticCurveTo(-124, out, -124, out - 10);
      lip.closePath();
      for (const x of [-88, 88]) slot(lip, x, 92);
      const geo = flat(extrude(lip, T, 1));
      if (s < 0) geo.scale(1, 1, -1);
      add(g, geo, m, 0, LIP - T / 2, 0);
    }
    return g;
  }
  const old = brace('brace', rust, false);
  for (const x of [-94, 94]) add(old, extrude(round(8, 34, 3), 120, 2), rust, x * 0.86, MID + 4, 0).scale.y = 0.4;
  brace('jxb-brace', black, true);
  const six = part('brace-bolts', 0, -190, 0);
  for (const [x, z] of holes) bolt(six, x, z ? LIP - 5 : MID, z, 16, 10, 34);

  // the two-piece carrier that clamps round the bearing
  const half = (up, r1, r2) => {
    const s = S(),
      a = up ? 0 : PI;
    s.absarc(0, 0, r2, a, a + PI);
    s.absarc(0, 0, r1, a + PI, a, true);
    s.closePath();
    return s;
  };
  for (const [id, up] of [
    ['bush-up', true],
    ['bush-low', false],
  ]) {
    const g = part(id, 0, up ? 90 : -50, 0),
      s = S(),
      a0 = up ? 0 : PI;
    s.absarc(0, 0, 61, a0, a0 + PI);
    for (let i = 0; i <= 120; i++) {
      const a = a0 + PI - (i / 120) * PI,
        r = 46.4 + 0.6 * Math.cos(a * 20);
      s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    s.closePath();
    for (let i = 0; i < 10; i++) {
      const a = (up ? 0 : PI) + ((i + 0.5) / 10) * PI;
      hole(s, Math.cos(a) * 53, Math.sin(a) * 53, 5.2);
    }
    add(g, extrude(s, 34, 0.3), bush, 0, up ? 0.6 : -0.6, 0);
    for (const z of [-9, 9]) add(g, extrude(half(up, 60.5, 64), 5, 1), bush, 0, up ? 0.6 : -0.6, z);
  }
  const upper = part('upper', 0, 120, 0),
    cap = S();
  cap.moveTo(78, 0.8);
  cap.lineTo(78, 13);
  cap.quadraticCurveTo(77, 22, 70, 26);
  cap.absarc(0, 0, 73.5, 0.36, PI - 0.36);
  cap.quadraticCurveTo(-77, 22, -78, 13);
  cap.lineTo(-78, 0.8);
  cap.lineTo(-62, 0.8);
  cap.absarc(0, 0, 62, PI, 0, true);
  cap.closePath();
  add(upper, extrude(cap, 28, 1.5), black);
  const lower = part('lower', 0, -80, 0),
    base = S();
  base.moveTo(78, -0.8);
  base.lineTo(62, -0.8);
  base.absarc(0, 0, 62, 0, -PI, true);
  base.lineTo(-78, -0.8);
  base.lineTo(-78, -86);
  base.lineTo(78, -86);
  base.closePath();
  base.holes.push(round(8, 22, 3, new THREE.Path(), 66, -62), round(8, 22, 3, new THREE.Path(), -66, -62));
  add(lower, extrude(base, 28, 1.5), black);
  const pad = round(150, 118, 26);
  for (const [x, z] of POSTS) hole(pad, x, z, 4.2);
  for (const x of [-70, 70]) hole(pad, x, 0, 4);
  add(lower, flat(extrude(pad, 11, 1.5)), black, 0, -88.5, 0);
  const text = add(lower, extrude(round(92, 3, 1), 0.8, 0.2), zinc, 0, -78, 14.2);
  text.scale.x = 1;
  const damp = part('dampers', 0, -100, 0),
    sb = part('shoulder-bolts', 0, -165, 0);
  // from below: bolt, gold washer, wide washer, damper, the brace, damper, wide washer, then the carrier's foot
  for (const [x, z] of POSTS) {
    for (const [y, up] of [
      [MID - 3.5, 1],
      [MID + 8.5, -1],
    ]) {
      add(damp, disc(19, 5, 7), bush, x, y, z);
      add(damp, disc(9.4, 5, 4), bush, x, y + up * 4.5, z);
    }
    bolt(sb, x, MID - 10.4, z, 13, 8, 34);
    add(sb, disc(8, 4, 2), gold, x, MID - 9.4, z);
    add(sb, disc(16, 4, 1.4), zinc, x, MID - 7.8, z);
    add(sb, disc(16, 4, 1.4), zinc, x, MID + 12.8, z);
  }
  const cb = part('clamp-bolts', 0, -200, 0);
  for (const x of [-70, 70]) {
    const s = S();
    s.absarc(0, 0, 5, 0, PI * 2);
    s.holes.push(new THREE.Path(hex(5).getPoints()));
    add(cb, flat(extrude(s, 6, 0.6)), zinc, x, -95, 0);
    add(cb, new THREE.CylinderGeometry(3, 3, 104, 20), zinc, x, -40, 0);
  }

  // the hose ring: eight pieces side by side, a steel tie through each
  const ring = part('hoses', 0, -140, 100);
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * PI) / 4,
      s = S();
    s.absarc(0, 0, 11, 0, PI * 2);
    hole(s, 0, 0, 7.6);
    add(ring, extrude(s, 25.4, 0.8), hose, Math.cos(a) * 56, Math.sin(a) * 56, 0);
    const tie = add(ring, new THREE.TorusGeometry(9.4, 0.9, 8, 28), zinc, Math.cos(a) * 64, Math.sin(a) * 64, 0);
    tie.rotation.set(PI / 2, 0, 0);
    tie.scale.set(0.7, 1.6, 1);
  }

  // what surrounds it, kept plain
  const shell = part('body', 0, 260, 0);
  for (const s of [-1, 1]) {
    add(shell, extrude(round(210, 54, 12), 190, 4), body, s * 232, -27, 0);
    for (const z of [92, -92]) add(shell, extrude(round(74, 52, 6), 42, 3), body, s * 100, -31, z);
    add(shell, extrude(round(34, 98, 5), 44, 3), body, s * 118, -53, 0);
  }
  const tunnel = S();
  tunnel.moveTo(-330, 0);
  tunnel.lineTo(-150, 0);
  tunnel.bezierCurveTo(-120, 150, 120, 150, 150, 0);
  tunnel.lineTo(330, 0);
  tunnel.lineTo(330, 6);
  tunnel.lineTo(156, 6);
  tunnel.bezierCurveTo(124, 158, -124, 158, -156, 6);
  tunnel.lineTo(-330, 6);
  tunnel.closePath();
  add(shell, extrude(tunnel, 620, 1), body, 0, 0, 0);
  const tc = part('transfer', 0, 0, 330);
  add(
    tc,
    spin(
      [
        [0, 672],
        [46, 672],
        [46, 700],
        [78, 708],
        [96, 740],
        [120, 790],
        [128, 880],
        [128, 985],
        [0, 985],
      ],
      48,
    ),
    cast,
  );
  // the front of the case reaches up to the gearbox, which sits higher and slopes down to it
  const neck = S();
  neck.absarc(0, 0, 126, PI, PI * 2);
  neck.absarc(0, 95, 92, 0, PI);
  neck.closePath();
  add(tc, extrude(neck, 46, 5, 16), cast, 0, 0, 970);
  add(tc, extrude(yoke, 10, 2), steel, 0, 0, 655).rotation.z = PI / 3;
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6,
      rib = add(tc, new THREE.BoxGeometry(6, 26, 190), cast, Math.cos(a) * 124, Math.sin(a) * 124, 880);
    rib.rotation.z = a - PI / 2;
  }
  // the lower lobe, on the passenger side: a round cover with ribs like a fan, bolted around its edge
  const LX = -128,
    LY = -26, // tucked up: from the side it does not show below the sills
    lobe = (r) => {
      const s = S();
      s.absarc(0, 0, r, 0, PI * 2);
      return s;
    };
  add(tc, extrude(lobe(98), 170, 6), cast, LX, LY, 872);
  add(tc, extrude(lobe(106), 12, 2), cast, LX, LY, 792);
  add(
    tc,
    spin(
      [
        [0, 768],
        [34, 768],
        [40, 773],
        [88, 782],
        [96, 790],
      ],
      72,
    ),
    cast,
    LX,
    LY,
    0,
  );
  add(
    tc,
    spin(
      [
        [0, 957],
        [46, 957],
        [42, 1000],
        [34, 1010],
        [34, 1040],
        [62, 1042],
        [62, 1056],
        [24, 1056],
        [24, 1046],
        [0, 1046],
      ],
      56,
    ),
    steel,
    LX,
    LY,
    0,
  );
  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3;
    add(tc, extrude(hex(13), 8, 1), zinc, LX + Math.cos(a) * 48, LY + Math.sin(a) * 48, 1037);
  } // the front driveshaft bolts here
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * PI * 2,
      rib = add(tc, new THREE.BoxGeometry(46, 2.6, 10), cast, LX + Math.cos(a) * 66, LY + Math.sin(a) * 66, 776);
    rib.rotation.z = a;
  }
  for (let i = 0; i < 9; i++) {
    const a = ((i + 0.5) / 9) * PI * 2,
      x = LX + Math.cos(a) * 104,
      y = LY + Math.sin(a) * 104;
    add(tc, extrude(lobe(11), 22, 2), cast, x, y, 794);
    add(tc, extrude(hex(13), 7, 1), zinc, x, y, 779);
  }
  buildShifter(THREE, { part, add, S, extrude, round, hole, hex, spin, pipe, mat, m: { cast, zinc, steel } }, tc);
  const diff = part('diff', 0, 0, -380);
  add(
    diff,
    spin(
      [
        [0, -826],
        [58, -826],
        [58, -840],
        [50, -850],
        [64, -880],
        [102, -930],
        [116, -990],
        [112, -1060],
        [90, -1104],
        [0, -1112],
      ],
      48,
    ),
    cast,
  );
  for (const s of [-1, 1])
    add(diff, new THREE.CylinderGeometry(52, 62, 100, 36).rotateZ((s * PI) / 2), cast, s * 148, 0, -990);
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4;
    add(diff, extrude(hex(14), 10, 1), zinc, Math.cos(a) * 84, Math.sin(a) * 84, -1106);
  }
  const ex = part('exhaust', -240, -60, 0);
  for (const [x, front] of [
    [-196, [[-196, -54, 400]]],
    [
      -262,
      [
        [-292, -48, 840],
        [-272, -38, 600],
      ],
    ],
  ]) {
    pipe(
      ex,
      hot,
      [
        ...front,
        [x, -32, 200],
        [x, -32, -200],
        [x - 10, -52, -600],
        [x - 20, -90, -790], // under the rear subframe
        [x - 30, -66, -980],
      ],
      27,
    );
    for (const z of [-150, -280]) {
      const c = add(ex, new THREE.TorusGeometry(31, 5, 12, 40), hot, x, -33, z);
      c.scale.z = 1.6;
    }
  }
  add(
    ex,
    spin(
      [
        [27, 300],
        [58, 330],
        [64, 350],
        [64, 520],
        [58, 540],
        [27, 570],
      ],
      40,
    ),
    hot,
    -229,
    -38,
    -180,
  ).scale.set(1.2, 0.95, 1);
  const tank = part('tank', 260, -40, 0);
  add(tank, extrude(round(190, 150, 40), 560, 26), plastic, 262, -98, -430);
  add(tank, extrude(round(120, 90, 30), 420, 20), plastic, 240, -92, 420);
  const kit = {
    poly,
    ...{ part, parts, add, S, extrude, round, hole, flat, spin, pipe, hex, disc, mat },
    m: { paint, black, bush, rubber, zinc, cast, steel, hot, plastic, hose },
  };
  buildCorners(THREE, kit, LETTERS);
  buildEngine(THREE, kit);
  buildRear(THREE, kit);
  const { hang, hinges, lifts } = buildBody(THREE, kit);
  buildWinch(THREE, kit, LETTERS);
  buildPower(THREE, kit);
  buildSpare(THREE, kit);
  buildRecovery(THREE, kit);
  buildCabin(THREE, { ...kit, hang });
  buildMats(THREE, kit, LETTERS, hang);
  buildCamp(THREE, kit, hang);
  buildCameras(THREE, kit, hang);
  buildSubframe(THREE, kit);
  buildUnderbody(THREE, kit, hang);
  return { root, parts, hinges, lifts };
}
