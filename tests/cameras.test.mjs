// The camera rig for a road trip: a mast in the tow receiver, one camera low by a front wheel, one on the dashboard, and all three off the truck.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { chaseView } from '../site/cameras.js';
import { clashes, needs, swingTo, toShut } from '../site/corners.js';
import { find } from '../site/search.js';

const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts, hinges } = buildDriveline(THREE);
const read = (f) => JSON.parse(fs.readFileSync(new URL(`../site/data/${f}`, import.meta.url), 'utf8'));
const m = read('touareg-t1.json'),
  build = read('builds/dapinitial-2006-v8.json');
const partOf = (id) => m.parts.find((p) => p.id === id);
const swing = (id, open, sink = 0) => {
  const { groups, ...h } = hinges.get(id);
  for (const g of groups) swingTo(g, h, open, sink);
  root.updateMatrixWorld(true);
};
// the box around what shows
const shown = (id, piece) => {
  const b = new THREE.Box3();
  parts.get(id).traverse((o) => {
    if (!o.isMesh || (piece && o.userData.piece !== piece)) return;
    for (let p = o; p && p !== parts.get(id); p = p.parent) if (!p.visible) return;
    b.union(new THREE.Box3().setFromObject(o, true));
  });
  return b;
};
const CAMERAS = ['camera-360', 'camera-wheel', 'camera-dash'];
swing('cameras', 1);
swing('cameras-off', 0);

test('the mast stands in the tow receiver, clear of the body, the plate and the lights', () => {
  const mast = shown('camera-mast'),
    insert = shown('camera-mast', 'insert'),
    post = shown('camera-mast', 'post'),
    size = insert.getSize(new THREE.Vector3());
  assert.ok(size.x < 51 && size.y < 51, 'it slides into a 2 inch receiver');
  assert.ok(insert.max.z > -2041 + 80, 'far enough in to hold');
  assert.ok(post.max.z < -2041, 'behind the bumper and the hatch');
  assert.ok(post.min.x > 165 && post.max.x < 480, 'between the plate and the tail light');
  assert.ok(mast.max.y > 1900);
});

test('the 360 camera is 2 to 3 feet over the roof, and its size is the one the maker gives', () => {
  const roof = new THREE.Box3().setFromObject(parts.get('body-shell'), true).max.y,
    b = shown('camera-360', 'body'),
    all = shown('camera-360', 'camera').union(b),
    size = all.getSize(new THREE.Vector3());
  const over = b.min.y - roof;
  assert.ok(over > 610 && over < 914, `${over.toFixed()} mm over the roof`);
  for (const [got, want] of [
    [size.x, 46],
    [size.y, 124.5],
    [size.z, 38.2],
  ])
    assert.ok(Math.abs(got - want) < 1, `${got.toFixed(1)} is not ${want}`);
  assert.ok(Math.abs(shown('camera-mast').max.y - all.min.y) < 12, 'it stands on the mast');
});

test('one camera is stuck to the fender behind a front wheel, and one to the dashboard facing the seats', () => {
  const wheel = shown('camera-wheel'),
    dash = shown('camera-dash'),
    ray = new THREE.Raycaster();
  ray.set(new THREE.Vector3(1400, 300, 1370), new THREE.Vector3(-1, 0, 0));
  const skin = ray.intersectObject(parts.get('body-shell'), true)[0].point.x;
  assert.ok(
    Math.abs(wheel.min.x - skin) < 6,
    `the cup touches the paint: ${wheel.min.x.toFixed()} and ${skin.toFixed()}`,
  );
  const tires = new THREE.Box3().setFromObject(parts.get('tires'), true);
  assert.ok(wheel.max.z < tires.max.z - 738 - 5, 'behind the tire');
  ray.set(new THREE.Vector3(-200, 1100, 1000), new THREE.Vector3(0, -1, 0));
  const top = ray.intersectObject(parts.get('dashboard'), true)[0].point.y;
  assert.ok(Math.abs(dash.min.y - top) < 6, 'the cup sits on the dashboard');
  assert.ok(shown('camera-dash', 'lens').min.z < shown('camera-dash', 'body').min.z, 'it faces the seats');
});

test('taken off, all three stand on the ground beside the truck, at any ride height, and the mounts stay', () => {
  const mast = shown('camera-mast');
  for (const sink of [0, 60]) {
    swing('cameras-off', 1, sink);
    const row = CAMERAS.map((id) => shown(id, 'body'));
    for (const b of row) assert.ok(b.min.x > 1000, 'beside the truck');
    row.forEach((a, i) => {
      for (const b of row.slice(i + 1)) assert.ok(!a.intersectsBox(b));
    });
    for (const id of CAMERAS)
      assert.ok(Math.abs(shown(id, 'grip').min.y - (-369 - sink)) < 6, `${id} stands on the ground`);
  }
  assert.ok(shown('camera-mast').equals(mast));
  assert.ok(!shown('camera-dash', 'mount').isEmpty(), 'the mount is still on the dashboard');
  swing('cameras-off', 0);
});

test('the mast is in the way of the hatch and its glass, so one goes before the other opens', () => {
  for (const panel of ['liftgate', 'glass']) {
    assert.ok(clashes([panel], true).includes('cameras') && clashes([panel], true).includes('cameras-off'));
    assert.ok(clashes(['cameras'], true).includes(panel));
  }
  assert.ok(clashes(['cameras'], true, ['cargo-floor', 'liftgate']).includes('cargo-floor'));
  assert.ok(clashes(['cameras'], false).includes('cameras-off'), 'no mounts, no cameras to take off');
  assert.deepEqual(needs(['cameras-off'], true), ['cameras']);
  swing('cameras', 0);
  const mast = new THREE.Box3().setFromObject(parts.get('camera-mast'), true);
  let hits = false;
  for (const open of [0.2, 0.4, 0.6, 0.8, 1]) {
    swing('liftgate', open);
    hits ||= new THREE.Box3().setFromObject(parts.get('liftgate'), true).min.z < mast.max.z;
  }
  swing('liftgate', 0);
  assert.ok(hits, 'the open hatch does reach the mast');
  swing('cameras', 1);
});

test('the chase view looks down the truck from where the camera is', () => {
  const eye = chaseView();
  const b = shown('camera-360', 'body').getCenter(new THREE.Vector3());
  const [a, e, { x, y, z, r }] = eye.turn;
  const at = new THREE.Vector3(
    x + r * Math.sin(a) * Math.cos(e),
    y + r * Math.sin(e),
    z + r * Math.cos(a) * Math.cos(e),
  );
  assert.ok(at.distanceTo(b.multiplyScalar(0.001)) < 0.25, `${at.toArray()} is not at the camera`);
  assert.ok(eye.fov > 50 && eye.fov <= 100);
});

test('it is gear on the owner’s truck, a suggestion, and search finds it', () => {
  const gear = build.changes.find((c) => c.id === 'camera-rig');
  assert.equal(gear.kind, 'gear');
  assert.match(gear.note, /suggested/i);
  assert.deepEqual(gear.parts, ['camera-mast', ...CAMERAS]);
  assert.match(partOf('camera-mast').about, /tether/i);
  assert.match(partOf('camera-mast').about, /hatch/i);
  for (const [q, id] of [
    ['gopro', 'camera-wheel'],
    ['360 camera', 'camera-360'],
    ['camera mast', 'camera-mast'],
    ['dash camera', 'camera-dash'],
  ])
    assert.ok(
      find(m, q).parts.some((p) => p.id === id),
      q,
    );
  assert.deepEqual(
    toShut(
      new Map([
        ['cameras', { to: 1, comes: true }],
        ['cameras-off', { to: 1 }],
      ]),
      [],
    ),
    ['cameras-off'],
  );
});
