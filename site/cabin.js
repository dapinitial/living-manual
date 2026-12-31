// cabin.js: what is inside the doors. Millimeters, same axes as driveline.js.
// The parking brake and the chassis switches come from VW Self-Study Program 302. Every size and position is an estimate.
const PI = Math.PI;

// The panels beside the cargo floor, from photos: they start at the floor's edge and lean out toward the windows. The sizes are estimates.
export const CARGO = { foot: 566, floor: 266, long: 740, tall: 470, mid: -1570, lean: 0.27 };
// a point on the driver's side panel at this height, moved off its surface into the cargo area
export const wallAt = (y, z, off = 0) => [
  CARGO.foot + (y - CARGO.floor) * Math.tan(CARGO.lean) - off * Math.cos(CARGO.lean),
  y + off * Math.sin(CARGO.lean),
  z,
];

export function buildCabin(THREE, k) {
  const { part, add, extrude, round, pipe, mat, m } = k;
  const leather = mat(0x3a3836, 0, 0.8),
    dark = mat(0x232527, 0, 0.8),
    wood = mat(0x6b4a30, 0, 0.45),
    dial = mat(0xd9dcdc, 0.1, 0.4),
    heat = mat(0xb5533a, 0, 0.7);
  const rod = (r, len, seg = 32) => new THREE.CylinderGeometry(r, r, len, seg);
  // a cushion: a rounded block, tilted by angle a
  const pad = (g, w, h, d, x, y, z, a, material = leather) => {
    const o = add(g, extrude(round(w, h, Math.min(w, h) * 0.32), d, Math.min(26, d * 0.3)), material, x, y, z);
    o.rotation.x = a;
    return o;
  };
  const seat = (g, x, z, wide) => {
    pad(g, wide, 120, 430, x, 330, z + 40, -0.1);
    for (const s of [-1, 1]) pad(g, 70, 150, 400, x + (s * wide) / 2, 345, z + 30, -0.1);
    pad(g, wide - 20, 600, 110, x, 680, z - 235, -0.24);
    for (const s of [-1, 1]) pad(g, 66, 480, 150, x + s * (wide / 2 - 8), 640, z - 215, -0.24);
    pad(g, 270, 170, 84, x, 1075, z - 330, -0.16);
    for (const s of [-1, 1]) add(g, rod(6, 130), m.steel, x + s * 60, 985, z - 312).rotation.x = -0.24;
  };
  const front = part('seats-front', 0, 420, 0);
  for (const s of [-1, 1]) {
    seat(front, s * 372, 190, 470);
    for (const q of [-1, 1]) add(front, new THREE.BoxGeometry(34, 34, 560), m.steel, s * 372 + q * 190, 236, 190);
  }
  // thin wires in the cushion and the backrest
  const warm = part('seat-heaters', 0, 760, 60);
  for (const s of [-1, 1]) {
    const x = s * 372;
    pipe(
      warm,
      heat,
      Array.from({ length: 17 }, (_, i) => [
        x + (Math.floor((i + 1) / 2) % 2 ? 130 : -130),
        408 + i * 1.6,
        60 + i * 20,
      ]),
      3.5,
      200,
    );
    pipe(
      warm,
      heat,
      Array.from({ length: 17 }, (_, i) => [
        x + (Math.floor((i + 1) / 2) % 2 ? 120 : -120),
        480 + i * 24,
        58 - i * 5.8,
      ]),
      3.5,
      200,
    );
  }
  const rear = part('seats-rear', 0, 420, -200);
  for (const [x, w] of [
    [-420, 440],
    [0, 340],
    [420, 440],
  ]) {
    pad(rear, w, 120, 450, x, 385, -560, -0.08);
    pad(rear, w, 600, 110, x, 720, -850, -0.3);
    pad(rear, 230, 130, 74, x, 1070, -962, -0.2);
  }

  const sides = part('cargo-sides', 0, 300, 0);
  for (const s of [-1, 1]) {
    const fix = (geo, material, x, y, z) => {
      const o = add(sides, geo, material, s * (CARGO.foot + x), CARGO.floor + y, z);
      o.rotation.z = -s * CARGO.lean;
      return o;
    };
    const up = CARGO.tall / 2,
      out = up * Math.sin(CARGO.lean) + 7 * Math.cos(CARGO.lean);
    fix(
      extrude(round(CARGO.long, CARGO.tall, 26), 14, 3).rotateY(PI / 2),
      dark,
      out,
      up * Math.cos(CARGO.lean),
      CARGO.mid,
    );
    // the tie-down ring near the back of each panel
    const ring = new THREE.TorusGeometry(20, 4, 10, 32).rotateY(PI / 2);
    fix(ring, m.steel, 70 * Math.sin(CARGO.lean) - 5, 70, -1840);
  }

  // the outer two rear seats, wired like the front ones
  const warmRear = part('seat-heaters-rear', 0, 760, -140);
  for (const x of [-420, 420]) {
    const zigzag = (place) =>
      pipe(
        warmRear,
        heat,
        Array.from({ length: 17 }, (_, i) => place(x + (Math.floor((i + 1) / 2) % 2 ? 130 : -130), i)),
        3.5,
        200,
      );
    zigzag((q, i) => [q, 430 + i * 1.6, -720 + i * 20]);
    zigzag((q, i) => [q, 500 + i * 24, -732 - i * 7.4]);
  }

  const dash = part('dashboard', 0, 300, 420);
  pad(dash, 1500, 230, 330, 0, 590, 1010, 0.06, dark);
  pad(dash, 1470, 26, 20, 0, 545, 832, 0, wood);
  pad(dash, 460, 170, 150, 372, 660, 880, 0.12, dark);
  for (const [x, r] of [
    [300, 62],
    [446, 62],
    [373, 34],
  ]) {
    add(dash, new THREE.TorusGeometry(r, 5, 12, 56), m.steel, x, 668, 793);
    add(dash, rod(r - 3, 5, 48).rotateX(PI / 2), dial, x, 668, 796);
  }
  pad(dash, 250, 150, 20, 0, 610, 826, 0, m.black);
  for (const x of [-250, 250, -640, 640]) pad(dash, 150, 90, 18, x, 625, 834, 0, m.black);

  const wheel = part('steering-wheel', 0, 220, -260);
  const held = new THREE.Group();
  held.userData = { id: 'steering-wheel' };
  held.position.set(372, 620, 660);
  held.rotation.x = 0.42;
  wheel.add(held);
  add(held, new THREE.TorusGeometry(186, 16, 24, 90), leather);
  const hub = add(held, new THREE.SphereGeometry(1, 40, 24), dark, 0, -8, 6);
  hub.scale.set(88, 74, 36);
  for (const a of [0, PI, -PI / 2 - 0.35, -PI / 2 + 0.35]) {
    const spoke = add(held, new THREE.BoxGeometry(118, 34, 16), dark, Math.cos(a) * 125, Math.sin(a) * 125, 8);
    spoke.rotation.z = a;
  }
  add(held, rod(28, 300).rotateX(PI / 2), m.steel, 0, 0, 170);

  // a thin wire wound around the rim, under the leather
  const warmWheel = part('steering-heater', 0, 220, -260);
  const wound = new THREE.Group();
  wound.userData = { id: 'steering-heater' };
  wound.position.copy(held.position);
  wound.rotation.copy(held.rotation);
  warmWheel.add(wound);
  const turns = 30;
  pipe(
    wound,
    heat,
    Array.from({ length: turns * 8 + 1 }, (_, i) => {
      const t = (i / (turns * 8)) * PI * 2,
        r = 186 + 17 * Math.cos(t * turns);
      return [Math.cos(t) * r, Math.sin(t) * r, 17 * Math.sin(t * turns)];
    }),
    1.8,
    720,
  );

  // the shifter, with the drive and chassis switches behind it
  const console_ = part('console', 0, 360, 0);
  pad(console_, 250, 200, 900, 0, 300, 420, 0, dark);
  pad(console_, 236, 90, 360, 0, 440, 90, 0, leather);
  pad(console_, 200, 12, 330, 0, 404, 560, 0, wood);
  add(console_, rod(9, 130), m.steel, 0, 460, 640);
  add(console_, new THREE.SphereGeometry(30, 32, 24), leather, 0, 532, 640).scale.set(1, 1.3, 1);
  for (const x of [-56, 56]) {
    add(console_, rod(36, 26, 48), m.black, x, 420, 480);
    add(console_, rod(27, 40, 48), m.steel, x, 424, 480);
    add(console_, new THREE.BoxGeometry(6, 6, 24), dial, x, 446, 468);
  }
  for (const x of [-26, 0, 26]) add(console_, new THREE.BoxGeometry(20, 8, 26), m.black, x, 414, 418);

  // the pedal at the far left, which pulls the cable to the rear drums
  const brake = part('parking-brake', 200, 120, 0);
  pipe(
    brake,
    m.steel,
    [
      [640, 470, 1150],
      [640, 380, 1130],
      [636, 290, 1070],
      [630, 230, 1010],
    ],
    12,
    40,
  );
  const pedal = add(brake, extrude(round(90, 60, 10), 14, 4), m.rubber, 628, 222, 996);
  pedal.rotation.x = -0.6;
  pipe(
    brake,
    m.black,
    [
      [640, 440, 1150],
      [600, 160, 900],
      [420, 30, 300],
      [300, 20, -400],
      [420, -20, -860],
      [700, -20, -960],
    ],
    5,
    90,
  );
}
