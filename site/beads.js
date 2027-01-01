// beads.js: the wooden bead covers that hang over the front seats. Millimeters, in each seat's own space (see seats.js).
// Drawn from a photo the owner sent. The size of the beads and the width of the cover are estimates.
const PI = Math.PI;
const mix = (a, b, t) => a + (b - a) * t;
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n));
const PITCH = 17; // from one bead to the next
const TILE = 4; // beads across one picture, which repeats

// the picture of 16 beads on their cords: their color, and which way their surface faces
function picture(THREE, material) {
  material.alphaTest = 0.5;
  if (typeof document === 'undefined') return material;
  const size = 256,
    bead = size / TILE;
  const canvas = () => Object.assign(document.createElement('canvas'), { width: size, height: size });
  const [color, bump] = [canvas(), canvas()],
    [c, b] = [color, bump].map((x) => x.getContext('2d')),
    paint = c.createImageData(size, size),
    tilt = b.createImageData(size, size);
  const WOOD = [
    [92, 51, 27],
    [74, 40, 21],
    [108, 63, 34],
    [84, 45, 25],
    [66, 36, 20],
  ];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4,
        [col, row] = [Math.floor(x / bead), Math.floor(y / bead)],
        u = ((x + 0.5) / bead - col) * 2 - 1,
        v = ((y + 0.5) / bead - row) * 2 - 1,
        r = Math.hypot(u, v) / 0.97,
        wood = WOOD[(col * 3 + row * 7) % WOOD.length],
        grain = 1 + 0.1 * Math.sin(v * 9 + col * 2 + Math.sin(u * 4)),
        on = r < 1,
        cord = !on && Math.min(Math.abs(u), Math.abs(v)) < 0.16;
      const shade = on ? grain * (1 - 0.5 * r ** 4) : 1;
      const rgb = on ? wood.map((w) => w * shade) : [205, 200, 188];
      paint.data.set([...rgb, on || cord ? 255 : 0], i);
      tilt.data.set(
        on ? [128 + u * 118, 128 - v * 118, 128 + 127 * Math.sqrt(1 - r * r), 255] : [128, 128, 255, 255],
        i,
      );
    }
  c.putImageData(paint, 0, 0);
  b.putImageData(tilt, 0, 0);
  material.map = new THREE.CanvasTexture(color);
  material.map.colorSpace = THREE.SRGBColorSpace;
  material.normalMap = new THREE.CanvasTexture(bump);
  for (const t of [material.map, material.normalMap]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
  }
  return material;
}

// seats: for each front seat, the group its cushion is in and the group its back is in, and where its surface is
// bottoms: on the back seat, one strip runs across the cushions, in two pieces where the seat splits
export function buildBeads(THREE, { add, mat }, seats, bottoms) {
  const wood = picture(THREE, mat(0xffffff, 0, 0.38));
  if (!wood.map) wood.color.set(0x5c331b);
  // a strip of beads: rows of [place along it, half its width], with a whole number of beads across
  const strip = (g, rows, beads, at) => {
    const across = steps(-1, 1, 12),
      geo = new THREE.BufferGeometry(),
      points = rows.map(([v, half]) => across.map((q) => at(v, q * half)));
    let along = 0;
    const uv = points.flatMap((row, i) => {
      if (i) along += new THREE.Vector3(...row[6]).distanceTo(new THREE.Vector3(...points[i - 1][6]));
      return across.flatMap((q) => [((q + 1) / 2) * (beads / TILE), along / PITCH / TILE]);
    });
    geo.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(2), 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const index = [];
    for (let r = 0; r + 1 < rows.length; r++)
      for (let c = 0; c < 12; c++) {
        const i = r * 13 + c;
        index.push(i, i + 1, i + 13, i + 1, i + 14, i + 13);
      }
    geo.setIndex(index);
    geo.computeVertexNormals();
    return add(g, geo, wood);
  };
  const ease = (t) => t * t * (3 - 2 * t);
  for (const { x, half, g, at } of bottoms)
    strip(
      g,
      steps(0.04, 0.9, 16).map((v) => [v, half]),
      Math.round((half * 2) / PITCH),
      (v, q) => at(v, q, x),
    );
  for (const { x, cushion, back, sit, lean } of seats) {
    // narrower where the cushion meets the back
    strip(
      cushion,
      steps(0.015, 0.95, 20).map((v) => [v, mix(196, 158, ease(v))]),
      22,
      (v, q) => sit(v, q, x),
    );
    strip(
      back,
      steps(0.05, 0.9, 20).map((v) => [
        v,
        158 + 32 * Math.sin(PI * Math.min(1, v * 1.15)) ** 0.8 * (v < 0.87 ? 1 : 0.95),
      ]),
      22,
      lean,
    );
  }
}
