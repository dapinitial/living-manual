// lifts.js: the gas struts that hold up the hood, the hatch and the hatch glass. Millimeters, same axes as driveline.js.
// The full lengths are a strut seller's. Where each one sits is drawn by eye from two videos, one of a 2006 and one of a 2008.
const PI = Math.PI;

export function buildLifts(THREE, k, hang, AT) {
  const { part, add, pipe, mat, m } = k;
  const satin = mat(0x17191b, 0.3, 0.42),
    rod = mat(0xaeb4b9, 0.9, 0.22);
  const COIL = 130; // how long the spring is drawn; it stretches a little from there
  const lifts = [];
  // one strut: it stays put at one ball and follows the panel at the other. tube is how long its body is.
  const lift = (g, panel, still, moving, { tube, thick, bodyOnPanel, spring }) => {
    const end = new THREE.Object3D(),
      strut = new THREE.Group(),
      shaft = new THREE.Group(),
      coil = new THREE.Group();
    for (const o of [end, strut, shaft, coil]) o.userData = { id: g.userData.id };
    end.position.copy(moving);
    hang(g, panel).add(end);
    strut.position.copy(still);
    g.add(strut);
    strut.add(shaft, coil);
    const rounded = (r, long) => new THREE.CylinderGeometry(r, r, long, 28).rotateX(PI / 2);
    const from = bodyOnPanel ? null : 16;
    const body = add(strut, rounded(thick, tube), satin);
    add(shaft, rounded(5, 1), rod, 0, 0, 0.5);
    // the sockets that snap over the ball studs, and the studs
    const sockets = [0, 1].map(() => {
      const s = new THREE.Group();
      s.userData = { id: g.userData.id };
      strut.add(s);
      add(s, new THREE.SphereGeometry(12, 24, 16), m.black);
      add(s, new THREE.CylinderGeometry(5, 5, 22, 16).rotateZ(PI / 2), m.zinc, Math.sign(still.x) * 16, 0, 0);
      return s;
    });
    if (spring) {
      const turns = 8,
        points = Array.from({ length: turns * 12 + 1 }, (_, i) => {
          const a = (i / 12) * 2 * PI;
          return [Math.cos(a) * 14, Math.sin(a) * 14, (i / (turns * 12)) * COIL];
        });
      pipe(coil, satin, points, 2.6, turns * 12);
    }
    const at = new THREE.Vector3();
    const reach = () => {
      at.copy(end.position);
      for (let o = end.parent; o !== g; o = o.parent) {
        o.updateMatrix();
        at.applyMatrix4(o.matrix);
      }
      return at.sub(still);
    };
    const follow = () => {
      const long = reach().length();
      strut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), at.clone().normalize());
      sockets[1].position.z = long;
      body.position.z = from === null ? long - 16 - tube / 2 : from + tube / 2;
      const [a, b] = from === null ? [0, long - 16 - tube] : [from + tube, long];
      for (const o of [shaft, coil]) {
        o.position.z = a;
        o.scale.z = o === coil ? (b - a - 14) / COIL : b - a;
      }
    };
    follow();
    lifts.push({ id: g.userData.id, follow, length: () => reach().length() });
  };

  // where a point on a panel goes when the panel is all the way open
  const opened = ({ at, angle }, p) =>
    p
      .clone()
      .sub(new THREE.Vector3(...at))
      .applyAxisAngle(new THREE.Vector3(1, 0, 0), angle)
      .add(new THREE.Vector3(...at));
  const hood = part('hood-struts', 0, 420, 420),
    hatch = part('hatch-struts', 0, 260, -260),
    glass = part('glass-struts', 0, 180, -180);
  for (const side of [1, -1]) {
    // the hood: the body of the strut is at the top, and the thin rod is at the bottom
    lift(hood, 'hood', new THREE.Vector3(side * 650, 556, 1976), new THREE.Vector3(side * 640, 698, 1655), {
      tube: 262,
      thick: 9.5,
      bodyOnPanel: true,
    });
    // the back: two struts side by side in the roof on each side. The outer one lifts the hatch and the inner one the glass.
    for (const [g, name, x, full, arm] of [
      [hatch, 'liftgate', 430, 317, 'liftgate-arm'],
      [glass, 'glass', 372, 315, 'glass-arm'],
    ]) {
      const [, y, z] = AT[name].at,
        ball = new THREE.Vector3(side * x, y - 36, z + 26),
        far = opened(AT[name], ball),
        up = 1172;
      const still = new THREE.Vector3(side * x, up, far.z + Math.sqrt(full ** 2 - (up - far.y) ** 2));
      lift(g, name, still, ball, { tube: 142, thick: 13.5, spring: true });
      // the arm the strut pushes on
      pipe(
        hang(g, name),
        satin,
        [
          [side * x, y - 36, z + 26],
          [side * x, y - 42, z + 5],
          [side * x, y - 34, z - 22],
        ],
        8,
        20,
      ).userData.arm = arm;
    }
  }
  return lifts;
}
