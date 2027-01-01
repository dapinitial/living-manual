// The outside door handles, compared with photos of T1 doors with Keyless Access.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { modified } from '../site/builds.js';
import { swingTo } from '../site/corners.js';
import { find } from '../site/search.js';

const read = (f) => JSON.parse(fs.readFileSync(new URL(`../site/data/${f}`, import.meta.url)));
const m = read('touareg-t1.json'),
  mine = read('builds/dapinitial-2006-v8.json');
const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts, hinges } = buildDriveline(THREE);
root.updateMatrixWorld(true);
const pieces = (id, name) => {
  const found = [];
  parts.get(id).traverse((o) => o.userData.piece === name && found.push(new THREE.Box3().setFromObject(o)));
  return found;
};
const middle = (b) => b.getCenter(new THREE.Vector3());

test('each door has a handle that stands off a scooped recess, so fingers fit behind it', () => {
  const bars = pieces('door-handles', 'handle');
  assert.equal(bars.length, 4);
  for (const b of bars) {
    const c = middle(b),
      side = Math.sign(c.x);
    const ray = new THREE.Raycaster(new THREE.Vector3(side * 1200, c.y + 30, c.z), new THREE.Vector3(-side, 0, 0));
    const [hit] = ray.intersectObjects([parts.get('doors'), parts.get('door-handles')], true);
    const outer = side > 0 ? b.max.x : -b.min.x;
    assert.ok(outer - Math.abs(hit.point.x) > 45, `${outer - Math.abs(hit.point.x)} mm deep`);
  }
});

test('the keyless button is near the back end of every handle', () => {
  const buttons = pieces('keyless-buttons', 'button').map(middle);
  assert.equal(buttons.length, 4);
  for (const b of pieces('door-handles', 'handle')) {
    const mineOnly = buttons.filter((c) => b.clone().expandByScalar(8).containsPoint(c));
    assert.equal(mineOnly.length, 1);
    assert.ok(mineOnly[0].z < middle(b).z - 50, 'toward the back of the truck');
  }
});

test("only the driver's front door has a keyhole", () => {
  const holes = pieces('door-lock', 'keyhole').map(middle);
  assert.equal(holes.length, 1);
  assert.ok(holes[0].x > 800 && holes[0].z > 0);
});

test('the handles swing with their doors', () => {
  const box = () => pieces('door-handles', 'handle').map(middle);
  const before = box(),
    h = hinges.get('door-front-left');
  for (const g of h.groups) swingTo(g, h, 1);
  root.updateMatrixWorld(true);
  const moved = box().filter((c, i) => c.distanceTo(before[i]) > 300);
  for (const g of h.groups) swingTo(g, h, 0);
  root.updateMatrixWorld(true);
  assert.equal(moved.length, 1);
});

test('the buttons are an option on his truck, and not counted as a change', () => {
  const c = mine.changes.find((x) => x.id === 'keyless');
  assert.deepEqual([c.kind, c.parts], ['option', ['keyless-buttons']]);
  assert.ok(!modified([{ change: c }]).length);
  assert.equal(find(m, 'keyless entry').parts[0].id, 'keyless-buttons');
  assert.equal(find(m, 'door handle').parts[0].id, 'door-handles');
  assert.equal(find(m, 'keyhole').parts[0].id, 'door-lock');
});
