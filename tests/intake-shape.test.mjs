// The intake against the parts catalog pages for engine code AXQ: how many of each piece, and the sizes the pages give.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts } = buildDriveline(THREE);
root.updateMatrixWorld(true);
const m = JSON.parse(fs.readFileSync(new URL('../site/data/touareg-t1.json', import.meta.url), 'utf8'));
const pieces = (id, piece) => {
  const out = [];
  parts.get(id)?.traverse((o) => {
    if (o.userData.piece === piece) out.push(o);
  });
  return out;
};
const boxOf = (o) => new THREE.Box3().setFromObject(o, true);

test('the throttle has four bolts, each 50 mm long', () => {
  const bolts = pieces('throttle', 'throttle bolt');
  assert.equal(bolts.length, 4);
  for (const b of bolts) assert.equal(b.geometry.parameters.height, 50);
});

test('the manifold bolts are 35 mm long, and go through the flange and the gasket into the head', () => {
  const bolts = pieces('manifold-bolts', 'manifold bolt');
  assert.equal(bolts.length, 14);
  const gasket = parts.get('manifold-gaskets');
  for (const b of bolts) {
    assert.equal(b.geometry.parameters.height, 35);
    const ends = [-17.5, 17.5].map((x) => b.localToWorld(new THREE.Vector3(x, 0, 0))),
      way = ends[1].clone().sub(ends[0]).normalize();
    // the gasket has a hole there, so a line down the bolt misses it and a line just beside the bolt does not
    assert.equal(new THREE.Raycaster(ends[0], way, 0, 35).intersectObject(gasket, true).length, 0, 'through a hole');
    const beside = new THREE.Vector3(0, 0, 1).cross(way).normalize().multiplyScalar(7);
    const hit =
      new THREE.Raycaster(ends[0].clone().add(beside), way, 0, 35).intersectObject(gasket, true).length +
      new THREE.Raycaster(ends[0].clone().sub(beside), way, 0, 35).intersectObject(gasket, true).length;
    assert.ok(hit > 0, 'the gasket is around it');
  }
});

test('the fuel rail closes behind the manifold, and has eight injectors, eight clips, sixteen O-rings and four bolts', () => {
  for (const [piece, n] of [
    ['injector', 8],
    ['injector clip', 8],
    ['injector O-ring', 16],
    ['rail bolt', 4],
  ])
    assert.equal(pieces('injectors', piece).length, n, piece);
  const back = pieces('injectors', 'return line').map(boxOf);
  assert.equal(back.length, 2);
  assert.ok(Math.abs(back[0].min.x - back[1].max.x) < 10 || Math.abs(back[1].min.x - back[0].max.x) < 10, 'they meet');
  const manifold = boxOf(parts.get('manifold-lower'));
  for (const b of back) assert.ok(b.min.z < manifold.min.z + 5, 'behind the manifold');
});

test('the purge valve sits behind the manifold, under the closed hood and clear of the throttle', () => {
  const valve = boxOf(parts.get('purge-valve')),
    hood = boxOf(parts.get('hood')),
    [body] = pieces('purge-valve', 'purge valve').map(boxOf);
  assert.ok(valve.max.y < hood.max.y - 60);
  assert.ok(body.max.z < boxOf(parts.get('intake-manifold')).min.z + 30);
  assert.ok(!body.intersectsBox(boxOf(parts.get('throttle'))));
  const d = m.diagrams.find((x) => x.id === 'intake-manifold');
  assert.ok(d.items.some((i) => i.part === 'purge-valve'));
  assert.match(d.missing, /secondary air valves.*vacuum tanks/);
  assert.doesNotMatch(d.missing, /purge/);
});

test('every manifold bolt threads at least 8 mm into the cylinder head', () => {
  for (const b of pieces('manifold-bolts', 'manifold bolt')) {
    const [from, to] = [-17.5, 17.5].map((x) => b.localToWorld(new THREE.Vector3(x, 0, 0)));
    const hit = new THREE.Raycaster(from, to.clone().sub(from).normalize(), 0, 35).intersectObject(
      parts.get('heads'),
      true,
    )[0];
    assert.ok(hit && 35 - hit.distance > 8, `${hit ? (35 - hit.distance).toFixed(1) : 'no'} mm`);
  }
});
