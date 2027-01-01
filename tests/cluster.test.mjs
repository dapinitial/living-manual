// The gauge cluster, compared with a square photo of one from a 2006 US truck with the V8 engine.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { angleOf, GAUGES } from '../site/cluster.js';
import { find } from '../site/search.js';

const m = JSON.parse(fs.readFileSync(new URL('../site/data/touareg-t1.json', import.meta.url)));
const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts } = buildDriveline(THREE);
root.updateMatrixWorld(true);
const pieces = (name) => {
  const found = [];
  parts
    .get('gauge-cluster')
    .traverse((o) => o.userData.piece === name && found.push(new THREE.Box3().setFromObject(o)));
  return found;
};
const middle = (b) => b.getCenter(new THREE.Vector3());
const by = (id) => GAUGES.find((g) => g.id === id);

test('the gauges read from left to right as they do from the driver seat', () => {
  assert.deepEqual(
    [...GAUGES].sort((a, b) => a.at[0] - b.at[0]).map((g) => g.id),
    ['oil', 'tach', 'coolant', 'fuel', 'speed', 'volts'],
  );
  // the driver looks toward the front of the truck, so the left of the cluster is on the driver side (+x)
  const rings = pieces('gauge');
  assert.equal(rings.length, 6);
  const big = rings.filter((b) => b.max.x - b.min.x > 90);
  assert.equal(big.length, 2);
  for (const b of rings) assert.ok(Math.abs(middle(b).x - 372) < 175);
  assert.equal(pieces('needle').length, 6);
});

test('each scale has the numbers in the photo', () => {
  assert.deepEqual(by('speed').numbers, ['0', '20', '40', '60', '80', '100', '120', '140', '160']);
  assert.deepEqual(by('tach').numbers, ['0', '1', '2', '3', '4', '5', '6', '7', '8']);
  assert.deepEqual(by('oil').numbers, ['150', '200', '250', '300', '350']);
  assert.deepEqual(by('coolant').numbers, ['120', '160', '200', '240', '280']);
  assert.deepEqual(by('fuel').numbers, ['0', '1/4', '1/2', '3/4', '1/1']);
  assert.deepEqual(by('volts').numbers, ['8', '10', '12', '14', '16']);
});

test('the numbers are spread evenly, with the middle one at the top', () => {
  for (const g of GAUGES) {
    assert.ok(Math.abs(angleOf(g, (g.min + g.max) / 2)) < 1e-9, g.id);
    assert.ok(Math.abs(angleOf(g, g.min) + angleOf(g, g.max)) < 1e-9, g.id);
  }
  assert.ok(Math.abs(angleOf(by('tach'), by('tach').red) - Math.PI / 2) < 0.03, 'red starts at 6,500 rpm');
});

test('the gauge cluster is a part of its own, under the hood of the dashboard', () => {
  const all = new THREE.Box3().setFromObject(parts.get('gauge-cluster'));
  assert.ok(all.max.y < 920 && all.min.y > 760 && all.min.z > 812, 'behind the edge of the hood');
  for (const q of ['speedometer', 'instrument cluster', 'fuel gauge', 'tachometer'])
    assert.equal(find(m, q).parts[0].id, 'gauge-cluster', q);
});
