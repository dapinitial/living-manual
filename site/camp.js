// camp.js: what comes out when the truck stops for the night: the owner's stove, a mirror ball and solar string lights.
// Millimeters, same axes as driveline.js. The stove follows photos and the maker's size for the 1.7 liter pot. Where it all goes is
// up to us, and not from a photo.
import { buildNalgene } from './nalgene.js';
import { fall } from './wine.js';

const PI = Math.PI;
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
export const BALL = [0, 935, -1440];
export const WARM = 0xffa24a; // the one color of the string when there is wine
export const COLORS = [0xffd9a0, 0xff4f9a, 0x45d7ff, 0xffb02e, 0xa56bff];

export function buildCamp(THREE, k, hang) {
  const { part, add, extrude, round, flat, pipe, mat } = k;
  const named = (o, piece) => {
    o.userData.piece = piece;
    return o;
  };
  const turned = (points, seg = 40) =>
    new THREE.LatheGeometry(
      points.map(([r, y]) => new THREE.Vector2(r, y)),
      seg,
    );
  const drawing = (w, h, color, draw) => {
    const material = mat(color, 0.1, 0.5);
    if (typeof document === 'undefined') return material;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    draw(canvas.getContext('2d'));
    material.map = new THREE.CanvasTexture(canvas);
    material.map.colorSpace = THREE.SRGBColorSpace;
    material.map.anisotropy = 8;
    return material;
  };

  // ---- the stove: a fuel can, the burner and its ring of holes, and the pot that locks onto it ----
  const stove = hang(part('camp-stove', -520, 260, -500), 'party'),
    at = new THREE.Group();
  at.userData = { id: 'camp-stove', piece: 'put away' };
  at.position.set(-235, 294, -1655);
  at.rotation.y = PI - 0.35; // the name faces someone standing behind the truck
  stove.add(at);
  const red = mat(0xc4231c, 0.15, 0.4),
    pot = mat(0x7b786e, 0.65, 0.42),
    steel = mat(0xb9bcbd, 0.85, 0.3),
    dark = mat(0x17181a, 0.1, 0.5);
  const can = [
    [0, 4],
    [40, 4],
    [50, 0],
    [54, 7],
    [54, 62],
    [47, 78],
    [24, 88],
    [24, 92],
    [14, 92],
  ];
  add(at, turned(can), red);
  // a label that follows the can: a white shape with six sides and the kind of fuel
  const wrap = (r, y0, y1, half, n = 8) => {
    const g = new THREE.CylinderGeometry(r, r, y1 - y0, n, 1, true, -half, half * 2);
    return g.translate(0, (y0 + y1) / 2, 0);
  };
  const label = drawing(256, 160, 0xffffff, (c) => {
    c.fillStyle = '#c4231c';
    c.fillRect(0, 0, 256, 160);
    c.fillStyle = '#f3f1ea';
    c.beginPath();
    for (const [x, y] of [
      [70, 12],
      [186, 12],
      [216, 80],
      [186, 148],
      [70, 148],
      [40, 80],
    ])
      c.lineTo(x, y);
    c.fill();
    c.fillStyle = '#1b1c1e';
    c.textAlign = 'center';
    c.font = 'bold 34px Arial, sans-serif';
    c.fillText('ISOPRO', 128, 78);
    c.font = '17px Arial, sans-serif';
    c.fillText('isobutane', 128, 104);
  });
  add(at, wrap(54.6, 8, 61, 0.72), label);
  add(
    at,
    turned(
      [
        [9, 88],
        [11, 112],
        [26, 116],
        [40, 122],
      ],
      24,
    ),
    steel,
  );
  // the ring around the burner, with rows of holes
  const holes = drawing(512, 64, 0xffffff, (c) => {
    c.fillStyle = '#b4b1a8';
    c.fillRect(0, 0, 512, 64);
    c.fillStyle = '#26272a';
    for (const row of [0, 1, 2])
      for (let i = 0; i < 40; i++) {
        c.beginPath();
        c.arc(6 + i * 12.8 + (row % 2) * 6.4, 14 + row * 17, 4, 0, PI * 2);
        c.fill();
      }
  });
  holes.metalness = 0.6;
  add(
    at,
    turned(
      [
        [40, 122],
        [56, 150],
      ],
      40,
    ),
    holes,
  );
  // the valve wire and its red tab
  pipe(
    at,
    steel,
    [
      [10, 102, 0],
      [48, 104, 10],
      [84, 108, 14],
    ],
    1.6,
    8,
    5,
  );
  add(at, new THREE.BoxGeometry(26, 14, 5), red, 92, 108, 14);

  const R = 64.5,
    LOW = 138,
    TALL = 160;
  named(
    add(
      at,
      turned(
        [
          [56, 0],
          [R + 2, 3],
          [R + 2, 46],
          [R, 50],
          [R, 132],
          [R + 3, 138],
          [R + 3, TALL - 1],
          [R + 1, TALL],
          [R - 2, 140],
        ],
        44,
      ),
      pot,
      0,
      LOW,
      0,
    ),
    'pot',
  );
  // slanted slots all the way around, where the hot air leaves
  const vents = new THREE.InstancedMesh(new THREE.PlaneGeometry(9, 4.2), dark, 34),
    place = new THREE.Object3D();
  for (let i = 0; i < vents.count; i++) {
    const a = (i / vents.count) * PI * 2;
    place.position.set(Math.sin(a) * (R + 2.5), LOW + 39, Math.cos(a) * (R + 2.5));
    place.rotation.set(0, a, 0.5, 'YXZ');
    place.updateMatrix();
    vents.setMatrixAt(i, place.matrix);
  }
  vents.userData.part = 'camp-stove';
  at.add(vents);
  // the maker's mark: a red mountain over three letters
  const mark = drawing(256, 200, 0xffffff, (c) => {
    c.fillStyle = '#7b786e';
    c.fillRect(0, 0, 256, 200);
    c.fillStyle = '#141517';
    c.fillRect(38, 104, 180, 62);
    c.fillStyle = '#d3281f';
    c.beginPath();
    for (const [x, y] of [
      [20, 104],
      [92, 34],
      [120, 52],
      [146, 24],
      [236, 104],
    ])
      c.lineTo(x, y);
    c.fill();
    c.fillStyle = '#f5f4ef';
    c.textAlign = 'center';
    c.font = 'italic bold 58px Arial, sans-serif';
    c.fillText('MSR', 128, 156);
  });
  add(at, wrap(R + 0.7, 64, 108, 0.44), mark, 0, LOW, 0);
  // the lid, its knob, and the wire handle with its clip
  add(
    at,
    turned(
      [
        [R + 1, 0],
        [R - 4, 5],
        [18, 8],
        [13, 10],
        [10, 24],
        [0, 25],
      ],
      32,
    ),
    dark,
    0,
    LOW + TALL,
    0,
  );
  add(at, new THREE.BoxGeometry(5, 30, 20), steel, -R - 4, LOW + 138, 0);
  for (const s of [-1, 1])
    pipe(
      at,
      steel,
      [
        [-R - 5, LOW + 146, s * 8],
        [-R - 60, LOW + 156, s * 7],
        [-R - 142, LOW + 172, s * 4],
      ],
      1.9,
      8,
      5,
    );

  // ---- something to drink from: a steel mug, a steel bottle and a clear one half full of water ----
  const drinks = hang(part('camp-drinks', 80, 200, -560), 'party'),
    stand = (x, z, turn) => {
      const g = new THREE.Group();
      g.userData = { id: 'camp-drinks' };
      g.position.set(x, 294, z);
      g.rotation.y = turn;
      drinks.add(g);
      return g;
    };
  const brushed = mat(0xc9cccd, 0.9, 0.34),
    blue = mat(0x1f6f9c, 0.05, 0.4),
    coffee = mat(0x2a1710, 0, 0.3);
  const mug = stand(-95, -1795, 2.5);
  named(
    add(
      mug,
      turned(
        [
          [0, 1],
          [38, 0],
          [42, 4],
          [42, 88],
          [43.5, 90],
          [40, 88],
          [39, 6],
        ],
        28,
      ),
      brushed,
    ),
    'mug',
  );
  named(add(mug, new THREE.CircleGeometry(39.5, 24).rotateX(-PI / 2), coffee, 0, 70, 0), 'coffee');
  pipe(
    mug,
    brushed,
    [
      [41, 74, 0],
      [64, 72, 0],
      [70, 52, 0],
      [63, 28, 0],
      [41, 20, 0],
    ],
    2.6,
    14,
    5,
  );
  // for the evening with the wine, and out of sight until then
  const glass = stand(-95, -1795, 0),
    red2 = mat(0x4a0a18, 0, 0.18),
    path = new THREE.CatmullRomCurve3(fall.map((p) => new THREE.Vector3(...p)));
  for (const [name, shape, material, ...to] of [
    ['wine', new THREE.CircleGeometry(39, 24).rotateX(-PI / 2), red2, 0, 8, 0],
    ['stream', new THREE.TubeGeometry(path, 10, 2.6, 5), red2, 0, 0, 0],
    [
      'cork on the floor',
      new THREE.CylinderGeometry(10, 10, 40, 12).rotateZ(PI / 2),
      mat(0xb98d5c, 0, 0.9),
      68,
      10,
      -48,
    ],
  ])
    named(add(glass, shape, material, ...to), name).visible = false;
  const kanteen = named(stand(45, -1610, 0), 'put away'),
    steelBottle = [
      [0, 1],
      [33, 0],
      [37, 4],
      [37, 176],
      [34, 196],
      [25, 218],
      [23, 230],
    ];
  named(add(kanteen, turned(steelBottle, 32), brushed), 'klean kanteen');
  named(
    add(
      kanteen,
      turned(
        [
          [24, 228],
          [26, 231],
          [26, 252],
          [22, 256],
          [0, 256],
        ],
        28,
      ),
      dark,
    ),
    'klean kanteen',
  );
  named(add(kanteen, new THREE.TorusGeometry(15, 4, 5, 12, PI), dark, 0, 258, 0), 'klean kanteen');
  const nalgene = named(stand(160, -1700, 0.5), 'put away'),
    clear = mat(0x7cc4e8, 0, 0.12),
    water = mat(0x9fd8f2, 0, 0.1);
  for (const [o, opacity] of [
    [clear, 0.34],
    [water, 0.4],
  ])
    Object.assign(o, { transparent: true, opacity, depthWrite: false });
  buildNalgene(THREE, k, nalgene, { mouth: 'wide', name: 'nalgene', body: clear, cap: blue, mark: dark });
  add(nalgene, new THREE.CylinderGeometry(42, 42, 96, 24), water, 0, 54, 0);

  // ---- the blanket for the evening with the wine: a wool plaid, flat where things stand on it and rumpled everywhere else ----
  const plaid = drawing(512, 512, 0xffffff, (c) => {
    c.fillStyle = '#7a2226';
    c.fillRect(0, 0, 512, 512);
    const bands = [
      [0, 44, 'rgba(24, 16, 20, 0.55)'],
      [60, 8, 'rgba(236, 214, 178, 0.75)'],
      [84, 26, 'rgba(24, 16, 20, 0.35)'],
    ];
    for (let i = 0; i < 512; i += 128)
      for (const [at2, wide, color] of bands) {
        c.fillStyle = color;
        c.fillRect(i + at2, 0, wide, 512);
        c.fillRect(0, i + at2, 512, wide);
      }
    // the weave
    c.fillStyle = 'rgba(255, 240, 220, 0.07)';
    for (let i = 0; i < 512; i += 4) c.fillRect(0, i, 512, 2);
  });
  Object.assign(plaid, { roughness: 1, metalness: 0, side: THREE.DoubleSide });
  const wool = new THREE.PlaneGeometry(780, 560, 42, 30).rotateX(-PI / 2),
    spot = wool.attributes.position;
  const smooth = (v) => Math.min(1, Math.max(0, v)) ** 2 * (3 - 2 * Math.min(1, Math.max(0, v)));
  for (let i = 0; i < spot.count; i++) {
    const x = spot.getX(i),
      z = spot.getZ(i),
      hem = smooth(Math.min(390 - Math.abs(x), 280 - Math.abs(z)) / 60), // the edge lies down
      calm = smooth((Math.hypot(x - 70, (z + 262) * 0.9) - 130) / 170), // flat under the mug and the bottle
      folds =
        11 * (1 + Math.sin(x * 0.021 + z * 0.013 + 1.4 * Math.sin(z * 0.011))) +
        7 * (1 + Math.sin(z * 0.034 - x * 0.012)),
      heap = 34 * smooth(1 - Math.hypot(x + 250, z - 150) / 170); // pushed up in one corner
    spot.setXYZ(
      i,
      x + 9 * Math.sin(z * 0.016) * (1 - hem * 0.4),
      3 + (folds + heap) * calm * (0.25 + 0.75 * hem),
      z + 8 * Math.sin(x * 0.013 + 1),
    );
  }
  wool.computeVertexNormals();
  const spread = hang(part('blanket', 0, 160, -540), 'blanket');
  add(spread, wool, plaid, -110, 294, -1530).rotation.y = 0.05;

  // ---- the mirror ball: small flat mirrors, each a little brighter or darker than the next ----
  const lights = hang(part('party-lights', 0, 420, -520), 'party');
  const round2 = new THREE.SphereGeometry(85, 22, 13).toNonIndexed();
  round2.computeVertexNormals();
  const shade = [],
    count = round2.attributes.position.count;
  const seen = new THREE.Vector3(),
    p = new THREE.Vector3();
  for (let i = 0; i < count; i += 3) {
    seen.set(0, 0, 0);
    for (let j = 0; j < 3; j++) seen.add(p.fromBufferAttribute(round2.attributes.position, i + j));
    // both halves of one mirror get the same brightness
    const row = Math.floor((Math.acos(seen.y / seen.length()) / PI) * 13),
      col = Math.floor(((Math.atan2(seen.z, seen.x) + PI) / (2 * PI)) * 22),
      v = 0.45 + 0.55 * Math.abs(Math.sin(row * 12.99 + col * 78.2));
    for (let j = 0; j < 3; j++) shade.push(v, v, v * 1.04);
  }
  round2.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3));
  const mirror = mat(0xffffff, 0.92, 0.12);
  mirror.vertexColors = true;
  const hung = named(new THREE.Group(), 'mirror ball');
  hung.userData.id = 'party-lights';
  lights.add(hung);
  named(add(hung, round2, mirror, ...BALL), 'ball');
  const TOP = 1086;
  add(
    hung,
    new THREE.CylinderGeometry(1.5, 1.5, TOP - BALL[1] - 85, 5),
    dark,
    BALL[0],
    (TOP + BALL[1] + 85) / 2,
    BALL[2],
  );
  add(hung, new THREE.CylinderGeometry(14, 14, 12, 14), steel, BALL[0], BALL[1] + 88, BALL[2]);

  // ---- the string: three loops at the back of the roof and two farther in, with a small solar panel on the floor ----
  const swags = (x0, x1, n, y, z, sag) =>
    steps(0, n * 8, n * 8).map((i) => {
      const t = (i % 8) / 8;
      return [x0 + ((x1 - x0) * i) / (n * 8), y - sag * 4 * t * (1 - t), z];
    });
  const back = swags(-470, 470, 3, 1088, -1478, 52),
    inner = swags(470, -470, 2, 1046, -1235, 48);
  const line = [...back, ...inner];
  pipe(lights, dark, line, 1.8, 84, 3);
  pipe(
    lights,
    dark,
    [
      [470, 1088, -1478],
      [565, 940, -1500],
      [556, 640, -1560],
      [520, 330, -1640],
      [400, 300, -1700],
    ],
    1.8,
    20,
    3,
  );
  // the low light of the evening with the wine: it comes from the whole string, so one lamp in the middle stands in for it
  const low = new THREE.Object3D();
  low.position.set(0, 900, -1560);
  low.userData = { id: 'party-lights', spill: { color: WARM, strength: 0.5, reach: 2.2, up: 0, soft: true } };
  lights.add(low);
  const gem = new THREE.OctahedronGeometry(8.5, 0).scale(1, 1.45, 1);
  const bulbs = COLORS.map((c) => {
    const b = mat(c, 0, 0.35);
    b.emissive.set(c);
    return b;
  });
  line
    .filter((_, i) => i % 2 === 1)
    .forEach(([x, y, z], i) => {
      const bulb = named(add(lights, gem, bulbs[i % bulbs.length], x, y - 13, z), 'bulb');
      bulb.userData.color = COLORS[i % COLORS.length];
    });
  const panel = new THREE.Group();
  panel.userData = { id: 'party-lights' };
  panel.position.set(345, 318, -1712);
  panel.rotation.x = -0.5;
  lights.add(panel);
  add(panel, flat(extrude(round(128, 92, 8), 9, 1, 2)), dark);
  add(panel, new THREE.BoxGeometry(112, 1, 76), mat(0x14264f, 0.5, 0.2), 0, 5, 0);
  for (const x of [-28, 0, 28]) add(panel, new THREE.BoxGeometry(1.2, 1, 76), steel, x, 5.6, 0);
}
