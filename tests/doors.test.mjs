// The inside of the doors and the pedals, compared with photos of T1 interiors. The sizes are estimates, so these tests hold what is
// there, where it sits, and that nothing goes through anything else.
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
const swing = (id, open) => {
  const { groups, ...h } = hinges.get(id);
  for (const g of groups) swingTo(g, h, open);
  root.updateMatrixWorld(true);
};
const box = (o) => new THREE.Box3().setFromObject(o, true);
const pieces = (id, name, within = () => true) => {
  const found = [];
  parts.get(id).traverse((o) => o.userData.piece === name && within(box(o)) && found.push(o));
  return found;
};
const DOORS = { 'front-left': [1, 1], 'front-right': [-1, 1], 'rear-left': [1, -1], 'rear-right': [-1, -1] };
// what is on one door: the front doors are ahead of the post at z 205
const onDoor = (name, [side, end]) =>
  pieces('door-panels', name, (b) => (b.min.x + b.max.x) * side > 0 && ((b.min.z + b.max.z) / 2 - 205) * end > 0);

test('every door has a panel with brushed aluminum, walnut, a release lever, a pull, a speaker and somewhere to put things', () => {
  for (const [door, at] of Object.entries(DOORS)) {
    for (const name of ['card', 'aluminum', 'wood', 'lever', 'pull', 'speaker', 'insert'])
      assert.equal(onDoor(name, at).length, 1, `${door} ${name}`);
    assert.equal(onDoor(at[1] > 0 ? 'pocket' : 'bin', at).length, 1, `${door} storage`);
    assert.ok(onDoor('wood', at)[0].material.map, 'the wood has a grain');
    assert.ok(onDoor('aluminum', at)[0].material.metalness > 0.5);
  }
});

test('the driver has a switch for each window, the other doors have one, and the shades pull out of the back doors', () => {
  const count = (name) => Object.values(DOORS).map((at) => onDoor(name, at).length);
  assert.deepEqual(count('window switch'), [4, 1, 1, 1]);
  assert.deepEqual(count('shade slot'), [0, 0, 1, 1]);
});

test('the panels cover the inside of the doors, stay inside the metal and clear the dashboard and seats', () => {
  for (const s of [1, -1])
    for (const z of [1150, 900, 600, 300, 100, -200, -460])
      for (const y of [230, 400, 500, 600, 680]) {
        const ray = new THREE.Raycaster(new THREE.Vector3(s * 700, y, z), new THREE.Vector3(s, 0, 0));
        const [skin] = ray.intersectObject(parts.get('doors'), true),
          [panel] = ray.intersectObject(parts.get('door-panels'), true);
        assert.ok(panel, `bare at z ${z}, y ${y}`);
        if (skin) assert.ok(panel.distance < skin.distance, `behind the metal at z ${z}, y ${y}`);
      }
  const all = box(parts.get('door-panels'));
  assert.ok(all.max.x < 940 && all.min.x > -940, 'inside the paint');
  parts.get('door-panels').traverse((o) => {
    if (o.isMesh) assert.ok(Math.min(Math.abs(box(o).min.x), Math.abs(box(o).max.x)) > 750, o.userData.piece);
  });
});

test('a panel swings with its door, and shows in the cabin', () => {
  const pull = onDoor('pull', DOORS['front-left'])[0],
    was = box(pull).max.x;
  swing('door-front-left', 1);
  assert.ok(box(pull).max.x > was + 200);
  swing('door-front-left', 0);
  const part = m.parts.find((p) => p.id === 'door-panels');
  assert.equal(hiddenCorner(part, 'cabin', []), false);
  assert.equal(find(m, 'door panel').parts[0].id, 'door-panels');
});

test('the gas and brake pedals are metal with rubber strips, and the parking brake is at the far left', () => {
  const [gas, brake] = ['gas', 'brake'].map((name) => pieces('pedals', name)[0]),
    park = pieces('parking-brake', 'pad')[0];
  for (const o of [gas, brake]) assert.ok(o.material.metalness > 0.6);
  const mid = (o) => box(o).getCenter(new THREE.Vector3()),
    [g, b, p] = [gas, brake, park].map(mid);
  assert.ok(g.x < b.x - 70 && b.x < p.x - 120, 'gas, brake, parking brake from the middle of the truck out');
  const size = (o) => box(o).getSize(new THREE.Vector3());
  assert.ok(size(brake).x > size(gas).x * 1.6, 'the brake is the wide one');
  // high enough for a foot, and under the dashboard
  const floor = ({ x, z }) =>
    new THREE.Raycaster(new THREE.Vector3(x, 480, z), new THREE.Vector3(0, -1, 0)).intersectObject(
      parts.get('cabin-floor'),
      true,
    )[0].point.y;
  for (const q of [g, b, p]) assert.ok(q.y - floor(q) > 80 && q.y < 420, `${(q.y - floor(q)).toFixed()} mm up`);
  assert.ok(p.y - floor(p) > 130, 'the parking brake is the high one');
  assert.equal(
    find(m, 'brake pedal').parts.some((x) => x.id === 'pedals'),
    true,
  );
});

test('the parking brake cable runs under the floor and never through the cabin', () => {
  const cable = parts.get('parking-brake-cable'),
    p = new THREE.Vector3(),
    ray = new THREE.Raycaster();
  cable.traverse((o) => {
    if (!o.isMesh) return;
    const { position } = o.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      o.localToWorld(p.fromBufferAttribute(position, i));
      ray.set(new THREE.Vector3(p.x, 700, p.z), new THREE.Vector3(0, -1, 0));
      const [floor] = ray.intersectObject(parts.get('cabin-floor'), true);
      if (floor) assert.ok(p.y < floor.point.y, `above the carpet at ${p.toArray().map(Math.round)}`);
    }
  });
  const part = m.parts.find((x) => x.id === 'parking-brake-cable');
  assert.equal(hiddenCorner(part, 'cabin', []), true);
});

test('the doors come off with everything on them, and nothing else does', () => {
  const visible = (o) => {
    for (let p = o; p; p = p.parent) if (!p.visible) return false;
    return true;
  };
  const shown = (id) => {
    let n = 0;
    parts.get(id).traverse((o) => o.isMesh && visible(o) && n++);
    return n;
  };
  const before = { glass: shown('glass'), shell: shown('body-shell') };
  swing('doors-off', 1);
  for (const id of ['doors', 'door-panels', 'door-handles', 'mirrors']) assert.equal(shown(id), 0, id);
  assert.ok(shown('glass') > 0 && shown('glass') < before.glass, 'the door glass goes, and the windshield stays');
  assert.equal(shown('body-shell'), before.shell);
  swing('doors-off', 0);
  assert.equal(shown('glass'), before.glass);
  assert.ok([...zonesBehind(['doors-off'])].includes('cabin'), 'and you can see in');
});
