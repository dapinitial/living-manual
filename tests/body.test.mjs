// The body and the cabin. VW publishes the length, width and height; the shape between them is an estimate.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { hull } from '../site/body.js';
import { AXLE, hiddenCorner } from '../site/corners.js';
import { find } from '../site/search.js';

const m = JSON.parse(fs.readFileSync(new URL('../site/data/touareg-t1.json', import.meta.url)));
const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts } = buildDriveline(THREE);
root.updateMatrixWorld(true);
const box = (id) => new THREE.Box3().setFromObject(parts.get(id));
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a.toFixed(0)} is not ${b}`);

test('the body is as long, wide and tall as VW says', () => {
  const b = box('body-shell'),
    ground = box('tires').min.y;
  near(b.max.z - b.min.z, 4754, 15, 'length');
  near(b.max.x - b.min.x, 1928, 15, 'width');
  near(box('mirrors').max.x - box('mirrors').min.x, 2230, 15, 'width with the mirrors');
  near(box('roof-rails').max.y - ground, 1726, 25, 'height');
});

test('the wheels turn inside the arches and nothing pokes through the body', () => {
  for (const z of [AXLE.front, AXLE.rear]) assert.ok(hull.bottom(z) > 385, 'the arch clears the tire');
  assert.ok(box('tires').max.x < box('body-shell').max.x + 5);
  for (const id of ['radiator', 'engine-cover', 'fuel-tank', 'seats-front', 'seats-rear', 'dashboard']) {
    const b = box(id),
      z = (b.min.z + b.max.z) / 2;
    assert.ok(b.max.y < hull.top(z), `${id} is under the roof or hood`);
    assert.ok(b.max.x < hull.side(z, Math.min(b.max.y, hull.belt(z))), `${id} is inside the doors`);
  }
});

test('the body stays off until you ask to see it', () => {
  const shell = m.parts.find((p) => p.id === 'body-shell');
  assert.equal(hiddenCorner(shell, 'home', []), true);
  assert.equal(hiddenCorner(shell, 'outside', []), false);
  const seat = m.parts.find((p) => p.id === 'seats-front');
  assert.equal(hiddenCorner(seat, 'cabin', []), false);
  assert.equal(hiddenCorner(shell, 'cabin', ['seats-front']), true);
});

test('the body and the cabin are found by the names people use', () => {
  for (const [q, id] of [
    ['windshield', 'glass'],
    ['headlight', 'headlights'],
    ['tail light', 'taillights'],
    ['heated seats', 'seats-front'],
    ['heated steering wheel', 'steering-wheel'],
    ['range selector', 'console'],
    ['roof rack', 'roof-rails'],
    ['parking brake pedal', 'parking-brake'],
  ])
    assert.equal(find(m, q).parts[0]?.id, id, q);
});

test('the whole truck stays light enough for a phone', () => {
  let triangles = 0;
  root.traverse((o) => {
    if (o.isMesh) triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
  });
  assert.ok(triangles < 1.3e6, `${Math.round(triangles)} triangles`);
});
