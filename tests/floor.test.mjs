// How high things are in the cabin. Read from a square side photo with the driver's door open, and the floor from photos taken
// with the driver's seat tipped back. Heights are in mm from the middle of the wheels.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { hull } from '../site/body.js';
import { hiddenCorner, swingTo, zonesBehind } from '../site/corners.js';
import { find } from '../site/search.js';

const m = JSON.parse(fs.readFileSync(new URL('../site/data/touareg-t1.json', import.meta.url)));
const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts, hinges } = buildDriveline(THREE);
root.updateMatrixWorld(true);
const box = (id) => new THREE.Box3().setFromObject(parts.get(id));
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a.toFixed()} is not ${b}`);
const down = (x, z, ids, from = 700) =>
  new THREE.Raycaster(new THREE.Vector3(x, from, z), new THREE.Vector3(0, -1, 0)).intersectObjects(
    ids.map((id) => parts.get(id)),
    true,
  );
const swing = (name, on) => {
  for (const g of hinges.get(name).groups) swingTo(g, hinges.get(name), on);
  root.updateMatrixWorld(true);
};

test('the steering wheel, the dashboard and the console are as high as in the photo', () => {
  const wheel = box('steering-wheel'),
    cluster = box('gauge-cluster').getCenter(new THREE.Vector3());
  near(wheel.max.y, 979, 25, 'the top of the steering wheel');
  near(box('dashboard').max.y, 930, 25, 'the hood over the gauges');
  near(cluster.y, 830, 20, 'the gauges');
  near(box('console').max.y - 0, 655, 60, 'the top of the shifter and the armrest');
  near(box('seats-front').max.y, 1155, 30, 'the top of the headrests');
  near(down(372, 300, ['seats-front'])[0].point.y, 400, 30, 'the seat cushion');
});

test('the dashboard stays under the windshield', () => {
  const v = new THREE.Vector3();
  parts.get('dashboard').traverse((o) => {
    if (!o.isMesh) return;
    const at = o.geometry.attributes.position;
    for (let i = 0; i < at.count; i++) {
      v.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld);
      if (v.z < 1000 || Math.abs(v.x) > 400) continue;
      assert.ok(
        v.y < hull.top(v.z) + 42,
        `${v.toArray().map(Math.round)} and the glass is at ${hull.top(v.z).toFixed()}`,
      );
    }
  });
});

test('there is a floor from side to side, and nothing under the truck shows through it', () => {
  const under = ['body-shell', 'gearbox', 'transfer', 'exhaust', 'fuel-tank', 'air-compressor', 'shaft-front', 'body'];
  for (let x = -620; x <= 620; x += 40)
    for (let z = -290; z <= 1180; z += 42) {
      if (x > 290 && x < 550 && z > 198 && z < 582) continue; // the well for the battery
      const first = down(x + 0.5, z + 0.5, ['cabin-floor', ...under], 480)[0];
      assert.equal(first?.object.userData.part, 'cabin-floor', `x ${x}, z ${z}`);
    }
  near(down(-372, 760, ['cabin-floor'])[0].point.y, 130, 8, 'the floor in front of the seat');
  near(down(800.5, 600, ['body-shell'], 300)[0].point.y, 152, 12, 'the sill is a little higher than the floor');
});

test('the seat of the driver tips back, and the battery is in a well in the floor under it', () => {
  const battery = box('battery'),
    at = battery.getCenter(new THREE.Vector3());
  assert.ok(battery.max.y < 145 && battery.max.y > 110, `its top is at ${battery.max.y.toFixed()}`);
  assert.ok(at.z > 330, 'in front of the door pillar, where you can reach it');
  // from where you stand at the open door, looking down and in
  const eye = new THREE.Vector3(900, 900, 800),
    first = () =>
      new THREE.Raycaster(
        eye,
        at
          .clone()
          .setY(battery.max.y - 20)
          .sub(eye)
          .normalize(),
      ).intersectObjects(
        ['seats-front', 'cabin-floor', 'battery', 'steering-wheel', 'body-shell', 'floor-mats'].map((id) =>
          parts.get(id),
        ),
        true,
      )[0].object.userData.part;
  assert.equal(first(), 'seats-front');
  swing('driver-seat', 1);
  assert.equal(first(), 'battery');
  swing('driver-seat', 0);
  assert.ok(zonesBehind(['driver-seat']).has('battery'));
  assert.match(m.parts.find((p) => p.id === 'battery').about, /tips back/);
});

test('the heating wires are out of sight until you ask for them', () => {
  const heaters = hinges.get('heaters');
  const ids = new Set(heaters.groups.map((g) => g.userData.id));
  assert.deepEqual([...ids].sort(), ['seat-heaters', 'seat-heaters-rear', 'steering-heater']);
  swing('heaters', 0);
  assert.ok(heaters.groups.every((g) => !g.visible));
  swing('heaters', 1);
  assert.ok(heaters.groups.every((g) => g.visible));
  for (const id of ids) {
    const p = m.parts.find((q) => q.id === id);
    assert.deepEqual(p.opens, ['heaters']);
    assert.equal(hiddenCorner(p, 'cabin', []), false);
  }
});

test('the floor is found by the names people use', () => {
  for (const q of ['carpet', 'floor pan']) assert.equal(find(m, q).parts[0].id, 'cabin-floor', q);
});
