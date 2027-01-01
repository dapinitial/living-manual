// What gives off light keeps it: the glove box lamp, the radio's screen, and a glow-in-the-dark bottle in the cup holder.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { emits, shineOf } from '../site/glow.js';
import { find } from '../site/search.js';

const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts } = buildDriveline(THREE);
root.updateMatrixWorld(true);
const read = (f) => JSON.parse(fs.readFileSync(new URL(`../site/data/${f}`, import.meta.url), 'utf8'));
const m = read('touareg-t1.json'),
  build = read('builds/dapinitial-2006-v8.json');
const pieces = (id, name) => {
  const found = [];
  parts.get(id).traverse((o) => o.userData.piece === name && found.push(o));
  return found;
};
const boxOf = (o) => new THREE.Box3().setFromObject(o, true);

test('a lamp keeps its own light, a picked part turns orange, and a plain part gives off none', () => {
  const lamp = pieces('glove-box', 'light')[0].material,
    own = shineOf(lamp);
  assert.ok(own, 'the lamp gives off light');
  const lit = emits(own, 0, 0);
  assert.ok(lit.mix === 0 && lit.strength === own.strength);
  assert.deepEqual(emits(own, 1, 0), { mix: 1, strength: 0.1, keep: 1 });
  assert.equal(shineOf(new THREE.MeshStandardMaterial()), null);
  assert.deepEqual(emits(null, 0.5, 1), { mix: 1, strength: 0.05, keep: 1 });
});

test('the bottle glows only once the room is dark', () => {
  const own = shineOf(pieces('cup-bottle', 'bottle')[0].material);
  assert.equal(own.dark, true);
  assert.equal(emits(own, 0, 0).strength, 0);
  assert.ok(emits(own, 0, 0.8).strength > 0.4);
});

test('each cup holder takes a 3.5 inch bottle, which the owner does with a 48 ounce Nalgene', () => {
  const cups = pieces('console', 'cup holder').map(boxOf),
    rim = 5;
  assert.equal(cups.length, 2);
  for (const b of cups) assert.ok(b.max.x - b.min.x - 2 * rim > 89, `${(b.max.x - b.min.x).toFixed()} mm across`);
  const [a, b] = cups.sort((p, q) => p.min.x - q.min.x);
  assert.ok(a.max.x <= b.min.x + 0.5, 'side by side');
});

test('a 32 ounce narrow mouth Nalgene stands in the cup holder on the right', () => {
  const b = new THREE.Box3();
  parts.get('cup-bottle').traverse((o) => o.isMesh && o.userData.piece !== 'bottle strap' && b.union(boxOf(o)));
  const size = b.getSize(new THREE.Vector3()),
    at = b.getCenter(new THREE.Vector3());
  assert.ok(Math.abs(size.x - 89) < 2 && Math.abs(size.y - 235) < 3, size.toArray().join());
  const cup = boxOf(pieces('console', 'cup holder').find((o) => boxOf(o).max.x < 1));
  assert.ok(at.x < 0, 'the passenger’s side');
  assert.ok(Math.abs(at.x - (cup.min.x + cup.max.x) / 2) < 1 && Math.abs(at.z - (cup.min.z + cup.max.z) / 2) < 1);
  assert.ok(b.min.y < cup.min.y - 40, 'it sits down into the cup');
  const gear = build.changes.find((c) => c.parts?.includes('cup-bottle'));
  assert.equal(gear.kind, 'gear');
  assert.ok(find(m, 'glow in the dark nalgene').parts.some((p) => p.id === 'cup-bottle'));
  assert.ok(find(m, 'cup holder').parts.some((p) => p.id === 'console'));
});

// proportions from two pictures the owner sent: a narrow mouth bottle and a wide mouth one
test('both Nalgenes have a cap of the right width, and a strap that loops out past the side of the bottle', () => {
  for (const [part, name, across] of [
    ['cup-bottle', 'bottle', 40],
    ['camp-drinks', 'nalgene', 67],
  ]) {
    const [cap] = pieces(part, `${name} cap`).map(boxOf),
      [body] = pieces(part, name).map(boxOf),
      [strap] = pieces(part, `${name} strap`).map(boxOf),
      at = body.getCenter(new THREE.Vector3());
    assert.ok(Math.abs(cap.max.x - cap.min.x - across) < 3, `${part} cap ${cap.max.x - cap.min.x}`);
    assert.ok(cap.max.y > body.max.y, 'the cap is on top');
    const reach = Math.max(...[strap.min, strap.max].flatMap((v) => [Math.abs(v.x - at.x), Math.abs(v.z - at.z)]));
    assert.ok(reach > 50 && reach < 70, `${part} strap reaches ${reach}`);
  }
});

// from a photo the owner sent of a glowing bottle at night
test('the glow is sea green, strongest in the middle of the bottle, and lights what stands beside it', () => {
  const bottle = pieces('cup-bottle', 'bottle')[0],
    { r, g, b } = bottle.material.emissive;
  assert.ok(g > 0.8 && b > g * 0.3 && b < g * 0.8 && r < 0.1, [r, g, b].join());
  const { data, height } = bottle.material.emissiveMap.image,
    at = (v) => data[Math.round(v * (height - 1)) * 4 + 1];
  assert.ok(at(0.42) > at(0.05) * 1.4 && at(0.42) > at(0.95) * 1.4, 'strongest in the middle');
  const own = shineOf(bottle.material);
  assert.equal(emits(own, 0, 0).keep, 1, 'by day it shows its own color');
  assert.ok(emits(own, 0, 1).keep < 0.3, 'in the dark the glow is all you see');
  assert.equal(emits(shineOf(pieces('glove-box', 'light')[0].material), 0, 1).keep, 1);
  const { spill } = bottle.parent.userData;
  assert.ok(spill.color && spill.strength > 0 && spill.reach < 1.2);
});

test('the bottle has a picture that wraps its side, above the cup and facing the passenger', () => {
  const [art] = pieces('cup-bottle', 'bottle art'),
    body = boxOf(pieces('cup-bottle', 'bottle')[0]),
    at = body.getCenter(new THREE.Vector3()),
    b = boxOf(art),
    { position, uv } = art.geometry.attributes;
  const rim = boxOf(pieces('console', 'cup holder')[0]).max.y;
  assert.ok(b.min.y > rim && b.max.y < body.min.y + 166, 'between the cup and the shoulder');
  const v = new THREE.Vector3();
  let left, right;
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i).applyMatrix4(art.matrixWorld);
    assert.ok(Math.abs(Math.hypot(v.x - at.x, v.z - at.z) - 44.9) < 0.3, 'on the plastic');
    assert.ok(v.x < at.x, 'on the passenger side');
    if (uv.getX(i) === 0) left = v.z;
    if (uv.getX(i) === 1) right = v.z;
  }
  assert.ok(right > left, 'it reads the right way from the passenger seat');
});
