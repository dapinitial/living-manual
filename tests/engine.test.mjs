// The 4.2 V8 and what surrounds it. The numbers VW publishes are held here, so the drawing cannot drift away from them.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { hiddenCorner } from '../site/corners.js';
import { beltPath } from '../site/engine.js';
import { find } from '../site/search.js';

const m = JSON.parse(fs.readFileSync(new URL('../site/data/touareg-t1.json', import.meta.url)));
const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts } = buildDriveline(THREE);
root.updateMatrixWorld(true);
const box = (o) => new THREE.Box3().setFromObject(o);

test('a belt meets each pulley at its edge and never cuts through one', () => {
  const pulleys = [
    { x: 0, y: 0, r: 30, inside: true },
    { x: 200, y: 200, r: 60, inside: true },
    { x: 0, y: 150, r: 30, inside: false },
    { x: -200, y: 200, r: 60, inside: true },
  ];
  const path = beltPath(pulleys);
  assert.ok(path.length > 40);
  for (const p of pulleys) {
    const gap = Math.min(...path.map(([x, y]) => Math.hypot(x - p.x, y - p.y)));
    assert.ok(Math.abs(gap - p.r) < 0.5, `pulley at ${p.x}, ${p.y}: ${gap}`);
  }
});

test('eight pistons, 84.5 mm across, in two banks 90 degrees apart', () => {
  const crowns = [];
  parts.get('pistons').traverse((o) => {
    if (o.userData.crown) crowns.push(o);
  });
  assert.equal(crowns.length, 8);
  const up = crowns.map((o) => new THREE.Vector3(0, 1, 0).transformDirection(o.matrixWorld));
  const angles = up.map((v) => Math.round((v.angleTo(up[0]) * 180) / Math.PI));
  assert.deepEqual(
    [...new Set(angles)].sort((a, b) => a - b),
    [0, 90],
  );
  assert.equal(crowns[0].geometry.parameters.radiusTop * 2, 84.5);
});

test('the engine sits between the front wheels, above the front differential, and meets the transfer case', () => {
  const block = box(parts.get('block'));
  const gearbox = box(parts.get('gearbox'));
  const transfer = box(parts.get('transfer'));
  assert.ok(block.min.x > -300 && block.max.x < 300);
  assert.ok(block.max.z > 1865 && block.min.z < 1865, 'over the front axle');
  assert.ok(gearbox.min.z <= transfer.max.z && gearbox.max.z >= block.min.z, 'no gap in the driveline');
});

test('the engine stays out of the way of the brakes and the bearing job', () => {
  const part = { id: 'block', zone: 'engine' };
  for (const v of ['find', 'motor', 'front', 'rear', 'brake', 'wheel'])
    assert.equal(hiddenCorner(part, v, []), true, v);
  for (const v of ['home', 'truck', 'bay', 'bay-low']) assert.equal(hiddenCorner(part, v, []), false, v);
  assert.equal(hiddenCorner({ id: 'tires', zone: 'wheel' }, 'bay', []), true);
});

test('the engine is found by the names people use', () => {
  const first = (q, kind = 'parts') => find(m, q)[kind][0]?.id;
  assert.equal(first('alternator'), 'alternator');
  assert.equal(first('timing belt'), 'timing-belt');
  assert.equal(first('valve cover'), 'cam-covers');
  assert.equal(first('ignition coils'), 'coils');
  assert.equal(first('torque converter'), 'gearbox');
  assert.ok(find(m, 'axq').facts.length);
});
