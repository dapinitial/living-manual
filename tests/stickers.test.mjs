// The stickers on the back window and the passes on the inside mirror.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { changesOf, modified, worn } from '../site/builds.js';
import { buildDriveline } from '../site/driveline.js';
import { find } from '../site/search.js';
import { KAF, kafAt, STICKERS } from '../site/stickers.js';
import * as THREE from '../site/vendor/three/three.module.min.js';

const { root, parts } = buildDriveline(THREE);
root.updateMatrixWorld(true);
const boxOf = (o) => new THREE.Box3().setFromObject(o);
const pieces = (id) => {
  const found = {};
  parts.get(id).traverse((o) => {
    if (o.userData.piece) found[o.userData.piece] = o;
  });
  return found;
};

// the owner wants them on the side window behind the back door, on the driver side, which faces you when the truck rolls in
test('ten stickers lie on the rear side window of the driver side, apart from each other', () => {
  const on = pieces('window-stickers'),
    list = STICKERS.map(({ art }) => on[art]),
    ray = new THREE.Raycaster(),
    at = new THREE.Vector3();
  assert.equal(list.length, 10);
  for (const o of list) {
    const { position } = o.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      // from well inside the truck, every point of a sticker has the glass just under it
      at.fromBufferAttribute(position, i);
      ray.set(new THREE.Vector3(at.x - 200, at.y, at.z), new THREE.Vector3(1, 0, 0));
      const glass = ray.intersectObject(parts.get('glass'), true)[0];
      assert.ok(
        glass && at.x > glass.point.x && at.x - glass.point.x < 12,
        `${o.userData.piece} at ${at.toArray().map(Math.round)}`,
      );
    }
  }
  const boxes = list.map(boxOf);
  for (const [i, a] of boxes.entries())
    for (const b of boxes.slice(i + 1)) {
      const apart = a.max.z < b.min.z || b.max.z < a.min.z || a.max.y < b.min.y || b.max.y < a.min.y;
      assert.ok(apart, 'apart');
    }
});

test('from the driver side they read the right way, and face out', () => {
  for (const o of Object.values(pieces('window-stickers'))) {
    const { position, normal, uv } = o.geometry.attributes,
      last = position.count - 1;
    assert.deepEqual([uv.getX(0), uv.getY(0), uv.getX(last), uv.getY(last)], [0, 0, 1, 1]);
    assert.ok(position.getZ(0) > position.getZ(last), 'the left edge is toward the front');
    assert.ok(position.getY(last) > position.getY(0), 'the right way up');
    assert.ok(normal.getX(12) > 0, 'facing out');
  }
});

test('the chameleon plays once in under five seconds and ends where it began', () => {
  assert.equal(kafAt(0), 0);
  assert.equal(kafAt(1), 12);
  assert.ok(KAF.frames / KAF.rate < 5);
  assert.equal(kafAt(KAF.frames / KAF.rate), 0);
  assert.ok(fs.statSync(new URL(`../site/${KAF.url}`, import.meta.url)).size < 300_000);
});

test('the passes hang from the inside mirror with their fronts to the windshield', () => {
  const { forest, parks } = pieces('park-passes'),
    { case: body } = pieces('inside-mirror'),
    mirror = boxOf(body);
  for (const o of [forest, parks]) {
    const b = boxOf(o);
    assert.ok(b.max.y < mirror.max.y && b.min.y < mirror.min.y - 90, 'hanging below it');
    assert.ok(b.min.y > 850, 'above the dashboard');
    assert.ok(b.min.z > mirror.max.z, 'in front of it');
    assert.ok(new THREE.Vector3(0, 0, 1).applyQuaternion(o.getWorldQuaternion(new THREE.Quaternion())).z > 0.9);
  }
  assert.ok(!boxOf(forest).intersectsBox(boxOf(parks)), 'side by side');
});

test('they are on the owner’s truck, and are not counted as changes', () => {
  const build = JSON.parse(fs.readFileSync(new URL('../site/data/builds/dapinitial-2006-v8.json', import.meta.url))),
    changes = changesOf(build.id, [build]);
  for (const id of ['window-stickers', 'park-passes']) {
    assert.ok(worn(changes).fitted.has(id), id);
    assert.ok(!modified(changes).some((x) => x.change.parts?.includes(id)), id);
  }
  assert.ok(!worn(changes).fitted.has('inside-mirror'), 'every truck has the mirror');
});

test('the joke about Squamish can be found, and the page says it is a joke', () => {
  const m = JSON.parse(fs.readFileSync(new URL('../site/data/touareg-t1.json', import.meta.url)));
  assert.ok(find(m, 'squamish sucks').parts.some((p) => p.id === 'window-stickers'));
  assert.match(m.parts.find((p) => p.id === 'window-stickers').about, /joke about Squamish/);
});
