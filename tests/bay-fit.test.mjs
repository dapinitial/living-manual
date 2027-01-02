// How the engine fills the engine bay. The owner's photos show the cover close under the hood, level with the panels beside it.
import assert from 'node:assert/strict';
import test from 'node:test';

const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts } = buildDriveline(THREE);
root.updateMatrixWorld(true);

const top = (ids, x, z) => {
  const ray = new THREE.Raycaster(new THREE.Vector3(x, 1400, z), new THREE.Vector3(0, -1, 0));
  return ray.intersectObjects(
    ids.map((id) => parts.get(id)),
    true,
  )[0]?.point.y;
};
const boxOf = (id) => new THREE.Box3().setFromObject(parts.get(id), true);

test('the engine cover comes up close under the closed hood and never touches it', () => {
  const gaps = [];
  for (const x of [-220, -190, 190, 220])
    for (const z of [1680, 1820, 1970]) {
      const cover = top(['engine-cover', 'intake-manifold'], x, z),
        hood = top(['hood'], x, z);
      if (cover) gaps.push(hood - cover);
    }
  assert.ok(Math.min(...gaps) > 35, `closest ${Math.min(...gaps).toFixed()}`);
  assert.ok(Math.min(...gaps) < 90, `closest ${Math.min(...gaps).toFixed()}`);
  assert.ok(Math.max(...gaps) < 150, `furthest ${Math.max(...gaps).toFixed()}`);
});

test('the intake runners fill the window in the cover', () => {
  for (const z of [1780, 1880, 1980]) {
    const edge = top(['engine-cover'], 190, z),
      runners = top(['intake-manifold'], 0, z);
    assert.ok(edge - runners < 45, `${(edge - runners).toFixed()} mm down at ${z}`);
  }
});

test('the gearbox still meets the transfer case, and the air and exhaust pipes still meet the engine', () => {
  const box = boxOf('gearbox'),
    tc = boxOf('transfer');
  assert.ok(tc.max.z >= box.min.z - 1, 'they touch');
  const throttle = boxOf('throttle'),
    air = top(['air-pipes'], 0, 1560);
  assert.ok(air > throttle.min.y && air < throttle.max.y + 40, `duct ${air}, throttle ${throttle.max.y}`);
  const exhaust = boxOf('exhaust-manifolds'),
    cats = boxOf('catalysts');
  assert.ok(cats.max.y > exhaust.min.y, 'the pipes reach the manifolds');
});
