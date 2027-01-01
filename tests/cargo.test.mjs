// The cargo area behind the hatch: the split back seat, the side walls, the floor, the shade and the trim. Drawn from photos,
// so these tests hold the layout and how it moves, not sizes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { hull } from '../site/body.js';
import { openNow, swingTo, zonesBehind } from '../site/corners.js';
import { find } from '../site/search.js';

const read = (file) => JSON.parse(fs.readFileSync(new URL(`../site/data/${file}`, import.meta.url)));
const m = read('touareg-t1.json');
const build = read('builds/dapinitial-2006-v8.json');
const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts, hinges } = buildDriveline(THREE);
root.updateMatrixWorld(true);
const box = (o) => new THREE.Box3().setFromObject(o);
const marked = (id, name) => {
  const found = [];
  parts.get(id).traverse((o) => void (o.userData.is === name && found.push(o)));
  return found;
};
const swing = (names, amount) => {
  for (const name of names) hinges.get(name).open = amount;
  for (const [id, h] of hinges) for (const g of h.groups) swingTo(g, h, openNow(id, hinges));
  root.updateMatrixWorld(true);
};
const wide = (o) => box(o).max.x - box(o).min.x;

test('the back seat is in two sections, and the wider one is on the right with the ski door at its left edge', () => {
  const [left, right] = ['seat-board-left', 'seat-board-right'].map((name) => marked('seats-rear', name)[0]);
  assert.ok(box(left).min.x > box(right).max.x, 'the driver’s side section is narrower, and the two do not overlap');
  assert.ok(wide(right) > wide(left) * 1.3, `${wide(right).toFixed(0)} and ${wide(left).toFixed(0)} mm`);
  const door = marked('ski-door', 'door')[0];
  assert.ok(box(door).max.x < box(right).max.x && box(door).max.x > box(right).max.x - 40, 'next to the split');
  assert.equal(marked('seats-rear', 'headrest').length, 3);
});

test('each section folds down on its own and stays inside the truck', () => {
  for (const side of ['left', 'right']) {
    const names = [`seat-back-${side}`, `seat-base-${side}`],
      other = side === 'left' ? 'right' : 'left',
      board = marked('seats-rear', `seat-board-${side}`)[0],
      still = box(marked('seats-rear', `seat-board-${other}`)[0]),
      up = box(board).max.y;
    swing(names, 1);
    assert.ok(box(board).max.y < up - 400, `${side} folds ${up - box(board).max.y}`);
    // straight up from under the truck: the floor comes first, and the seat after it. Behind z -760 the floor steps up to the hinge
    for (const x of side === 'left' ? [200, 345, 500] : [-500, -342, -150, 0])
      for (let z = -760; z < -70; z += 40) {
        const up = new THREE.Raycaster(new THREE.Vector3(x, -400, z), new THREE.Vector3(0, 1, 0)),
          [floor, seat] = ['cabin-floor', 'seats-rear'].map((id) => up.intersectObject(parts.get(id), true));
        if (floor.length && seat.length)
          assert.ok(seat[0].point.y > floor[0].point.y, `over the floor at x ${x}, z ${z}`);
      }
    assert.deepEqual(box(marked('seats-rear', `seat-board-${other}`)[0]), still, 'the other section does not move');
    swing(names, 0);
    assert.ok(Math.abs(box(board).max.y - up) < 0.01);
  }
});

test('with the ski door and the armrest open you can see from the hatch to the front seats', () => {
  const ray = new THREE.Raycaster(new THREE.Vector3(0, 560, -1500), new THREE.Vector3(0, 0, 1), 0, 900);
  const first = () =>
    ray.intersectObjects(
      ['seats-rear', 'ski-door'].map((id) => parts.get(id)),
      true,
    ).length;
  assert.ok(first() > 0, 'shut');
  swing(['ski-door', 'armrest'], 1);
  assert.equal(first(), 0, 'open');
  swing(['ski-door', 'armrest'], 0);
});

test('the shade pulls out toward the hatch and rolls back in', () => {
  const shut = box(parts.get('cargo-shade'));
  swing(['shade', 'shade-cloth'], 1);
  const out = box(parts.get('cargo-shade'));
  assert.ok(shut.min.z - out.min.z > 400, 'it reaches back');
  assert.ok(out.min.z > -1800, 'and stops before the hatch');
  assert.ok(
    marked('cargo-shade', 'cloth').every(
      (o) => Math.abs(box(o).min.z - box(marked('cargo-shade', 'end')[0]).max.z) < 60,
    ),
  );
  swing(['shade', 'shade-cloth'], 0);
});

test('the floor is a lid in the middle with a fixed strip on each side, two tie-down rings in each', () => {
  const rings = marked('cargo-strips', 'ring').map((o) => box(o).getCenter(new THREE.Vector3()));
  assert.equal(rings.length, 4);
  for (const side of [1, -1]) assert.equal(rings.filter((p) => Math.sign(p.x) === side).length, 2);
  const lid = box(parts.get('cargo-floor'));
  for (const p of rings) assert.ok(Math.abs(p.x) > lid.max.x, 'the rings are in the strips, not in the lid');
  assert.equal(marked('cargo-sides', 'ring').length, 0, 'and not in the walls');
});

test('the walls run from the seats to the opening, and the trim and the sill stay inside the body', () => {
  const walls = box(parts.get('cargo-sides'));
  assert.ok(walls.max.z > -960 && walls.min.z < -1650, `${walls.max.z} to ${walls.min.z}`);
  assert.equal(marked('cargo-trim', 'light').length, 2);
  for (const id of ['cargo-sides', 'cargo-trim', 'cargo-sill', 'cargo-strips', 'cargo-shade']) {
    const at = new THREE.Vector3();
    parts.get(id).traverse((o) => {
      const p = o.geometry?.attributes.position;
      for (let i = 0; i < (p?.count ?? 0); i++) {
        at.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
        if (at.z < -1422 && at.y < 800)
          assert.ok(Math.abs(at.x) < hull.side(at.z, at.y), `${id} at ${at.toArray().map(Math.round)}`);
      }
    });
  }
});

test('the inside of the hatch has its own lining, with the latch and a lamp, and it lifts with the hatch', () => {
  const shut = box(parts.get('hatch-trim'));
  assert.ok(shut.min.z > box(parts.get('liftgate')).min.z + 20, 'inside the metal');
  assert.equal(marked('hatch-trim', 'lamp').length, 1);
  swing(['liftgate'], 1);
  assert.ok(box(parts.get('hatch-trim')).min.y > shut.min.y + 300);
  swing(['liftgate'], 0);
});

test('the ski door and the household outlet are options: the stock truck has a plain seat back', () => {
  const change = (id) => build.changes.find((c) => c.id === id);
  assert.deepEqual(
    [change('ski-door').kind, change('ski-door').parts, change('ski-door').replaces],
    ['option', ['ski-door'], ['seat-panel']],
  );
  assert.deepEqual([change('outlet-115').kind, change('outlet-115').parts], ['option', ['outlet-115']]);
  for (const name of ['seat-back-left', 'seat-base-right', 'armrest', 'ski-door', 'shade'])
    assert.deepEqual([...zonesBehind([name])], ['cabin']);
});

test('people find the cargo area by the words they use', () => {
  for (const [q, id] of [
    ['ski pass through', 'ski-door'],
    ['cargo cover', 'cargo-shade'],
    ['tonneau', 'cargo-shade'],
    ['tie down rings', 'cargo-strips'],
    ['110 volt outlet', 'outlet-115'],
  ])
    assert.ok(
      find(m, q).parts.some((p) => p.id === id),
      q,
    );
});

test('a job or a part only opens panels that exist, and a job on the struts starts with its panel open', () => {
  for (const x of [...m.jobs, ...m.parts])
    for (const name of x.opens || []) assert.ok(hinges.has(name), `${x.id}: ${name}`);
  const opens = (id) => m.jobs.find((j) => j.id === id).opens;
  assert.deepEqual(opens('hatch-struts'), ['liftgate', 'glass']);
  assert.deepEqual(opens('hood-struts'), ['hood']);
});

test('the access door, its pull and the green cross are only on the passenger side wall, with the sockets and the outlet', () => {
  const walls = [];
  parts.get('cargo-sides').traverse((o) => o.isMesh && walls.push(o));
  const spots = { 1: [], [-1]: [] };
  for (const o of walls) {
    const c = box(o).getCenter(new THREE.Vector3());
    if (o.material.color.g > o.material.color.r * 1.5 && o.material.color.g > o.material.color.b * 1.2)
      spots[Math.sign(c.x)].push(c);
  }
  assert.ok(spots[-1].length > 0, 'the cross is on the passenger side');
  assert.equal(spots[1].length, 0, 'and not on the driver side');
  // nothing stands on the back of the driver's wall, where the pull is on the other side
  const onBack = (s) =>
    walls.filter((o) => {
      const b = box(o);
      return Math.sign(b.min.x + b.max.x) === s && b.min.z > -1620 && b.max.z < -1480;
    }).length;
  assert.ok(onBack(-1) > 0);
  assert.equal(onBack(1), 0);
});

test('the owner keeps a rechargeable flashlight in the open 12 volt socket', () => {
  const light = box(parts.get('socket-flashlight')),
    at = light.getCenter(new THREE.Vector3());
  assert.ok(at.x < -400, 'on the passenger side');
  assert.ok(Math.abs(at.z + 1200) < 12, 'in the open socket');
  const long = light.getSize(new THREE.Vector3());
  assert.ok(Math.max(long.x, long.y, long.z) < 70, 'a small one');
  const change = build.changes.find((c) => c.id === 'socket-flashlight');
  assert.deepEqual([change.kind, change.parts], ['gear', ['socket-flashlight']]);
  assert.ok(find(m, 'torch').parts.some((p) => p.id === 'socket-flashlight'));
});
