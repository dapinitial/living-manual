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
  assert.equal(fromBelow(0, 1320), 'under-center');
  const sides = box('under-sides');
  assert.ok(Math.abs(sides.max.z - sides.min.z - 1960) < 5, 'as long as the parts page says');
  assert.ok(box('under-center').min.y > -250, 'no lower than the control arms');
  assert.ok(box('under-center').max.x < 372, 'between the control arms');
});

test('the front tray starts at the bumper, with no gap to see through', () => {
  for (const x of [0, 250, 500]) {
    const hit = (id, y) =>
      new THREE.Raycaster(new THREE.Vector3(x, y, 3000), new THREE.Vector3(0, 0, -1)).intersectObject(
        parts.get(id),
        true,
      )[0];
    // look straight back at every height from the bumper down to the tray
    for (let y = 30; y > -60; y -= 6)
      assert.ok(hit('body-shell', y)?.point.z > 2300 || hit('under-front', y), `${x}, ${y}`);
  }
});

// the owner says the front ends of the rails are tucked up behind the plastic, so the tray covers them and narrows after that
test('the front tray covers the front ends of the subframe rails, then narrows and laps over the shield', () => {
  assert.equal(fromBelow(560, 2400), 'under-front', 'wide behind the bumper');
  const first = (x, z) =>
    new THREE.Raycaster(new THREE.Vector3(x, -900, z), new THREE.Vector3(0, 1, 0)).intersectObjects(
      ['under-front', 'subframe-front'].map((id) => parts.get(id)),
      true,
    )[0]?.object.userData.part;
  for (const s of [1, -1])
    for (const x of [350, 385, 425, 465])
      for (const z of [2150, 2190, 2230, 2270, 2310]) assert.equal(first(s * x, z), 'under-front', `${s * x}, ${z}`);
  assert.notEqual(fromBelow(400, 1990), 'under-front', 'narrow between the rails');
  assert.equal(fromBelow(40, 1970), 'under-front', 'on the outside of the shield');
  assert.ok(box('under-front').min.z < box('under-center').max.z - 20);
});

test('the panels tuck up under the engine, and the shield is not the lowest thing under the truck', () => {
  const low = (id) => box(id).min.y;
  assert.ok(low('under-center') > -166 && low('under-front') > -170);
  // the front pipes used to be in this list: photos from below show them tucked up beside the gearbox
  // and so did the transfer case: a photo from the side shows it above the bottom of the sills (tests/tucked.test.mjs)
  assert.ok(low('lower-arms') < low('under-center'));
  // and still clear of the oil pan and its drain plug
  const up = (x, z) => new THREE.Raycaster(new THREE.Vector3(x, -128, z), new THREE.Vector3(0, 1, 0));
  for (const id of ['oil-pan', 'oil-drain-plug', 'gearbox', 'front-diff'])
    assert.ok(box(id).min.y > -128, `${id} is above the plastic`);
  assert.ok(up(100, 1772).intersectObject(parts.get('oil-drain-plug'), true).length);
});

test('the center shield has square recesses on its ears and notches in its front edge, as in the photo', () => {
  const found = [];
  parts.get('under-center').traverse((o) => o.userData.recess && found.push(o));
  assert.equal(found.length, 2);
  const shield = (x, z) =>
    new THREE.Raycaster(new THREE.Vector3(x, -900, z), new THREE.Vector3(0, 1, 0)).intersectObject(
      parts.get('under-center'),
      true,
    ).length > 0;
  assert.ok(shield(0, 1978), 'the tab in the middle');
  assert.ok(!shield(-112, 1978), 'the notch beside it');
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
  for (const q of ['belly pan', 'splash shield', 'undertray']) assert.ok(PANELS.includes(find(m, q).parts[0]?.id), q);
  // the back bumper has a skid plate of its own, so these words find both
  const plates = find(m, 'skid plate').parts.map((p) => p.id);
  assert.ok(plates.includes('rear-skid') && plates.some((id) => PANELS.includes(id)), plates.join());
});

test('the brakes show through the wheels on the body views', () => {
  for (const view of ['outside', 'outside-back', 'outside-hatch'])
    for (const id of ['rotors', 'calipers', 'pads', 'pads-ebc'])
      assert.equal(hiddenCorner(by(id), view, []), false, id);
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

// The owner saw the exhaust, the crossmember and the side panels hanging in the air under the body. Photos from below show
// them tucked up against the floor.
test('everything under the cabin is tucked up, and the crossmember is bolted to the floor rails', () => {
  const low = (id) => box(id).min.y;
  assert.ok(low('under-sides') > -35, `side panels ${low('under-sides')}`);
  assert.ok(box('under-sides').max.x > 800, 'out to the door sills');
  assert.ok(low('exhaust') > -125, `exhaust ${low('exhaust')}`);
  assert.ok(low('catalysts') > -130, `front pipes ${low('catalysts')}`);
  assert.ok(low('gearbox-crossmember') > -155, `crossmember ${low('gearbox-crossmember')}`);
  const pan = box('floor-pan');
  assert.ok(box('gearbox-crossmember').max.y >= pan.min.y, 'the crossmember reaches the rails');
  for (const z of [-200, 300, 700, 1100])
    for (const x of [-600, -350, 350, 600]) {
      const up = new THREE.Raycaster(new THREE.Vector3(x, 40, z), new THREE.Vector3(0, 1, 0));
      // the battery well reaches lower than the rest
      if (x === 350 && z === 300) up.ray.origin.y = -60;
      assert.ok(up.intersectObject(parts.get('floor-pan'), true).length, `floor over ${x}, ${z}`);
    }
});

test('the pipes, the gearbox and the crossmember do not run through each other', () => {
  // nothing of the pipes inside the crossmember's own bar
  const bar = box('gearbox-crossmember'),
    p = new THREE.Vector3();
  bar.max.y = bar.min.y + 20;
  let inside = 0;
  parts.get('catalysts').traverse((o) => {
    const at = o.geometry?.attributes.position;
    for (let i = 0; i < (at?.count ?? 0); i++)
      if (bar.containsPoint(p.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld))) inside++;
  });
  assert.equal(inside, 0);
});

test('the front panel stays behind the bumper, and does not show through it from the front', () => {
  const list = ['under-front', 'body-shell'].map((id) => parts.get(id)),
    ahead = new THREE.Vector3(0, 0, -1);
  for (let x = -660; x <= 660; x += 10)
    for (let y = 8; y <= 30; y += 2) {
      const bumper = new THREE.Raycaster(new THREE.Vector3(x, y, 3200), ahead).intersectObject(list[1], true)[0],
        panel = new THREE.Raycaster(new THREE.Vector3(x, y, 3200), ahead).intersectObject(list[0], true)[0];
      if (bumper && panel && panel.point.z > 2450) assert.ok(panel.point.z < bumper.point.z - 1, `${x}, ${y}`);
    }
});
