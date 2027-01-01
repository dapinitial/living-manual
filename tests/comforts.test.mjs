// Things that come off or go on with a button: the engine covers, the timing belt covers, the wooden bead seat covers and the
// back seat bottoms, which leaves a flat bed.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { worn } from '../site/builds.js';
import { clashes, hiddenCorner, swingTo, zonesBehind } from '../site/corners.js';
import { find } from '../site/search.js';

const read = (file) => JSON.parse(fs.readFileSync(new URL(`../site/data/${file}`, import.meta.url)));
const m = read('touareg-t1.json');
const build = read('builds/dapinitial-2006-v8.json');
const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts, hinges } = buildDriveline(THREE);
root.updateMatrixWorld(true);

const partOf = (id) => m.parts.find((p) => p.id === id);
const swing = (id, open) => {
  const { groups, ...h } = hinges.get(id);
  for (const g of groups) swingTo(g, h, open);
  root.updateMatrixWorld(true);
};
const seen = (o) => {
  for (let p = o; p; p = p.parent) if (!p.visible) return false;
  return true;
};
// what you see first, looking along a line
const first = (ids, from, to) =>
  new THREE.Raycaster(new THREE.Vector3(...from), new THREE.Vector3(...to))
    .intersectObjects(
      ids.map((id) => parts.get(id)),
      true,
    )
    .find((h) => seen(h.object));

test('the engine covers come off and leave the intake and the ignition coils in view', () => {
  assert.deepEqual(partOf('engine-cover').opens, ['covers']);
  const ids = ['engine-cover', 'intake-manifold', 'cam-covers', 'coils'];
  const down = (x) => first(ids, [x, 1200, 1750], [0, -1, 0])?.object.userData.part;
  assert.equal(down(200), 'engine-cover');
  swing('covers', 1);
  assert.notEqual(down(200), 'engine-cover');
  assert.ok(zonesBehind(['covers']).has('engine'));
  swing('covers', 0);
  assert.equal(down(200), 'engine-cover');
});

test('the timing belt covers come off and leave the belt in view', () => {
  assert.deepEqual(partOf('timing-covers').opens, ['covers-timing']);
  const belt = () => {
    for (let x = -330; x <= 330; x += 6)
      for (let y = 180; y <= 500; y += 10)
        if (first(['timing-covers', 'timing-belt'], [x, y, 2300], [0, 0, -1])?.object.userData.part === 'timing-belt')
          return true;
    return false;
  };
  assert.ok(!belt(), 'the covers hide it');
  swing('covers-timing', 1);
  assert.ok(belt(), 'the belt shows');
  swing('covers-timing', 0);
});

test('the bead covers lie on both front seats, from the front of the cushion to the top of the back, and come off', () => {
  swing('beads', 0);
  assert.ok(
    hinges.get('beads').groups.every((g) => !g.visible),
    'off',
  );
  swing('beads', 1);
  for (const s of [-1, 1]) {
    for (const z of [180, 300, 480]) {
      const hit = first(['seat-beads', 'seats-front'], [s * 372, 700, z], [0, -1, 0]);
      assert.equal(hit.object.userData.part, 'seat-beads', `the cushion at ${z}`);
    }
    for (const y of [520, 700, 850]) {
      const hit = first(['seat-beads', 'seats-front'], [s * 372, y, 700], [0, 0, -1]),
        seat = first(['seats-front'], [s * 372, y, 700], [0, 0, -1]);
      assert.equal(hit.object.userData.part, 'seat-beads', `the back at ${y}`);
      assert.ok(seat.distance - hit.distance < 40, `lies on the seat at ${y}`);
    }
    const rest = first(['seat-beads', 'seats-front'], [s * 372, 1080, 700], [0, 0, -1]);
    assert.equal(rest.object.userData.part, 'seats-front', 'the headrest is bare');
  }
});

test('on the back seat one strip covers all three cushions and not the backs, and it goes where the cushions go', () => {
  swing('beads', 1);
  const ids = ['seat-beads', 'seats-rear'];
  for (const x of [-500, -342, -120, 0, 90, 200, 345, 500]) {
    for (const z of [-360, -500, -640]) {
      const hit = first(ids, [x, 700, z], [0, -1, 0]),
        seat = first(['seats-rear'], [x, 700, z], [0, -1, 0]);
      assert.equal(hit.object.userData.part, 'seat-beads', `x ${x}, z ${z}`);
      if (seat?.point.y > 420)
        assert.ok(
          seat.distance - hit.distance < 25,
          `${(seat.distance - hit.distance).toFixed()} mm above the cushion`,
        );
    }
    assert.equal(first(ids, [x, 700, 0], [0, 0, -1]).object.userData.part, 'seats-rear', 'the back is bare');
  }
  swing('seat-bottoms', 1);
  assert.notEqual(first(ids, [345, 700, -500], [0, -1, 0])?.object.userData.part, 'seat-beads');
  swing('seat-bottoms', 0);
});

test('the driver’s bead cover tips with the seat, and the heating wires and the beads take turns', () => {
  const his = hinges.get('driver-seat').groups.find((g) => g.userData.id === 'seat-beads');
  const box = () => new THREE.Box3().setFromObject(his, true);
  const before = box().min.z;
  swing('driver-seat', 1);
  assert.ok(before - box().min.z > 200);
  swing('driver-seat', 0);
  assert.deepEqual(clashes(['heaters'], true), ['beads']);
  assert.deepEqual(clashes(['beads'], true), ['heaters']);
  assert.deepEqual(clashes(['beads'], false), []);
});

test('the beads are gear on his truck, on when it arrives', () => {
  const change = build.changes.find((c) => c.id === 'seat-beads');
  assert.equal(change.kind, 'gear');
  assert.ok(worn([{ change }]).carried.includes('seat-beads'));
  assert.ok(find(m, 'wooden bead seat cover').parts.some((p) => p.id === 'seat-beads'));
});

test('with the seat bottoms out, the folded backs are flat and level with the cargo floor', () => {
  const BED = ['seat-back-left', 'seat-back-right', 'seat-bottoms'];
  for (const id of BED) swing(id, 1);
  const ids = ['seats-rear', 'ski-door', 'seat-panel', 'cargo-floor', 'cargo-liner'];
  const at = (x, z) => first(ids, [x, 760, z], [0, -1, 0])?.point.y;
  const floor = at(300, -1000);
  for (const x of [-400, -250, 200, 350, 480])
    for (const z of [-400, -550, -700, -800])
      assert.ok(Math.abs(at(x, z) - floor) < 18, `x ${x}, z ${z}: ${(at(x, z) - floor).toFixed()} mm from level`);
  const bottoms = hinges.get('seat-bottoms').groups;
  assert.ok(bottoms.length && bottoms.every((g) => !g.visible), 'the bottoms are out');
  for (const id of BED) swing(id, 0);
  assert.match(partOf('seats-rear').about, /flat/);
});

test('the cargo floor and its liner show in the cabin, so the bed has no hole in it', () => {
  for (const id of ['cargo-floor', 'cargo-liner'])
    assert.equal(
      hiddenCorner(
        m.parts.find((p) => p.id === id),
        'cabin',
        [],
      ),
      false,
      id,
    );
});
