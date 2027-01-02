// stands.js: the truck with its front off the ground: a jack stand behind each front wheel, and chocks at the rear wheels.
// It tips over the rear axle. Millimeters, same axes as driveline.js. The stands and chocks are ordinary ones, sized by eye.
import { AXLE } from './corners.js';

const R = 369, // a stock tire
  KINGPIN = 735; // a front wheel turns around a line through its ball joints
export const GAP = 90, // how far the front tires hang above the ground
  DROOP = 85, // how far the front wheels drop once nothing holds them up
  LOCK = 0.5, // how far the front wheels turn
  LIFT = { x: 690, y: -16, z: 1210 }, // where the stand meets the truck
  CHOCK = { high: 120, toe: 100, wide: 150 };

// how the whole truck sits, from 0 on the ground to 1 on the stands. tires is how much taller the tires are than stock.
export function jackedUp(up, tires = 0) {
  const pitch = -Math.asin((GAP * up) / (AXLE.front - AXLE.rear)) || 0,
    { rear } = AXLE;
  return {
    pitch,
    y: rear * Math.sin(pitch) + tires * (1 - Math.cos(pitch)),
    z: rear * (1 - Math.cos(pitch)) - tires * Math.sin(pitch),
  };
}

// turns m by angle around the ball joints of the front wheel on that side
export function steered(THREE, m, side, z, angle) {
  return m
    .makeTranslation(side * KINGPIN, 0, z)
    .multiply(new THREE.Matrix4().makeRotationY(angle))
    .multiply(new THREE.Matrix4().makeTranslation(-side * KINGPIN, 0, -z));
}
// a tie rod joins the wheel behind its ball joints, so it slides sideways as the wheel turns
export const rodSlide = (angle) => -142 * Math.sin(angle);

export function buildStands(THREE) {
  const group = new THREE.Group(),
    mat = (color, metalness, roughness) => new THREE.MeshStandardMaterial({ color, metalness, roughness }),
    red = mat(0xa92a20, 0.2, 0.5),
    steel = mat(0x8d9194, 0.7, 0.4),
    yellow = mat(0xdba520, 0, 0.7),
    all = [red, steel, yellow];
  group.scale.setScalar(0.001);
  const add = (g, geometry, material, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(geometry, material);
    o.position.set(x, y, z);
    g.add(o);
    return o;
  };

  const BASE = 290, // the top of the part that does not move
    stands = [-1, 1].map((side) => {
      const g = new THREE.Group();
      g.position.set(side * LIFT.x, -R, LIFT.z);
      // four legs lean in to a collar, with a brace around the feet
      const leg = new THREE.CylinderGeometry(12, 15, 1, 8);
      for (const [x, z] of [
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ]) {
        const foot = new THREE.Vector3(x * 112, 6, z * 112),
          top = new THREE.Vector3(x * 26, BASE - 30, z * 26),
          way = top.clone().sub(foot),
          o = add(g, leg, red, ...foot.clone().add(top).multiplyScalar(0.5));
        o.scale.y = way.length();
        o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize());
        add(g, new THREE.BoxGeometry(52, 8, 52), red, x * 114, 4, z * 114);
      }
      for (const s of [-1, 1]) {
        add(g, new THREE.BoxGeometry(200, 20, 7), red, 0, 62, s * 95);
        add(g, new THREE.BoxGeometry(7, 20, 200), red, s * 95, 62, 0);
      }
      add(g, new THREE.BoxGeometry(72, 74, 72), red, 0, BASE - 37);
      const grip = add(g, new THREE.CylinderGeometry(7, 7, 130, 10), steel, side * 88, BASE - 52, 0);
      grip.rotation.z = (side * Math.PI) / 2.6;
      const post = new THREE.Group();
      add(post, new THREE.BoxGeometry(40, 300, 30), steel, 0, -174);
      for (let i = 0; i < 9; i++) add(post, new THREE.BoxGeometry(8, 10, 24), steel, side * 23, -52 - i * 27);
      add(post, new THREE.BoxGeometry(58, 14, 104), steel, 0, -17);
      for (const s of [-1, 1]) add(post, new THREE.BoxGeometry(58, 22, 12), steel, 0, -11, s * 46);
      g.add(post);
      group.add(g);
      return { g, post };
    });

  // a chock: flat on the ground, with a face that follows the tire
  const face = new THREE.Shape(),
    at = (z) => R - Math.sqrt(R * R - z * z),
    heel = Math.sqrt(R * R - (R - CHOCK.high) ** 2);
  face.moveTo(CHOCK.toe, 0);
  for (let i = 0; i <= 12; i++) {
    const z = CHOCK.toe + ((heel - CHOCK.toe) * i) / 12;
    face.lineTo(z, at(z));
  }
  face.lineTo(heel + 24, CHOCK.high);
  face.lineTo(heel + 74, 0);
  face.closePath();
  const wedge = new THREE.ExtrudeGeometry(face, { depth: CHOCK.wide, bevelEnabled: false });
  wedge.translate(0, 0, -CHOCK.wide / 2).rotateY(-Math.PI / 2); // the profile runs along z
  const chocks = [-1, 1].flatMap((side) =>
    [1, -1].map((way) => {
      const g = new THREE.Group();
      g.userData.piece = 'chock';
      g.position.set(side * 825, -R, AXLE.rear);
      add(g, wedge, yellow).rotation.y = way > 0 ? 0 : Math.PI;
      group.add(g);
      return g;
    }),
  );

  group.visible = false;
  return {
    group,
    // up runs from 0 to 1. tops is how high the bottom of the truck is over each stand, in meters.
    set({ up, tops, tires }) {
      group.visible = up > 0.01;
      if (!group.visible) return;
      for (const g of chocks) g.scale.setScalar((R + tires) / R);
      for (const [i, { g, post }] of stands.entries()) {
        const high = tops[i] * 1000 + R;
        g.visible = high > BASE + 20; // a stand goes in once there is room for it
        post.position.y = high;
      }
      const seen = Math.min(1, up * 4);
      for (const s of all) {
        if (s.transparent !== seen < 1) {
          s.transparent = seen < 1;
          s.needsUpdate = true;
        }
        s.opacity = seen;
      }
    },
  };
}
