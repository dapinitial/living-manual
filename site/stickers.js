// What the owner put on the glass: stickers on a rear side window, and two park passes on the inside mirror.
// The stickers are our own simple drawings of the groups' marks, and the passes leave out every number. The chameleon is the
// owner's own artwork: one picture with 56 moments in it, which plays once when you come round to that side.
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
// lines of even width; a smooth one bends through its points instead of turning at them
const strokes = (c, color, thick, lines, smooth = false) => {
  c.strokeStyle = color;
  c.lineCap = c.lineJoin = 'round';
  c.lineWidth = thick;
  for (const points of lines) {
    c.beginPath();
    for (const [n, [x, y]] of points.entries()) {
      const next = points[n + 1];
      if (smooth && n && next) {
        const last = n === points.length - 2;
        c.quadraticCurveTo(x, y, last ? next[0] : (x + next[0]) / 2, last ? next[1] : (y + next[1]) / 2);
      } else c.lineTo(x, y);
    }
    c.stroke();
  }
};
const SANS = 'Arial, Helvetica, sans-serif',
  HEAVY = 'Impact, "Arial Black", Arial, sans-serif',
  SERIF = 'Georgia, "Times New Roman", serif';

// each drawing is 512 across, and as tall as its shape asks for
const ART = {
  // what a climber says about a place they want to keep to themselves
  squamish(c) {
    const ink = '#17181a';
    box(c, 0, 0, W, 300, 22, '#f4f1ea');
    c.textAlign = 'center';
    text(c, 'SQUAMISH', 256, 92, `900 88px ${HEAVY}`, ink, 470);
    text(c, 'SUCKS', 196, 198, `900 112px ${HEAVY}`, '#c8281e', 330);
    // it always rains, they will tell you
    c.fillStyle = ink;
    for (const [x, y, r] of [
      [400, 134, 24],
      [432, 122, 30],
      [462, 138, 22],
    ]) {
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
    c.fillRect(398, 132, 66, 27);
    strokes(
      c,
      '#2b6ea8',
      8,
      [396, 422, 448, 474].map((x, i) => [
        [x, 174 + (i % 2) * 6],
        [x - 9, 194 + (i % 2) * 6],
      ]),
    );
    c.save();
    c.beginPath();
    c.roundRect(0, 0, W, 300, 22);
    c.clip();
    c.fillStyle = ink;
    c.fillRect(0, 216, W, 84);
    c.restore();
    text(c, 'DON’T GO', 256, 282, `900 68px ${HEAVY}`, '#f4f1ea', 440);
  },
  // for the glowing bottle, in black ink only: the grim reader, looking over the top of a book. The glow comes through the rest.
  reader(c) {
    const ink = '#0e0f10';
    c.textAlign = 'center';
    const words = 'GRIM READERS'; // along an arch
    for (const [i, letter] of [...words].entries()) {
      const turn = (i - (words.length - 1) / 2) * 0.178;
      c.save();
      c.translate(256 + Math.sin(turn) * 214, 282 - Math.cos(turn) * 214);
      c.rotate(turn);
      text(c, letter, 0, 24, `900 62px ${HEAVY}`, ink);
      c.restore();
    }
    text(c, 'READING HEARTS CLUB', 256, 498, `900 50px ${HEAVY}`, ink, 372);
    const both = (half) => [...half.map(([x, y]) => [256 + x, y]), ...half.toReversed().map(([x, y]) => [256 - x, y])];
    const open = (points) => cut(c, () => points.forEach(([x, y], i) => void c[i ? 'lineTo' : 'moveTo'](x, y)));
    // the scythe behind, then the hood and the shoulders
    strokes(c, ink, 13, [
      [
        [398, 224],
        [386, 438],
      ],
    ]);
    shape(
      c,
      [
        [388, 212],
        [420, 206],
        [452, 222],
        [472, 256],
        [476, 306],
        [458, 270],
        [434, 246],
        [392, 242],
      ],
      ink,
    );
    shape(
      c,
      both([
        [0, 104],
        [34, 124],
        [70, 168],
        [92, 226],
        [96, 282],
        [122, 320],
        [140, 372],
        [146, 430],
        [0, 430],
      ]),
      ink,
    );
    // folds in the cloth
    for (const s of [1, -1]) {
      const at = (points) => points.map(([x, y]) => [256 + s * x, y]);
      open(
        at([
          [20, 126],
          [56, 172],
          [76, 226],
          [62, 192],
          [36, 152],
        ]),
      );
      open(
        at([
          [104, 314],
          [122, 352],
          [128, 400],
          [116, 360],
        ]),
      );
    }
    // the face, in the shade of the hood
    open(
      both([
        [0, 176],
        [34, 182],
        [58, 206],
        [64, 240],
        [56, 268],
        [40, 280],
        [36, 330],
        [0, 330],
      ]),
    );
    for (const s of [1, -1]) {
      const at = (points) => points.map(([x, y]) => [256 + s * x, y]);
      shape(
        c,
        at([
          [8, 244],
          [18, 222],
          [46, 216],
          [54, 238],
          [44, 264],
          [20, 266],
        ]),
        ink,
      ); // an eye socket
      cut(c, () => c.arc(256 + s * 29, 254, 8, 0, Math.PI * 2)); // looking down at the page
      shape(
        c,
        at([
          [2, 270],
          [12, 288],
          [3, 286],
        ]),
        ink,
      ); // the nose
      strokes(c, ink, 4, [
        [
          [256 + s * 12, 296],
          [256 + s * 12, 330],
        ],
        [
          [256 + s * 25, 294],
          [256 + s * 25, 330],
        ],
      ]);
    }
    // the book, open toward the reader, with a heart on its back
    open(
      both([
        [0, 322],
        [30, 306],
        [112, 302],
        [124, 312],
        [124, 440],
        [0, 448],
      ]),
    );
    shape(
      c,
      both([
        [0, 334],
        [32, 318],
        [106, 314],
        [112, 320],
        [112, 428],
        [30, 430],
        [0, 440],
      ]),
      ink,
    );
    for (const s of [1, -1]) {
      strokes(c, ink, 5, [
        [
          [256 + s * 6, 324],
          [256 + s * 32, 309],
          [256 + s * 108, 305],
        ],
      ]); // the edges of the pages
      // bony fingers around the covers
      for (const y of [346, 366, 386]) cut(c, () => c.roundRect(256 + s * 100 - 20, y, 40, 12, 6));
    }
    cut(c, () => {
      c.moveTo(256, 420);
      c.bezierCurveTo(196, 380, 204, 338, 232, 340);
      c.bezierCurveTo(246, 341, 254, 352, 256, 362);
      c.bezierCurveTo(258, 352, 266, 341, 280, 340);
      c.bezierCurveTo(308, 338, 316, 380, 256, 420);
    });
  },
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
  // the climbing gym: a V over a W, above its name
  vertical(c) {
    const white = '#f4f5f2';
    shape(
      c,
      [
        [186, 8],
        [326, 8],
        [256, 82],
      ],
      white,
    );
    shape(
      c,
      [
        [184, 46],
        [232, 100],
        [256, 78],
        [280, 100],
        [328, 46],
        [328, 160],
        [184, 160],
      ],
      white,
    );
    c.textAlign = 'left';
    text(c, 'VERTICAL', 6, 238, `700 62px ${SANS}`, white, 286);
    text(c, 'WORLD', 298, 238, `400 62px ${SANS}`, white, 208);
  },
  // a hex nut seen from a corner, beside one line of plain letters and one drawn by hand
  hardwear(c) {
    const white = '#f4f5f2';
    shape(
      c,
      [
        [40, 2],
        [80, 2],
        [80, 48],
        [45, 82],
        [1, 82],
        [1, 40],
      ],
      white,
    );
    shape(
      c,
      [
        [85, 6],
        [114, 36],
        [114, 77],
        [85, 47],
      ],
      white,
    );
    cut(c, () => c.ellipse(41, 43, 32, 18, -Math.PI / 4, 0, Math.PI * 2));
    c.strokeStyle = white;
    c.lineWidth = 4.5;
    for (const along of [2, 11]) {
      c.beginPath();
      c.ellipse(41 + along, 43 + along, 27, 15, -Math.PI / 4, Math.PI * 1.02, Math.PI * 1.98);
      c.stroke();
    }
    // the near side is spots, cut off at its edges
    c.save();
    c.beginPath();
    for (const [x, y] of [
      [82, 51],
      [114, 81],
      [78, 115],
      [47, 84],
    ])
      c.lineTo(x, y);
    c.clip();
    c.fillStyle = white;
    for (const [x, y] of [
      [86, 59],
      [66, 67],
      [102, 76],
      [79, 82],
      [57, 89],
      [93, 97],
      [73, 106],
    ]) {
      c.beginPath();
      c.arc(x, y, 9.5, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
    c.textAlign = 'center';
    for (const [i, letter] of [...'MOUNTAIN'].entries())
      text(c, letter, [157, 210, 261, 311, 361, 408, 448, 490][i], 40, `700 53px "DIN Alternate", ${SANS}`, white);
    strokes(
      c,
      white,
      7.5,
      [
        [
          [145, 57],
          [141, 82],
          [141, 110],
        ],
        [
          [177, 56],
          [173, 84],
          [166, 110],
        ],
        [
          [140, 86],
          [156, 82],
          [171, 82],
        ], // H
        [
          [183, 111],
          [194, 82],
          [206, 57],
          [214, 66],
          [216, 110],
        ],
        [
          [187, 92],
          [200, 90],
          [218, 85],
        ], // A
        [
          [236, 60],
          [234, 84],
          [232, 111],
        ],
        [
          [235, 58],
          [257, 56],
          [271, 72],
          [252, 83],
          [236, 86],
        ],
        [
          [238, 87],
          [251, 98],
          [264, 110],
        ], // R
        [
          [281, 64],
          [280, 84],
          [277, 103],
        ],
        [
          [277, 57],
          [304, 60],
          [318, 80],
          [303, 104],
          [281, 111],
        ], // D
        [
          [325, 59],
          [325, 104],
          [334, 114],
          [344, 96],
          [352, 66],
        ],
        [
          [355, 67],
          [354, 104],
          [363, 114],
          [374, 94],
          [380, 60],
        ], // W
        [
          [419, 57],
          [399, 57],
          [392, 84],
          [387, 110],
          [396, 109],
          [413, 103],
        ],
        [
          [391, 87],
          [402, 83],
          [414, 82],
        ], // E
        [
          [425, 111],
          [436, 82],
          [448, 57],
          [456, 66],
          [458, 110],
        ],
        [
          [429, 92],
          [442, 90],
          [460, 85],
        ], // A
        [
          [477, 60],
          [475, 84],
          [473, 111],
        ],
        [
          [476, 58],
          [498, 56],
          [512, 72],
          [493, 83],
          [477, 86],
        ],
        [
          [479, 87],
          [492, 98],
          [505, 110],
        ], // R
      ],
      true,
    );
  },
  // a line of peaks with the name cut out of it
  feathered(c) {
    c.beginPath();
    for (const [x, y] of [
      [0, 44],
      [9, 35],
      [16, 33],
      [27, 24],
      [41, 34],
      [49, 28],
      [56, 27],
      [68, 17],
      [79, 28],
      [86, 37],
      [105, 18],
      [119, 31],
      [125, 29],
      [143, 47],
      [166, 34],
      [173, 33],
      [196, 20],
      [202, 25],
      [218, 19],
      [236, 28],
      [245, 34],
      [258, 36],
      [268, 43],
      [284, 32],
      [297, 25],
      [306, 30],
      [323, 21],
      [335, 31],
      [351, 48],
      [372, 32],
      [379, 31],
      [398, 16],
      [410, 36],
      [427, 34],
      [440, 46],
      [462, 34],
      [470, 39],
      [483, 31],
      [491, 24],
      [511, 31],
      [511, 111],
      [0, 111],
    ])
      c.lineTo(x, y);
    c.fillStyle = '#f4f5f2';
    c.fill();
    c.textAlign = 'center';
    cut(c, () => {
      c.font = `900 56px Futura, "Arial Black", ${SANS}`;
      c.lineWidth = 2.5;
      c.lineJoin = 'miter';
      for (const [word, x, wide] of [
        ['FEATHERED', 152, 268],
        ['FRIENDS', 401, 188],
      ]) {
        c.save();
        c.translate(x, 101);
        c.scale(wide / c.measureText(word).width, 1);
        c.fillText(word, 0, 0);
        c.strokeText(word, 0, 0);
        c.restore();
      }
      c.beginPath();
    });
  },
  // the bones of an early bird, in a few strokes
  teryx(c) {
    const white = '#f4f5f2';
    strokes(c, white, 15, [
      [
        [17, 26],
        [83, 62],
        [167, 125],
        [200, 135],
        [261, 133],
        [333, 114],
        [353, 92],
        [339, 70],
        [305, 66],
        [286, 84],
        [253, 86],
        [236, 62],
        [220, 12],
      ],
      [
        [264, 42],
        [302, 64],
      ], // the crest
      [
        [361, 131],
        [357, 42],
        [436, 109],
        [500, 82],
      ], // the far wing
      [
        [83, 78],
        [117, 172],
        [146, 174],
        [189, 139],
      ], // the near wing
      [
        [205, 144],
        [207, 206],
        [190, 236],
        [165, 229],
        [110, 194],
        [78, 188],
        [22, 250],
      ], // the far leg
      [
        [361, 168],
        [333, 198],
        [258, 220],
        [361, 253],
        [340, 332],
      ], // the near leg
    ]);
    strokes(c, white, 11, [
      [
        [83, 78],
        [20, 104],
      ],
      [
        [83, 78],
        [50, 134],
      ],
      [
        [83, 78],
        [68, 150],
      ],
      [
        [436, 109],
        [502, 98],
      ],
      [
        [372, 44],
        [446, 104],
      ],
      [
        [56, 210],
        [22, 222],
      ],
      [
        [361, 253],
        [366, 322],
      ],
      ...[0, 1, 2, 3, 4].map((i) => [
        [222 + i * 25, 136],
        [208 + i * 25, 188],
      ]), // ribs
    ]);
  },
  // an apple with a bite out of it
  apple(c) {
    c.beginPath();
    c.moveTo(256, 178);
    c.bezierCurveTo(300, 178, 330, 142, 384, 146);
    c.bezierCurveTo(540, 160, 520, 420, 420, 548);
    c.bezierCurveTo(362, 622, 312, 566, 258, 566);
    c.bezierCurveTo(200, 566, 152, 622, 96, 548);
    c.bezierCurveTo(-28, 384, 0, 160, 132, 146);
    c.bezierCurveTo(184, 142, 212, 178, 256, 178);
    c.fillStyle = '#f4f5f2';
    c.fill();
    hole(c, 522, 268, 104);
    c.beginPath(); // the leaf
    c.moveTo(252, 138);
    c.bezierCurveTo(246, 66, 300, 8, 366, 4);
    c.bezierCurveTo(372, 78, 318, 138, 252, 138);
    c.fill();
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
// take a shape out of what is drawn so far
function cut(c, draw) {
  c.save();
  c.globalCompositeOperation = 'destination-out';
  c.beginPath();
  draw();
  c.fill();
  c.restore();
}
const hole = (c, x, y, r) => cut(c, () => c.arc(x, y, r, 0, Math.PI * 2));

// the chameleon: 56 moments, 12 a second, in 7 rows of 8
export const KAF = { frames: 56, rate: 12, across: 8, wide: 240, tall: 210, url: 'media/stickers/kaf.webp' };
// which moment to show so many seconds after it began; it ends where it started, and waits
export const kafAt = (seconds) => {
  const i = Math.floor(seconds * KAF.rate);
  return i > 0 && i < KAF.frames ? i : 0;
};

// Where each sticker goes on the side window behind the back door, seen from outside on the driver side: across from the
// window's middle and up from its bottom edge, both along the glass, in mm.
export const STICKERS = [
  { art: 'feathered', x: -56, up: 30, wide: 144, ratio: 112 / 512 },
  { art: 'vertical', x: 68, up: 32, wide: 84, ratio: 250 / 512 },
  { art: 'apple', x: 136, up: 31, wide: 24, ratio: 600 / 512 },
  { art: 'climbers', x: -55, up: 106, wide: 150, ratio: 300 / 512 },
  { art: 'access', x: 76, up: 106, wide: 90, ratio: 1 },
  { art: 'hardwear', x: -54, up: 190, wide: 146, ratio: 116 / 512, tilt: 0.2 },
  { art: 'trails', x: 72, up: 214, wide: 94, ratio: 544 / 512 },
  { art: 'kaf', x: -58, up: 288, wide: 140, ratio: KAF.tall / KAF.wide },
  { art: 'teryx', x: 151, up: 72, wide: 56, ratio: 345 / 512 },
  { art: 'squamish', x: 58, up: 293, wide: 74, ratio: 300 / 512 },
];
const MIDDLE = 970; // how far back the middle of that window is

// turns the drawings into materials; without a page to draw on, as in the tests, they are plain white
export function printShop(THREE, mat) {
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
    material.alphaToCoverage = true; // with a smooth edge
    if (!canvas) return material;
    material.map = new THREE.CanvasTexture(canvas);
    material.map.colorSpace = THREE.SRGBColorSpace;
    material.map.anisotropy = 8;
    material.map.userData.sharp = true;
    return material;
  };
  const art = (name, ratio) => {
    // printed at twice the size it is drawn, so small letters stay crisp
    const canvas = canvasFor(W * 2, Math.round(W * 2 * ratio)),
      c = canvas?.getContext('2d');
    c?.scale(2, 2);
    if (c) ART[name](c);
    return printed(canvas);
  };
  return { canvasFor, printed, art };
}

export function buildStickers(THREE, { part, add, mat, extrude, round, m }, { windows, windshield, skin }) {
  const { canvasFor, printed, art } = printShop(THREE, mat);

  // a place on the window by distance along the glass, found by halving
  const solve = (f, want, lo, hi) => {
    let [a, b] = [lo, hi];
    for (let i = 0; i < 24; i++) {
      const at = (a + b) / 2;
      if (f(at) < want) a = at;
      else b = at;
    }
    return (a + b) / 2;
  };
  const on = windows(1),
    foot = on(5.4, 0.1, 0).p;
  const onGlass = (x, up) => {
    const t = solve((v) => on(5.4, v, 0).p.distanceTo(foot), up, 0.1, 0.95);
    return on(
      solve((s) => -on(s, t, 0).p.z, MIDDLE + x, 4.8, 6.4),
      t,
      8,
    ).p.toArray();
  };
  const side = part('window-stickers', 0, 1000, 0);
  const N = 5;
  for (const { art: name, x, up, wide, ratio, tilt = 0 } of STICKERS) {
    const tall = wide * ratio,
      steps = Array.from({ length: N }, (_, i) => i / (N - 1)),
      [c, s] = [Math.cos(tilt), Math.sin(tilt)],
      place = (a, b) => onGlass(x + a * c - b * s, up + a * s + b * c),
      geo = skin(steps.map((v) => steps.map((u) => place((u - 0.5) * wide, (v - 0.5) * tall))));
    geo.setAttribute(
      'uv',
      new THREE.Float32BufferAttribute(
        steps.flatMap((v) => steps.flatMap((u) => [u, v])),
        2,
      ),
    );
    const moving = name === 'kaf' && canvasFor(KAF.wide, KAF.tall),
      o = add(side, geo, name === 'kaf' ? printed(moving || null) : art(name, ratio));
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
