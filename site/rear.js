// rear.js: the back of the truck. Millimeters, same axes as driveline.js.
// The layout, the parts of the differential lock and the size of the air tanks come from VW Self-Study Program 302.
// The muffler and hitch follow a hitch maker's installation photos. Every other size and position is an estimate.
import { AXLE } from './corners.js';
import { skin } from './skin.js';

const PI = Math.PI;

// 4.8 and 5.2 liters. The length follows from the volume once a radius is chosen.
const tankOf = (liters, r) => ({ r, long: (liters * 1e6) / (PI * r * r) });
export const AIR_TANKS = { rear: tankOf(4.8, 67), front: tankOf(5.2, 60) };

export function buildRear(THREE, k) {
  const { part, add, S, extrude, round, hole, spin, pipe, hex, mat, m } = k;
  const tankMat = mat(0x26282a, 0, 0.6),
    disc = mat(0x8f8577, 0.5, 0.6),
    blue = mat(0x4b5563, 0.7, 0.4),
    alu = mat(0xa9adaf, 0.6, 0.5);
  const rod = (r, len, seg = 32) => new THREE.CylinderGeometry(r, r, len, seg);
  const sideways = (geo) => geo.rotateY(PI / 2); // a shape built around z, turned to face along x
  const ring = (points, seg = 64) => sideways(spin(points, seg));

  // the frame that carries the rear differential and the suspension arms
  const frame = part('subframe-rear', 0, -200, 0);
  const ear = S();
  ear.moveTo(-58, -44);
  ear.lineTo(-20, -44);
  ear.lineTo(24, -10);
  ear.absarc(0, 0, 26, -0.4, PI * 0.75, false);
  ear.closePath();
  for (const s of [-1, 1]) {
    pipe(
      frame,
      m.paint,
      [
        [s * 540, 80, -700],
        [s * 440, 10, -745],
        [s * 376, -58, -830],
        [s * 372, -62, -990],
        [s * 376, -58, -1130],
        [s * 440, 0, -1225],
        [s * 545, 60, -1290],
      ],
      29,
      80,
    );
    for (const [x, y, z] of [
      [540, 80, -700],
      [545, 60, -1290],
    ]) {
      add(frame, rod(46, 62), m.paint, s * x, y, z);
      add(frame, rod(34, 70), m.rubber, s * x, y, z);
      add(frame, rod(13, 78), m.zinc, s * x, y, z);
    }
  }
  // the brackets that hold the inner ends of the rear upper arms
  for (const s of [-1, 1])
    for (const [from, to] of [
      [-885, AXLE.rear + 20],
      [-1125, AXLE.rear - 230],
    ]) {
      pipe(
        frame,
        m.paint,
        [
          [s * 376, -58, from],
          [s * 372, 80, (from + to) / 2],
          [s * 400, 176, to],
        ],
        17,
      );
      for (const z of [-30, 30]) add(frame, extrude(ear, 7, 1), m.paint, s * 440, 205, to + z).scale.x = s;
    }
  pipe(
    frame,
    m.paint,
    [
      [-392, -40, -800],
      [-200, 80, -790],
      [0, 122, -786],
      [200, 80, -790],
      [392, -40, -800],
    ],
    25,
  );
  pipe(
    frame,
    m.paint,
    [
      [-400, -30, -1168],
      [0, 22, -1190],
      [400, -30, -1168],
    ],
    25,
  );

  // the motor that locks the rear differential, on the driver's side ahead of the output
  const motor = part('lock-motor', 190, 0, 150);
  const turned = new THREE.Group();
  turned.userData = { id: 'lock-motor' };
  turned.position.set(118, -34, -902);
  turned.rotation.y = -0.4;
  motor.add(turned);
  add(turned, sideways(extrude(round(76, 92, 14), 44, 4)), alu, 12, 0, 0);
  add(turned, rod(33, 118).rotateZ(PI / 2), m.black, 92, 0, 0);
  add(turned, rod(27, 22).rotateZ(PI / 2), m.black, 160, 0, 0);
  add(turned, extrude(round(26, 34, 5), 34, 3), m.plastic, 58, 44, 0);
  for (const [y, z] of [
    [36, 28],
    [36, -28],
    [-36, 28],
    [-36, -28],
  ])
    add(turned, sideways(extrude(hex(9), 7, 1)), m.zinc, 38, y, z);

  // inside the differential: a geared ring rolls balls up ramps, and six studs squeeze the discs
  const clutch = part('lock-clutch', 70, 250, 0);
  for (let i = 0; i < 11; i++)
    add(
      clutch,
      ring([
        [40, i * 5],
        [i % 2 ? 78 : 72, i * 5],
        [i % 2 ? 78 : 72, i * 5 + 3],
        [40, i * 5 + 3],
        [40, i * 5],
      ]),
      i % 2 ? disc : m.steel,
      -60,
      0,
      -990,
    );
  add(
    clutch,
    ring([
      [40, 0],
      [70, 0],
      [70, 8],
      [40, 8],
      [40, 0],
    ]),
    alu,
    0,
    0,
    -990,
  );
  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3;
    add(clutch, rod(5, 30).rotateZ(PI / 2), m.zinc, 22, Math.cos(a) * 56, -990 + Math.sin(a) * 56);
  }
  const ramp = part('lock-ramp', 210, 250, 0);
  const plate = (x, r, metal) =>
    add(
      ramp,
      ring([
        [44, 0],
        [r, 0],
        [r, 9],
        [44, 9],
        [44, 0],
      ]),
      metal,
      x,
      0,
      -990,
    );
  plate(44, 72, m.black);
  plate(66, 82, m.steel);
  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3 + 0.3;
    add(ramp, new THREE.SphereGeometry(8, 24, 16), m.zinc, 60, Math.cos(a) * 58, -990 + Math.sin(a) * 58);
  }
  const teeth = 72;
  const gear = S();
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i * PI) / teeth,
      r = i % 2 ? 92 : 86;
    gear[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  gear.closePath();
  hole(gear, 0, 0, 50);
  add(ramp, sideways(extrude(gear, 12, 1)), blue, 86, 0, -990);

  // the fuel tank sits over the driveshaft like a saddle
  const saddle = S();
  saddle.moveTo(-500, 0);
  saddle.quadraticCurveTo(-540, 0, -540, 40);
  saddle.lineTo(-540, 230);
  saddle.quadraticCurveTo(-540, 270, -500, 270);
  saddle.lineTo(500, 270);
  saddle.quadraticCurveTo(540, 270, 540, 230);
  saddle.lineTo(540, 40);
  saddle.quadraticCurveTo(540, 0, 500, 0);
  saddle.lineTo(190, 0);
  saddle.quadraticCurveTo(150, 110, 90, 112);
  saddle.lineTo(-90, 112);
  saddle.quadraticCurveTo(-150, 110, -190, 0);
  saddle.closePath();
  const fuel = part('fuel-tank', 0, 340, 0);
  add(fuel, extrude(saddle, 290, 22), tankMat, 0, 8, -508);
  for (const s of [-1, 1])
    for (const z of [-590, -430]) add(fuel, extrude(round(200, 6, 2), 26, 1), tankMat, s * 350, 304, z);
  pipe(
    fuel,
    tankMat,
    [
      [-520, 200, -560],
      [-618, 300, -680],
      [-650, 430, -800],
      [-662, 545, -890],
      [-760, 574, -940], // over the top of the wheel well liner, and out to the fuel door
    ],
    24,
  );
  const pumps = part('fuel-pumps', 0, 560, 0);
  for (const s of [-1, 1]) {
    add(pumps, rod(66, 12, 48), m.black, s * 340, 308, -508);
    add(pumps, rod(42, 200, 40), m.plastic, s * 340, 200, -508);
    add(pumps, rod(78, 7, 48), m.zinc, s * 340, 302, -508);
    add(pumps, rod(6, 34).rotateZ(PI / 2), m.zinc, s * 316, 322, -488);
  }

  // one wide silver muffler under the back bumper, with pressed ribs around it and a pipe out of each end to an oval tip
  const muffler = part('muffler', 0, -230, -120),
    silver = mat(0xbab8b2, 0.55, 0.42),
    HALF = 540,
    MID = { y: 24, z: -1592 },
    TILT = -0.14; // it slopes up toward the back, with the underside of the bumper
  const loop = [];
  for (const [cx, cy, from] of [
    [106, 5, 0],
    [-106, 5, 1],
    [-106, -5, 2],
    [106, -5, 3],
  ])
    for (let i = 0; i <= 5; i++) {
      const a = ((from + i / 5) * PI) / 2;
      loop.push([cx + 42 * Math.cos(a), cy + 42 * Math.sin(a)]);
    }
  loop.push(loop[0]);
  const cuts = [
    [-HALF, 0.02],
    [-HALF, 0.62],
    [-HALF + 8, 0.82],
    [-HALF + 24, 0.94],
  ];
  for (let x = -450; x <= 450; x += 100) cuts.push([x - 15, 0.965], [x - 7, 1], [x + 7, 1], [x + 15, 0.965]);
  cuts.push(
    ...cuts
      .slice(0, 4)
      .map(([x, size]) => [-x, size])
      .reverse(),
  );
  add(
    muffler,
    skin(
      THREE,
      cuts.map(([x, size]) => loop.map(([z, y]) => [x, MID.y + (y + z * TILT) * size, MID.z + z * size])),
    ),
    silver,
  ).userData.piece = 'drum';
  for (const x of [-226, -292])
    pipe(
      muffler,
      m.hot,
      [
        [x, -70, -982],
        [x + 2, -70, -1180],
        [x + 10, -46, -1290],
        [x + 10, -12, -1400],
        [x + 10, 6, -1480],
      ],
      27,
    );
  for (const s of [-1, 1]) {
    pipe(
      muffler,
      silver,
      [
        [s * 530, 26, -1630],
        [s * 590, 26, -1650],
        [s * 634, 30, -1712],
        [s * 645, 42, -1786],
        [s * 645, 48, -1836],
      ],
      27,
    ).userData.piece = 'tailpipe';
    const sleeve = (w, h, wall, long, bevel, z) => {
      const shape = round(w, h, h / 2 - 1);
      shape.holes.push(round(w - 2 * wall, h - 2 * wall, h / 2 - wall - 1, new THREE.Path()));
      return add(muffler, extrude(shape, long, bevel), m.steel, s * 645, 50, z);
    };
    sleeve(140, 74, 7, 120, 2, -1868).userData.piece = 'exhaust tip';
    sleeve(150, 84, 13, 10, 4, -1932); // the rolled edge
    add(muffler, new THREE.BoxGeometry(122, 56, 4), m.black, s * 645, 50, -1840); // dark inside
  }

  // the hitch takes the place of the bumper beam and uses its eight bolts
  const hitch = part('hitch', 0, -120, -260),
    bolts = part('hitch-bolts', 0, 0, -170);
  add(hitch, sideways(extrude(round(70, 70, 9), 1060, 3)), m.black, 0, 44, -1800);
  const OUT = 46; // the receiver and the plug sit in the notch in the bumper, above the muffler
  const receiver = round(66, 66, 6);
  hole(receiver, 0, 0, 1);
  receiver.holes.length = 0;
  receiver.holes.push(round(51, 51, 3, new THREE.Path()));
  add(hitch, extrude(receiver, 245, 1), m.black, 0, OUT, -1918).userData.piece = 'receiver';
  const collar = round(82, 82, 9);
  collar.holes.push(round(53, 53, 3, new THREE.Path()));
  add(hitch, extrude(collar, 22, 3), m.black, 0, OUT, -2030).userData.piece = 'collar';
  for (const s of [-1, 1]) {
    // a plate on each side of the tube, with a round eye at the bottom for the trailer's chains
    const side = S();
    side.moveTo(-46, 42);
    side.lineTo(46, 42);
    side.lineTo(46, -32);
    side.lineTo(30, -62);
    side.absarc(0, -62, 30, 0, -PI, true);
    side.lineTo(-46, -32);
    side.closePath();
    const eye = new THREE.Path();
    eye.absarc(0, -62, 18, 0, PI * 2);
    side.holes.push(eye);
    add(hitch, sideways(extrude(side, 10, 1)), m.black, s * 40, OUT, -1905).userData.piece = 'chain plate';
    // the hole for the pin that holds a ball mount
    add(hitch, rod(8, 2).rotateZ(PI / 2), m.zinc, s * 33.5, OUT, -1985);
  }
  for (const s of [-1, 1]) {
    add(hitch, extrude(round(120, 150, 10), 12, 2), m.black, s * 500, 60, -1752);
    for (const [x, y] of [
      [-40, 52],
      [40, 52],
      [-40, -52],
      [40, -52],
    ]) {
      add(bolts, extrude(hex(18), 12, 1), m.zinc, s * 500 + x, 60 + y, -1766);
      add(bolts, rod(6, 45).rotateX(PI / 2), m.zinc, s * 500 + x, 60 + y, -1742);
    }
  }
  const plug = part('trailer-plug', 0, -120, -380);
  add(plug, rod(34, 46).rotateX(PI / 2), m.black, 104, OUT, -1960).userData.piece = 'socket';
  add(plug, extrude(round(72, 72, 12), 6, 1), m.black, 104, OUT, -1944);
  const lid = add(plug, rod(37, 7).rotateX(PI / 2), m.plastic, 104, OUT + 18, -1992);
  lid.rotation.x = -0.6;
  pipe(
    plug,
    m.black,
    [
      [104, OUT, -1930],
      [130, OUT + 24, -1870],
      [260, 130, -1740],
      [330, 180, -1560],
    ],
    7,
  );

  // two tanks of air, so the truck can rise without waiting for the compressor
  const bottle = (id, { r, long }, material, x, y, z) => {
    const air = part(id, id === 'air-tanks' ? 0 : 210, id === 'air-tanks' ? 260 : 60, 0);
    const h = long / 2;
    add(
      air,
      spin(
        [
          [0, -h],
          [r - 16, -h],
          [r, -h + 14],
          [r, h - 14],
          [r - 16, h],
          [0, h],
        ],
        48,
      ),
      material,
      x,
      y,
      z,
    );
    add(air, rod(9, 22).rotateX(PI / 2), m.zinc, x, y, z + h + 10);
    for (const s of [-1, 1]) add(air, new THREE.TorusGeometry(r + 2, 4, 10, 56), m.zinc, x, y, z + s * h * 0.55);
  };
  bottle('air-tanks', AIR_TANKS.rear, m.steel, 440, 174, -1548);
  bottle('air-tank-front', AIR_TANKS.front, m.black, 640, 46, 760);
}
