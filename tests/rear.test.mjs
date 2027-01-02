// The back of the truck: the locking differential, the subframe, the fuel tank, the muffler, the hitch and the two air tanks.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { CARGO, wallAt } from '../site/cargo.js';
import { AXLE, hiddenCorner, RIDE, rideRow } from '../site/corners.js';
import { AIR_TANKS } from '../site/rear.js';
import { find } from '../site/search.js';

const m = JSON.parse(fs.readFileSync(new URL('../site/data/touareg-t1.json', import.meta.url)));
const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts } = buildDriveline(THREE);
root.updateMatrixWorld(true);
const box = (id) => new THREE.Box3().setFromObject(parts.get(id));
const by = (id) => m.parts.find((p) => p.id === id);

test('the air tanks hold what VW says, on the side VW shows', () => {
  const liters = (t) => (Math.PI * t.r ** 2 * t.long) / 1e6;
  assert.ok(Math.abs(liters(AIR_TANKS.rear) - 4.8) < 0.05);
  assert.ok(Math.abs(liters(AIR_TANKS.front) - 5.2) < 0.05);
  assert.ok(box('air-tanks').min.x > 0); // the driver's side is +x
});

test('the back of the truck does not run through itself', () => {
  assert.ok(box('fuel-tank').min.y > box('exhaust').min.y + 40);
  assert.ok(box('fuel-tank').min.z > box('subframe-rear').min.z);
  assert.ok(Math.abs(box('muffler').max.z - box('exhaust').min.z) < 40, 'the muffler joins the exhaust pipes');
  assert.ok(box('hitch').min.z < box('muffler').min.z);
  assert.ok(box('lock-motor').min.x > 0 && box('lock-motor').max.x < 345, 'the lock motor clears the subframe rail');
});

test('the lock opens to show what is inside only when you ask', () => {
  assert.equal(hiddenCorner(by('lock-clutch'), 'home', []), true);
  assert.equal(hiddenCorner(by('lock-clutch'), 'locker', ['lock-clutch']), false);
  assert.equal(hiddenCorner(by('hitch'), 'back', []), false);
  assert.equal(hiddenCorner(by('fuel-tank'), 'locker', ['lock-motor']), true);
});

test('the back of the truck is found by the names people use', () => {
  const first = (q, kind) => find(m, q)[kind][0]?.id;
  for (const [q, id] of [
    ['rear locker', 'lock-motor'],
    ['gas tank', 'fuel-tank'],
    ['tow hitch', 'hitch'],
    ['muffler', 'muffler'],
    ['7 pin', 'trailer-plug'],
    ['air tank', 'air-tanks'],
    ['fuel pump', 'fuel-pumps'],
  ])
    assert.equal(first(q, 'parts'), id, q);
  assert.equal(first('rear bumper', 'jobs'), 'hitch');
  assert.ok(find(m, 'rear differential oil').fluids.length); // fluids have their own list now
  assert.ok(find(m, 'jack mode').facts.some((f) => f.source === 'ssp302'));
});

test('the brake rotors are the size VW gives for the V8', () => {
  const size = (axle) => {
    const wing = parts.get('rotors').userData.wings.find((w) => w.g.position.z === AXLE[axle] && w.g.scale.x === 1);
    return Math.round(new THREE.Box3().setFromObject(wing.g).getSize(new THREE.Vector3()).y);
  };
  assert.equal(size('front'), 350);
  assert.equal(size('rear'), 330);
});

test('the rear air tank lies beside the spare tire, in the well under the cargo floor', () => {
  const well = box('spare-well');
  const tank = box('air-tanks');
  assert.ok(well.containsBox(tank), 'inside the well');
  assert.ok(tank.min.x > 330, "beside the spare tire, on the driver's side");
  assert.ok(well.min.y > box('muffler').max.y, 'the well clears the muffler');
  assert.equal(find(m, 'spare tire well').parts[0].id, 'spare-well');
});

test('the spare tire lies in the middle of the well, with the tools on the passenger side', () => {
  const well = box('spare-well'),
    spare = box('spare-tire'),
    tools = box('spare-tools');
  assert.ok(well.containsBox(spare) && well.containsBox(tools));
  assert.ok(tools.max.x < spare.min.x && spare.max.x < box('air-tanks').min.x);
  const size = spare.getSize(new THREE.Vector3());
  assert.ok(size.x > 580 && size.x < 700, 'about as wide as the photos show beside the well');
});

// Points on one part, driver's side only, in the model's own millimeters.
const points = (id) => {
  const out = [];
  parts.get(id).traverse((o) => {
    if (!o.isMesh) return;
    const at = o.geometry.attributes.position;
    for (let i = 0; i < at.count; i++) {
      const p = new THREE.Vector3().fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld);
      if (p.x > 0) out.push(p);
    }
  });
  return out;
};

test('each side has two rear upper arms, one ahead of the strut and one behind it, as the parts catalog draws them', () => {
  const strut = parts.get('rear-struts').userData;
  const axis = new THREE.Line3(...strut.line);
  const near = new THREE.Vector3();
  const sides = { ahead: 0, behind: 0 };
  for (const p of points('rear-upper-arms')) {
    axis.closestPointToPoint(p, true, near);
    assert.ok(p.distanceTo(near) > 60, `an arm runs through the strut at ${p.toArray().map(Math.round)}`);
    if (p.x < near.x + 40 && p.x > near.x - 40) sides[p.z > near.z ? 'ahead' : 'behind']++;
  }
  assert.ok(sides.ahead > 20 && sides.behind > 20, JSON.stringify(sides));
});

test('the rear upper arms reach from the knuckle to the subframe', () => {
  const arms = points('rear-upper-arms');
  const closest = (id, keep) => {
    const others = points(id).filter(keep);
    return (list) => Math.min(...list.map((p) => Math.min(...others.map((q) => p.distanceTo(q)))));
  };
  const middle = parts.get('rear-struts').userData.line[0].z;
  const high = (p) => p.y > 120;
  for (const [name, list] of [
    ['front arm', arms.filter((p) => p.z > middle)],
    ['rear arm', arms.filter((p) => p.z < middle)],
  ]) {
    assert.ok(closest('subframe-rear', high)(list.filter((p) => p.x < 500)) < 12, `${name} at the subframe`);
    assert.ok(closest('rear-knuckles', high)(list.filter((p) => p.x > 650)) < 12, `${name} at the knuckle`);
  }
});

test('four bolts hold the top of each rear strut, two at each end of its mount, as Arnott shows', () => {
  const { bolts, line } = parts.get('rear-struts').userData;
  assert.equal(bolts.length, 4);
  const z = bolts.map((b) => b.getWorldPosition(new THREE.Vector3()).z);
  assert.equal(z.filter((v) => v > line[0].z + 70).length, 2);
  assert.equal(z.filter((v) => v < line[0].z - 70).length, 2);
});

test('the bottom of each rear strut bolts to an ear on the knuckle, clear of the lower arm and the axle shaft', () => {
  const [foot] = parts.get('rear-struts').userData.line;
  const gap = (id, list) => {
    const others = points(id);
    return Math.min(...list.map((p) => Math.min(...others.map((q) => p.distanceTo(q)))));
  };
  const low = points('rear-struts').filter((p) => p.y < 120);
  assert.ok(gap('rear-knuckles', low) < 6, 'the knuckle holds the strut');
  assert.ok(
    points('rear-knuckles').some((p) => p.distanceTo(foot) < 60),
    'the ear reaches the bolt',
  );
  const under = points('rear-lower-arms').filter((p) => Math.abs(p.x - foot.x) < 60 && Math.abs(p.z - foot.z) < 60);
  assert.ok(
    Math.min(...low.map((p) => p.y)) > Math.max(...under.map((p) => p.y)),
    'the strut stands above the lower arm',
  );
  assert.ok(gap('rear-axle-shafts', low) > 3, 'the shaft passes beside the strut');
  const row = rideRow(RIDE['rear-struts'], 85);
  assert.ok(Math.abs(row[1] * foot.y + row[2] + 85) < 0.01, 'the bottom stays with the wheel when the body rises');
});

test('the rear struts stand between the cargo wall and the tire, so nothing comes through into the cargo area', () => {
  const tire = Math.min(
    ...points('tires-at')
      .filter((p) => p.x > 0 && p.z < 0)
      .map((p) => p.x),
  );
  for (const p of points('rear-struts')) {
    if (p.x > 0 && p.y > CARGO.floor) assert.ok(p.x > wallAt(p.y, p.z)[0], `x ${p.x.toFixed()} at y ${p.y.toFixed()}`);
    if (p.x > 0 && p.y > 0 && p.y < 395) assert.ok(p.x < tire, `x ${p.x.toFixed()} is in the tire`);
  }
});

test('the liner hides the top of the rear strut from the wheel opening', () => {
  for (const z of [-1180, -1060, -940]) {
    const [first] = new THREE.Raycaster(
      new THREE.Vector3(1400, 470, z + 0.5),
      new THREE.Vector3(-1, 0, 0),
    ).intersectObjects(
      ['rear-struts', 'body-shell'].map((id) => parts.get(id)),
      true,
    );
    assert.equal(first.object.userData.part, 'body-shell', `at z ${z}`);
  }
  const top = Math.max(
    ...points('rear-struts')
      .filter((p) => p.y > 395)
      .map((p) => p.x),
  );
  assert.ok(top < 695, `the top reaches ${top.toFixed()}`);
});

test('from front to back: toe link, axle shaft, strut, sway bar', () => {
  const z = (id) => box(id).getCenter(new THREE.Vector3()).z;
  const [foot] = parts.get('rear-struts').userData.line;
  assert.ok(z('rear-links') > AXLE.rear + 30, 'the toe link is ahead of the shaft');
  assert.ok(foot.z < AXLE.rear - 30, 'the strut is behind it');
  assert.ok(box('rear-sway-bar').min.z < AXLE.rear - 200, 'the bar crosses at the back');
});

test('each rear sway bar link joins the bar to the bolt at the bottom of the strut', () => {
  const near = (a, b) => {
    const others = points(b);
    return Math.min(...points(a).map((p) => Math.min(...others.map((q) => p.distanceTo(q)))));
  };
  assert.ok(near('rear-sway-links', 'rear-sway-bar') < 8, 'the bar');
  assert.ok(near('rear-sway-links', 'rear-struts') < 8, 'the strut');
  for (const id of ['rear-upper-arms', 'rear-axle-shafts', 'rear-struts', 'subframe-rear'])
    assert.ok(near('rear-sway-bar', id) > 3, `the bar runs through ${id}`);
  assert.ok(near('rear-sway-links', 'rear-axle-shafts') > 3, 'the link runs through the shaft');
  assert.match(m.parts.find((p) => p.id === 'rear-sway-links').about, /not confirmed/);
  assert.equal(find(m, 'rear sway bar').parts[0].id, 'rear-sway-bar');
});

test('the manual says where the rear upper arms go, and what is still open about the strut', () => {
  const about = (id) => m.parts.find((p) => p.id === id).about;
  assert.match(about('rear-upper-arms'), /Two on each side.*subframe/);
  assert.doesNotMatch(about('rear-lower-arms'), /Carry the rear air struts/);
  assert.match(about('rear-struts'), /[Ff]our bolts/);
  assert.match(about('rear-struts'), /bottom.*knuckle/);
  assert.match(about('rear-struts'), /behind the axle shaft/);
  assert.ok(m.corrections.some((c) => c.hash === 'diagram/rear-suspension'));
});
