// The front of the engine, held to the catalog drawings for engine AXQ: three different rollers, a lever with its damper,
// toothed sprockets, three covers and two backing plates.
import assert from 'node:assert/strict';
import test from 'node:test';
import { beltPath } from '../site/engine.js';
import { PULLEYS } from '../site/timing.js';

const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts } = buildDriveline(THREE);
root.updateMatrixWorld(true);
const pieces = (id, piece) => {
  const found = [];
  parts.get(id)?.traverse((o) => o.userData.piece === piece && found.push(o));
  return found;
};
const middle = (o) => new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
const one = (id, piece) => {
  const [o, ...rest] = pieces(id, piece);
  assert.ok(o && !rest.length, `one ${piece}`);
  return middle(o);
};

test('the camshaft sprockets have twice the teeth of the crankshaft sprocket', () => {
  const crank = pieces('timing-sprockets', 'crankshaft sprocket'),
    cams = pieces('timing-sprockets', 'camshaft sprocket');
  assert.equal(crank.length, 1);
  assert.equal(cams.length, 2);
  for (const c of cams) assert.equal(c.userData.teeth, crank[0].userData.teeth * 2);
});

test('the belt touches every pulley, and no two pulleys touch', () => {
  const path = beltPath(PULLEYS);
  for (const p of PULLEYS) {
    const gap = Math.min(...path.map(([x, y]) => Math.hypot(x - p.x, y - p.y)));
    assert.ok(Math.abs(gap - p.r) < 0.5, `${p.name}: ${gap}`);
  }
  for (const [i, p] of PULLEYS.entries())
    for (const q of PULLEYS.slice(i + 1))
      assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > p.r + q.r + 5, `${p.name} and ${q.name}`);
});

test('the three rollers sit where the catalog drawings put them', () => {
  const crank = one('timing-sprockets', 'crankshaft sprocket'),
    tension = one('timing-tensioner', 'tensioner roller'),
    flanged = one('timing-tensioner', 'flanged roller'),
    small = one('timing-tensioner', 'small roller'),
    damper = one('timing-tensioner', 'tensioner damper');
  assert.ok(tension.x < crank.x - 20 && tension.y > crank.y, 'the tensioner is on the passenger side');
  assert.ok(flanged.x > crank.x + 20 && flanged.y > crank.y, 'the flanged roller is on the driver side');
  assert.ok(damper.y < tension.y && damper.x < crank.x, 'the damper stands below its roller');
  assert.ok(small.x < -100 && small.y > tension.y + 100, 'the small roller is near the passenger side camshaft');
  assert.equal(pieces('timing-tensioner', 'damper bolt').length, 3);
});

test('three covers, eight clips, and a backing plate behind each camshaft sprocket', () => {
  assert.equal(pieces('timing-covers', 'timing cover').length, 3);
  assert.equal(pieces('timing-covers', 'spring clip').length, 8);
  const plates = pieces('timing-plates', 'backing plate');
  assert.equal(plates.length, 2);
  for (const sprocket of pieces('timing-sprockets', 'camshaft sprocket')) {
    const at = middle(sprocket);
    assert.ok(
      plates.some((p) => new THREE.Box3().setFromObject(p).min.z < at.z && Math.sign(middle(p).x) === Math.sign(at.x)),
    );
  }
});

test('the camshaft chain is at the back on the passenger side and at the front on the driver side', () => {
  const chains = pieces('camshafts', 'camshaft chain').map(middle);
  assert.equal(chains.length, 2);
  const driver = chains.find((c) => c.x > 0),
    passenger = chains.find((c) => c.x < 0);
  assert.ok(driver.z - passenger.z > 300, `${driver.z} and ${passenger.z}`);
});
