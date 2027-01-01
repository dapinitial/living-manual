// How high everything under the truck sits. The owner saw the engine shield, the crossmember, the exhaust and the rear differential
// hanging too low. A photo of a stock V8 taken straight from the side shows none of them below the sills.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts } = buildDriveline(THREE);
root.updateMatrixWorld(true);
const m = JSON.parse(fs.readFileSync(new URL('../site/data/touareg-t1.json', import.meta.url)));
const TIRE = 369, // the radius of the stock tire
  GROUND = -TIRE,
  REAR = -990;
// bolted to the body, so the air suspension lifts it
const UNDER = [
  'under-front',
  'under-center',
  'under-sides',
  'subframe-front',
  'gearbox-crossmember',
  'gearbox',
  'transfer',
  'front-diff',
  'front-shaft',
  'catalysts',
  'exhaust',
  'muffler',
  'diff',
  'subframe-rear',
  'sway-bar',
  'steering-rack',
  'brace',
  'jxb-brace',
];
const points = function* (id) {
  const v = new THREE.Vector3(),
    found = [];
  parts.get(id).traverse((o) => o.isMesh && found.push(o));
  for (const o of found) {
    const at = o.geometry.attributes.position;
    for (let i = 0; i < at.count; i++) yield v.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld);
  }
};

test('nothing bolted to the body is lower than the ground clearance VW gives at street level', () => {
  const { mm } = m.levels.find((l) => l.id === 'street');
  for (const id of UNDER) {
    const low = new THREE.Box3().setFromObject(parts.get(id), true).min.y;
    assert.ok(low - GROUND >= mm, `${id} is ${(low - GROUND).toFixed()} mm off the ground`);
  }
});

test('from the side, the crossmember, the transfer case, the exhaust and the differential do not show below the sills', () => {
  // the photo was taken from about 9 m away and 1.1 m up; -50 is the bottom of the sill in it, from the middle of the wheels
  const [X, Y] = [10000, 750],
    SILL = 930;
  for (const id of UNDER)
    for (const p of points(id)) {
      if (p.z > 1400 || p.z < -500) continue;
      const seen = Y + ((p.y - Y) * (X - SILL)) / (X - p.x);
      assert.ok(seen > -56, `${id} shows at z ${p.z.toFixed()}: ${seen.toFixed()}`);
    }
});

test('the muffler leaves room for the 28 degree departure angle', () => {
  // a line that touches the back of the rear tire and goes up at 28.1 degrees
  const a = (28.1 * Math.PI) / 180;
  for (const p of points('muffler')) {
    if (Math.abs(p.x) > 560) continue; // the tips at the corners are part of the bumper's outline
    const line = (REAR - p.z) * Math.tan(a) - TIRE / Math.cos(a);
    if (REAR - p.z > TIRE) assert.ok(p.y > line, `z ${p.z.toFixed()}: ${p.y.toFixed()} and ${line.toFixed()}`);
  }
});

test('the muffler slopes up toward the back, and its underside is about level with the exhaust tips', () => {
  const drum = [];
  parts.get('muffler').traverse((o) => o.userData.piece === 'drum' && drum.push(o));
  const at = drum[0].geometry.attributes.position,
    low = (from, to) => {
      let y = Infinity;
      for (let i = 0; i < at.count; i++) if (at.getZ(i) > from && at.getZ(i) < to) y = Math.min(y, at.getY(i));
      return y;
    };
  assert.ok(low(-1720, -1600) > low(-1560, -1440) + 10, 'higher at the back');
  assert.ok(low(-1760, -1600) > -30, `${low(-1760, -1600)}`);
});

test('the fuel tank and its filler pipe stay behind the wheel well liner, so you cannot see them past the tire', () => {
  const v = new THREE.Vector3();
  let worst = null;
  parts.get('fuel-tank').traverse((o) => {
    const at = o.geometry?.attributes.position;
    for (let i = 0; at && i < at.count; i++) {
      v.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld);
      // the opening is a circle of 462 mm around z -960, y 45, and the liner's wall stands 695 mm from the middle
      if (Math.abs(v.x) > 693 && Math.hypot(v.z + 960, v.y - 45) < 464) worst = v.toArray().map(Math.round);
    }
  });
  assert.equal(worst, null);
});
