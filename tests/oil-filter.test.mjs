// Where the oil filter sits, held to the catalog drawing for engine AXQ.
import assert from 'node:assert/strict';
import test from 'node:test';

const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts } = buildDriveline(THREE);
root.updateMatrixWorld(true);
const box = (id) => new THREE.Box3().setFromObject(parts.get(id));
const ALL = ['oil-filter', 'oil-filter-element', 'oil-filter-cap', 'oil-filter-plug', 'oil-cooler'];

test('the oil filter and its cooler are on the passenger side, with the alternator', () => {
  for (const id of [...ALL, 'alternator']) assert.ok(box(id).max.x < 0, id);
});

test('it comes apart from below: the plug is under the cap, and the cap is under the housing', () => {
  assert.ok(box('oil-filter-plug').min.y < box('oil-filter-cap').min.y);
  assert.ok(box('oil-filter-cap').max.y < box('oil-filter').max.y);
});

test('nothing around it runs through it', () => {
  const v = new THREE.Vector3();
  const own = [];
  for (const id of ALL) parts.get(id).traverse((o) => o.isMesh && own.push(new THREE.Box3().setFromObject(o)));
  for (const id of [
    'alternator',
    'alternator-190',
    'block',
    'front-diff',
    'axle-shafts',
    'exhaust-manifolds',
    'oil-pan-upper',
    'crank-pulley',
    'drive-belt',
  ])
    parts.get(id).traverse((o) => {
      if (!o.isMesh) return;
      const at = o.geometry.attributes.position;
      for (let i = 0; i < at.count; i++) {
        v.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld);
        assert.ok(!own.some((b) => b.containsPoint(v)), `${id} at ${v.toArray().map(Math.round)}`);
      }
    });
});

test('the housing is open at the bottom, with threads inside its rim for the cap', () => {
  const housing = parts.get('oil-filter');
  const threads = [];
  housing.traverse((o) => o.userData.piece === 'cap thread' && threads.push(o));
  assert.ok(threads.length >= 3);
  const c = new THREE.Box3().setFromObject(threads[0]).getCenter(new THREE.Vector3());
  const depth = (out) => {
    const from = new THREE.Vector3(c.x + out, c.y - 200, c.z);
    return new THREE.Raycaster(from, new THREE.Vector3(0, 1, 0)).intersectObject(housing, true)[0].distance;
  };
  assert.ok(depth(0) - depth(36) > 30, 'the middle is deeper than the rim');
});
