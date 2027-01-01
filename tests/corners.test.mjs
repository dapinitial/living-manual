// The four corners: suspension, brakes and wheels. What shows on screen depends on the view, and a build swaps its own parts in.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { fits, swapsOf } from '../site/builds.js';
import { coversOf, hiddenCorner, liftOf } from '../site/corners.js';
import { find, numbers, standing } from '../site/search.js';

const data = new URL('../site/data/', import.meta.url);
const read = (file) => JSON.parse(fs.readFileSync(new URL(file, data)));
const m = read('touareg-t1.json');
const builds = read('builds/index.json').map((id) => read(`builds/${id}.json`));
const corner = m.parts.filter((p) => p.zone);
const views = [
  'front',
  'rear',
  'brake',
  'wheel',
  'bay',
  'bay-low',
  'bay-front',
  'bay-top',
  'under',
  'truck',
  'valve',
  'back',
  'outside',
  'cabin',
  'tank',
  'locker',
  'outside-back',
  'outside-hatch',
  'winch',
  'well',
  'manifold',
  'cargo',
];

test('the corners stay out of the driveline jobs and show on the whole truck', () => {
  const tire = { id: 'tires', zone: 'wheel' };
  const arm = { id: 'lower-arms', zone: 'inside' };
  assert.equal(hiddenCorner({ id: 'bearing' }, 'find', []), false);
  for (const p of [tire, arm]) {
    assert.equal(hiddenCorner(p, 'find', []), true);
    assert.equal(hiddenCorner(p, 'motor', []), true);
    for (const v of ['home', 'truck', 'wheel']) assert.equal(hiddenCorner(p, v, []), false, `${p.id} in ${v}`);
  }
});

test('a close look at the brakes or suspension takes the wheel off, unless the wheel was asked for', () => {
  for (const v of ['front', 'rear', 'brake']) {
    assert.equal(hiddenCorner({ id: 'tires', zone: 'wheel' }, v, []), true);
    assert.equal(hiddenCorner({ id: 'tires', zone: 'wheel' }, v, ['tires']), false);
    assert.equal(hiddenCorner({ id: 'rotors', zone: 'inside' }, v, []), false);
  }
});

test('the cargo area view shows the battery the charger is wired to, and no other engine part', () => {
  assert.equal(hiddenCorner({ id: 'battery', zone: 'engine' }, 'cargo', ['ecoflow']), false);
  assert.equal(hiddenCorner({ id: 'block', zone: 'engine' }, 'cargo', ['ecoflow']), true);
});

test('an aftermarket part knows which stock part it replaces', () => {
  const swaps = swapsOf(builds);
  assert.deepEqual(swaps.get('pads-ebc').replaces, ['pads']);
  assert.deepEqual(swaps.get('sensor-brackets-ew').replaces, ['sensor-brackets']);
  assert.equal(swaps.get('pads'), undefined);
});

test('only one of two parts that share a place is ever on the truck', () => {
  const swaps = swapsOf(builds);
  const none = { fitted: new Set(), replaced: new Set() };
  const mine = { fitted: new Set(['pads-ebc']), replaced: new Set(['pads']) };
  const on = (worn, ids) => ['pads', 'pads-ebc'].filter((id) => fits(id, ids, worn, swaps));
  assert.deepEqual(on(none, []), ['pads']);
  assert.deepEqual(on(mine, []), ['pads-ebc']);
  assert.deepEqual(on(none, ['pads-ebc']), ['pads-ebc']);
  assert.deepEqual(on(mine, ['pads']), ['pads']);
});

test('every corner part says where to look from and names a source', () => {
  assert.ok(corner.length >= 25);
  for (const p of corner) {
    assert.ok(
      ['wheel', 'inside', 'engine', 'back', 'lock', 'lock-inside', 'shell', 'cabin', 'winch', 'panels'].includes(
        p.zone,
      ),
      p.id,
    );
    assert.ok(views.includes(p.view), p.id);
    assert.ok(m.sources[p.source], p.id);
  }
});

test('the corners are found by the names people use', () => {
  const first = (q, kind) => find(m, q)[kind][0]?.id;
  assert.equal(first('leveling sensor bracket', 'parts'), 'sensor-brackets');
  assert.equal(first('yellowstuff', 'parts'), 'pads-ebc');
  assert.equal(first('scorpion', 'parts'), 'tires-at');
  assert.equal(first('center caps', 'parts'), 'center-caps');
  assert.equal(first('valve stem cover', 'parts'), 'valve-caps');
  assert.equal(first('centre cap', 'parts'), 'center-caps');
  assert.equal(first('lower control arm ball joint', 'torque'), 'lower-ball');
  assert.equal(first('lug bolts', 'torque'), 'wheel-bolts');
});

test('a torque nobody has sourced says so, and ft-lbs are converted correctly', () => {
  const by = (id) => m.torque.find((t) => t.id === id);
  assert.equal(standing({ values: [] }, m.sources), 'none');
  assert.equal(standing(by('wheel-bolts'), m.sources), 'checked');
  const written = {
    'upper-ball': 63,
    'sway-link': 81,
    'strut-lower': 78,
    'lower-ball': 78,
    'arm-frame': 133,
    'tie-rod': 67,
  };
  for (const [id, lb] of Object.entries(written)) {
    assert.equal(by(id).values[0].written, `${lb} ft-lbs`);
    assert.equal(Math.round(numbers(by(id))[0] * 0.737562), lb, id);
  }
});

test('the wheels stand where VW says, and the tires are the size on the sidewall', async () => {
  const THREE = await import('../site/vendor/three/three.module.min.js');
  const { buildDriveline } = await import('../site/driveline.js');
  const { root, parts } = buildDriveline(THREE);
  root.updateMatrixWorld(true);
  const boxes = (id) =>
    parts.get(id).children.map((w) => {
      const b = new THREE.Box3().setFromObject(w);
      return { size: b.getSize(new THREE.Vector3()), at: b.getCenter(new THREE.Vector3()) };
    });
  const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a.toFixed(1)}, not ${b}`);
  for (const [id, wide, tall] of [
    ['tires', 255, 737.7],
    ['tires-at', 265, 801.7],
  ]) {
    const w = boxes(id);
    assert.equal(w.length, 4);
    for (const b of w) {
      near(b.size.x, wide, 3, `${id} width`);
      near(b.size.y, tall, 3, `${id} height`);
    }
    const z = w.map((b) => b.at.z);
    near(Math.max(...z) - Math.min(...z), 2855, 2, 'wheelbase');
    near(
      w.reduce((n, b) => n + b.at.x, 0),
      0,
      2,
      'left and right match',
    );
  }
});

test('asking about a buried part takes off what covers it', () => {
  const by = (id) => m.parts.find((p) => p.id === id);
  const off = coversOf(m.parts, ['timing-belt']);
  for (const id of ['radiator', 'drive-belt', 'timing-covers']) assert.ok(off.has(id), id);
  assert.equal(hiddenCorner(by('timing-covers'), 'bay-front', ['timing-belt'], off), true);
  assert.equal(hiddenCorner(by('timing-belt'), 'bay-front', ['timing-belt'], off), false);
  assert.equal(coversOf(m.parts, ['radiator']).size, 0);
  const ids = new Set(m.parts.map((p) => p.id));
  for (const p of m.parts) for (const id of p.behind || []) assert.ok(ids.has(id) && id !== p.id, `${p.id}: ${id}`);
});

test('the control arm job is found, and every cross-check names its source', () => {
  for (const q of ['upper control arm', 'front end clunk', 'uca'])
    assert.equal(find(m, q).jobs[0]?.id, 'upper-arms', q);
  for (const j of m.jobs) for (const c of j.checks || []) assert.ok(c.text && m.sources[c.source], j.id);
});

test('a small part slides out only far enough to see it', () => {
  const by = (id) => m.parts.find((p) => p.id === id);
  assert.equal(liftOf(by('pads')), 1);
  assert.equal(liftOf(by('wheels')), 0);
  // a cap that slid its full take-apart distance landed beside the truck, or behind the camera
  assert.ok(liftOf(by('center-caps')) * 1180 <= 200);
  assert.ok(liftOf(by('valve-caps')) * 980 <= 60);
  assert.ok(liftOf(by('valve-caps')) > 0);
});

test('a part that covers the work comes off, except on the step that points at it', () => {
  const radiator = { id: 'radiator', zone: 'engine' };
  const handled = ['radiator', 'alternator'];
  const covers = new Set(['radiator']);
  assert.equal(hiddenCorner(radiator, 'bay-front', handled, covers, ['alternator']), true);
  assert.equal(hiddenCorner(radiator, 'bay-front', handled, covers, ['radiator']), false);
  assert.equal(hiddenCorner(radiator, 'bay-front', handled, new Set(), []), false);
});
