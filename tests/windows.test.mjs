// The front door windows, measured from a square side photo. The wheelbase, 2,855 mm, sets the scale.
import assert from 'node:assert/strict';
import test from 'node:test';
import { hull } from '../site/body.js';
import { swingTo } from '../site/corners.js';

const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts, hinges } = buildDriveline(THREE);
root.updateMatrixWorld(true);
// what you meet first, looking straight at the side of the truck
const seen = (side, z, y) => {
  const ray = new THREE.Raycaster(new THREE.Vector3(side * 1500, y, z), new THREE.Vector3(-side, 0, 0));
  const skins = ['body-shell', 'doors', 'glass'].map((id) => parts.get(id));
  return ray.intersectObjects(skins, true)[0]?.object.userData.part;
};
// where the chrome over the front window runs, as [z, y]
const ARCH = [
  [1088, 918],
  [982, 990],
  [860, 1066],
  [710, 1134],
  [554, 1188],
  [398, 1223],
  [243, 1245],
];

test('the top of each front window is one curve from the mirror to the roof line', () => {
  for (const side of [1, -1])
    for (const [i, [z, y]] of ARCH.entries()) {
      const [a, b] = [ARCH[Math.max(0, i - 1)], ARCH[Math.min(ARCH.length - 1, i + 1)]],
        long = Math.hypot(b[0] - a[0], b[1] - a[1]),
        up = [(b[1] - a[1]) / long, -(b[0] - a[0]) / long].map((v) => v * Math.sign(-(b[0] - a[0])));
      assert.notEqual(seen(side, z - up[0] * 45, y - up[1] * 45), 'body-shell', `inside the curve at ${z}`);
      assert.equal(seen(side, z + up[0] * 16, y + up[1] * 16), 'body-shell', `paint above the curve at ${z}`);
    }
});

test('the chrome over the windows stays on the body when a door opens', () => {
  const arches = [];
  parts.get('glass').traverse((o) => o.userData.piece === 'window arch' && arches.push(o));
  assert.equal(arches.length, 2);
  const middle = () => arches.map((o) => new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()));
  const before = middle(),
    h = hinges.get('door-front-left');
  for (const g of h.groups) swingTo(g, h, 1);
  root.updateMatrixWorld(true);
  const moved = middle().map((c, i) => c.distanceTo(before[i]));
  for (const g of h.groups) swingTo(g, h, 0);
  root.updateMatrixWorld(true);
  assert.deepEqual(moved, [0, 0]);
});

test('the roof is 1,703 mm off the ground, as in the photo', () => {
  const ground = new THREE.Box3().setFromObject(parts.get('tires')).min.y;
  assert.ok(Math.abs(hull.top(-369) - ground - 1703) < 15, `${hull.top(-369) - ground}`);
});
