// Getting pulled out and getting washed off: the tow eyes, the recovery kit in the spare tire well, the headlight washers, and REST.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { clashes, swingTo } from '../site/corners.js';
import { diagramOf, find } from '../site/search.js';
import { buildSpray, LASTS, washing } from '../site/washers.js';

const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts, hinges } = buildDriveline(THREE);
const read = (f) => JSON.parse(fs.readFileSync(new URL(`../site/data/${f}`, import.meta.url), 'utf8'));
const m = read('touareg-t1.json'),
  build = read('builds/dapinitial-2006-v8.json');
const partOf = (id) => m.parts.find((p) => p.id === id);
const swing = (id, open) => {
  const { groups, ...h } = hinges.get(id);
  for (const g of groups) swingTo(g, h, open);
  root.updateMatrixWorld(true);
};
root.updateMatrixWorld(true);
const pieces = (id, name) => {
  const found = [];
  parts.get(id).traverse((o) => o.userData.piece === name && found.push(o));
  return found;
};
const boxOf = (...list) => list.reduce((b, o) => b.union(new THREE.Box3().setFromObject(o, true)), new THREE.Box3());

test('a tow eye screws into the front bumper and one into the back, both on the passenger’s side', () => {
  swing('tow-eyes', 1);
  const front = boxOf(...pieces('tow-eyes', 'front eye')),
    rear = boxOf(...pieces('tow-eyes', 'rear eye'));
  assert.ok(front.max.x < 0 && rear.max.x < 0);
  assert.ok(front.max.z > 2700 && front.min.y > -60 && front.max.y < 140, 'in the black part of the front bumper');
  assert.ok(rear.min.z < -2000 && rear.min.y > 100 && rear.max.y < 260, 'where the rear cover is');
  const ray = new THREE.Raycaster();
  for (const [b, way] of [
    [front, -1],
    [rear, 1],
  ]) {
    const c = b.getCenter(new THREE.Vector3());
    ray.set(new THREE.Vector3(c.x, c.y, way < 0 ? 3200 : -2600), new THREE.Vector3(0, 0, way));
    const skin = ray.intersectObject(parts.get('body-shell'), true)[0];
    assert.ok(skin, 'the bumper is behind it');
    assert.ok(way < 0 ? b.min.z < skin.point.z : b.max.z > skin.point.z, 'the shank goes into the bumper');
  }
  swing('tow-eyes', 0);
});

test('the manual says how the eye goes in, and what not to pull on', () => {
  assert.match(partOf('tow-eyes').about, /counterclockwise/);
  assert.match(partOf('recovery-kit').about, /tow ball/i);
  assert.match(partOf('recovery-kit').about, /strap.*(snatch|jerk|running start)/i);
});

const KIT = ['snatch block', 'tree strap', 'tow strap', 'soft shackle', 'line damper'];
test('the recovery kit packs into the empty spare tire well, under the cargo floor, each piece clear of the others', () => {
  const boxes = KIT.flatMap((name) => {
    const list = pieces('recovery-kit', name);
    assert.ok(list.length, name);
    return name === 'soft shackle' ? list.map((o) => [name, boxOf(o)]) : [[name, boxOf(...list)]];
  });
  assert.equal(boxes.filter(([name]) => name === 'soft shackle').length, 2);
  const floor = boxOf(parts.get('cargo-floor'));
  boxes.forEach(([name, a], i) => {
    assert.ok(Math.abs(a.min.y - 154) < 4, `${name} lies on the floor of the well: ${a.min.y.toFixed()}`);
    assert.ok(a.max.y < floor.min.y, `${name} fits under the cargo floor`);
    const c = a.getCenter(new THREE.Vector3()),
      half = a.getSize(new THREE.Vector3()).multiplyScalar(0.5);
    // the well is a circle of 300 mm around x -20, z -1540
    assert.ok(Math.hypot(c.x + 20, c.z + 1540) + Math.min(half.x, half.z) < 300, `${name} is inside the well`);
    for (const [other, b] of boxes.slice(i + 1)) assert.ok(!a.intersectsBox(b), `${name} and ${other}`);
  });
});

test('you find it by opening the cargo floor, and it is gear on the owner’s truck, where the spare tire is gone', () => {
  assert.deepEqual(partOf('recovery-kit').opens, partOf('cargo-floor').opens);
  assert.ok(build.changes.some((c) => c.replaces?.includes('spare-tire')));
  const gear = build.changes.find((c) => c.parts?.includes('recovery-kit'));
  assert.equal(gear.kind, 'gear');
  for (const [q, id] of [
    ['tow point', 'tow-eyes'],
    ['tow hook', 'tow-eyes'],
    ['snatch block', 'recovery-kit'],
    ['pulley', 'recovery-kit'],
    ['tree strap', 'recovery-kit'],
    ['soft shackle', 'recovery-kit'],
    ['headlight washer', 'headlight-washers'],
  ])
    assert.ok(
      find(m, q).parts.some((p) => p.id === id),
      q,
    );
});

test('the washer nozzles slide out under each headlight, spray, and go back in', () => {
  swing('washers', 1);
  for (const side of [1, -1]) {
    const b = boxOf(...pieces('headlight-washers', 'nozzle').filter((o) => o.userData.side === side)),
      lamp = new THREE.Box3();
    parts.get('headlights').traverse((o) => {
      if (o.geometry && Math.sign(new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()).x) === side)
        lamp.union(new THREE.Box3().setFromObject(o));
    });
    assert.ok(b.max.y < lamp.min.y + 12, 'below the lamp');
    assert.ok(b.max.z > 2500 && b.min.x > lamp.min.x && b.max.x < lamp.max.x);
  }
  swing('washers', 0);
  assert.deepEqual([washing(0).spray, washing(LASTS).spray], [0, 0]);
  assert.equal(washing(LASTS).out, 0);
  assert.ok(washing(1.2).out === 1 && washing(1.2).spray === 1);
  for (let t = 0; t < LASTS; t += 0.05) if (washing(t).spray > 0) assert.equal(washing(t).out, 1, `${t}`);
});

test('the water reaches both lamps on each side', () => {
  const { aims } = buildSpray(THREE, parts, root);
  assert.equal(aims.length, 4);
  const lamps = new THREE.Box3().setFromObject(parts.get('headlights'));
  for (const { from, to } of aims) {
    assert.ok(lamps.clone().expandByScalar(12).containsPoint(to), to.toArray().join());
    assert.ok(from.z > to.z - 60 && from.y < to.y);
  }
});

test('the manual explains REST with VW as the source, and gives the time as coming from other VW Group cars', () => {
  const rest = find(m, 'rest button').facts.find((f) => /REST/.test(f.name));
  assert.equal(m.sources[rest.source].kind, 'factory');
  assert.match(rest.note, /30 minutes/);
  assert.match(rest.note, /other Volkswagen Group cars/);
  assert.equal(find(m, 'rest button').parts[0].id, 'climate-front', 'and it points at the button');
  assert.ok(pieces('climate-front', 'rest button').length);
});

test('a search that finds a fact and no part does not offer a diagram of something else', () => {
  assert.equal(diagramOf(m, undefined), undefined);
  assert.equal(
    diagramOf(m, 'intake-manifold')?.id,
    m.diagrams.find((d) => d.items.some((i) => i.part === 'intake-manifold'))?.id,
  );
  assert.equal(diagramOf(m, 'climate-front').id, 'cabin');
});

test('the cargo floor comes down before the liner goes back over it or the hatch shuts on it', () => {
  assert.deepEqual(clashes(['mats', 'mats-cargo'], false, ['cargo-floor']), ['cargo-floor']);
  assert.deepEqual(clashes(['liftgate'], false, ['cargo-floor', 'mats-cargo']), ['cargo-floor', 'mats-cargo']);
  assert.deepEqual(clashes(['liftgate'], false, ['mats', 'mats-cargo']), [], 'mats you took out stay out');
  assert.deepEqual(clashes(['mats'], false, ['cargo-floor']), [], 'the cabin mats are nowhere near it');
});

test('the cover on each washer nozzle has the shape of its outline in the bumper, and leaves an opening behind', () => {
  swing('washers', 0);
  for (const side of [1, -1]) {
    const mine = (list) => list.filter((o) => Math.sign(boxOf(o).getCenter(new THREE.Vector3()).x) === side),
      size = (list) => boxOf(...mine(list)),
      line = size(pieces('grille', 'washer')),
      cover = size(pieces('headlight-washers', 'cover')),
      hole = size(pieces('headlight-washers', 'opening'));
    for (const k of ['x', 'y'])
      for (const end of ['min', 'max'])
        for (const b of [cover, hole]) assert.ok(Math.abs(b[end][k] - line[end][k]) < 4, `${end} ${k}`);
  }
  const at = () => boxOf(...pieces('headlight-washers', 'opening')).max.z,
    shut = at();
  swing('washers', 1);
  assert.ok(Math.abs(at() - shut) < 0.01, 'the opening stays in the bumper');
  swing('washers', 0);
});
