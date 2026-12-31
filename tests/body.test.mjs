// The body and the cabin. VW publishes the length, width and height; the shape between them is an estimate.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { hull } from '../site/body.js';
import { AXLE, badge, hiddenCorner } from '../site/corners.js';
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
  near(box('cross-bars').max.y - ground, 1726, 25, 'height');
});

test('the face is upright and the lamps wrap around the corners, as in the photos', () => {
  const lamps = box('headlights'),
    grille = box('grille');
  assert.ok(hull.top(2640) > 600, 'the hood is still high right behind the grille');
  assert.ok(grille.max.y > 590 && lamps.max.y > 600, 'the grille and lamps reach the edge of the hood');
  assert.ok(lamps.max.z - lamps.min.z > 200 && lamps.max.x > 880, 'the headlights wrap around the corner');
  assert.ok(box('taillights').max.x > 850, 'so do the tail lights');
  const bars = parts
    .get('cross-bars')
    .children.map((o) => new THREE.Box3().setFromObject(o))
    .filter((b) => b.max.x - b.min.x > 1000);
  assert.equal(bars.length, 2);
  for (const b of bars) assert.ok(b.max.z < -700, 'the cross bars are slid to the back');
  const gap = Math.max(bars[0].min.z, bars[1].min.z) - Math.min(bars[0].max.z, bars[1].max.z);
  assert.ok(gap >= 0 && gap < 25, `the bars sit together, ${gap.toFixed(0)} mm apart`);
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
    ['rear heated seats', 'seat-heaters-rear'],
    ['range selector', 'console'],
    ['roof rack', 'cross-bars'],
    ['cross bars', 'cross-bars'],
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

test('the wheel wells are lined, so you cannot see through the arches', () => {
  const lined = [];
  parts.get('body-shell').traverse((o) => {
    if (o.userData.liner) lined.push(new THREE.Box3().setFromObject(o));
  });
  assert.equal(lined.length, 4);
  for (const b of lined) assert.ok(b.max.y > box('tires-at').max.y + 10, 'the liner clears the tallest tire');
});

test('the taller all terrain tires clear the arches and stay inside the body', () => {
  const tire = box('tires-at');
  for (const z of [AXLE.front, AXLE.rear]) assert.ok(hull.bottom(z) > tire.max.y + 10, 'the arch clears the tire');
  assert.ok(tire.max.x < box('body-shell').max.x + 5);
});

test('the wheel caps and the valve stem caps wear the VW badge, inside their edges', () => {
  for (const id of ['center-caps', 'valve-caps']) {
    let badges = 0;
    parts.get(id).traverse((o) => {
      if (o.userData.badge) badges++;
    });
    assert.equal(badges, 4, id);
  }
  const b = new THREE.Box3().setFromObject(new THREE.Mesh(badge(THREE, 27, 1.6)));
  assert.ok(Math.max(b.max.x, -b.min.x, b.max.y, -b.min.y) <= 27.01, 'the letters stay inside the ring');
  near(b.max.x, -b.min.x, 0.1, 'the badge is the same on the left and the right');
});

test('the rear seat heaters lie on the rear seats, and the wheel heater follows the rim', () => {
  const [heat, seats] = [box('seat-heaters-rear'), box('seats-rear')];
  assert.ok(heat.min.x > seats.min.x && heat.max.x < seats.max.x);
  assert.ok(heat.min.z > seats.min.z && heat.max.z < seats.max.z && heat.max.y < seats.max.y);
  const [warm, wheel] = [box('steering-heater'), box('steering-wheel')];
  near(warm.max.x - warm.min.x, 404, 16, 'as wide as the rim');
  near(warm.getCenter(new THREE.Vector3()).x, wheel.getCenter(new THREE.Vector3()).x, 5, 'centered on the wheel');
});
