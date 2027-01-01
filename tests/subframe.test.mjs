// The front subframe and the parts around it, compared with photos of T1 trucks on a lift, one with its panels off.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { hiddenCorner } from '../site/corners.js';
import { find } from '../site/search.js';

const m = JSON.parse(fs.readFileSync(new URL('../site/data/touareg-t1.json', import.meta.url)));
const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts } = buildDriveline(THREE);
root.updateMatrixWorld(true);
const AXLE = 1865;
const box = (id) => new THREE.Box3().setFromObject(parts.get(id));
const middle = (o) => new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
const mounts = () => {
  const found = [];
  parts.get('subframe-front').traverse((o) => o.userData.piece === 'mount' && found.push(middle(o)));
  return found;
};

test("the mounts of the front subframe are as far apart, corner to corner, as VW's book says", () => {
  const list = mounts();
  assert.equal(list.length, 4);
  const front = list.filter((p) => p.z > AXLE),
    back = list.filter((p) => p.z < AXLE);
  for (const f of front) {
    const b = back.find((p) => Math.sign(p.x) !== Math.sign(f.x));
    assert.ok(Math.abs(Math.hypot(f.x - b.x, f.z - b.z) - 1068) < 8);
  }
});

test('the sway bar crosses ahead of the axle, and the steering rack and tie rods are behind it', () => {
  assert.ok(box('sway-bar').min.z > AXLE + 40 && box('sway-bar').max.z > AXLE + 200);
  for (const id of ['steering-rack', 'tie-rods', 'tie-rod-nuts']) assert.ok(box(id).max.z < AXLE - 60, id);
});

test('nothing runs through the subframe rails, the sway bar or the rack', () => {
  const points = (id) => {
    const out = [],
      v = new THREE.Vector3();
    parts.get(id).traverse((o) => {
      if (!o.isMesh) return;
      const p = o.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) out.push(v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).clone());
    });
    return out;
  };
  const inside = (p, id) => {
    const hits = new THREE.Raycaster(p, new THREE.Vector3(0.013, 1, 0.017).normalize()).intersectObject(
      parts.get(id),
      true,
    );
    return hits.length % 2 === 1;
  };
  for (const [a, b] of [
    ['sway-bar', 'subframe-front'],
    ['steering-rack', 'subframe-front'],
    ['steering-rack', 'front-shaft'],
    ['tie-rods', 'lower-arms'],
    ['under-center', 'subframe-front'],
    ['under-front', 'subframe-front'],
  ])
    assert.equal(points(a).filter((p) => inside(p, b)).length, 0, `${a} in ${b}`);
});

test('from below, the shield fits between the rails and ends at the transmission crossmember', () => {
  const below = (x, z) =>
    new THREE.Raycaster(new THREE.Vector3(x, -900, z), new THREE.Vector3(0, 1, 0)).intersectObject(root, true)[0]
      ?.object.userData.part;
  for (const s of [1, -1]) {
    assert.equal(below(s * 330, 1865), 'subframe-front', 'a rail on each side');
    assert.equal(below(s * 180, 1865), 'under-center', 'the shield between them');
  }
  const gap = box('under-center').min.z - box('gearbox-crossmember').max.z;
  assert.ok(gap > -60 && gap < 40, `${gap}`);
});

test('the suspension and steering show in the body views, so they are there when you look from below', () => {
  for (const id of [
    'subframe-front',
    'gearbox-crossmember',
    'lower-arms',
    'sway-bar',
    'tie-rods',
    'struts',
    'rear-lower-arms',
    'catalysts',
    'gearbox',
  ])
    for (const view of ['outside', 'outside-back', 'outside-hatch'])
      assert.equal(
        hiddenCorner(
          m.parts.find((p) => p.id === id),
          view,
          [],
        ),
        false,
        `${id} ${view}`,
      );
  assert.equal(find(m, 'front subframe').parts[0].id, 'subframe-front');
  assert.equal(find(m, 'transmission crossmember').parts[0].id, 'gearbox-crossmember');
});
