// The gauge cluster, drawn from a square photo of one from a US truck with the V8. Places are in mm from its middle, as the
// driver sees it: x to the right and y up. The photo gives the proportions, and the overall width is an estimate.
const WIDE = 352,
  TALL = 120,
  SHARP = 6; // pixels for each mm of the printed face
const DEG = Math.PI / 180;
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

// small is the count of short marks between two numbers, and half says whether the middle one is longer
export const GAUGES = [
  {
    id: 'oil',
    at: [-157.5, -36],
    r: 18,
    sweep: 118,
    min: 150,
    max: 350,
    small: 4,
    numbers: ['150', '200', '250', '300', '350'],
  },
  {
    id: 'tach',
    at: [-92, -6],
    r: 48.5,
    sweep: 143,
    min: 0,
    max: 8,
    small: 9,
    half: true,
    red: 6.5,
    label: '1/min x 1000',
    numbers: ['0', '1', '2', '3', '4', '5', '6', '7', '8'],
  },
  {
    id: 'coolant',
    at: [-24.5, -29.5],
    r: 18,
    sweep: 118,
    min: 120,
    max: 280,
    small: 3,
    red: 250,
    numbers: ['120', '160', '200', '240', '280'],
  },
  {
    id: 'fuel',
    at: [20, -29.5],
    r: 18,
    sweep: 118,
    min: 0,
    max: 1,
    small: 3,
    redBelow: 0.15,
    numbers: ['0', '1/4', '1/2', '3/4', '1/1'],
  },
  {
    id: 'speed',
    at: [88, -6],
    r: 48.5,
    sweep: 143,
    min: 0,
    max: 160,
    small: 3,
    label: 'mph',
    inner: { label: 'km/h', per: 1.609344, step: 20, max: 260 },
    numbers: ['0', '20', '40', '60', '80', '100', '120', '140', '160'],
  },
  {
    id: 'volts',
    at: [155, -36],
    r: 18,
    sweep: 118,
    min: 8,
    max: 16,
    small: 3,
    numbers: ['8', '10', '12', '14', '16'],
  },
];

// where a value is on its scale: 0 is straight up, and it turns clockwise
export const angleOf = (g, value) => ((value - g.min) / (g.max - g.min) - 0.5) * 2 * g.sweep * DEG;

// everything printed on the face. A test has no canvas, and there the face stays plain
function print(THREE) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = WIDE * SHARP;
  canvas.height = TALL * SHARP;
  const c = canvas.getContext('2d');
  c.scale(SHARP, SHARP);
  c.translate(WIDE / 2, TALL / 2);
  c.fillStyle = '#26282b';
  c.fillRect(-WIDE / 2, -TALL / 2, WIDE, TALL);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineCap = 'butt';
  const WHITE = '#eef1f2',
    RED = '#e0323c';
  const words = (text, x, y, size, color = WHITE, weight = 600) => {
    c.fillStyle = color;
    c.font = `italic ${weight} ${size}px "Avenir Next", Futura, "Helvetica Neue", Arial, sans-serif`;
    c.fillText(text, x, y);
  };
  // the display in the middle
  c.fillStyle = '#08090a';
  c.fillRect(-36, -51.5, 67, 57);
  c.fillStyle = '#1b1d1c';
  c.fillRect(-32, -48, 61, 52.5);
  for (const g of GAUGES) {
    const big = g.r > 30;
    c.save();
    c.translate(g.at[0], -g.at[1]);
    const shade = c.createRadialGradient(0, 0, 0, 0, 0, g.r);
    shade.addColorStop(0, '#1a2136');
    shade.addColorStop(1, '#10141f');
    c.fillStyle = shade;
    c.beginPath();
    c.arc(0, 0, g.r, 0, Math.PI * 2);
    c.fill();
    const out = g.r * (big ? 0.81 : 0.86);
    const mark = (a, from, to, wide, color) => {
      c.strokeStyle = color;
      c.lineWidth = wide;
      c.beginPath();
      c.moveTo(Math.sin(a) * from, -Math.cos(a) * from);
      c.lineTo(Math.sin(a) * to, -Math.cos(a) * to);
      c.stroke();
    };
    const count = (g.numbers.length - 1) * (g.small + 1);
    steps(g.min, g.max, count).forEach((value, i) => {
      const main = i % (g.small + 1) === 0,
        long = g.half && i % (g.small + 1) === (g.small + 1) / 2,
        red = value >= (g.red ?? Infinity) - 1e-9 || value <= (g.redBelow ?? -Infinity);
      mark(
        angleOf(g, value),
        out - g.r * (main ? 0.1 : long ? 0.085 : 0.06),
        out,
        (big ? 0.55 : 0.35) * (main ? 2 : 1),
        red ? RED : WHITE,
      );
    });
    g.numbers.forEach((text, i) => {
      const a = angleOf(g, g.min + ((g.max - g.min) * i) / (g.numbers.length - 1)),
        at = g.r * (big ? 0.63 : 0.57);
      words(text, Math.sin(a) * at, -Math.cos(a) * at, big ? 6.2 : 3.7);
    });
    if (g.label) words(g.label, 0, g.r * 0.72, 4);
    if (g.inner) {
      for (const v of steps(0, g.inner.max, g.inner.max / g.inner.step)) {
        const a = angleOf(g, v / g.inner.per);
        if (Math.abs(a) > g.sweep * DEG + 0.05) continue;
        mark(a, g.r * 0.5, g.r * 0.515, 0.8, WHITE);
        if (v) words(String(v), Math.sin(a) * g.r * 0.41, -Math.cos(a) * g.r * 0.41, 3);
      }
      words(g.inner.label, 0, g.r * 0.58, 2.4);
    }
    c.restore();
  }
  // small pictures on the four little gauges
  const draw = (id, f) => {
    const g = GAUGES.find((q) => q.id === id);
    c.save();
    c.translate(g.at[0], -g.at[1] + 9.5);
    c.strokeStyle = c.fillStyle = WHITE;
    c.lineWidth = 0.45;
    f();
    c.restore();
  };
  const path = (...points) => {
    c.beginPath();
    points.forEach(([x, y], i) => {
      c[i ? 'lineTo' : 'moveTo'](x, y);
    });
    c.stroke();
  };
  draw('volts', () => {
    c.strokeRect(-2.8, -1.4, 5.6, 3.4);
    c.fillRect(-2.2, -2.2, 1.2, 0.8);
    c.fillRect(1, -2.2, 1.2, 0.8);
    path([-2, 0.3], [-0.8, 0.3]);
    path([0.8, 0.3], [2, 0.3]);
    path([1.4, -0.3], [1.4, 0.9]);
  });
  draw('fuel', () => {
    c.strokeRect(-1.8, -2.3, 2.8, 4.4);
    c.strokeRect(-1.2, -1.7, 1.6, 1.2);
    path([1, 0], [1.8, 0], [1.8, 1.5], [2.5, 1.5], [2.5, -1.2], [1.6, -2]);
  });
  draw('coolant', () => {
    path([0, -2.6], [0, 0.8]);
    path([0, -2.2], [1.3, -2.2]);
    path([0, -1.1], [1.3, -1.1]);
    for (const y of [1.2, 2.2]) path([-2.6, y], [-1.3, y - 0.5], [0, y], [1.3, y - 0.5], [2.6, y]);
  });
  draw('oil', () => {
    path([-2.8, -0.6], [-1.6, 0.2], [-1.6, 1.8], [1.4, 1.8], [3, -0.3], [1.2, 0.2], [-1.6, 0.2]);
    path([0, 0.2], [0, -2.4]);
    path([0, -2], [1.1, -2]);
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.userData.sharp = true;
  return map;
}

export function buildCluster(THREE, { part, add, mat }, looks, place) {
  const g = part('gauge-cluster', 0, 330, 120),
    { silver, deep, red, dark } = looks;
  // faces the driver, so right and left are the way the driver sees them
  const c = new THREE.Group();
  c.userData = { id: 'gauge-cluster' };
  c.position.set(...place);
  c.rotation.y = Math.PI;
  g.add(c);
  const named = (o, piece) => {
    o.userData.piece = piece;
    return o;
  };
  // the outline: flat along the bottom and arched along the top
  const outline = new THREE.Shape([
    new THREE.Vector2(-176, -60),
    new THREE.Vector2(176, -60),
    new THREE.Vector2(172, 10),
    ...steps(1, -1, 24).map((t) => new THREE.Vector2(t * 165, 60 - 43 * Math.abs(t) ** 2.1)),
    new THREE.Vector2(-172, 10),
  ]);
  const face = new THREE.ShapeGeometry(outline),
    at = face.attributes.position,
    uv = face.attributes.uv;
  for (let i = 0; i < at.count; i++) uv.setXY(i, at.getX(i) / WIDE + 0.5, at.getY(i) / TALL + 0.5);
  const map = print(THREE),
    printed = mat(map ? 0xffffff : 0x1a1d22, 0, 0.5);
  printed.map = map;
  named(add(c, face, printed), 'face');
  add(c, new THREE.ExtrudeGeometry(outline, { depth: 40, bevelEnabled: false }), deep, 0, 0, -40.5);
  // the tabs along the top, where the screws go
  for (const [x, y] of [
    [-122, 46],
    [0, 66],
    [122, 46],
  ])
    named(add(c, new THREE.BoxGeometry(12, 20, 4), dark, x, y, -6), 'tab');
  const ring = (x, y, r, thick, seg) => add(c, new THREE.TorusGeometry(r, thick, 6, seg), silver, x, y, 1);
  for (const s of GAUGES) {
    const big = s.r > 30;
    named(ring(...s.at, s.r, big ? 1.5 : 0.9, big ? 48 : 30), 'gauge');
    // with the engine off, every needle rests at the bottom of its scale
    const a = angleOf(s, s.min),
      long = s.r * 0.78,
      needle = new THREE.Shape([
        new THREE.Vector2(-s.r * 0.03, 0),
        new THREE.Vector2(s.r * 0.03, 0),
        new THREE.Vector2(s.r * 0.008, long),
        new THREE.Vector2(-s.r * 0.008, long),
      ]);
    named(add(c, new THREE.ShapeGeometry(needle), red, ...s.at, 3), 'needle').rotation.z = -a;
    add(c, new THREE.CylinderGeometry(s.r * 0.13, s.r * 0.15, 4, 24).rotateX(Math.PI / 2), deep, ...s.at, 2.5);
    add(c, new THREE.TorusGeometry(s.r * 0.095, s.r * 0.012, 4, 24), silver, ...s.at, 4.6);
  }
  for (const x of [-61, 57]) ring(x, 45, 6.5, 0.7, 24); // the turn signal lights
  // the two buttons: the clock, and the trip distance
  for (const x of [-47.5, 42])
    add(c, new THREE.CylinderGeometry(2.8, 3, 5, 20).rotateX(Math.PI / 2), dark, x, -39.5, 2);
}
