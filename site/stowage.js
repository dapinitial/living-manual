// stowage.js: the glove box with its light and its cold air, the owner's wine in it, and the drawer under the front passenger seat.
// Millimeters, same axes as driveline.js. Drawn from photos. The sizes, and where the knob is, are estimates.

import { buildNalgene } from './nalgene.js';
import { skin } from './skin.js';
import { printShop } from './stickers.js';

const PI = Math.PI;
const mix = (a, b, t) => a + (b - a) * t;
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n));

// the opening in the dashboard, in the dashboard's own heights
export const DOOR = { left: -605, right: -175, low: 424, high: 536 };
const FACE = [
  [392, 948],
  [440, 902],
  [505, 880],
  [566, 872],
];
// how far forward the lower dashboard is at a height
export function faceAt(y) {
  const i = Math.max(0, Math.min(FACE.length - 2, FACE.findIndex(([v]) => v > y) - 1)),
    [a, b] = [FACE[i], FACE[i + 1]];
  return mix(a[1], b[1], (y - a[0]) / (b[0] - a[0]));
}
export const STOWAGE_HINGES = {
  'glove-box': { at: [0, DOOR.low, faceAt(DOOR.low)], axis: 'x', angle: -1.15 }, // the door tips down toward the seat
  'seat-drawer': { at: [0, 0, 0], slide: [0, 0, 300] },
};
const named = (o, piece) => {
  o.userData.piece = piece;
  return o;
};

export function buildGloveBox(THREE, { part, add, mat, m, hang }, { lower, dark, deep, mark }, UP) {
  const box = (id) => {
    const g = new THREE.Group();
    g.userData = { id };
    g.position.y = UP;
    part(id, id === 'glove-box' ? -260 : -300, 120, id === 'glove-box' ? -420 : -560).add(g);
    return g;
  };
  const g = box('glove-box'),
    { left, right, low, high } = DOOR,
    wide = right - left,
    middle = (left + right) / 2,
    BACK = 1085,
    // the lamp warms the inside of the box
    lit = mat(0x4a4038, 0, 0.9);
  lit.emissive?.set(0x6b4218);
  lit.emissiveIntensity = 0.4;
  const wall = (w, h, d, x, y, z) => add(g, new THREE.BoxGeometry(w, h, d), lit, x, y, z);
  const deepness = BACK - 890,
    z = (BACK + 890) / 2;
  wall(wide - 8, 3, BACK - 915, middle, low + 6, (BACK + 915) / 2);
  wall(wide - 8, 3, deepness, middle, high - 2, z);
  for (const x of [left + 4, right - 4]) wall(3, high - low - 8, deepness - 30, x, (low + high) / 2 + 2, z + 15);
  wall(wide - 8, high - low - 6, 3, middle, (low + high) / 2 + 2, BACK);
  const lamp = mat(0xffe2b0, 0, 0.5);
  lamp.emissive?.set(0xffc46a);
  named(add(g, new THREE.BoxGeometry(44, 5, 18), lamp, middle, high - 6, 935), 'light');

  // the knob on the back wall: turn it from 0 to the snowflake and cold air comes through the hole
  const face = new THREE.Group();
  face.userData = { id: 'glove-box' };
  face.position.set(left + 62, (low + high) / 2 + 12, BACK - 3);
  face.rotation.y = PI;
  g.add(face);
  const rim = new THREE.Shape();
  steps(0, PI * 2, 60).forEach((a, i) => {
    const r = 25 - 1.5 * Math.max(0, Math.cos(a * 10)) ** 2; // dips for the fingers
    rim[i ? 'lineTo' : 'moveTo'](r * Math.cos(a), r * Math.sin(a));
  });
  const ringHole = new THREE.Path().absarc(0, 0, 18, 0, PI * 2, true);
  rim.holes.push(ringHole);
  named(add(face, new THREE.ExtrudeGeometry(rim, { depth: 14, bevelEnabled: false }), deep), 'cooling knob');
  const dish = new THREE.Shape().absarc(0, 0, 18, 0, PI * 2);
  dish.holes.push(new THREE.Path().absarc(0, 10, 7, 0, PI * 2, true));
  named(
    add(face, new THREE.ExtrudeGeometry(dish, { depth: 7, bevelEnabled: false, curveSegments: 20 }), deep),
    'cooling knob',
  );
  const line = (w, h, x, y, turn = 0) => {
    add(face, new THREE.BoxGeometry(w, h, 0.6), mark, x, y, 7.4).rotation.z = turn;
  };
  for (const a of [0, PI / 3, -PI / 3]) line(1, 8, 2, -11, a); // the snowflake
  add(face, new THREE.TorusGeometry(2.3, 0.5, 4, 16), mark, -9, -1, 7.4).scale.set(0.75, 1.2, 1); // the 0
  line(0.9, 6, -6, -7, 0.6);

  // the door follows the dashboard, with a finger pull near its top edge
  const door = hang(g, 'glove-box'),
    rows = steps(low + 2, high - 2, 8);
  const sheet = (inset, back, material) =>
    add(
      door,
      skin(
        THREE,
        rows.map((y) => steps(left + inset, right - inset, 10).map((x) => [x, y, faceAt(y) + back])),
      ),
      material,
    );
  named(sheet(3, 0, lower), 'door');
  sheet(10, 14, dark);
  for (const [w, h, x, y] of [
    [wide - 6, 14, middle, high - 3],
    [wide - 6, 14, middle, low + 3],
  ])
    add(door, new THREE.BoxGeometry(w, 2, h), dark, x, y, faceAt(y) + 7);
  named(add(door, new THREE.BoxGeometry(62, 13, 5), deep, -250, 514, faceAt(514) - 2), 'handle');
  // the cheeks at each side, which stop what is inside from sliding out
  const cheek = new THREE.Shape([
    new THREE.Vector2(0, low + 8),
    new THREE.Vector2(0, high - 10),
    new THREE.Vector2(26, high - 14),
    new THREE.Vector2(62, low + 12),
  ]);
  for (const x of [left + 14, right - 14])
    add(door, new THREE.ExtrudeGeometry(cheek, { depth: 3, bevelEnabled: false }).rotateY(-PI / 2), dark, x, 0, 898);

  // a standard bottle, lying with its neck toward the middle of the truck
  const wine = box('wine-bottle'),
    R = 37,
    glass = mat(0x14251a, 0.1, 0.18),
    foil = mat(0x7d1420, 0.3, 0.4),
    paper = mat(0xe9e2d0, 0, 0.85),
    at = [middle - 150, low + 8 + R, 990];
  // drawn standing up, from its bottom, so wine.js can take it out and pour it
  const lying = named(new THREE.Group(), 'bottle of wine');
  lying.userData.id = 'wine-bottle';
  lying.position.set(...at);
  lying.rotation.z = -PI / 2;
  wine.add(lying);
  const turned = (points, seg, material) =>
    add(
      lying,
      new THREE.LatheGeometry(
        points.map(([r, y]) => new THREE.Vector2(r, y)),
        seg,
      ),
      material,
    );
  turned(
    [
      [0, 6],
      [22, 2],
      [R - 3, 0],
      [R, 4],
      [R, 186],
      [33, 204],
      [20, 224],
      [15, 240],
      [14.5, 252],
    ],
    32,
    glass,
  );
  turned(
    [
      [15, 242],
      [15.4, 290],
      [16.6, 291],
      [16.6, 299],
      [14, 300],
      [10, 299],
      [10, 270],
      [0, 270],
    ],
    24,
    foil,
  );
  named(add(lying, new THREE.CylinderGeometry(10, 10, 20, 12), mat(0xb98d5c, 0, 0.9), 0, 289, 0), 'cork');
  turned(
    [
      [R + 0.3, 62],
      [R + 0.3, 158],
    ],
    32,
    paper,
  );
  add(lying, new THREE.BoxGeometry(26, 3, 1), foil, -4, 110, -R - 0.6);
  for (const s of steps(0, 1, 2)) add(lying, new THREE.BoxGeometry(34, 1.4, 1), m.black, 0, 128 + s * 12, -R - 0.4);
}

// The carpeted box under the front passenger seat, and the drawer in it. x is the middle of the seat.
export const DRAWER = { x: -392, wide: 300, low: 158, high: 236, front: 466 };
export function buildDrawer(THREE, { part, add, mat, extrude, round, hang, pipe }, { dark }, ahead) {
  const holder = new THREE.Group();
  holder.userData = { id: 'seat-drawer' };
  holder.position.z = ahead;
  part('seat-drawer', -160, 0, 420).add(holder);
  const g = hang(holder, 'seat-drawer'),
    { x, wide, low, high, front } = DRAWER,
    grey = mat(0x54585b, 0, 0.7),
    black = mat(0x1b1c1e, 0, 0.75),
    LONG = 330;
  const box = (w, h, d, material, ...at) => add(g, new THREE.BoxGeometry(w, h, d), material, ...at);
  named(box(wide - 24, 4, LONG, black, x, low + 6, front - LONG / 2 - 6), 'tray');
  for (const s of [-1, 1]) {
    box(4, 56, LONG, black, x + s * (wide / 2 - 14), low + 32, front - LONG / 2 - 6);
    box(12, 4, LONG, black, x + s * (wide / 2 - 10), low + 60, front - LONG / 2 - 6); // the rails
    for (const z of [70, 160, 250]) box(6, 1, 34, dark, x + s * (wide / 2 - 10), low + 62.5, front - z);
  }
  box(wide - 24, 56, 4, black, x, low + 32, front - LONG - 6);
  // fine ribs on the floor of the tray
  for (const z of steps(40, LONG - 30, 9)) box(wide - 60, 1, 2, dark, x, low + 8.4, front - z);
  // the front, with a square handle set into it on the door's side
  const panel = round(wide, high - low, 9),
    grip = new THREE.Path();
  const [a, b, c, d] = [-wide / 2 + 46, -wide / 2 + 112, -22, 20];
  grip.moveTo(a, c).lineTo(a, d).lineTo(b, d).lineTo(b, c).lineTo(a, c);
  panel.holes.push(grip);
  named(add(g, extrude(panel, 10, 2, 5), grey, x, (low + high) / 2, front + 2), 'front');
  box(66, 42, 3, black, x + (a + b) / 2, (low + high) / 2 - 1, front - 6);
  box(66, 8, 9, grey, x + (a + b) / 2, (low + high) / 2 + 15, front);

  // the hose that fills a tire from the truck's own air, coiled in the drawer with its gauge in the middle
  const inside = new THREE.Group();
  inside.userData = { id: 'air-hose' };
  inside.position.z = ahead;
  part('air-hose', -160, 130, 420).add(inside);
  const held = hang(inside, 'seat-drawer'),
    floor = low + 9,
    middle = front - 150,
    turns = steps(0, 1, 30).map((t) => {
      const r = 102 - 16 * t,
        angle = t * 2.6 * 2 * Math.PI;
      return [x + Math.cos(angle) * r, floor + 6 + 22 * t, middle + Math.sin(angle) * r];
    });
  pipe(held, black, turns, 5, 90, 6);
  const gauge = add(held, new THREE.CylinderGeometry(27, 27, 20, 24), black, x, floor + 11, middle);
  named(gauge, 'gauge');
  add(held, new THREE.CylinderGeometry(23, 23, 1, 24), mat(0xe9ebe8, 0, 0.5), x, floor + 21.5, middle);
  add(held, new THREE.BoxGeometry(2, 1, 20), mat(0xb3261e, 0, 0.5), x + 4, floor + 22.5, middle - 5).rotation.y = -0.5;
  add(
    held,
    new THREE.CylinderGeometry(6, 6, 46, 10).rotateX(Math.PI / 2),
    mat(0xb9975b, 0.7, 0.35),
    x,
    floor + 9,
    middle + 48,
  );
}

// how bright each height of the glowing bottle is, from its bottom to its neck: the middle is brightest
function glowMap(THREE) {
  const tall = 64,
    data = new Uint8Array(tall * 4);
  for (let i = 0; i < tall; i++) {
    const near = Math.exp(-(((i / (tall - 1) - 0.42) / 0.3) ** 2)),
      v = Math.round(255 * (0.5 + 0.5 * near));
    data.set([v, v, v, 255], i * 4);
  }
  const map = new THREE.DataTexture(data, 1, tall);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

// A 32 ounce narrow mouth Nalgene in the passenger's cup holder; [x, y, z] is the middle of the cup's rim. It glows in the dark.
export function buildCupBottle(THREE, k, [x, y, z]) {
  const milky = k.mat(0x2fc79a, 0, 0.35);
  milky.emissive.set(0x00f4b0);
  milky.emissiveIntensity = 0.52;
  milky.emissiveMap = glowMap(THREE);
  milky.userData.glow = true;
  const bottle = buildNalgene(THREE, k, k.part('cup-bottle', 0, 300, 0), {
    mouth: 'narrow',
    name: 'bottle',
    body: milky,
    cap: k.mat(0x15171a, 0, 0.5),
    mark: k.mat(0x17795c, 0, 0.6),
    at: [x, y - 62, z], // it sits down into the cup
    spin: -Math.PI / 2, // the picture faces the passenger, and the strap points to the front
    art: { material: printShop(THREE, k.mat).art('reader', 1), size: 92, low: 69 },
  });
  bottle.userData.spill = { color: 0x00f7b4, strength: 0.16, reach: 0.9, up: 150 }; // the light it throws, in meters; up is in millimeters
}
