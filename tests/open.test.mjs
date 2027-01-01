// What opens, how high the truck stands, the winch behind the bumper, and the parts diagram.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { diagramParts, levelFacts, tireLift } from '../site/builds.js';
import { place } from '../site/callouts.js';
import { hiddenCorner, RIDE, rideRow, swingTo } from '../site/corners.js';
import { find } from '../site/search.js';

const read = (file) => JSON.parse(fs.readFileSync(new URL(`../site/data/${file}`, import.meta.url)));
const m = read('touareg-t1.json');
const build = read('builds/dapinitial-2006-v8.json');
const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts, hinges } = buildDriveline(THREE);
root.updateMatrixWorld(true);
const box = (o) => new THREE.Box3().setFromObject(o);
const middle = (id) => box(parts.get(id)).getCenter(new THREE.Vector3());
const partOf = (id) => m.parts.find((p) => p.id === id);
const swing = (name, amount) => {
  const h = hinges.get(name);
  for (const g of h.groups) swingTo(g, h, amount);
  root.updateMatrixWorld(true);
};
const boxOf = (name) => hinges.get(name).groups.reduce((b, g) => b.union(box(g)), new THREE.Box3());

test('the hood, four doors, the liftgate, its glass and the cargo floor each open on their own hinge, and close again', () => {
  const names = [
    'bar-front',
    'bar-rear',
    'cargo-floor',
    'door-front-left',
    'door-front-right',
    'door-rear-left',
    'door-rear-right',
    'emblem',
    'glass',
    'hood',
    'liftgate',
    'roof-box',
  ];
  assert.deepEqual([...hinges.keys()].sort(), names);
  for (const name of names) {
    const shut = boxOf(name);
    swing(name, 1);
    const open = boxOf(name);
    if (name.startsWith('door')) {
      const out = name.endsWith('left') ? open.max.x - shut.max.x : shut.min.x - open.min.x;
      assert.ok(out > 450, `${name} swings out ${out.toFixed(0)} mm`);
    } else if (name === 'emblem') assert.ok(open.min.z - shut.max.z > 50, 'the emblem comes off the front');
    else if (name.startsWith('bar')) assert.ok(open.min.z - shut.min.z > 300, `${name} slides forward`);
    else if (name === 'roof-box') assert.ok(shut.min.y - open.min.y > 300, 'the box comes down onto the bars');
    else assert.ok(open.max.y - shut.max.y > 100, `${name} lifts`);
    swing(name, 0);
    assert.ok(boxOf(name).min.distanceTo(shut.min) < 0.01, `${name} closes`);
  }
});

test('the magnetic emblem is on the truck with the winch, and the stock emblem does not come off', () => {
  const winch = build.changes.find((c) => c.id === 'winch');
  assert.ok(winch.parts.includes('emblem-magnetic') && winch.replaces.includes('grille-emblem'));
  assert.deepEqual(partOf('emblem-magnetic').opens, ['emblem']);
  assert.ok(!partOf('grille-emblem').opens);
  assert.ok(middle('grille-emblem').distanceTo(middle('emblem-magnetic')) < 30, 'both sit in the middle of the grille');
});

test('the roof box goes on over bars that slide apart, and is out of sight until then', () => {
  const gear = build.changes.find((c) => c.id === 'roof-box');
  assert.equal(gear.kind, 'gear');
  assert.deepEqual(partOf('roof-box').opens, ['roof-box', 'bar-front', 'bar-rear']);
  assert.ok(
    hinges.get('roof-box').groups.every((g) => !g.visible),
    'hidden at first',
  );
  const ids = ['roof-box', 'bar-front', 'bar-rear'];
  for (const id of ids) swing(id, 1);
  assert.ok(
    hinges.get('roof-box').groups.every((g) => g.visible),
    'shown once it is on',
  );
  const size = box(parts.get('roof-box').getObjectByName('box')).getSize(new THREE.Vector3());
  for (const [got, want] of [
    [size.z, 2337],
    [size.x, 914],
    [size.y, 406],
  ])
    assert.ok(Math.abs(got - want) < 12, `${got.toFixed(0)} is not ${want}`);
  const middleOf = (id) => boxOf(id).getCenter(new THREE.Vector3()).z;
  const apart = middleOf('bar-front') - middleOf('bar-rear');
  assert.ok(apart > 610 && apart < 1067, `24 to 42 inches between the bars, not ${apart.toFixed(0)} mm`);
  const low = box(parts.get('roof-box').getObjectByName('box')).min.y,
    bars = boxOf('bar-front').max.y;
  assert.ok(low >= bars - 2 && low - bars < 25, `it rests on the bars: ${low.toFixed(0)} over ${bars.toFixed(0)}`);
  swing('liftgate', 1);
  assert.ok(!boxOf('liftgate').intersectsBox(box(parts.get('roof-box'))), 'the liftgate opens under it');
  swing('liftgate', 0);
  for (const id of ids) swing(id, 0);
});

test('an open panel leaves a hole behind it, not another skin', () => {
  const ray = new THREE.Raycaster();
  const skins = (from, way, id) => {
    ray.set(new THREE.Vector3(...from), new THREE.Vector3(...way));
    return ray.intersectObject(parts.get(id), true).filter((x) => x.distance < 170).length;
  };
  for (const side of [1, -1])
    for (const z of [800, -300]) {
      assert.equal(skins([side * 1040, 400, z], [-side, 0, 0], 'body-shell'), 0, `door hole at ${side}, ${z}`);
      assert.ok(skins([side * 1040, 400, z], [-side, 0, 0], 'doors') > 0, 'the door fills it');
    }
  assert.equal(skins([100, 860, 2000], [0, -1, 0], 'body-shell'), 0, 'hood hole');
  assert.ok(skins([100, 860, 2000], [0, -1, 0], 'hood') > 0, 'the hood fills it');
  assert.equal(skins([200, 540, -2060], [0, 0, 1], 'body-shell'), 0, 'liftgate hole');
  assert.ok(skins([200, 540, -2060], [0, 0, 1], 'liftgate') > 0, 'the liftgate fills it');
});

test('the hatch glass rides on the liftgate and also opens alone', () => {
  const low = box(parts.get('liftgate-glass')).min.y;
  swing('liftgate', 1);
  assert.ok(box(parts.get('liftgate-glass')).min.y > low + 100);
  swing('liftgate', 0);
  const gate = box(parts.get('liftgate')).min.clone();
  swing('glass', 1);
  assert.ok(box(parts.get('liftgate')).min.distanceTo(gate) < 0.01, 'the liftgate stays shut');
  swing('glass', 0);
});

test('the cargo floor covers the spare tire well, and lifts at the back to uncover it', () => {
  const down = new THREE.Raycaster(new THREE.Vector3(150, 700, -1540), new THREE.Vector3(0, -1, 0));
  const first = () =>
    down.intersectObjects(
      ['cargo-floor', 'body-shell', 'spare-tire', 'spare-well'].map((id) => parts.get(id)),
      true,
    )[0].object.userData.part;
  assert.equal(first(), 'cargo-floor');
  swing('cargo-floor', 1);
  assert.equal(first(), 'spare-tire');
  assert.ok(boxOf('cargo-floor').max.y < 1150, 'it stays under the roof');
  swing('cargo-floor', 0);
  assert.deepEqual(partOf('cargo-floor').opens, ['liftgate', 'cargo-floor']);
});

test('five ride heights, as VW prints them', () => {
  assert.deepEqual(
    m.levels.map((l) => l.mm),
    [160, 190, 215, 240, 300],
  );
  assert.deepEqual(
    m.levels.filter((l) => l.usual).map((l) => l.mm),
    [215],
  );
  for (const l of m.levels) assert.ok(l.name && l.speed && m.sources[l.source], l.id);
  const all = { ...m, facts: [...m.facts, ...levelFacts(m.levels)] };
  assert.equal(find(all, 'off-road level').facts[0].value, '240 mm (9.4 in)');
  assert.ok(find(all, 'ride height').facts.length >= 5);
});

test('taller tires raise the whole truck by the extra radius', () => {
  const radius = (id) => {
    const b = box(parts.get(id));
    return (b.max.y - b.min.y) / 2;
  };
  const extra = radius('tires-at') - radius('tires');
  assert.ok(Math.abs(tireLift(m.parts, new Set(['tires-at'])) - extra) < 1.5, `${extra} mm in the drawing`);
  assert.equal(tireLift(m.parts, new Set()), 0);
});

test('when the truck rises, the wheels stay down and each arm still meets both of its ends', () => {
  const drop = 85;
  const moved = (id, x, y) => {
    const [kx, ky, c] = rideRow(RIDE[id], drop);
    return kx * x + ky * y + c;
  };
  const near = (a, b, what) => assert.ok(Math.abs(a - b) < 0.01, `${what}: ${a}`);
  near(moved('tires', 822, 0), -drop, 'tires');
  for (const [arm, inner, outer] of [
    ['lower-arms', 372, 748],
    ['upper-arms', 455, 650],
    ['rear-lower-arms', 372, 752],
    ['rear-upper-arms', 440, 712],
  ]) {
    near(moved(arm, inner, 0), 0, `${arm} at the frame`);
    near(moved(arm, outer, 0), -drop, `${arm} at the wheel`);
  }
  near(moved('struts', 528, 520), 0, 'the top of the strut');
  assert.ok(moved('struts', 612, -166) < -40, 'the bottom goes down with the arm');
  for (const id of Object.keys(RIDE)) assert.ok(parts.get(id).userData.wings, id);
});

test('the winch is the size its maker prints, and sits between the bumper and the radiator', () => {
  const body = box(parts.get('winch').userData.body),
    size = body.getSize(new THREE.Vector3());
  for (const [axis, mm] of [
    ['x', 590],
    ['z', 169.5],
    ['y', 253],
  ])
    assert.ok(Math.abs(size[axis] - mm) < 4, `${axis}: ${size[axis].toFixed(0)}, not ${mm}`);
  assert.ok(body.min.z > box(parts.get('radiator')).max.z, 'in front of the radiator');
  assert.ok(body.max.z < 2740, 'behind the bumper');
  assert.deepEqual(build.changes.find((c) => c.id === 'winch').parts, [
    'winch',
    'winch-mount',
    'winch-bolts',
    'winch-fairlead-bolts',
    'emblem-magnetic',
  ]);
  assert.equal(hiddenCorner(partOf('winch'), 'bay', []), true);
  assert.equal(hiddenCorner(partOf('winch'), 'outside', []), false);
});

test('the throttle is at the back of the manifold, and the vacuum units are at the front', () => {
  const intake = box(parts.get('intake-manifold'));
  assert.ok(middle('throttle').z < intake.min.z + 10);
  for (const id of ['vacuum-pods', 'flap-levers', 'vacuum-solenoids', 'check-valve'])
    assert.ok(middle(id).z > intake.max.z - 25, id);
  assert.ok(box(parts.get('vacuum-pods')).max.z < box(parts.get('fans')).min.z, 'the pods clear the fans');
});

test('the parts diagram numbers every piece once, and each piece has a place to go', () => {
  const d = m.diagrams.find((x) => x.id === 'intake-manifold');
  assert.ok(d.items.length >= 14);
  assert.equal(d.items.find((i) => i.part === 'vacuum-elbows').count, 4);
  assert.equal(parts.get('vacuum-elbows').userData.pieces, 4);
  assert.equal(new Set(d.items.map((i) => i.part)).size, d.items.length);
  for (const i of d.items) {
    assert.ok(partOf(i.part) && parts.has(i.part), i.part);
    assert.equal(i.away.length, 3, i.part);
  }
});

test("on the owner's truck the diagram shows the owner's parts", () => {
  const change = build.changes.find((c) => c.id === 'intake-manifold');
  const ids = (fitted, replaced) =>
    diagramParts(m.diagrams[0], { fitted: new Set(fitted), replaced: new Set(replaced) }).map((i) => i.part);
  const stock = ids([], []),
    mine = ids(change.parts, change.replaces);
  assert.equal(stock.length, mine.length);
  assert.ok(stock.includes('flap-flanges') && stock.includes('pod-arms') && !stock.includes('flap-flanges-cnc'));
  assert.ok(mine.includes('flap-flanges-cnc') && mine.includes('pod-arms-alu') && !mine.includes('flap-flanges'));
  assert.match(change.finish['intake-manifold'], /^#[0-9a-f]{6}$/);
});

test('callout numbers never cover each other and stay on the screen', () => {
  const at = Array.from({ length: 16 }, (_, i) => ({ x: 200 + (i % 4) * 9, y: 200 + i * 3 }));
  const spots = place(at, { left: 0, top: 0, right: 390, bottom: 400 }, 28);
  for (const [i, a] of spots.entries()) {
    assert.ok(a.x >= 14 && a.x <= 376 && a.y >= 14 && a.y <= 386, `${i} is on the screen`);
    for (const b of spots.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= 27, `${i} is clear`);
  }
});

test('people find these by the words they use', () => {
  for (const [q, id] of [
    ['hood', 'hood'],
    ['rear hatch', 'liftgate'],
    ['hatch glass', 'liftgate-glass'],
    ['doors', 'doors'],
    ['winch', 'winch'],
    ['vacuum pod', 'vacuum-pods'],
    ['vacuum elbow', 'vacuum-elbows'],
    ['intake manifold', 'intake-manifold'],
  ])
    assert.equal(find(m, q).parts[0]?.id, id, q);
});

test('every painted panel faces the way its shading does, so the paint is lit from outside', () => {
  const [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3()),
    n = new THREE.Vector3();
  for (const id of ['body-shell', 'hood', 'doors', 'liftgate']) {
    let wrong = 0;
    parts.get(id).traverse((o) => {
      if (!o.isMesh || o.geometry.index || !o.geometry.attributes.normal || !o.material.userData.paint) return;
      const { position, normal } = o.geometry.attributes;
      for (let i = 0; i < position.count; i += 3) {
        [a, b, c].forEach((v, j) => {
          v.fromBufferAttribute(position, i + j);
        });
        const face = b.clone().sub(a).cross(c.clone().sub(a));
        n.fromBufferAttribute(normal, i);
        if (face.length() > 1 && face.normalize().dot(n) < 0) wrong++;
      }
    });
    assert.equal(wrong, 0, id);
  }
});

test('the winch view shows the mount too, and heating wires stay inside the seats', () => {
  assert.equal(hiddenCorner(partOf('winch-mount'), 'winch', ['winch']), false);
  assert.equal(hiddenCorner(partOf('winch-mount'), 'outside', []), false);
  for (const id of ['seat-heaters', 'seat-heaters-rear']) assert.equal(partOf(id).buried, true, id);
});
