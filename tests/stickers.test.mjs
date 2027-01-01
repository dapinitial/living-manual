// The stickers on the back window and the passes on the inside mirror.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { changesOf, modified, worn } from '../site/builds.js';
import { buildDriveline } from '../site/driveline.js';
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

test('four stickers lie on the back window, apart from each other and clear of the wiper', () => {
  const on = pieces('window-stickers'),
    glass = boxOf(parts.get('liftgate-glass')),
    list = STICKERS.map(({ art }) => boxOf(on[art]));
  assert.equal(list.length, 4);
  for (const b of list) {
    assert.ok(b.min.x > glass.min.x + 15 && b.max.x < glass.max.x - 15, `inside the glass: ${b.min.x} to ${b.max.x}`);
    assert.ok(b.min.y > glass.min.y + 10 && b.max.y < glass.max.y - 10);
    // the 13 inch blade rests between -284 and 46 along the bottom
    assert.ok(b.max.x < -284 || b.min.x > 46 || b.min.y > 860, 'clear of the wiper');
  }
  for (const [i, a] of list.entries()) for (const b of list.slice(i + 1)) assert.ok(!a.intersectsBox(b), 'apart');
});

test('from behind they read the right way: left to right, and facing out', () => {
  for (const o of Object.values(pieces('window-stickers'))) {
    const { position, normal, uv } = o.geometry.attributes,
      last = position.count - 1;
    assert.deepEqual([uv.getX(0), uv.getY(0), uv.getX(last), uv.getY(last)], [0, 0, 1, 1]);
    assert.ok(position.getX(0) > position.getX(last), 'the left edge is on the driver side');
    assert.ok(position.getY(last) > position.getY(0), 'the right way up');
    assert.ok(normal.getZ(12) < 0, 'facing back');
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
