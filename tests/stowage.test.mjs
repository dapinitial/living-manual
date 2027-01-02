// The places to put things in the cabin: the glove box with its light and cold air, and the drawer under the passenger's seat.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { swingTo } from '../site/corners.js';
import { find } from '../site/search.js';

const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts, hinges } = buildDriveline(THREE);
const read = (f) => JSON.parse(fs.readFileSync(new URL(`../site/data/${f}`, import.meta.url), 'utf8'));
const m = read('touareg-t1.json'),
  build = read('builds/dapinitial-2006-v8.json');
const swing = (id, open) => {
  const { groups, ...h } = hinges.get(id);
  for (const g of groups) swingTo(g, h, open);
  root.updateMatrixWorld(true);
};
root.updateMatrixWorld(true);
const pieces = (id, name) => {
  const found = [];
  parts.get(id).traverse((o) => o.userData.piece === name && found.push(o));
  return found;
};
const boxOf = (o) => new THREE.Box3().setFromObject(o, true);
const ray = new THREE.Raycaster();
const first = (ids, from, way) => {
  ray.set(new THREE.Vector3(...from), new THREE.Vector3(...way));
  return ray.intersectObjects(
    ids.map((id) => parts.get(id)),
    true,
  )[0];
};
const INSIDE = ['dashboard', 'glove-box', 'wine-bottle'];

test('the glove box is on the passenger’s side, and its door closes the opening in the dashboard', () => {
  swing('glove-box', 0);
  for (const x of [-580, -390, -200])
    for (const y of [565, 610, 655]) {
      const hit = first(INSIDE, [x, y, 600], [0, 0, 1]);
      assert.equal(hit?.object.userData.part, 'glove-box', `${x}, ${y}`);
      assert.equal(hit.object.userData.piece, 'door', `${x}, ${y}`);
    }
});

test('the door tips down toward the passenger and the bottle lies inside, on the floor of the box', () => {
  const shut = boxOf(pieces('glove-box', 'door')[0]);
  swing('glove-box', 1);
  const open = boxOf(pieces('glove-box', 'door')[0]);
  assert.ok(shut.min.z - open.min.z > 60 && shut.max.y - open.max.y > 30, 'it comes down and back');
  const bottle = boxOf(parts.get('wine-bottle')),
    size = bottle.getSize(new THREE.Vector3());
  assert.ok(size.x > 285 && size.x < 325, `${size.x.toFixed()} mm long`);
  assert.ok(size.y > 68 && size.y < 82, `${size.y.toFixed()} mm across`);
  const middle = bottle.getCenter(new THREE.Vector3()),
    floor = first(['glove-box'], [middle.x, middle.y, middle.z], [0, -1, 0]);
  assert.ok(Math.abs(bottle.min.y - floor.point.y) < 3, 'it rests on the floor');
  for (const way of [
    [0, 1, 0],
    [0, 0, 1],
    [1, 0, 0],
    [-1, 0, 0],
  ])
    assert.ok(first(['glove-box'], middle.toArray(), way), `a wall at ${way}`);
  const seen = first(
    INSIDE,
    [middle.x, 800, 420],
    middle
      .clone()
      .sub(new THREE.Vector3(middle.x, 800, 420))
      .normalize()
      .toArray(),
  );
  assert.equal(seen.object.userData.part, 'wine-bottle', 'you can see it from the seat');
  swing('glove-box', 0);
});

test('it has a light and the knob that lets cold air in', () => {
  assert.equal(pieces('glove-box', 'light').length, 1);
  assert.ok(pieces('glove-box', 'cooling knob').length);
  assert.match(m.parts.find((p) => p.id === 'glove-box').about, /cold air/i);
});

test('the drawer slides out from under the front passenger seat, and is under it when shut', () => {
  const seat = boxOf(parts.get('seats-front'));
  const shut = boxOf(parts.get('seat-drawer'));
  assert.ok(shut.max.x < 0, 'the passenger’s side');
  assert.ok(shut.min.z > seat.min.z && shut.max.y < 260, 'under the cushion');
  swing('seat-drawer', 1);
  const open = boxOf(parts.get('seat-drawer'));
  assert.ok(open.max.z - shut.max.z > 250 && open.max.z - shut.max.z < 340);
  // nothing of the seat or the floor runs through the tray
  const tray = boxOf(pieces('seat-drawer', 'tray')[0]),
    mid = tray.getCenter(new THREE.Vector3()),
    top = first(['seats-front', 'seat-drawer', 'floor-mats'], [mid.x, 250, tray.max.z - 60], [0, -1, 0]);
  assert.equal(top.object.userData.piece, 'tray');
  swing('seat-drawer', 0);
});

test('search finds them, each one opens, and only the bottle is the owner’s', () => {
  for (const [q, id] of [
    ['glove box', 'glove-box'],
    ['glovebox light', 'glove-box'],
    ['wine cooler', 'glove-box'],
    ['secret compartment', 'seat-drawer'],
    ['drawer under seat', 'seat-drawer'],
    ['wine', 'wine-bottle'],
  ])
    assert.ok(
      find(m, q).parts.some((p) => p.id === id),
      q,
    );
  for (const id of ['glove-box', 'seat-drawer']) assert.deepEqual(m.parts.find((p) => p.id === id).opens, [id]);
  const gear = build.changes.filter((c) => c.parts?.includes('wine-bottle'));
  assert.deepEqual(
    gear.map((c) => c.kind),
    ['gear'],
  );
  for (const id of ['glove-box', 'seat-drawer']) assert.ok(!build.changes.some((c) => c.parts?.includes(id)), id);
});

test('the tire hose is coiled in the drawer, slides out with it, and is the owner’s', () => {
  swing('seat-drawer', 0);
  const shut = boxOf(parts.get('air-hose')),
    tray = boxOf(pieces('seat-drawer', 'tray')[0]);
  assert.ok(shut.min.x > tray.min.x && shut.max.x < tray.max.x, 'between the sides');
  assert.ok(shut.min.z > tray.min.z && shut.max.z < tray.max.z, 'between the front and the back');
  assert.ok(shut.min.y >= tray.max.y - 1 && shut.max.y < 222, 'on the floor of the drawer and under its rim');
  swing('seat-drawer', 1);
  assert.ok(boxOf(parts.get('air-hose')).max.z - shut.max.z > 250, 'it comes out with the drawer');
  swing('seat-drawer', 0);
  for (const q of ['air hose', 'inflate tires', 'onboard air'])
    assert.ok(
      find(m, q).parts.some((p) => p.id === 'air-hose'),
      q,
    );
  assert.deepEqual(m.parts.find((p) => p.id === 'air-hose').opens, ['seat-drawer']);
  assert.equal(build.changes.find((c) => c.parts?.includes('air-hose')).kind, 'option');
});
