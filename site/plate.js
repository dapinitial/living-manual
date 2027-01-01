// The license plate. It is drawn on a canvas: a plain one for the stock truck, or the owner's own if the build names it.
// The letters are strokes on a grid 4 wide and 8 high, because a plate is stamped in its own letters and not in a font.
// The scene on the national parks plate is our own drawing of the idea, mountains in mist at dawn, not a copy of the state's.
const O = '0,1 1,0 3,0 4,1 4,7 3,8 1,8 0,7 0,1';
const GLYPHS = {
  A: ['0,8 0,2 1.2,0 2.8,0 4,2 4,8', '0,5 4,5'],
  B: ['0,0 3,0 4,1 4,3 3,4 4,5 4,7 3,8 0,8 0,0', '0,4 3,4'],
  C: ['4,1.5 4,1 3,0 1,0 0,1 0,7 1,8 3,8 4,7 4,6.5'],
  D: ['0,0 2.8,0 4,1.4 4,6.6 2.8,8 0,8 0,0'],
  E: ['4,0 0,0 0,8 4,8', '0,4 3,4'],
  F: ['4,0 0,0 0,8', '0,4 3,4'],
  G: ['4,1.5 4,1 3,0 1,0 0,1 0,7 1,8 3,8 4,7 4,4.5 2.4,4.5'],
  H: ['0,0 0,8', '4,0 4,8', '0,4 4,4'],
  I: ['2,0 2,8'],
  J: ['4,0 4,7 3,8 1,8 0,7 0,6'],
  K: ['0,0 0,8', '4,0 0,4.8', '1.3,3.4 4,8'],
  L: ['0,0 0,8 4,8'],
  M: ['0,8 0,0 2,4.5 4,0 4,8'],
  N: ['0,8 0,0 4,8 4,0'],
  O: [O],
  P: ['0,8 0,0 3,0 4,1 4,3.5 3,4.5 0,4.5'],
  Q: [O, '2.4,5.8 4.2,8.4'],
  R: ['0,8 0,0 3,0 4,1 4,3.2 3,4.2 0,4.2', '2,4.2 4,8'],
  S: ['4,1.5 4,1 3,0 1,0 0,1 0,3 1,4 3,4 4,5 4,7 3,8 1,8 0,7 0,6.5'],
  T: ['0,0 4,0', '2,0 2,8'],
  U: ['0,0 0,7 1,8 3,8 4,7 4,0'],
  V: ['0,0 2,8 4,0'],
  W: ['0,0 1,8 2,3.5 3,8 4,0'],
  X: ['0,0 4,8', '4,0 0,8'],
  Y: ['0,0 2,4 4,0', '2,4 2,8'],
  Z: ['0,0 4,0 0,8 4,8'],
  0: [O],
  1: ['0.8,1.4 2,0 2,8'],
  2: ['0,1.5 0,1 1,0 3,0 4,1 4,3 0,8 4,8'],
  3: ['0,1 1,0 3,0 4,1 4,3 3,4 1.6,4', '3,4 4,5 4,7 3,8 1,8 0,7'],
  4: ['3,8 3,0 0,5.5 4,5.5'],
  5: ['4,0 0,0 0,3.5 3,3.5 4,4.5 4,7 3,8 1,8 0,7'],
  6: ['4,1 3,0 1,0 0,1 0,7 1,8 3,8 4,7 4,5 3,4 0,4'],
  7: ['0,0 4,0 1.5,8'],
  8: ['1,4 0,3 0,1 1,0 3,0 4,1 4,3 3,4 1,4 0,5 0,7 1,8 3,8 4,7 4,5 3,4'],
  9: ['4,4 1,4 0,3 0,1 1,0 3,0 4,1 4,7 3,8 1,8 0,7'],
};
export const WIDE = 1024;
export const TALL = 512;

// Every stroke of a word, fitted into a box: lists of points, in the canvas's own pixels.
export function strokes(text, { x, y, wide, tall, gap = 1.9 }) {
  const across = wide / Math.max(1, text.length * 4 + (text.length - 1) * gap);
  return [...text].flatMap((letter, i) => {
    if (letter === ' ') return [];
    const glyph = GLYPHS[letter];
    if (!glyph) throw new Error(`A plate has no ${letter}`);
    return glyph.map((line) =>
      line.split(' ').map((at) => {
        const [a, b] = at.split(',').map(Number);
        return [x + (i * (4 + gap) + a) * across, y + (b / 8) * tall];
      }),
    );
  });
}
function write(c, text, box, thick) {
  c.lineWidth = thick;
  for (const line of strokes(text, box)) {
    c.beginPath();
    for (const [x, y] of line) c.lineTo(x, y);
    c.stroke();
  }
}

// a line of peaks across the plate: high is where it starts from the top, and rough is how tall its peaks are
function ridge(c, { high, rough, seed, color }) {
  const wave = (x, n) => Math.abs(((x * n + seed * 0.37 * n) % 2) - 1); // a zigzag from 0 to 1
  c.beginPath();
  c.moveTo(0, TALL);
  for (let i = 0; i <= 256; i++) {
    const x = i / 256,
      up = wave(x, 3.1) * 0.5 + wave(x, 7.3) * 0.28 + wave(x, 17.9) * 0.14 + wave(x, 41.3) * 0.08;
    c.lineTo(x * WIDE, high - up * rough);
  }
  c.lineTo(WIDE, TALL);
  const mist = c.createLinearGradient(0, high - rough, 0, high + 110);
  mist.addColorStop(0, color);
  mist.addColorStop(1, '#dfe2e8');
  c.fillStyle = mist;
  c.fill();
}
const DESIGNS = {
  'wa-national-parks'(c, { text }) {
    const sky = c.createLinearGradient(0, 0, 0, 260);
    sky.addColorStop(0, '#d9a3a6');
    sky.addColorStop(1, '#eddcdc');
    c.fillStyle = sky;
    c.fillRect(0, 0, WIDE, TALL);
    for (const r of [
      { high: 235, rough: 120, seed: 1.3, color: '#8f95a8' },
      { high: 300, rough: 115, seed: 4.9, color: '#6d7488' },
      { high: 385, rough: 105, seed: 8.2, color: '#596076' },
    ])
      ridge(c, r);
    c.fillStyle = c.strokeStyle = '#0b0c10';
    c.font = '700 84px Arial, Helvetica, sans-serif';
    c.textAlign = 'left';
    c.fillText('WASHINGTON', 66, 124, 560);
    c.lineWidth = 3; // where the month and year stickers go
    c.strokeRect(704, 58, 110, 76);
    c.strokeRect(814, 58, 110, 76);
    write(c, 'N', { x: 232, y: 212, wide: 46, tall: 78 }, 13);
    write(c, 'P', { x: 232, y: 326, wide: 46, tall: 78 }, 13);
    write(c, text, { x: 360, y: 186, wide: 590, tall: 224 }, 27);
    c.font = 'italic 700 39px Georgia, "Times New Roman", serif';
    c.textAlign = 'center';
    c.fillText('Preserve Our National Parks', WIDE / 2, 474, 530);
  },
};
export const isDesign = (name) => name in DESIGNS;

// tag is { design, text } from the build, or nothing for a plain plate
function draw(c, tag) {
  c.lineCap = c.lineJoin = 'round';
  c.fillStyle = '#d8dad8';
  c.fillRect(0, 0, WIDE, TALL);
  if (tag) DESIGNS[tag.design](c, tag);
  c.fillStyle = '#4a4d50'; // the bolts
  for (const x of [215, WIDE - 215])
    for (const y of [32, TALL - 32]) {
      c.beginPath();
      c.arc(x, y, 13, 0, Math.PI * 2);
      c.fill();
    }
}

// the printed face: a material to lay over the plate, and a way to change what it says (there is no canvas outside a browser)
export function plateFace(THREE, mat) {
  const face = mat(0xffffff, 0, 0.5);
  if (typeof document === 'undefined') return { face, say() {} };
  const canvas = document.createElement('canvas');
  canvas.width = WIDE;
  canvas.height = TALL;
  const c = canvas.getContext('2d'),
    map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.userData.sharp = true;
  face.map = map;
  const say = (tag) => {
    draw(c, tag);
    map.needsUpdate = true;
  };
  say();
  return { face, say };
}
