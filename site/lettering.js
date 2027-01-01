// lettering.js: the wide, heavy letters VW puts on the back of the truck, drawn by eye from a photo of the badge.
// Each letter is an outline 1 high, with its own width and sometimes a hole.
const arc = (cx, cy, rx, ry, from, to, n = 18) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / n) * Math.PI) / 180;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
  });
const ring = (cx, cy, rx, ry, n = 18) => arc(cx, cy, rx, ry, 0, 360 - 360 / n, n - 1);

export const WIDE = {
  T: {
    w: 1.1,
    line: [
      [0, 1],
      [1.1, 1],
      [1.1, 0.74],
      [0.71, 0.74],
      [0.71, 0],
      [0.39, 0],
      [0.39, 0.74],
      [0, 0.74],
    ],
  },
  O: { w: 1.26, line: ring(0.63, 0.5, 0.63, 0.52, 28), holes: [ring(0.63, 0.5, 0.3, 0.26)] },
  U: {
    w: 1.2,
    line: [
      [0, 1],
      ...arc(0.6, 0.42, 0.6, 0.44, 180, 360),
      [1.2, 1],
      [0.88, 1],
      ...arc(0.6, 0.42, 0.28, 0.19, 360, 180, 12),
      [0.32, 1],
    ],
  },
  A: {
    w: 1.36,
    line: [
      [0, 0],
      [0.48, 1],
      [0.88, 1],
      [1.36, 0],
      [1.01, 0],
      [0.93, 0.19],
      [0.43, 0.19],
      [0.35, 0],
    ],
    holes: [
      [
        [0.53, 0.41],
        [0.68, 0.76],
        [0.83, 0.41],
      ],
    ],
  },
  R: {
    w: 1.2,
    line: [
      [0, 0],
      [0, 1],
      ...arc(0.8, 0.7, 0.34, 0.3, 90, -75, 12),
      [1.2, 0],
      [0.82, 0],
      [0.54, 0.36],
      [0.32, 0.36],
      [0.32, 0],
    ],
    holes: [[[0.32, 0.58], [0.32, 0.78], ...arc(0.72, 0.68, 0.1, 0.1, 90, -90, 8)]],
  },
  E: {
    w: 1,
    line: [
      [0, 0],
      [0, 1],
      [1, 1],
      [1, 0.77],
      [0.32, 0.77],
      [0.32, 0.61],
      [0.92, 0.61],
      [0.92, 0.39],
      [0.32, 0.39],
      [0.32, 0.23],
      [1, 0.23],
      [1, 0],
    ],
  },
  G: {
    w: 1.26,
    line: [
      ...arc(0.64, 0.5, 0.64, 0.52, 42, 300, 24),
      [1.26, 0.12],
      [1.26, 0.57],
      [0.7, 0.57],
      [0.7, 0.37],
      [0.94, 0.37],
      [0.94, 0.28],
      ...arc(0.64, 0.5, 0.31, 0.26, 310, 42, 18),
    ],
  },
  V: {
    w: 1.32,
    line: [
      [0, 1],
      [0.36, 1],
      [0.66, 0.34],
      [0.96, 1],
      [1.32, 1],
      [0.84, 0],
      [0.48, 0],
    ],
  },
  8: {
    w: 1.12,
    line: [...arc(0.56, 0.29, 0.56, 0.31, 129.3, 410.7, 22), ...arc(0.56, 0.76, 0.48, 0.26, -62, 242, 18)],
    holes: [ring(0.56, 0.28, 0.24, 0.11, 14), ring(0.56, 0.76, 0.2, 0.095, 14)],
  },
};
const GAP = 0.12;

// The letters of a word as [shape centered on its own middle, where that middle is across the word]. Sizes are in mm.
export function wideWord(THREE, text, size) {
  let x = 0;
  return [...text].map((c) => {
    const { w, line, holes = [] } = WIDE[c],
      points = (list) => list.map(([a, b]) => new THREE.Vector2((a - w / 2) * size, (b - 0.5) * size)),
      shape = new THREE.Shape(points(line));
    shape.holes = holes.map((h) => new THREE.Path(points(h)));
    const at = (x + w / 2) * size;
    x += w + GAP;
    return [shape, at];
  });
}
