// The brake calipers, compared with photos of the Brembo calipers on first-generation trucks.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { find } from '../site/search.js';

const m = JSON.parse(fs.readFileSync(new URL('../site/data/touareg-t1.json', import.meta.url)));
const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts } = buildDriveline(THREE);
root.updateMatrixWorld(true);
const box = (o) => new THREE.Box3().setFromObject(o);
const middle = (o) => box(o).getCenter(new THREE.Vector3());
const AXLES = [1865, -990];
const wings = (id) => parts.get(id).userData.wings.map((w) => w.g);

test('every caliper, with its pads and hose, is ahead of its axle', () => {
  for (const id of ['calipers', 'caliper-bolts', 'pads', 'pads-ebc', 'brake-hoses', 'brake-hoses-steel']) {
    assert.equal(wings(id).length, 4, id);
    for (const w of wings(id)) assert.ok(middle(w).z > w.position.z + 80, `${id} at ${w.position.z}`);
  }
});

test('a caliper reaches over its rotor, and the pads show through the open back', () => {
  for (const w of wings('calipers').filter((g) => g.scale.x === 1)) {
    const c = box(w),
      r = box(wings('rotors').find((g) => g.scale.x === 1 && g.position.z === w.position.z));
    assert.ok(c.max.z > r.max.z + 10 && c.max.z < r.max.z + 30, 'over the edge, and inside the wheel');
    const x = middle(wings('pads').find((g) => g.scale.x === 1 && g.position.z === w.position.z)).x;
    for (const side of [24, -24]) {
      const ray = new THREE.Raycaster(new THREE.Vector3(x + side, 34, w.position.z + 400), new THREE.Vector3(0, 0, -1));
      const [hit] = ray.intersectObjects([parts.get('calipers'), parts.get('pads')], true);
      assert.equal(hit.object.userData.part, 'pads', `${side} at ${w.position.z}`);
    }
  }
});

test('each caliper has two bleeders, and two bolts that go through its ears', () => {
  for (const w of wings('calipers')) {
    const found = { bleeder: 0, ear: [] };
    w.traverse((o) => {
      if (o.userData.piece === 'bleeder') found.bleeder++;
      if (o.userData.piece === 'ear') found.ear.push(middle(o));
    });
    assert.equal(found.bleeder, 2);
    assert.equal(found.ear.length, 2);
    const bolts = [];
    const mine = wings('caliper-bolts').find((g) => g.scale.x === w.scale.x && g.position.z === w.position.z);
    mine.traverse((o) => o.userData.piece === 'bolt' && bolts.push(middle(o)));
    for (const e of found.ear)
      assert.ok(
        bolts.some((b) => Math.hypot(b.y - e.y, b.z - e.z) < 3),
        'a bolt in line with each ear',
      );
  }
  assert.deepEqual(AXLES, [...new Set(wings('calipers').map((w) => w.position.z))]);
});

test('the caliper bolts are in the manual', () => {
  assert.equal(find(m, 'caliper bolts').parts[0].id, 'caliper-bolts');
  assert.ok(m.diagrams.find((d) => d.id === 'wheel-brakes').items.some((i) => i.part === 'caliper-bolts'));
});
