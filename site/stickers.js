// What the owner put on the glass: stickers on the back window, and two park passes on the inside mirror.
// The stickers are our own simple drawings of the groups' marks, and the passes leave out every number. The chameleon is the
// owner's own artwork: one picture with 56 moments in it, which plays once when you come round to the back.
const W = 512;

const text = (c, words, x, y, font, color, most) => {
  c.font = font;
  c.fillStyle = color;
  c.fillText(words, x, y, most);
};
const shape = (c, points, color) => {
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  c.closePath();
  c.fillStyle = color;
  c.fill();
};
const box = (c, x, y, w, h, r, color) => {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = color;
  c.fill();
};
const tree = (c, x, foot, tall, color) => {
  for (const [up, half] of [
    [0.12, 0.34],
    [0.38, 0.27],
    [0.62, 0.19],
  ])
    shape(
      c,
      [
        [x - half * tall, foot - up * tall],
        [x + half * tall, foot - up * tall],
        [x, foot - (up + 0.42) * tall],
      ],
      color,
    );
  c.fillRect(x - tall * 0.045, foot - tall * 0.14, tall * 0.09, tall * 0.14);
};
const SANS = 'Arial, Helvetica, sans-serif',
  SERIF = 'Georgia, "Times New Roman", serif';

// each drawing is 512 across, and as tall as its shape asks for
const ART = {
  // white vinyl letters with a climber on the W
  climbers(c) {
    const white = '#f4f5f2';
    c.textAlign = 'left';
    text(c, 'WCC', 150, 150, `700 168px ${SANS}`, white, 350);
    text(c, 'WASHINGTON', 176, 196, `700 42px ${SANS}`, white, 322);
    text(c, 'CLIMBERS', 176, 238, `700 42px ${SANS}`, white, 322);
    text(c, 'COALITION', 176, 280, `700 42px ${SANS}`, white, 322);
    c.strokeStyle = white;
    c.lineCap = c.lineJoin = 'round';
    for (const [thick, ...points] of [
      [15, [150, 36], [122, 76], [104, 110]], // the arm on the hold
      [34, [98, 112], [104, 150], [118, 182]], // the back
      [13, [84, 114], [48, 150], [40, 196]], // the free arm
      [20, [118, 180], [150, 140], [158, 178]], // the high foot
      [20, [116, 186], [140, 232], [162, 286]], // the low foot
    ]) {
      c.lineWidth = thick;
      c.beginPath();
      for (const [x, y] of points) c.lineTo(x, y);
      c.stroke();
    }
    c.beginPath();
    c.arc(66, 92, 21, 0, Math.PI * 2);
    c.fillStyle = white;
    c.fill();
  },
  access(c) {
    box(c, 0, 0, W, W, 26, '#7a9e0b');
    box(c, 112, 118, 288, 214, 22, '#fff');
    box(c, 122, 128, 268, 194, 14, '#7a9e0b');
    shape(
      c,
      [
        [126, 236],
        [126, 212],
        [168, 184],
        [196, 192],
        [232, 148],
        [262, 158],
        [290, 150],
        [330, 190],
        [352, 196],
        [386, 226],
        [386, 236],
      ],
      '#fff',
    );
    c.textAlign = 'center';
    c.fillStyle = '#7a9e0b';
    c.fillRect(140, 212, 300, 46);
    text(c, 'ACCESS FUND', 288, 254, `700 46px ${SERIF}`, '#fff', 290);
    c.fillStyle = '#fff'; // the open gate
    for (const y of [284, 306]) {
      c.fillRect(122, y, 96, 7);
      c.fillRect(312, y, 78, 7);
    }
    c.fillRect(214, 272, 8, 48);
    c.fillRect(308, 272, 8, 48);
    text(c, 'Protect America’s Climbing', 256, 394, `700 34px ${SANS}`, '#fff', 430);
  },
  trails(c) {
    c.lineJoin = 'round';
    const shield = [
      [104, 128],
      [408, 128],
      [408, 424],
      [256, 520],
      [104, 424],
    ];
    const peaks = [
      [104, 116],
      [170, 62],
      [196, 78],
      [254, 14],
      [300, 66],
      [330, 46],
      [408, 116],
    ];
    c.strokeStyle = c.fillStyle = '#fff'; // the white edge it is cut out with
    c.lineWidth = 34;
    for (const line of [shield, peaks]) {
      shape(c, line, '#fff');
      c.stroke();
    }
    box(c, 44, 178, 424, 190, 4, '#fff');
    shape(c, peaks, '#3f7f2c');
    shape(
      c,
      [
        [170, 62],
        [188, 96],
        [254, 14],
        [262, 84],
        [330, 46],
        [300, 116],
        [140, 116],
      ],
      '#f6f8f3',
    );
    shape(c, shield, '#1e1f1f');
    shape(
      c,
      [
        [118, 142],
        [394, 142],
        [394, 416],
        [256, 503],
        [118, 416],
      ],
      '#f6f8f3',
    );
    box(c, 58, 192, 396, 162, 2, '#3f7f2c');
    c.textAlign = 'center';
    text(c, 'WASHINGTON', 256, 240, `700 46px ${SERIF}`, '#fff', 350);
    text(c, 'TRAILS', 256, 296, `700 62px ${SERIF}`, '#fff', 350);
    text(c, 'ASSOCIATION', 256, 340, `700 42px ${SERIF}`, '#fff', 350);
    tree(c, 190, 440, 62, '#1e1f1f');
    tree(c, 256, 440, 88, '#1e1f1f');
    tree(c, 322, 440, 62, '#1e1f1f');
  },
  // the forest pass: orange, with the months down a black edge
  forest(c) {
    box(c, 0, 0, W, 1216, 18, '#ef8a12');
    c.fillStyle = '#17181a';
    c.fillRect(402, 0, 110, 1216);
    c.fillRect(56, 120, 290, 70);
    c.textAlign = 'center';
    tree(c, 120, 184, 56, '#ef8a12');
    tree(c, 200, 184, 62, '#ef8a12');
    tree(c, 280, 184, 56, '#ef8a12');
    text(c, 'ANNUAL', 200, 290, `700 88px ${SANS}`, '#17181a', 340);
    text(c, 'Northwest', 200, 362, `700 62px ${SANS}`, '#17181a', 340);
    text(c, 'Forest Pass', 200, 428, `700 62px ${SANS}`, '#17181a', 340);
    text(c, 'DISPLAY IN VEHICLE', 200, 494, `700 34px ${SANS}`, '#17181a', 340);
    for (const [i, line] of ['Valid for', 'one year', '', 'Valid through', 'end of month'].entries())
      text(c, line, 200, 610 + i * 52, `700 42px ${SANS}`, '#17181a', 340);
    box(c, 50, 920, 300, 104, 4, '#17181a');
    box(c, 60, 930, 280, 84, 2, '#f4f1ea'); // where the number goes
    for (const [i, month] of 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ').entries()) {
      box(c, 418, 40 + i * 74, 78, 54, 6, '#f4f1ea');
      text(c, month, 457, 79 + i * 74, `700 34px ${SANS}`, '#17181a');
    }
    hole(c, 200, 62, 42);
  },
  // the hangtag for the national parks pass: clear plastic with a green band, and the card in its pocket
  parks(c) {
    const green = '#b6e61c',
      dark = '#23321a';
    shape(
      c,
      [
        [0, 210],
        [512, 430],
        [512, 850],
        [0, 850],
      ],
      green,
    );
    shape(
      c,
      [
        [180, 318],
        [512, 448],
        [512, 462],
        [180, 342],
      ],
      '#2f5584',
    );
    c.beginPath();
    c.arc(130, 290, 86, 0, Math.PI * 2);
    c.fillStyle = green;
    c.fill();
    c.strokeStyle = dark;
    c.lineWidth = 10;
    c.beginPath();
    c.arc(130, 290, 58, 0, Math.PI * 2);
    c.stroke();
    shape(
      c,
      [
        [92, 252],
        [142, 276],
        [168, 328],
        [118, 304],
      ],
      dark,
    );
    c.textAlign = 'center';
    text(c, 'AMERICA THE BEAUTIFUL', 256, 502, `700 44px ${SANS}`, dark, 440);
    box(c, 44, 524, 424, 264, 20, '#3a6ea5'); // the card, with a mountain of our own
    shape(
      c,
      [
        [44, 740],
        [130, 640],
        [190, 680],
        [276, 590],
        [350, 668],
        [400, 640],
        [468, 720],
        [468, 768],
        [44, 768],
      ],
      '#e9eef2',
    );
    c.fillStyle = '#2f4a35';
    c.fillRect(44, 730, 424, 58);
    text(c, 'AMERICA THE BEAUTIFUL', 256, 572, `700 32px ${SANS}`, '#fff', 380);
  },
};
function hole(c, x, y, r) {
  c.save();
  c.globalCompositeOperation = 'destination-out';
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

// the chameleon: 56 moments, 12 a second, in 7 rows of 8
export const KAF = { frames: 56, rate: 12, across: 8, wide: 240, tall: 210, url: 'media/stickers/kaf.webp' };
// which moment to show so many seconds after it began; it ends where it started, and waits
export const kafAt = (seconds) => {
  const i = Math.floor(seconds * KAF.rate);
  return i > 0 && i < KAF.frames ? i : 0;
};

// Where each sticker goes on the back window, looking at it from behind: across from the middle and up from the bottom edge,
// both along the glass, in mm. The wiper and its blade stay clear.
export const STICKERS = [
  { art: 'climbers', x: -410, up: 150, wide: 190, ratio: 300 / 512 },
  { art: 'trails', x: -430, up: 310, wide: 120, ratio: 544 / 512 },
  { art: 'access', x: 275, up: 130, wide: 112, ratio: 1 },
  { art: 'kaf', x: 420, up: 155, wide: 165, ratio: KAF.tall / KAF.wide },
];

export function buildStickers(THREE, { part, add, mat, extrude, round, m }, hang, { backlight, windshield, skin }) {
  const canvasFor = (wide, tall) => {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = wide;
    canvas.height = tall;
    return canvas;
  };
  const printed = (canvas) => {
    const material = mat(0xffffff, 0, 0.55);
    material.alphaTest = 0.5; // cut out along its own edge, like the real ones
    if (!canvas) return material;
    material.map = new THREE.CanvasTexture(canvas);
    material.map.colorSpace = THREE.SRGBColorSpace;
    material.map.anisotropy = 8;
    material.map.userData.sharp = true;
    return material;
  };
  const art = (name, ratio) => {
    const canvas = canvasFor(W, Math.round(W * ratio));
    if (canvas) ART[name](canvas.getContext('2d'));
    return printed(canvas);
  };

  // a place on the back window by distance along the glass, found by halving
  const solve = (f, want, lo, hi) => {
    let [a, b] = [lo, hi];
    for (let i = 0; i < 24; i++) {
      const at = (a + b) / 2;
      if (f(at) < want) a = at;
      else b = at;
    }
    return (a + b) / 2;
  };
  const foot = backlight(0, 0.02, 0).p;
  const onGlass = (x, up) => {
    const t = solve((v) => backlight(0, v, 0).p.distanceTo(foot), up, 0.02, 0.95);
    // from behind, the right of the window is the -x side of the truck
    const way = -Math.sign(backlight(1, t, 0).p.x);
    return backlight(way * solve((v) => -backlight(way * v, t, 0).p.x, x, -1.9, 1.9), t, 4).p.toArray();
  };
  const back = hang(hang(part('window-stickers', 0, 700, -900), 'liftgate'), 'glass');
  const N = 5;
  for (const { art: name, x, up, wide, ratio } of STICKERS) {
    const tall = wide * ratio,
      steps = Array.from({ length: N }, (_, i) => i / (N - 1)),
      geo = skin(steps.map((v) => steps.map((u) => onGlass(x + (u - 0.5) * wide, up + (v - 0.5) * tall))));
    geo.setAttribute(
      'uv',
      new THREE.Float32BufferAttribute(
        steps.flatMap((v) => steps.flatMap((u) => [u, v])),
        2,
      ),
    );
    const moving = name === 'kaf' && canvasFor(KAF.wide, KAF.tall),
      o = add(back, geo, name === 'kaf' ? printed(moving || null) : art(name, ratio));
    o.userData.piece = name;
    if (moving) o.userData.play = player(moving, o.material.map);
  }

  // the inside mirror, on a short arm from the top of the windshield
  const mirror = part('inside-mirror', 0, 700, 0),
    top = windshield(0, 0.87, -4).p,
    at = [0, top.y - 42, top.z - 62];
  const stem = add(
    mirror,
    new THREE.CylinderGeometry(9, 12, Math.hypot(42, 62), 16),
    m.black,
    0,
    top.y - 21,
    top.z - 31,
  );
  stem.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 42, 62).normalize());
  add(mirror, extrude(round(252, 66, 26), 22, 4), m.black, at[0], at[1], at[2] - 24).userData.piece = 'case';
  add(mirror, extrude(round(238, 54, 21), 1, 0.5), mat(0x9fa8ad, 0.95, 0.08), at[0], at[1], at[2] - 31).userData.piece =
    'glass';

  // both passes hang side by side with their fronts to the windshield, where a ranger reads them
  const passes = part('park-passes', 0, 700, 0);
  for (const [name, x, wide, ratio, color] of [
    ['forest', -52, 78, 1216 / 512, 0xd97b10],
    ['parks', 54, 104, 850 / 512, 0xa3cf1b],
  ]) {
    const tall = wide * ratio,
      y = at[1] - 34 - tall / 2 + 14, // the hole goes over the arm, so the top sits behind the mirror
      face = art(name, ratio);
    add(passes, new THREE.PlaneGeometry(wide, tall), face, x, y, at[2] + 16).userData.piece = name;
    if (name === 'forest')
      add(passes, new THREE.PlaneGeometry(wide, tall - 24), mat(color, 0, 0.7), x, y - 12, at[2] + 14);
  }
}

// draws one moment of the chameleon on its canvas, and says whether that changed the picture
function player(canvas, map) {
  const c = canvas.getContext('2d'),
    sheet = new Image();
  let shown = -1;
  const show = (i) => {
    if (!sheet.complete || !sheet.naturalWidth || i === shown) return false;
    shown = i;
    const { across, wide, tall } = KAF;
    c.clearRect(0, 0, wide, tall);
    c.drawImage(sheet, (i % across) * wide, Math.floor(i / across) * tall, wide, tall, 0, 0, wide, tall);
    map.needsUpdate = true;
    return true;
  };
  return {
    show,
    // the picture is only fetched for a truck that has the sticker
    load(ready) {
      if (sheet.src) return;
      sheet.onload = () => {
        show(0);
        ready();
      };
      sheet.src = KAF.url;
    },
  };
}
