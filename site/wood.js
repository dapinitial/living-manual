// Dark walnut with a grain, drawn here pixel by pixel. The grain runs along x, or along y when turned.
const WIDE = 128,
  TALL = 128;

export function walnut(THREE, mat, turned = false) {
  const data = new Uint8Array(WIDE * TALL * 4),
    wave = (x, y, a, b) => Math.sin((2 * Math.PI * (a * x)) / WIDE + (2 * Math.PI * (b * y)) / TALL);
  for (let y = 0; y < TALL; y++)
    for (let x = 0; x < WIDE; x++) {
      // long lines that wander a little, with finer ones between them
      const bend = y + 5 * wave(x, y, 1, 1) + 2.5 * wave(x, y, 2, -1),
        wide = 0.5 + 0.5 * Math.sin((2 * Math.PI * 5 * bend) / TALL),
        fine = 0.5 + 0.5 * Math.sin((2 * Math.PI * 23 * bend) / TALL + 2 * wave(x, y, 3, 0)),
        light = 0.25 + 0.5 * wide + 0.25 * fine;
      data.set([38 + 50 * light, 21 + 27 * light, 13 + 15 * light, 255].map(Math.round), (y * WIDE + x) * 4);
    }
  const map = new THREE.DataTexture(data, WIDE, TALL);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  // the shapes give their places in millimeters
  map.repeat.set(1 / 340, 1 / 62);
  if (turned) map.rotation = Math.PI / 2;
  map.needsUpdate = true;
  const wood = mat(0xffffff, 0.05, 0.24);
  wood.map = map;
  return wood;
}
