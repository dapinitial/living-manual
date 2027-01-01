// Taking things apart: every part belongs to an assembly that comes apart one piece at a time, and the intake manifold rebuild.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { diagramParts, dress, pieceAt } from '../site/builds.js';
import { pose } from '../site/pose.js';
import { find } from '../site/search.js';

const read = (file) => JSON.parse(fs.readFileSync(new URL(`../site/data/${file}`, import.meta.url)));
const m = read('touareg-t1.json');
const build = read('builds/dapinitial-2006-v8.json');
const THREE = await import('../site/vendor/three/three.module.min.js');
const { frameOf } = await import('../site/frame.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts } = buildDriveline(THREE);
root.updateMatrixWorld(true);
const box = (id) => new THREE.Box3().setFromObject(parts.get(id));
const worn = {
  fitted: new Set(build.changes.flatMap((c) => c.parts || [])),
  replaced: new Set(build.changes.flatMap((c) => c.replaces || [])),
};
const BACKGROUND = ['body', 'tank']; // plain shapes that only stand in for the truck around a job

test('every part of the truck is in an assembly that comes apart', () => {
  const covered = new Set(m.diagrams.flatMap((d) => d.items.flatMap((i) => [i.part, i.or].filter(Boolean))));
  assert.deepEqual(
    m.parts.map((p) => p.id).filter((id) => !covered.has(id) && !BACKGROUND.includes(id)),
    [],
  );
});

test('each assembly names real parts once, has a name, and says where its order comes from', () => {
  const ids = new Set(m.parts.map((p) => p.id));
  for (const d of m.diagrams) {
    assert.ok(d.name && d.about && d.missing && d.aim?.length === 2, d.id);
    assert.ok(!d.job || m.jobs.some((j) => j.id === d.job), d.id);
    const list = d.items.map((i) => i.part);
    assert.equal(new Set(list).size, list.length, d.id);
    for (const i of d.items) assert.ok(ids.has(i.part) && (!i.or || ids.has(i.or)), `${d.id}: ${i.part}`);
  }
});

test('one piece at a time: earlier pieces are gone, this one is out, and the rest are still on', () => {
  assert.deepEqual(
    [0, 1, 2, 3].map((k) => pieceAt(k, 2)),
    ['gone', 'gone', 'out', 'on'],
  );
  assert.deepEqual(
    [0, 1].map((k) => pieceAt(k, null)),
    ['out', 'out'],
  ); // the numbered diagram pulls out all of them
});

test('a truck with a different part takes that part off instead', () => {
  const steps = dress([{ takes: ['flap-flanges', 'flap-levers'] }, { fits: ['pod-arms'] }], m.diagrams, worn);
  assert.deepEqual(steps, [{ takes: ['flap-flanges-cnc', 'flap-levers'] }, { fits: ['pod-arms-alu'] }]);
  const stock = [{ takes: ['flap-flanges'] }];
  assert.deepEqual(dress(stock, m.diagrams, { fitted: new Set(), replaced: new Set() }), stock);
  for (const d of m.diagrams) for (const i of diagramParts(d, worn)) assert.ok(!worn.replaced.has(i.part), i.part);
});

test('the top half of the manifold lifts off, and the flap shafts lie in the bottom half', () => {
  const top = box('intake-manifold'),
    low = box('manifold-lower'),
    shafts = box('flap-shafts');
  assert.ok(low.min.y < top.min.y);
  assert.ok(shafts.min.y > low.min.y && shafts.max.y < top.max.y);
  assert.equal(parts.get('manifold-bolts').userData.pieces, 14);
});

test('the intake rebuild opens the manifold in an order that works, and closes it again', () => {
  const { steps } = m.jobs.find((j) => j.id === 'intake-rebuild');
  const off = (id) => steps.findIndex((s) => s.takes?.includes(id)),
    on = (id) => steps.findIndex((s) => s.fits?.includes(id));
  const order = ['vacuum-lines', 'manifold-bolts', 'vacuum-pods', 'flap-levers', 'flap-flanges', 'intake-manifold'];
  for (let i = 1; i < order.length; i++) assert.ok(off(order[i - 1]) <= off(order[i]), order[i]);
  assert.ok(off('intake-manifold') < off('flap-shafts') && on('flap-shafts') < on('intake-manifold'));
  for (const [id, p] of pose(steps, steps.length - 1)) assert.deepEqual([p.gone, p.out], [0, 0], id);
});

test('the rebuild is found by what goes wrong, and by what people call it', () => {
  for (const q of ['intake manifold rebuild', 'stuck flaps', 'variable intake', 'broken vacuum arm'])
    assert.equal(find(m, q).jobs[0]?.id, 'intake-rebuild', q);
  assert.ok(build.changes.find((c) => c.id === 'intake-manifold').job === 'intake-rebuild');
});

test('where posts disagree about a number, both are shown', () => {
  const f = m.facts.find((x) => /solenoid resistance/i.test(x.name));
  assert.match(f.value, /55 to 65/);
  assert.match(f.value, /under 30/);
});

test('the EcoFlow charger sits in the driver side rear wall, and its cable runs to the battery under the driver seat', () => {
  const unit = box('ecoflow'),
    cable = box('ecoflow-cable'),
    fuse = box('ecoflow-fuse'),
    battery = box('battery'),
    wheel = box('wheels');
  assert.ok(unit.min.x > 400, 'driver side');
  assert.ok(unit.min.z > wheel.min.z - 250 && unit.max.z < wheel.min.z + 800, 'by the rear wheel');
  assert.ok(unit.min.y > 300, 'above the wheel');
  const near = (a, b, mm) => a.clone().expandByScalar(mm).intersectsBox(b);
  assert.ok(near(cable, unit, 5) && near(cable, fuse, 5) && near(fuse, battery, 60));
  const change = build.changes.find((c) => c.id === 'alternator');
  for (const id of ['ecoflow', 'ecoflow-cable', 'ecoflow-fuse']) assert.ok(change.parts.includes(id), id);
  assert.match(change.note, /driver's seat/);
});

// from the picture the owner sent: a plain slab with round corners, its name on the front, and four plugs along the bottom
test('the charger is a plain slab with four plugs along its bottom edge and its name facing into the cargo area', () => {
  const found = [];
  parts.get('ecoflow').traverse((o) => {
    if (o.userData.piece) found.push(o);
  });
  const named = (piece) => found.filter((o) => o.userData.piece === piece),
    [slab] = named('charger case').map((o) => new THREE.Box3().setFromObject(o)),
    plugs = named('charger plug').map((o) => new THREE.Box3().setFromObject(o)),
    [name] = named('charger name');
  assert.equal(plugs.length, 4);
  assert.ok(slab.max.z - slab.min.z > 240 && slab.max.z - slab.min.z < 250, 'as wide as its manual says');
  for (const b of plugs) assert.ok(b.max.y > slab.min.y && b.min.y < slab.min.y - 15, 'out of the bottom');
  const { position, normal } = name.geometry.attributes;
  assert.ok(normal.getX(0) < -0.9, 'its name faces in');
  assert.ok(position.getZ(1) > position.getZ(0), 'and reads the right way');
  assert.equal(found.length, 6, 'no cooling ribs');
});

test('the charger lies flat on the driver side cargo panel, and its cable stays clear of the rear strut', () => {
  const panel = parts.get('cargo-sides'),
    ray = new THREE.Raycaster();
  assert.ok(panel, 'there is a wall to mount it on');
  const unit = box('ecoflow'),
    middle = unit.getCenter(new THREE.Vector3());
  ray.set(new THREE.Vector3(0, middle.y, middle.z), new THREE.Vector3(1, 0, 0));
  const wall = ray.intersectObject(panel, true)[0].point.x;
  assert.ok(
    wall - middle.x > 10 && wall - middle.x < 30,
    `${(wall - middle.x).toFixed(0)} mm from the panel to its middle`,
  );
  const strut = box('rear-struts');
  parts.get('ecoflow-cable').traverse((o) => {
    if (!o.isMesh) return;
    const at = o.geometry.getAttribute('position'),
      v = new THREE.Vector3();
    for (let i = 0; i < at.count; i++) {
      v.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld);
      const inside = v.z > strut.min.z && v.z < strut.max.z && v.x > 500 && v.y < strut.max.y;
      assert.ok(!inside, `the cable is in the strut at ${v.toArray().map(Math.round)}`);
    }
  });
});

test('the camera frames an assembly by its middle and its size', () => {
  const parts = new THREE.Box3(new THREE.Vector3(1, 0, 2), new THREE.Vector3(3, 2, 6));
  const { x, y, z, r } = frameOf(parts);
  assert.deepEqual([x, y, z], [2, 1, 4]);
  assert.ok(r > Math.hypot(2, 2, 4) * 1.5 && r < 13);
  assert.equal(frameOf(new THREE.Box3(parts.min.clone().multiplyScalar(9), parts.max.clone().multiplyScalar(9))).r, 13);
});

test('the half of the manifold on the bench stays in view while the job works on it', () => {
  const j = m.jobs.find((x) => x.id === 'intake-rebuild');
  assert.deepEqual(j.keeps, ['manifold-lower']);
  for (const x of m.jobs) for (const id of x.keeps || []) assert.ok(parts.has(id), id);
});

test('the wheel comes apart in a line: each piece lands clear of the one behind it', () => {
  const d = m.diagrams.find((x) => x.id === 'wheel-brakes');
  assert.ok(d.close.r < 7);
  const at = (id) => {
    const i = d.items.find((x) => x.part === id);
    return parts.get(id).userData.wings[0].x * (i.spread ?? 1);
  };
  const line = ['rotors', 'pads', 'calipers', 'tires', 'wheels', 'wheel-bolts', 'center-caps'];
  for (let i = 1; i < line.length; i++) assert.ok(at(line[i]) - at(line[i - 1]) >= 120, line[i]);
});

test('every assembly says if all of its bolts are drawn', () => {
  for (const d of m.diagrams) assert.ok(['all', 'some', 'none'].includes(d.bolts), d.id);
  const drawn = (d) => d.items.some((i) => /bolts/.test(i.part));
  for (const d of m.diagrams) if (d.bolts === 'none') assert.ok(!drawn(d), d.id);
});
