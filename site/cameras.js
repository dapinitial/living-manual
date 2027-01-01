// cameras.js: the camera rig for a road trip. A mast in the tow receiver holds a 360 camera over the truck, one action camera is stuck on
// behind a front wheel, and one on the dashboard. The cameras come off their mounts and stand on the ground on short grips.
// Millimeters, same axes as driveline.js. The camera sizes come from shops and the maker; the mast and the mounts are our own design.
const PI = Math.PI;
// the mast stands to the driver's side, so the plate and the tail light both show
const MAST = { x: 320, z: -2190, top: 2010 };
const RECEIVER = 46; // the height of its middle, as rear.js draws it
const GROUND = -369;
export const CAMERA_HINGES = {
  cameras: { at: [0, 0, 0], slide: [0, 0, 0], comes: true },
  // each camera is drawn twice: on its mount, and on the ground beside the truck
  'cameras-off': {
    at: [0, 0, 0],
    moves: (g, open, sink = 0) => {
      const row = !!g.userData.row;
      g.visible = row ? open > 0.5 : open <= 0.5;
      g.position.y = row ? -sink : 0;
    },
  },
};
// where to stand, and how wide to look, to see what the 360 camera sees: [around, up, { the spot it looks at, and how far off }]
export function chaseView() {
  const eye = [MAST.x, MAST.top + 62, MAST.z].map((v) => v / 1000),
    spot = [0, 0.55, 1.1],
    [x, y, z] = eye.map((v, i) => v - spot[i]),
    r = Math.hypot(x, y, z);
  return { turn: [Math.atan2(x, z), Math.asin(y / r), { x: spot[0], y: spot[1], z: spot[2], r }], fov: 68 };
}

export function buildCameras(THREE, { part, add, extrude, round, pipe, mat, m }, hang) {
  const shell = mat(0x17191b, 0.1, 0.55),
    gray = mat(0x3c4043, 0.3, 0.5),
    glass = mat(0x0b1020, 0.4, 0.08),
    screen = mat(0x1d2b38, 0.2, 0.2),
    red = mat(0xc8301f, 0.1, 0.5),
    strap = mat(0xe2601b, 0, 0.85);
  const piece = (o, name) => {
    o.userData.piece = name;
    return o;
  };
  const group = (to, id, [x, y, z], turn = 0) => {
    const g = new THREE.Group();
    g.userData = { id };
    g.position.set(x, y, z);
    g.rotation.y = turn;
    to.add(g);
    return g;
  };
  const rod = (g, r, long, color, x, y, z, seg = 20) =>
    add(g, new THREE.CylinderGeometry(r, r, long, seg), color, x, y, z);
  // both cameras stand on y 0 and look toward +z
  const ball = (g) => {
    const on = [0, 62.25, 0];
    piece(add(g, extrude(round(46, 124.5, 9), 26.2, 1, 4), shell, ...on), 'body');
    for (const side of [1, -1]) {
      const dome = new THREE.SphereGeometry(17, 18, 5, 0, 2 * PI, 0, PI / 2)
        .scale(1, 6 / 17, 1)
        .rotateX((side * PI) / 2);
      piece(add(g, dome, glass, 0, 102, side * 13.1), 'camera');
    }
    add(g, new THREE.BoxGeometry(30, 46, 0.6), screen, 0, 52, 13.2);
    add(g, new THREE.BoxGeometry(8, 8, 0.8), red, 0, 18, 13.3);
  };
  const action = (g) => {
    piece(add(g, extrude(round(71.8, 50.8, 7), 26, 1, 4), shell, 0, 25.4, -3.8), 'body');
    piece(add(g, extrude(round(31, 31, 5), 7, 0.4, 3), gray, 17, 31, 13), 'lens');
    piece(add(g, new THREE.CylinderGeometry(10.5, 10.5, 1, 24).rotateX(PI / 2), glass, 17, 31, 16.6), 'lens');
    add(g, new THREE.BoxGeometry(22, 20, 0.6), screen, -18, 31, 9.4);
    add(g, new THREE.BoxGeometry(60, 36, 0.6), screen, 0, 27, -17);
  };
  // a short grip whose three legs fold out
  const grip = (g, tall) => {
    piece(rod(g, 11, tall - 70, gray, 0, 70 + (tall - 70) / 2, 0), 'grip');
    for (const i of [0, 1, 2]) {
      const a = (i * 2 * PI) / 3,
        foot = [78 * Math.sin(a), 5, 78 * Math.cos(a)];
      piece(pipe(g, shell, [[0, 78, 0], [foot[0] * 0.55, 40, foot[2] * 0.55], foot], 5, 6, 8), 'grip');
    }
  };
  // a camera's two places: on its mount, and on the ground
  const both = (holder, id, draw, [x, y, z], turn, [gx, gz, tall, look]) => {
    const on = hang(holder, 'cameras-off');
    draw(group(on, id, [x, y, z], turn));
    const row = hang(holder, 'cameras-off');
    row.parent.userData.row = true;
    const stand = group(row, id, [gx, GROUND, gz], look);
    grip(stand, tall);
    draw(group(stand, id, [0, tall, 0]));
  };
  // a suction cup; its flat face is at y 0 and it stands up from there
  const cup = (g) => {
    piece(add(g, new THREE.CylinderGeometry(24, 38, 14, 32), m.rubber, 0, 7, 0), 'mount');
    piece(rod(g, 17, 14, gray, 0, 21, 0, 24), 'mount');
  };

  const mast = hang(part('camera-mast', 0, 200, -500), 'cameras'),
    { x, z, top } = MAST;
  piece(add(mast, extrude(round(48, 48, 5), 250, 1, 3), shell, 0, RECEIVER, -2070), 'insert');
  add(mast, extrude(round(48, 48, 5), x + 30, 1, 3).rotateY(PI / 2), shell, x / 2, RECEIVER, z);
  piece(rod(mast, 19, 1180, shell, x, RECEIVER + 590, z, 28), 'post');
  piece(rod(mast, 13, top - RECEIVER - 1100, gray, x, (top + RECEIVER + 1100) / 2, z, 24), 'post');
  piece(rod(mast, 25, 62, m.zinc, x, RECEIVER + 1180, z, 28), 'post');
  rod(mast, 9, 16, gray, x, top - 2, z);
  // the corner brace, the hitch pin, and the tether from the camera to the post
  pipe(
    mast,
    shell,
    [
      [x - 190, RECEIVER + 20, z],
      [x - 95, RECEIVER + 112, z],
      [x - 8, RECEIVER + 200, z],
    ],
    9,
    8,
    12,
  );
  add(mast, new THREE.CylinderGeometry(8, 8, 96, 16).rotateZ(PI / 2), m.zinc, 0, RECEIVER, -1985);
  pipe(
    mast,
    strap,
    [
      [x + 20, top + 12, z - 4],
      [x + 62, top - 190, z - 20],
      [x + 48, top - 520, z - 14],
      [x + 24, RECEIVER + 1180, z],
    ],
    2.5,
    30,
    6,
  );
  both(
    hang(part('camera-360', 0, 420, -500), 'cameras'),
    'camera-360',
    ball,
    [x, top + 6, z],
    0,
    [1330, 2260, 330, 0.5],
  );

  // on the fender, looking along the truck at the wheel
  const wheel = hang(part('camera-wheel', 420, 0, 0), 'cameras'),
    side = group(wheel, 'camera-wheel', [953, 300, 1370]);
  side.rotation.z = -PI / 2;
  cup(side);
  piece(
    pipe(
      wheel,
      gray,
      [
        [978, 300, 1370],
        [1010, 296, 1370],
        [1040, 280, 1368],
        [1046, 262, 1366],
      ],
      7,
      14,
      10,
    ),
    'mount',
  );
  both(wheel, 'camera-wheel', action, [1046, 208, 1366], -0.18, [1330, 2010, 190, 0.75]);

  // on the dashboard, looking back at the seats
  const dash = hang(part('camera-dash', 0, 300, -260), 'cameras'),
    at = [-200, 885, 1000];
  cup(group(dash, 'camera-dash', at));
  piece(rod(dash, 7, 40, gray, at[0], at[1] + 44, at[2]), 'mount');
  both(dash, 'camera-dash', action, [at[0], at[1] + 62, at[2]], PI, [1330, 2500, 190, 0.25]);
}
