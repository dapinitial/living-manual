// The all terrain tires: the tread pattern and the words on the side. Drawn from a photo, so these tests hold the layout, not sizes.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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

test('the wheels have five wide spokes with rounded openings, and a bolt in line with each spoke', () => {
  const wheel = parts.get('wheels').children.find((w) => w.scale.x === 1 && w.position.z > 0);
  const mesh = wheel.children[0],
    middle = mesh.getWorldPosition(new THREE.Vector3());
  // is there metal at this radius and angle, looking in from outside?
  const metal = (r, a) =>
    new THREE.Raycaster(
      new THREE.Vector3(middle.x + 300, middle.y + r * Math.cos(a), middle.z + r * Math.sin(a)),
      new THREE.Vector3(-1, 0, 0),
      0,
      260,
    ).intersectObject(mesh).length > 0;
  const width = (r) => {
    let a = 0;
    while (metal(r, a) && a < 1) a += 0.005;
    return 2 * r * Math.sin(a);
  };
  for (let i = 0; i < 5; i++) {
    const spoke = (i * Math.PI * 2) / 5;
    assert.ok(metal(150, spoke), `spoke ${i}`);
    assert.ok(!metal(150, spoke + Math.PI / 5), `opening ${i}`);
  }
  assert.ok(width(150) > 65 && width(150) < 95, `${width(150)} mm wide`);
  assert.ok(width(200) > width(160) + 4, 'wider where it meets the rim');
  assert.ok(metal(80, Math.PI / 5), 'the openings stop short of the hub');
  const bolts = parts.get('wheel-bolts').children.find((w) => w.scale.x === 1 && w.position.z > 0);
  const p = bolts.children[0].geometry.attributes.position,
    top = Array.from({ length: p.count }, (_, i) => [p.getY(i), p.getZ(i)]).filter(([y]) => y > 50);
  const mid = top.reduce((n, [, z]) => n + z, 0) / top.length;
  assert.ok(top.length && Math.abs(mid) < 3, 'a bolt in line with the top spoke');
});

test('the manual says the tires are light truck tires, load range E, and that the exact size needs the sidewall', () => {
  const m = JSON.parse(readFileSync(new URL('../site/data/touareg-t1.json', import.meta.url), 'utf8'));
  const p = m.parts.find((x) => x.id === 'tires-at');
  assert.match(p.about, /load range E/);
  assert.match(p.about, /sidewall/);
  assert.match(p.also, /light truck/);
});
