// The front seats: a cushion and a back with stitched channels across the middle and raised sides, and a headrest on two posts.
// Drawn from photos. The sizes are estimates.
import { buildBeads } from './beads.js';
import { skin } from './skin.js';
import { DRAWER } from './stowage.js';

export const AHEAD = 90; // about the middle of the seat's travel
export const LEATHER = 0x1b1b1d; // black, as in the owner's truck

const PI = Math.PI;
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};
// places across the seat, closer together where the side rises
const ACROSS = [-1, -0.97, -0.9, -0.8, -0.7, -0.62, -0.57, -0.3, 0, 0.3, 0.57, 0.62, 0.7, 0.8, 0.9, 0.97, 1];
// how much the side stands up at u, and how far it drops at the very edge
const side = (u) => ease((Math.abs(u) - 0.58) / 0.2) - 1.9 * Math.max(0, (Math.abs(u) - 0.8) / 0.2) ** 2.4;
const withChannels = (from, to, channels) =>
  [...from, ...channels.flatMap((v) => [v - 0.022, v - 0.008, v, v + 0.008, v + 0.022]), ...to].sort((a, b) => a - b);
const channel = (v, u, channels) =>
  Math.abs(u) > 0.59 ? 0 : Math.max(0, ...channels.map((c) => 1 - (Math.abs(v - c) / 0.022) ** 0.8));

export function buildSeats(THREE, { part, add, extrude, round, mat, m, hang }, { leather, dark, red }) {
  const both = part('seats-front', 0, 420, 0);
  const named = (o, piece) => {
    o.userData.piece = piece;
    return o;
  };
  const covered = [], // where the wooden bead covers go
    beads = hang(part('seat-beads', 0, 760, 120), 'beads');
  for (const s of [-1, 1]) {
    const x = s * 372,
      half = 252,
      front = new THREE.Group();
    front.userData = { id: 'seats-front' };
    front.position.z = AHEAD;
    (s > 0 ? hang(both, 'driver-seat') : both).add(front); // the driver's tips back
    // the cushion: v runs from the front edge to the back
    const lines = [0.3, 0.46, 0.62, 0.78];
    const top = (v) => 398 - 14 * v - 70 * Math.max(0, (0.14 - v) / 0.14) ** 2.2;
    add(
      front,
      skin(
        THREE,
        withChannels([0, 0.02, 0.05, 0.1, 0.17, 0.24], [0.9, 1], lines).map((v) => {
          const z = mix(478, -20, v) + 8 * Math.sin(PI * Math.min(1, v * 3));
          return [
            [x - half + 6, 262, z],
            ...ACROSS.map((u) => [x + u * half, top(v) + side(u) * 30 - channel(v, u, lines) * 7, z]),
            [x + half - 6, 262, z],
          ];
        }),
      ),
      leather,
    );
    add(front, extrude(round(496, 92, 20), 10, 3, 4), leather, x, 300, 470);
    // the base, with the switches on the door side
    add(front, new THREE.BoxGeometry(470, 50, 440), dark, x, 262, 225);
    const out = x + s * (half - 2);
    named(add(front, extrude(round(190, 52, 14), 8, 2, 4).rotateY((s * PI) / 2), dark, out, 312, 250), 'switches');
    for (const [dz, w] of [
      [-56, 40],
      [4, 52],
      [58, 22],
    ])
      add(front, extrude(round(w, 16, 7), 10, 2, 4).rotateY((s * PI) / 2), m.black, out + s * 5, 314, 250 + dz);
    // a carpeted skirt down to the rails
    if (s > 0) add(front, new THREE.BoxGeometry(430, 92, 450), dark, x, 196, 240);
    else {
      // on the passenger's side it is hollow, and a drawer slides out of it
      const mid = DRAWER.x,
        [a, b] = [x - 215, x + 215],
        [c, d] = [mid - DRAWER.wide / 2, mid + DRAWER.wide / 2];
      add(front, new THREE.BoxGeometry(430, 4, 450), dark, x, 240, 240);
      for (const q of [a + 2, b - 2]) add(front, new THREE.BoxGeometry(4, 88, 450), dark, q, 194, 240);
      add(front, new THREE.BoxGeometry(430, 88, 4), dark, x, 194, 17);
      for (const [l, r] of [
        [a, c],
        [d, b],
      ])
        add(front, new THREE.BoxGeometry(r - l, 88, 6), dark, (l + r) / 2, 194, 462);
    }
    for (const q of [-1, 1]) add(front, new THREE.BoxGeometry(34, 18, 520), m.steel, x + q * 190, 140, 200);
    add(front, new THREE.BoxGeometry(16, 90, 34), dark, x - s * 262, 385, 20).rotation.x = -0.2;
    add(front, new THREE.BoxGeometry(18, 20, 36), red, x - s * 262, 432, 11).rotation.x = -0.2;

    // the back leans: up runs along it, out points at the person's chest
    const back = new THREE.Group();
    back.userData = { id: 'seats-front' };
    back.position.set(x, 372, -22);
    back.rotation.x = -0.25;
    front.add(back);
    const TALL = 590,
      flutes = [0.2, 0.33, 0.46, 0.59, 0.72];
    const rows = withChannels([0, 0.06, 0.13], [0.8, 0.87, 0.93, 0.965, 0.985, 1], flutes).map((v) => {
      const close = Math.sqrt(Math.max(0, 1 - Math.max(0, (v - 0.9) / 0.1) ** 2)),
        wide = (half - 6 - 34 * ease((v - 0.45) / 0.5)) * (0.72 + 0.28 * close),
        low = 1 - 0.55 * ease((v - 0.55) / 0.35);
      const face = ACROSS.map((u) => [
        u * wide,
        v * TALL,
        mix(14, 52 + side(u) * 46 * low - channel(v, u, flutes) * 7, 0.15 + 0.85 * close),
      ]);
      const behind = [1, 0.85, 0.4, -0.4, -0.85, -1].map((u) => [
        u * wide,
        v * TALL,
        mix(8, -52 + 34 * Math.abs(u) ** 4, 0.1 + 0.9 * close),
      ]);
      return [...face, ...behind, face[0]];
    });
    rows.push(rows.at(-1).map(([a, b]) => [a, b, 11])); // closed along the top
    add(back, skin(THREE, rows), leather);
    // the pocket on the back
    add(back, extrude(round(330, 250, 30), 8, 3, 6), leather, 0, 230, -62);
    for (const q of [-1, 1]) add(back, new THREE.CylinderGeometry(6, 6, 70, 14), m.zinc, q * 62, TALL + 20, 6);
    const head = steps(0, PI, 12).map((a) => {
      const up = TALL + 118 - 88 * Math.cos(a),
        r = Math.sin(a) ** 0.42;
      return steps(0, 2 * PI, 22).map((b) => [
        142 * Math.max(0.01, r) * Math.sign(Math.cos(b)) * Math.abs(Math.cos(b)) ** 0.6,
        up,
        12 + 54 * Math.max(0.01, r) * Math.sign(Math.sin(b)) * Math.abs(Math.sin(b)) ** 0.75,
      ]);
    });
    named(add(back, skin(THREE, head), leather), 'headrest');
    // the same two places for the beads, which tip with the seat
    const over = new THREE.Group(),
      behind = new THREE.Group();
    over.userData = behind.userData = { id: 'seat-beads' };
    over.position.copy(front.position);
    behind.position.copy(back.position);
    behind.rotation.copy(back.rotation);
    over.add(behind);
    (s > 0 ? hang(beads, 'driver-seat') : beads).add(over);
    covered.push({
      x,
      cushion: over,
      back: behind,
      sit: (v, q, mid) => [
        mid + q,
        top(v) + side(q / half) * 30 + 9,
        mix(478, -20, v) + 8 * Math.sin(PI * Math.min(1, v * 3)),
      ],
      lean: (v, q) => {
        const close = Math.sqrt(Math.max(0, 1 - Math.max(0, (v - 0.9) / 0.1) ** 2)),
          wide = (half - 6 - 34 * ease((v - 0.45) / 0.5)) * (0.72 + 0.28 * close),
          low = 1 - 0.55 * ease((v - 0.55) / 0.35);
        return [q, v * TALL, 61 + side(q / wide) * 46 * low];
      },
    });
  }
  // one strip across the back cushions, split where they split, so each side flips and comes out with its cushion. See cargo.js for the cushions
  const bottoms = [
    ['left', 337, 212],
    ['right', -217, 332],
  ].map(([where, x, half]) => ({
    x,
    half,
    g: hang(hang(beads, 'seat-bottoms'), `seat-base-${where}`),
    at: (v, q) => {
      const z = mix(-312, -740, v);
      return [x + q, 455 + (z + 526) * 0.05 - 14 * Math.max(0, (0.08 - v) / 0.08) ** 2, z];
    },
  }));
  buildBeads(THREE, { add, mat }, covered, bottoms);
}
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n));
