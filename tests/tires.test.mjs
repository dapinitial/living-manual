// The all terrain tires: the tread pattern and the words on the side. Drawn from a photo, so these tests hold the layout, not sizes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MARKS, PITCHES, TREAD } from '../site/tires.js';

const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { LETTERS } = await import('../site/body.js');
const { root, parts } = buildDriveline(THREE);
root.updateMatrixWorld(true);
const meshes = (key) => {
  const found = [];
  parts.get('tires-at').traverse((o) => {
    if (o.userData[key]) found.push(o);
  });
  return found;
};
const inside = (poly, [x, y]) =>
  poly.reduce((odd, [ax, ay], i) => {
    const [bx, by] = poly[(i + 1) % poly.length];
    return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !odd : odd;
  }, false);

test('the tread has five rows of blocks, and no two blocks touch', () => {
  const rows = new Set(TREAD.map((b) => b.row));
  assert.deepEqual([...rows].sort(), ['center', 'middle-left', 'middle-right', 'shoulder-left', 'shoulder-right']);
  const placed = TREAD.flatMap((b) => [-1, 0, 1].map((n) => ({ b, n, at: b.points.map(([x, t]) => [x, t + n]) })));
  for (const a of placed)
    for (const c of placed)
      if (a !== c) for (const p of a.at) assert.ok(!inside(c.at, p), `${a.b.row} runs into ${c.b.row} at ${p}`);
});

test('the same pattern goes all the way around', () => {
  const [tread] = meshes('treadBlocks');
  const p = tread.geometry.attributes.position;
  const key = (x, y, z) => [x, y, z].map((v) => Math.round(v)).join();
  const all = [];
  for (let i = 0; i < p.count; i++) all.push([p.getX(i), p.getY(i), p.getZ(i)]);
  const turn = (Math.PI * 2) / PITCHES;
  const near = new Set();
  for (const [x, y, z] of all)
    for (const a of [-1, 0, 1])
      for (const b of [-1, 0, 1]) for (const c of [-1, 0, 1]) near.add(key(x + a, y + b, z + c));
  for (const [x, y, z] of all.slice(0, 2000))
    assert.ok(near.has(key(x, y * Math.cos(turn) - z * Math.sin(turn), y * Math.sin(turn) + z * Math.cos(turn))));
});

test('the side says what the tire is, in the size that is on the truck', () => {
  const said = MARKS.map((w) => w.text);
  for (const text of ['PIRELLI', 'SCORPION', 'ALL TERRAIN', '265/65R18']) assert.ok(said.includes(text), text);
  for (const c of said.join('').replaceAll(' ', '')) assert.ok(LETTERS[c], `a shape for ${c}`);
});

test('the words face out and read the right way on both sides of the truck', () => {
  const words = meshes('sidewall');
  assert.equal(words.length, 4);
  for (const o of [...words, ...meshes('treadBlocks')])
    assert.ok(o.matrixWorld.determinant() > 0, 'not a mirror image');
  for (const o of words) {
    const c = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()),
      wheel = new THREE.Box3().setFromObject(o.parent).getCenter(new THREE.Vector3());
    assert.ok(Math.abs(c.x) > Math.abs(wheel.x) + 100, 'on the outer side');
    const n = o.geometry.attributes.normal;
    for (let i = 0; i < n.count; i++) assert.ok(n.getX(i) > 0.5, 'facing out');
  }
});
