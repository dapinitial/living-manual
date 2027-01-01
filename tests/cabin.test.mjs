// The cabin, compared with photos of T1 interiors. The sizes are estimates, so these tests hold what is there and where.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { find } from '../site/search.js';

const read = (f) => JSON.parse(fs.readFileSync(new URL(`../site/data/${f}`, import.meta.url)));
const m = read('touareg-t1.json'),
  mine = read('builds/dapinitial-2006-v8.json');
const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts } = buildDriveline(THREE);
root.updateMatrixWorld(true);
const pieces = (id, name) => {
  const found = [];
  parts.get(id).traverse((o) => o.userData.piece === name && found.push(new THREE.Box3().setFromObject(o)));
  return found;
};
const middle = (b) => b.getCenter(new THREE.Vector3());

test('the front seats have stitched channels across the middle and sides that stand higher', () => {
  const down = (x, z) =>
    new THREE.Raycaster(new THREE.Vector3(x, 560, z), new THREE.Vector3(0, -1, 0)).intersectObject(
      parts.get('seats-front'),
      true,
    )[0].point.y;
  for (const s of [-1, 1]) {
    assert.ok(down(s * 372 + 190, 220) - down(s * 372, 220) > 15, 'the side is higher than the middle');
    const line = Array.from({ length: 120 }, (_, i) => down(s * 372, 120 + i * 2.5));
    const dips = line.filter((y, i) => i > 1 && i < 118 && y < line[i - 2] - 1.5 && y < line[i + 2] - 1.5);
    assert.ok(dips.length >= 3, `${dips.length} channels`);
  }
  assert.equal(pieces('seats-front', 'headrest').length, 2);
});

test('the dashboard has two big gauges in front of the driver, and vents in the middle and at both ends', () => {
  const big = pieces('dashboard', 'gauge').filter((b) => b.max.x - b.min.x > 90);
  assert.equal(big.length, 2);
  for (const b of big) assert.ok(Math.abs(middle(b).x - 372) < 110);
  const vents = pieces('dashboard', 'vent').map((b) => middle(b).x);
  assert.equal(vents.length, 4);
  assert.ok(Math.min(...vents) < -600 && Math.max(...vents) > 600);
  assert.equal(pieces('dashboard', 'climate knob').length, 2);
  assert.ok(
    pieces('dashboard', 'wood').some((b) => b.max.x < -130),
    'wood in front of the passenger',
  );
});

test('the console has the shifter, two knobs behind it, two cup holders and an armrest, from front to back', () => {
  const z = (name) => pieces('console', name).map((b) => middle(b).z);
  assert.deepEqual(
    ['shifter', 'knob', 'cup holder', 'armrest'].map((name) => z(name).length),
    [1, 2, 2, 1],
  );
  assert.ok(
    z('shifter')[0] > z('knob')[0] && z('knob')[0] > z('cup holder')[0] && z('cup holder')[0] > z('armrest')[0],
  );
  assert.ok(middle(pieces('console', 'rear vent')[0]).z < z('armrest')[0], 'the rear vents face the back seat');
});

test('the rear climate controls are an option on his truck, on the back of the console, with a heater button for each side', () => {
  const c = mine.changes.find((x) => x.id === 'rear-climate');
  assert.deepEqual([c.kind, c.parts], ['option', ['rear-climate']]);
  assert.equal(pieces('rear-climate', 'temperature knob').length, 2);
  assert.equal(pieces('rear-climate', 'seat heater button').length, 2);
  const vents = pieces('console', 'rear vent').map(middle);
  for (const k of pieces('rear-climate', 'temperature knob').map(middle))
    assert.ok(k.y < Math.min(...vents.map((v) => v.y)));
  assert.equal(find(m, 'rear climate control').parts[0].id, 'rear-climate');
});

test('the manual says the rear seat bottoms flip forward first', () => {
  const p = m.parts.find((x) => x.id === 'seats-rear');
  assert.match(p.about, /bottoms? flips? forward/i);
  assert.doesNotMatch(p.about, /move is an estimate/);
});

test('the interior is black leather with dark walnut, and the roof bars are black, like the truck of the owner', () => {
  const colors = (id, keep = () => true) => {
    const found = [];
    parts.get(id).traverse((o) => o.isMesh && keep(o) && found.push(o.material));
    return found;
  };
  const light = (c) => Math.max(c.r, c.g, c.b);
  const hide = colors('seats-front', (o) => o.userData.piece === 'headrest')[0];
  assert.ok(light(hide.color) < 0.03, 'black');
  const rear = colors('seats-rear').map((o) => o.color.getHex());
  assert.ok(rear.includes(hide.color.getHex()), 'the back seat matches');
  for (const id of ['dashboard', 'console']) {
    const wood = colors(id, (o) => o.userData.piece === 'wood');
    assert.ok(wood.length >= 2);
    for (const w of wood) assert.ok(w.map, `${id} wood has a grain`);
  }
  for (const w of colors('cross-bars', (o) => o.userData.piece === 'bar'))
    assert.ok(light(w.color) < 0.03, 'black bars');
});
