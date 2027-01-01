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
  assert.ok(b.min.y > 130 && b.max.y < 155, `${b.min.y} to ${b.max.y}`);
  assert.ok(b.max.x < 640 && b.min.x > -640, 'inside the sills');
  const places = new Set(
    marked('floor-mats', 'groove').map((o) => {
      const c = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
      return `${Math.sign(c.x)} ${c.z > 200 ? 'front' : 'back'}`;
    }),
  );
  assert.equal(places.size, 4);
});

const move = (name, amount) => {
  for (const g of hinges.get(name).groups) swingTo(g, hinges.get(name), amount);
  root.updateMatrixWorld(true);
};
const fromAbove = (x, z, ids) =>
  new THREE.Raycaster(new THREE.Vector3(x, 420, z), new THREE.Vector3(0, -1, 0)).intersectObjects(
    ids.map((id) => parts.get(id)),
    true,
  )[0]?.object.userData.part;

test('the cargo liner covers the whole floor, from the sill to the back seat, and the wires run under it', () => {
  const liner = box('cargo-liner'),
    floor = box('cargo-floor');
  assert.ok(liner.min.y >= 262 && liner.min.y < 273, 'on the floor');
  assert.ok(liner.max.x - liner.min.x > 1080 && liner.max.x > floor.max.x + 100, 'wall to wall');
  assert.ok(liner.max.z > -925 && liner.min.z < floor.min.z + 30, `${liner.max.z} to ${liner.min.z}`);
  assert.ok(marked('cargo-liner', 'tile').length > 80, 'covered in blocks');
  for (const [x, z] of [
    [471, -1120],
    [453, -1000],
    [494, -1236], // a tie-down ring
    [128, -1826], // the lock
  ])
    assert.equal(
      fromAbove(x, z, ['cargo-liner', 'ecoflow-cable', 'cargo-strips', 'floor-lock', 'cargo-floor']),
      'cargo-liner',
    );
});

test('the floor mats and the liner come out and go back, and the lid only lifts with the liner out', () => {
  for (const [name, id] of [
    ['mats', 'floor-mats'],
    ['mats-cargo', 'cargo-liner'],
  ]) {
    const groups = hinges.get(name).groups;
    assert.ok(groups.length && groups.every((g) => g.userData.id === id), id);
    move(name, 1);
    assert.ok(
      groups.every((g) => !g.visible),
      `${id} is out`,
    );
    move(name, 0);
    assert.ok(
      groups.every((g) => g.visible),
      `${id} is back`,
    );
  }
  assert.ok(m.parts.find((p) => p.id === 'cargo-floor').opens.includes('mats-cargo'));
  const lock = box('floor-lock');
  assert.ok(lock.max.y > box('cargo-floor').max.y - 6, 'you can reach the key with the liner out');
  assert.ok(marked('floor-lock', 'tongue').length === 1 && lock.min.y < 240, 'the tongue is under the floor');
  move('cargo-floor', 1);
  assert.ok(box('floor-lock').max.y > 500, 'the lock lifts with the lid');
  assert.ok(box('cargo-liner').max.y < 320, 'the liner does not');
  move('cargo-floor', 0);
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
