// The owner's charger wires run under the door sill plastics and the carpet, and none of them show. Every eye here looks in with the
// doors open and the seats out. Only the last bit at the charger and the end by the battery, under the driver's seat, may be seen.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { tuckedAway } from '../site/corners.js';

const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts } = buildDriveline(THREE);
root.updateMatrixWorld(true);
const COVERS = [
  'body-shell',
  'cabin-floor',
  'floor-pan',
  'cargo-liner',
  'cargo-sides',
  'cargo-strips',
  'cargo-floor',
  'spare-well',
  'under-sides',
];
const EYES = {
  'the back door': [1250, 650, -550],
  'the front door': [1250, 650, 300],
  'over the sill': [900, 600, -300],
  'over the back seat': [600, 900, -600],
  'the passenger side': [-500, 900, -700],
  'the middle': [0, 900, 100],
  'the hatch': [0, 1000, -2500],
  'under the truck': [0, -330, -400],
  'the wheel well': [1000, 0, -500],
};

test('no charger wire shows from inside, through a door, from the hatch or from below', () => {
  const covers = [];
  for (const id of COVERS) {
    assert.ok(parts.has(id), id);
    parts.get(id).traverse((o) => {
      if (!o.isMesh) return;
      o.material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
      covers.push(o);
    });
  }
  const unit = new THREE.Box3().setFromObject(parts.get('ecoflow'), true).expandByScalar(40),
    well = new THREE.Box3(new THREE.Vector3(290, 0, 200), new THREE.Vector3(575, 300, 580)),
    points = [];
  parts.get('ecoflow-cable').traverse((o) => {
    if (!o.isMesh) return;
    const at = o.geometry.attributes.position;
    for (let i = 0; i < at.count; i += 17) {
      const v = new THREE.Vector3().fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld);
      if (!unit.containsPoint(v) && !well.containsPoint(v)) points.push(v);
    }
  });
  assert.ok(points.length > 60, `${points.length} places looked at`);
  const ray = new THREE.Raycaster(),
    seen = [];
  for (const [name, eye] of Object.entries(EYES)) {
    const from = new THREE.Vector3(...eye);
    for (const v of points) {
      const way = v.clone().sub(from),
        far = way.length();
      ray.set(from, way.normalize());
      ray.far = far - 1;
      if (!ray.intersectObjects(covers, false).length) seen.push(`${name}: ${v.toArray().map(Math.round)}`);
    }
  }
  assert.deepEqual(seen.slice(0, 12), [], `${seen.length} of ${points.length * 9} looks see a wire`);
});

test('the wires reach the battery inside the door sill and under the carpet, and are as thick as 6 gauge wire', () => {
  const box = new THREE.Box3().setFromObject(parts.get('ecoflow-cable'), true);
  assert.ok(box.max.x > 720 && box.max.x < 842, 'inside the sill');
  const lengths = [];
  parts.get('ecoflow-cable').traverse((o) => {
    if (!o.isMesh) return;
    const at = o.geometry.attributes.position,
      a = new THREE.Vector3().fromBufferAttribute(at, 0),
      b = new THREE.Vector3().fromBufferAttribute(at, 4); // across the wire
    lengths.push(a.distanceTo(b));
  });
  assert.equal(lengths.length, 2);
  for (const wide of lengths) assert.ok(wide > 6 && wide < 9, `${wide.toFixed(1)} mm`);
});

// the cabin view leaves out the body and the sills, so the wire would hang there on its own
test('the charger cable is drawn only when someone asks for it', () => {
  const m = JSON.parse(fs.readFileSync(new URL('../site/data/touareg-t1.json', import.meta.url), 'utf8')),
    cable = m.parts.find((p) => p.id === 'ecoflow-cable');
  for (const indoors of [true, false]) {
    assert.equal(tuckedAway(cable, [], indoors), true);
    assert.equal(tuckedAway(cable, ['ecoflow-cable'], indoors), false);
  }
  const buried = { id: 'x', buried: true };
  assert.deepEqual([tuckedAway(buried, [], true), tuckedAway(buried, [], false)], [false, true]);
  assert.equal(tuckedAway({ id: 'x' }, [], false), false);
});
