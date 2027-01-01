// The panels under the truck, and the brakes you can see through the wheels.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { hiddenCorner, swingTo, zonesBehind } from '../site/corners.js';
import { find } from '../site/search.js';

const m = JSON.parse(fs.readFileSync(new URL('../site/data/touareg-t1.json', import.meta.url)));
const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts, hinges } = buildDriveline(THREE);
root.updateMatrixWorld(true);
const by = (id) => m.parts.find((p) => p.id === id);
const box = (id) => new THREE.Box3().setFromObject(parts.get(id));
const PANELS = ['under-front', 'under-center', 'under-sides'];
const fromBelow = (x, z) =>
  new THREE.Raycaster(new THREE.Vector3(x, -900, z), new THREE.Vector3(0, 1, 0)).intersectObjects(
    ['oil-pan', 'gearbox', 'catalysts', 'radiator', ...PANELS].map((id) => parts.get(id)),
    true,
  )[0]?.object.userData.part;

test('the panels cover the engine and transmission from below', () => {
  assert.equal(fromBelow(0, 2300), 'under-front');
  assert.equal(fromBelow(10, 1700), 'under-center');
  assert.equal(fromBelow(0, 1200), 'under-center');
  const sides = box('under-sides');
  assert.ok(Math.abs(sides.max.z - sides.min.z - 1960) < 5, 'as long as the parts page says');
  assert.ok(box('under-center').min.y > -250, 'no lower than the control arms');
  assert.ok(box('under-center').max.x < 372, 'between the control arms');
});

test('the panels show on the body views, and come off in one go', () => {
  for (const id of PANELS) {
    assert.equal(hiddenCorner(by(id), 'outside', []), false, id);
    assert.equal(hiddenCorner(by(id), 'home', []), true, `${id} stays out of the way of the mechanical view`);
  }
  const h = hinges.get('panels');
  assert.equal(new Set(h.groups.map((g) => g.userData.id)).size, 3);
  for (const g of h.groups) swingTo(g, h, 1);
  assert.ok(h.groups.every((g) => !g.visible));
  for (const g of h.groups) swingTo(g, h, 0);
  assert.ok(zonesBehind(['panels']).has('engine'), 'the engine shows once they are off');
  for (const q of ['belly pan', 'splash shield', 'skid plate', 'undertray'])
    assert.ok(PANELS.includes(find(m, q).parts[0]?.id), q);
});

test('the brakes show through the wheels on the body views', () => {
  for (const view of ['outside', 'outside-back', 'outside-hatch'])
    for (const id of ['rotors', 'calipers', 'pads', 'pads-ebc'])
      assert.equal(hiddenCorner(by(id), view, []), false, id);
  assert.equal(hiddenCorner(by('struts'), 'outside', []), true);
});

test('taken apart, the wheel and tire come well clear of the brakes, on the outside', () => {
  const out = (id) => parts.get(id).userData.wings[0].x;
  // each wheel and tire has to move farther than the brakes by more than its own width
  for (const id of ['wheels', 'tires', 'tires-at'])
    for (const brake of ['rotors', 'calipers', 'pads', 'pads-ebc'])
      assert.ok(out(id) - out(brake) > 400, `${id} and ${brake}`);
  assert.equal(out('wheels'), out('tires-at'), 'the tire stays on the wheel');
  assert.ok(out('wheel-bolts') > out('wheels') + 150 && out('center-caps') > out('wheel-bolts'));
});
