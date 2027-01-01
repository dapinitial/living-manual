// The floor mats, the cargo liner and the lock on the spare tire cover. Their sizes are estimates, so these tests hold where they sit.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { hull } from '../site/body.js';
import { modified } from '../site/builds.js';
import { find } from '../site/search.js';

const read = (f) => JSON.parse(fs.readFileSync(new URL(`../site/data/${f}`, import.meta.url)));
const m = read('touareg-t1.json'),
  build = read('builds/dapinitial-2006-v8.json');
const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { swingTo } = await import('../site/corners.js');
const { root, parts, hinges } = buildDriveline(THREE);
root.updateMatrixWorld(true);
const box = (id) => new THREE.Box3().setFromObject(parts.get(id));
const marked = (id, key) => {
  const found = [];
  parts.get(id).traverse((o) => {
    if (o.userData[key]) found.push(o);
  });
  return found;
};

test('the grooved mats lie on the floor, inside the doors, one on each side in front and in back', () => {
  const b = box('floor-mats');
  assert.ok(b.min.y > 180 && b.max.y < 205, `${b.min.y} to ${b.max.y}`);
  assert.ok(b.max.x < 640 && b.min.x > -640, 'inside the sills');
  const places = new Set(
    marked('floor-mats', 'groove').map((o) => {
      const c = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
      return `${Math.sign(c.x)} ${c.z > 200 ? 'front' : 'back'}`;
    }),
  );
  assert.equal(places.size, 4);
});

test('the cargo liner lies on the cargo floor, and both lift together with the lock', () => {
  const liner = box('cargo-liner'),
    floor = box('cargo-floor'),
    lock = box('floor-lock');
  assert.ok(liner.min.y >= 262 && liner.min.y < 270, 'on top of the floor');
  assert.ok(liner.min.x > floor.min.x && liner.max.x < floor.max.x && liner.min.z > floor.min.z, 'inside its edges');
  assert.ok(marked('cargo-liner', 'tile').length > 80, 'covered in blocks');
  assert.ok(lock.max.z < liner.min.z + 90 && lock.max.y > floor.max.y - 6, 'you can reach the key');
  assert.ok(marked('floor-lock', 'tongue').length === 1 && lock.min.y < 240, 'the tongue is under the floor');
  for (const g of hinges.get('cargo-floor').groups) swingTo(g, hinges.get('cargo-floor'), 1);
  root.updateMatrixWorld(true);
  for (const id of ['cargo-liner', 'floor-lock']) assert.ok(box(id).max.y > 500, `${id} lifts with the floor`);
  for (const g of hinges.get('cargo-floor').groups) swingTo(g, hinges.get('cargo-floor'), 0);
  root.updateMatrixWorld(true);
});

test('the cargo floor and the panels beside it stay inside the back of the body', () => {
  for (const id of ['cargo-floor', 'cargo-liner', 'cargo-sides']) {
    const at = new THREE.Vector3();
    parts.get(id).traverse((o) => {
      const p = o.geometry?.attributes.position;
      for (let i = 0; i < (p?.count ?? 0); i++) {
        at.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
        if (at.z < -1422) assert.ok(Math.abs(at.x) < hull.side(at.z, at.y), `${id} at ${at.toArray().map(Math.round)}`);
      }
    });
  }
});

test('the mats, the liner and the lock are on dapinitial’s truck only, and not counted until they are confirmed', () => {
  const change = build.changes.find((c) => c.id === 'mats-and-lock');
  assert.deepEqual(change.parts, ['floor-mats', 'cargo-liner', 'floor-lock']);
  assert.equal(modified(build.changes.map((c) => ({ change: c }))).length, 13);
  for (const [q, id] of [
    ['floor mats', 'floor-mats'],
    ['weathertech', 'cargo-liner'],
    ['spare tire lock', 'floor-lock'],
  ])
    assert.ok(
      find(m, q).parts.some((p) => p.id === id),
      q,
    );
});
