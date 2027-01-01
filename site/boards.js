// The owner's snowboards on the roof: Volkswagen's ski and snowboard holders on the two cross bars, a Bataleon Beyond Medals 153
// and a Lib Tech Orca Split, each with its bindings. Lengths and widths come from size charts, and the outlines and insert
// positions are measured from pictures of the boards. The pictures on the boards are our own simple drawings of the real ones.
// How the bindings are turned and their shape are estimates. On the roof the boards ride base up, out of the wind. They also come
// down to lean on a SnoStrip, a magnetic strip on the passenger's rear door, while the holders stand open. From there they can turn round to show their bases.
const PI = Math.PI;
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
const RISE = 420; // the boards come down this far onto the bars
const THICK = 9,
  ACROSS = 320; // how wide the drawing on a board is, in mm
const SANS = 'Arial, Helvetica, sans-serif';

// the outline is half the width at a distance from the nose, and the same from the tail
const BATALEON = {
  long: 1530,
  waist: [765, 124.5],
  nose: [
    [0, 5],
    [5, 40],
    [13, 74],
    [26, 96],
    [68, 119],
    [124, 138],
    [195, 147],
  ], // prettier-ignore
  stance: 265,
  back: 0,
};
const ORCA = {
  long: 1560,
  waist: [765, 132.5],
  nose: [
    [0, 26],
    [8, 58],
    [40, 92],
    [87, 121],
    [150, 143],
    [225, 154],
  ], // prettier-ignore
  tail: [
    [0, 22],
    [8, 46],
    [42, 122],
    [100, 139],
    [200, 148],
  ], // prettier-ignore
  stance: 258,
  back: 44, // how far the bindings sit behind the middle
};
export const halfWide = ({ long, waist, nose, tail = nose }, s) => {
  const [list, d, to] = s < waist[0] ? [nose, s, waist[0]] : [tail, long - s, long - waist[0]];
  const [widest, most] = list.at(-1);
  if (d >= widest) return waist[1] + (most - waist[1]) * ((to - d) / (to - widest)) ** 2;
  const i = list.findIndex(([x]) => x > d),
    [[x0, w0], [x1, w1]] = [list[i - 1], list[i]];
  // a smooth curve through the points, with the slope at each one taken from its neighbors
  const slope = (k) => {
    const [a, b] = [list[Math.max(0, k - 1)], list[Math.min(list.length - 1, k + 1)]];
    return k === list.length - 1 ? 0 : (b[1] - a[1]) / (b[0] - a[0]);
  };
  const t = (d - x0) / (x1 - x0),
    run = x1 - x0;
  return (
    w0 * (1 + 2 * t) * (1 - t) ** 2 +
    w1 * t * t * (3 - 2 * t) +
    run * (slope(i - 1) * t * (1 - t) ** 2 - slope(i) * t * t * (1 - t))
  );
};
const lift = (d) => 46 * Math.max(0, 1 - d / 215) ** 2; // the ends turn up

// ---- the drawings, in millimeters, with x from the middle of the board and y from its nose
const line = (c, points, color, thick) => {
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  c.strokeStyle = color;
  c.lineWidth = thick;
  c.lineCap = c.lineJoin = 'round';
  c.stroke();
};
const fade = (c, y0, y1, stops) => {
  const g = c.createLinearGradient(0, y0, 0, y1);
  for (const [at, color] of stops) g.addColorStop(at, color);
  c.fillStyle = g;
  c.fillRect(-ACROSS / 2, y0, ACROSS, y1 - y0);
};
const holes = (c, list, ring, middle) => {
  for (const [x, y] of list)
    for (const [r, color] of [
      [4.6, ring],
      [3, middle],
    ]) {
      c.beginPath();
      c.arc(x, y, r, 0, 2 * PI);
      c.fillStyle = color;
      c.fill();
    }
};
const pack = (middle, gap, apart) =>
  steps(-2.5, 2.5, 5).flatMap((k) => [-1, 1].map((s) => [(s * apart) / 2, middle + k * gap]));
// a hand holding up three fingers, 100 across and 180 tall
function hand(c, x, y, size, turned = false) {
  c.save();
  c.translate(x, y);
  c.scale(size, turned ? -size : size);
  c.strokeStyle = '#17171a';
  c.lineWidth = 2.6;
  c.lineCap = c.lineJoin = 'round';
  c.beginPath();
  for (const [left, top] of [
    [-31, -82],
    [-8, -90],
    [14, -81],
  ]) {
    c.moveTo(left, 0);
    c.lineTo(left, top + 11);
    c.arc(left + 11, top + 11, 11, PI, 2 * PI);
    c.lineTo(left + 22, 0);
  }
  c.moveTo(-50, 4); // the thumb
  c.bezierCurveTo(-58, -16, -34, -18, -30, -2);
  c.lineTo(-22, 22);
  c.bezierCurveTo(-20, 42, -40, 44, -44, 26);
  c.lineTo(-50, 4);
  c.lineTo(-50, 42);
  c.bezierCurveTo(-50, 62, -44, 72, -34, 80);
  c.moveTo(6, 98); // the heel of the hand, and the finger folded into it
  c.bezierCurveTo(14, 76, 48, 84, 48, 48);
  c.lineTo(46, 2);
  c.lineTo(8, 2);
  c.bezierCurveTo(0, 4, 8, 24, 27, 22);
  c.lineTo(27, 40);
  c.stroke();
  c.restore();
}
const ART = {
  // white, with a painted sky in the middle and the name down the tail. The figure drawn over the sky is left out.
  bataleon(c, long) {
    fade(c, 0, long, [
      [0, '#f6f6f6'],
      [0.11, '#dcdcdd'],
      [0.24, '#fbfbfb'],
      [0.78, '#fbfbfb'],
      [0.9, '#dfdfe0'],
      [1, '#f6f6f6'],
    ]);
    c.save();
    c.beginPath();
    c.rect(-97, 622, 190, 286);
    c.clip();
    fade(c, 622, 908, [
      [0, '#3a4f98'],
      [0.45, '#5a5fae'],
      [0.75, '#a873b4'],
      [1, '#a98cc4'],
    ]);
    // brush strokes that lean up to the right
    for (let i = 0; i < 150; i++) {
      const x = -130 + ((i * 73) % 260),
        y = 610 + ((i * 131) % 310),
        pink = (x + 130) / 260 + (y - 610) / 620;
      c.globalAlpha = 0.16;
      const color = pink > 0.95 ? '#ee8fb9' : pink > 0.7 ? '#c583c4' : i % 3 ? '#2f4690' : '#7d8cc9';
      line(
        c,
        [
          [x, y],
          [x + 34, y - 42],
          [x + 58, y - 88],
        ],
        color,
        5 + (i % 7),
      ); // prettier-ignore
    }
    c.globalAlpha = 0.5;
    line(
      c,
      [
        [62, 742],
        [80, 694],
        [100, 652],
      ],
      '#ef6f86',
      9,
    ); // prettier-ignore
    c.restore();
    for (const y of [500, 1030]) holes(c, pack(y, 19, 39), '#9a9a9c', '#1b1b1d');
    hand(c, 0, 503, 0.17);
    hand(c, 0, 1027, 0.17, true);
    c.fillStyle = '#17171a';
    c.textAlign = 'center';
    c.font = '26px "Marker Felt", "Comic Sans MS", cursive';
    c.fillText('53', 0, 960);
    c.save();
    c.translate(-10, 1118);
    c.rotate(PI / 2);
    c.textAlign = 'left';
    c.font = '38px "Marker Felt", "Comic Sans MS", cursive';
    for (const [i, letter] of [...'BEYOND MEDALS'].entries()) c.fillText(letter, i * 22.5, i % 2 ? 2 : -3); // written by hand, so it wanders
    c.restore();
  },
  bataleonBase(c, long) {
    fade(c, 0, long, [
      [0, '#eec6d6'],
      [0.13, '#dfb4c6'],
      [0.28, '#f2cbdb'],
      [0.75, '#f2cbdb'],
      [0.9, '#dfb4c6'],
      [1, '#eec6d6'],
    ]);
    hand(c, 0, 420, 1.6);
  },
  // deep blue under fine contour lines, with a moon over mountains and the whale's fin coming out of the water
  orca(c, long) {
    fade(c, 0, long, [
      [0, '#050510'],
      [0.1, '#12123a'],
      [0.24, '#1b1a5e'],
      [0.45, '#122a72'],
      [0.62, '#133a80'],
      [0.74, '#141a52'],
      [0.9, '#090b26'],
      [1, '#04040c'],
    ]);
    const blue = 'rgba(66, 128, 220, 0.55)',
      fin = (y) => {
        // half the width of the fin and the back below it
        if (y < 655 || y > 1010) return 0;
        if (y < 880) return 4 + 15 * ((y - 655) / 225) ** 1.6;
        return 19 + 62 * Math.sqrt(Math.max(0, 1 - ((y - 950) / 70) ** 2));
      };
    for (let y = 26; y < long - 20; y += 8) {
      const wave = (x) =>
        y +
        3.2 * Math.sin(x / 23 + y / 37) +
        2.1 * Math.sin(x / 9 - y / 19) * (y > 1000 ? 1.4 : 0.5) +
        (y > 880 && y < 1050 ? 14 * (Math.abs(x) / 150) ** 2 : 0);
      const w = fin(y);
      for (const side of [-1, 1])
        line(
          c,
          steps(w && w + 3, 158, 26).map((x) => [side * x, wave(side * x)]),
          blue,
          0.9,
        );
    }
    // mountains: a few ridges, one behind another
    for (const [k, high] of [0.95, 0.75, 0.55].entries())
      line(
        c,
        steps(-158, 158, 60).map((x) => [
          x,
          330 + k * 34 - high * 90 * Math.abs(Math.sin(x / 47 + k * 1.3)) - 9 * Math.abs(Math.sin(x / 11 + k)),
        ]),
        'rgba(92, 152, 236, 0.7)',
        1.2,
      );
    // clouds on both sides, and the moon
    c.strokeStyle = 'rgba(92, 152, 236, 0.75)';
    c.lineWidth = 1.2;
    for (const [x, y, r] of [
      [-138, 232, 20],
      [-112, 222, 17],
      [-90, 234, 13],
      [84, 226, 14],
      [108, 216, 19],
      [138, 230, 20],
    ]) {
      // prettier-ignore
      c.beginPath();
      c.arc(x, y, r, PI, 2 * PI);
      c.stroke();
    }
    c.beginPath();
    c.arc(26, 148, 26, -PI * 0.62, PI * 0.72);
    c.arc(18, 145, 25, PI * 0.62, -PI * 0.5, true);
    c.stroke();
    // the fin and the round back under it
    c.beginPath();
    for (const y of steps(655, 1010, 90)) c.lineTo(fin(y), y);
    for (const y of steps(1010, 655, 90)) c.lineTo(-fin(y), y);
    c.closePath();
    const glow = c.createLinearGradient(0, 655, 0, 1010);
    glow.addColorStop(0, '#14306f');
    glow.addColorStop(0.72, '#17488c');
    glow.addColorStop(1, '#131f58');
    c.fillStyle = glow;
    c.fill();
    c.strokeStyle = 'rgba(104, 172, 246, 0.6)';
    c.stroke();
    for (const k of [0.3, 0.6, 0.85])
      for (const side of [-1, 1])
        line(
          c,
          steps(700, 1004, 50).map((y) => [side * fin(y) * k, y]),
          'rgba(104, 172, 246, 0.4)',
          0.9,
        );
    // the two touring brackets
    c.fillStyle = '#0a0a0c';
    for (const y of [290, 1322]) {
      c.fillRect(-39, y - 8, 40, 15);
      c.fillRect(-4, y, 9, 30);
      c.fillRect(3, y + 18, 32, 11);
      holes(
        c,
        [
          [-31, y],
          [12, y + 23],
          [28, y + 23],
        ],
        '#c9ccd1',
        '#55585c',
      ); // prettier-ignore
    }
    const inserts = [571, 1087].flatMap((y) => pack(y, 25, 84));
    holes(c, [...inserts, [-64, 745], [64, 745], [-100, 773], [-28, 773], [28, 773], [100, 773]], '#b9c4da', '#101321'); // prettier-ignore
    lib(c, -78, 400, 0.17);
    c.fillStyle = '#e6e8ee';
    c.textAlign = 'center';
    c.font = `900 17px ${SANS}`;
    c.fillText('ORCA SPLIT', -88, 1226, 62);
    c.font = `700 8px ${SANS}`;
    c.fillText('SPLIT CONSTRUCTION', -88, 1236, 62);
    for (const x of [-98, -88, -78]) {
      c.beginPath();
      c.ellipse(x, 1192, 7, 13, (x + 88) * 0.03, 0, 2 * PI);
      c.strokeStyle = '#e6e8ee';
      c.lineWidth = 2;
      c.stroke();
    }
    line(
      c,
      [
        [0, 0],
        [0, long],
      ],
      '#05060c',
      1.8,
    ); // prettier-ignore
    line(
      c,
      [
        [1.4, 0],
        [1.4, long],
      ],
      'rgba(150, 170, 215, 0.5)',
      0.7,
    ); // prettier-ignore
  },
  orcaBase(c, long) {
    fade(c, 0, long, [
      [0, '#3a3b3e'],
      [0.13, '#1b1c1e'],
      [0.25, '#0b0b0c'],
      [0.85, '#1c1d1f'],
      [1, '#2b2c2e'],
    ]);
    c.save();
    c.translate(-72, 402);
    c.rotate(PI / 2);
    lib(c, 0, 0, 0.72);
    c.restore();
    line(
      c,
      [
        [0, 0],
        [0, long],
      ],
      '#d9dadc',
      2.4,
    ); // prettier-ignore
  },
};
// three slanted letters, about 320 across and 110 tall, drawn with a fat brush
function lib(c, x, y, size) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  c.transform(1, 0, -0.28, 1, 0, 0);
  const white = '#f4f5f7';
  line(
    c,
    [
      [-120, -58],
      [-138, 42],
      [-40, 48],
    ],
    white,
    30,
  ); // prettier-ignore
  line(
    c,
    [
      [-10, -14],
      [-16, 46],
    ],
    white,
    30,
  ); // prettier-ignore
  line(
    c,
    [
      [-4, -56],
      [-3, -54],
    ],
    white,
    30,
  ); // prettier-ignore
  line(
    c,
    [
      [62, -50],
      [48, 46],
      [118, 42],
      [136, 16],
      [66, 0],
      [124, -18],
      [122, -46],
      [62, -50],
    ],
    white,
    26,
  ); // prettier-ignore
  c.restore();
}

// at: the height of the bars' top and where each one is, front and back, once they have slid apart, and a place on the passenger's rear door
export function buildBoards(THREE, { part, add, extrude, round, flat, pipe, mat, m }, { hang, skin, HINGE, at }) {
  HINGE.snowboards = { at: [0, 0, 0], slide: [0, -RISE, 0], comes: true };
  const on = (id, ...far) => hang(part(id, ...far), 'snowboards');
  const V = (...p) => new THREE.Vector3(...p),
    soft = (t) => Math.min(1, Math.max(0, t)) ** 2 * (3 - 2 * Math.min(1, Math.max(0, t)));
  const named = (o, piece) => Object.assign(o.userData, { piece }) && o;
  const MIDDLE = (at.front.z + at.rear.z) / 2,
    RAIL = Math.max(at.front.y, at.rear.y) + RISE + 11, // the bottom of a holder
    BED = RAIL + 34, // the rubber the boards lie on
    DECK = BED + THICK + 1;

  // ---- the holders: two silver rails with black rubber between them, a hinge at one end, and a button and a lock at the other
  const silver = mat(0xc3c6c9, 0.85, 0.34),
    black = mat(0x121314, 0.05, 0.55),
    rubber = mat(0x0b0b0c, 0, 0.9);
  HINGE['holder-arms'] = {
    at: [-368, RAIL + 44, 0],
    moves: (g, open) => {
      g.rotation.z = 0.95 * soft(open * 2.2); // the holders open first, and shut last
    },
  };
  const carriers = on('board-carriers', 0, 1350, 0);
  for (const end of ['front', 'rear']) {
    const { z, y } = at[end];
    const bar = (x, wide, low, high, deep, material, piece) =>
      named(
        add(carriers, new THREE.BoxGeometry(wide, high - low, deep), material, x, (low + high) / 2, z),
        `${end} ${piece}`,
      );
    for (const x of [-210, 210]) bar(x, 60, y + RISE - 3, RAIL + 2, 40, black, 'feet');
    bar(0, 700, RAIL, RAIL + 24, 48, silver, 'rail below');
    bar(0, 690, RAIL + 24, BED, 40, rubber, 'rubber below');
    // what swings up: the upper rail, rounded on top, and the end with the button and the lock
    const arm = hang(carriers, 'holder-arms'),
      raise = (geo, material, x, up, piece) => {
        const o = add(arm, geo, material, x, up, z);
        return piece ? named(o, `${end} ${piece}`) : o;
      };
    raise(new THREE.BoxGeometry(690, 12, 40), rubber, 0, DECK + 6, 'rubber above');
    raise(extrude(round(48, 30, 11), 700, 1, 5).rotateY(PI / 2), silver, 0, DECK + 26, 'rail above');
    const cap = () => extrude(round(60, 104, 17), 45, 6, 5).rotateY(PI / 2);
    raise(cap(), black, 368, RAIL + 44, 'lock');
    raise(new THREE.CylinderGeometry(15, 17, 5, 24).rotateZ(-PI / 2), rubber, 389, RAIL + 66).scale.z = 1.25;
    raise(new THREE.CylinderGeometry(6, 6, 3, 16).rotateZ(-PI / 2), m.steel, 390, RAIL + 30);
    named(add(carriers, cap(), black, -368, RAIL + 44, z), `${end} hinge`);
    bar(360, 20, RAIL, RAIL + 40, 30, black, 'latch'); // what the lock closes on
  }

  // ---- the boards
  const printed = (draw, long, sharp, tint) => {
    const material = mat(tint, 0.05, 0.32);
    if (typeof document === 'undefined') return material;
    const canvas = document.createElement('canvas');
    canvas.width = ACROSS * sharp;
    canvas.height = long * sharp;
    const c = canvas.getContext('2d');
    c.scale(sharp, sharp);
    c.translate(ACROSS / 2, 0);
    draw(c, long);
    material.map = new THREE.CanvasTexture(canvas);
    material.map.colorSpace = THREE.SRGBColorSpace;
    material.map.anisotropy = 8;
    material.map.userData.sharp = true;
    return material;
  };
  // ---- where the boards go. Each one is drawn flat around its own middle, with its top up and its nose toward +z. On the roof it
  // rides base up. Checked out, it stands on its tail and leans on the strip, with its top and its bindings facing out.
  const backs = new Map(); // the highbacks and straps, which fold down for the road
  const standing = new Map(), // how far each board is from the roof, 0, to the strip, 1
    turned = new Map(); // and how far it has turned round
  const refold = (g) => {
    for (const fold of backs.get(g) ?? []) fold((standing.get(g) ?? 0) * (1 - (turned.get(g) ?? 0)));
  };
  const W = -1, // the passenger's side
    LEAN = 0.27,
    up = V(-W * Math.sin(LEAN), Math.cos(LEAN), 0), // toward the nose
    out = V(W * Math.cos(LEAN), Math.sin(LEAN), 0), // off the top of the board
    GROUND = -369;
  const roofTurn = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), PI),
    leanTurn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, W), out, up));
  const path = (name, { long, back }, x, z) => {
    const from = V(x, BED + THICK, MIDDLE - 25 + back),
      tail = V(0, 0, 0)
        .addScaledVector(up, -long / 2)
        .addScaledVector(out, lift(0)),
      to = V(0, GROUND - tail.y + RISE, z);
    // the base touches the strip
    const along = (strip.y + RISE - to.y) / up.y;
    to.x = W * strip.x - along * up.x;
    const way = new THREE.CubicBezierCurve3(
      from,
      from.clone().add(V(W * 500, x > 0 ? 900 : 560, 0)),
      to.clone().add(V(W * 900, 1100, 0)),
      to,
    );
    HINGE[name] = {
      at: [0, 0, 0],
      moves: (g, open, sink = 0) => {
        const t = soft((open - 0.2) / 0.8);
        g.position.copy(way.getPoint(t)).addScaledVector(up, (-sink / up.y) * t); // the ground is lower under a taller truck
        g.quaternion.slerpQuaternions(roofTurn, leanTurn, soft(t * 1.3));
        standing.set(g, t);
        refold(g);
      },
    };
  };
  // Turned round, a board rests on its folded bindings, so it stands off the strip by their height
  const OFF = THICK + 120;
  HINGE['flip-boards'] = {
    at: [0, 0, 0],
    moves: (g, open) => {
      const t = soft(open);
      g.rotation.z = PI * t;
      g.position.set(0, OFF * t + 130 * Math.sin(PI * t), -10 * t);
      turned.set(g.parent.parent, t);
      refold(g.parent.parent);
    },
  };
  // the strip: 16 inches of rubber with magnets inside, and eight teeth for skis
  const strip = { x: at.door.x + 38, y: at.door.y },
    SLOT = at.door.z;
  HINGE['snow-strip'] = { at: [0, 0, 0], slide: [-W * 260, 0, 0], comes: true };
  const holds = hang(part('sno-strip', W * 700, 0, 0), 'snow-strip'),
    hard = mat(0x17181a, 0, 0.7);
  const plate = (w, h, d, dx, dy, dz) =>
    add(holds, new THREE.BoxGeometry(d, h, w), hard, W * (at.door.x + 260 + dx + d / 2), strip.y + dy, SLOT + dz);
  named(plate(406, 38, 12, 1, 0, 0), 'strip');
  for (const s of [-1, 1]) for (const dz of [64, 92, 132, 198]) plate(10, 38, 25, 13, 0, s * dz);
  plate(100, 38, 25, 13, 0, 0);
  path('show-bataleon', BATALEON, 157, SLOT - 155);
  path('show-orca', ORCA, -158, SLOT + 155);

  const board = (id, show, shape, far, art, edge) => {
    const g = hang(hang(on(id, ...far), show), 'flip-boards'),
      { long } = shape;
    const list = [
      ...new Set([
        ...shape.nose.map(([s]) => s),
        ...(shape.tail ?? shape.nose).map(([s]) => long - s),
        ...steps(18, 220, 15),
        ...steps(long - 220, long - 18, 15),
        ...steps(290, long - 290, 12),
      ]),
    ].sort((a, b) => a - b);
    const point = (s, q, high) => [q * halfWide(shape, s), lift(Math.min(s, long - s)) + high, long / 2 - s];
    const face = (draw, high, way, sharp) => {
      const geo = skin(list.map((s) => steps(-way, way, 4).map((q) => point(s, q, high))));
      const uv = list.flatMap((s) =>
        steps(-way, way, 4).flatMap((q) => [0.5 - (way * q * halfWide(shape, s)) / ACROSS, 1 - s / long]),
      );
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      return add(g, geo, printed(draw, long, sharp, id === 'board-orca' ? 0x8f8f9c : 0xffffff));
    };
    named(face(ART[art], THICK, 1, 2), 'top');
    named(face(ART[`${art}Base`], 0, -1, 1), 'base');
    const around = [...list.map((s) => [s, -1]), ...list.toReversed().map((s) => [s, 1])];
    const rim = [...around, around[0]].map(([s, q]) => [THICK, 0].map((high) => point(s, q, high)));
    named(add(g, skin(rim), edge), 'edge');
    return g;
  };
  board('board-bataleon', 'show-bataleon', BATALEON, [250, 1700, 0], 'bataleon', mat(0xe2e2e2, 0.1, 0.5));
  const split = board('board-orca', 'show-orca', ORCA, [-250, 1700, 0], 'orca', mat(0x0d0e14, 0.2, 0.5));
  // the clips that hold the two halves together at the nose and the tail
  for (const s of [22, ORCA.long - 20])
    add(split, new THREE.BoxGeometry(44, 5, 11), black, 0, lift(20) + THICK + 2, ORCA.long / 2 - s);

  // ---- the bindings. The heel is toward +x and the toes toward -x.
  const arch = (g, material, x0, x1, tall, wide, lean = 0) =>
    add(
      g,
      skin(
        steps(x0, x1, 3).map((x, i) =>
          steps(0, PI, 10).map((a) => [
            x,
            (tall + i * lean) * Math.sin(a) ** 0.7,
            Math.cos(a) * wide * (1 + 0.06 * Math.sin(a)),
          ]),
        ),
      ),
      material,
    );
  const binding = (into, end, z, turn, { plate, back, panel, strap, straps, split: onPucks }) => {
    const g = new THREE.Group();
    g.userData = { id: into.userData.id };
    g.position.set(0, THICK, z);
    g.rotation.y = turn;
    into.add(g);
    const sub = (x, y) => {
      const o = new THREE.Group();
      o.userData = { id: into.userData.id };
      o.position.set(x, y, 0);
      g.add(o);
      return o;
    };
    const foot = onPucks ? 9 : 1;
    named(add(g, flat(extrude(round(226, 92, 20), 10, 2, 4)), plate, 0, foot + 5, 0), `${end} plate`);
    if (onPucks) {
      for (const px of [-52, 52]) add(g, new THREE.BoxGeometry(70, 9, 62), black, px, 4.5, 0);
      add(g, new THREE.BoxGeometry(22, 12, 70), silver, -104, foot + 8, 0); // the ramp at the toes that locks it
    }
    add(g, flat(extrude(round(176, 74, 16), 5, 1, 3)), rubber, -6, foot + 12, 0);
    for (const side of [-1, 1]) add(g, new THREE.BoxGeometry(128, 24, 6), plate, 12, foot + 18, side * 45);
    const hoop = steps(-PI / 2, PI / 2, 8).map((a) => [
      72 + 42 * Math.cos(a),
      foot + 30 + 20 * Math.cos(a),
      46 * Math.sin(a),
    ]);
    pipe(g, plate, [[20, foot + 20, -46], ...hoop, [20, foot + 20, 46]], 6, 20, 6);
    // the highback folds down over the straps for the road, and stands up when the board is out
    const behind = sub(112, foot + 38),
      over = sub(0, 14),
      tall = 200;
    const sheet = (from, to, share, off, material) =>
      add(
        behind,
        skin(
          steps(from, to, 8).map((v) => {
            const half = (40 + 12 * Math.sin(PI * Math.min(1, v * 1.25)) - 16 * Math.max(0, v - 0.75) * 4) * share;
            return steps(-1, 1, 6).map((q) => {
              return [off - 24 * (q * share) ** 2, tall * v, q * half];
            });
          }),
        ),
        material,
      );
    named(sheet(0, 1, 1, 0, back), `${end} highback`);
    sheet(0.16, 0.86, 0.5, 6, panel);
    for (const [x0, x1, high, lean] of straps) {
      arch(over, strap, x0, x1, high, 46, lean);
      add(over, new THREE.BoxGeometry((x1 - x0) * 0.6, 26, 7), silver, (x0 + x1) / 2, foot + 24, 49); // the buckle
    }
    const pivot = into.parent.parent.parent; // the board's own place, past the group that turns it round
    backs.set(pivot, [
      ...(backs.get(pivot) ?? []),
      (t) => {
        behind.rotation.z = 1.27 - 0.95 * t;
        over.scale.y = 0.56 + 0.44 * t;
      },
    ]);
  };
  const white = mat(0xe9eae8, 0.05, 0.4),
    coal = mat(0x101113, 0.15, 0.45),
    grey = mat(0x55595d, 0.1, 0.6);
  const flow = hang(hang(on('bindings-flow', 250, 2000, 0), 'show-bataleon'), 'flip-boards'),
    one = { straps: [[-84, 16, 74, 8]] }; // one wide strap over the whole foot
  const looks = {
    front: { ...one, plate: white, back: white, panel: grey, strap: white },
    rear: { ...one, plate: coal, back: coal, panel: grey, strap: coal },
  };
  const spark = hang(hang(on('bindings-spark', -250, 2000, 0), 'show-orca'), 'flip-boards'),
    metal = mat(0x6e7378, 0.8, 0.38);
  for (const [end, way] of [
    ['front', 1],
    ['rear', -1],
  ]) {
    binding(flow, end, way * BATALEON.stance, way * -0.18, looks[end]);
    binding(spark, end, way * ORCA.stance - ORCA.back, way * -0.18, {
      plate: metal,
      back: coal,
      panel: grey,
      strap: coal,
      split: true,
      straps: [
        [-100, -62, 42, 3],
        [2, 44, 86, 3],
      ],
    });
  }
}
