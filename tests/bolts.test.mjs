// The bolts that hold the front suspension: each set is a part of its own, sits where it belongs, and leads to its torque value.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { AXLE } from '../site/corners.js';
import { find, numbers } from '../site/search.js';

const m = JSON.parse(fs.readFileSync(new URL('../site/data/touareg-t1.json', import.meta.url)));
const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts } = buildDriveline(THREE);
root.updateMatrixWorld(true);
const partOf = (id) => m.parts.find((p) => p.id === id);
const side = (id) => new THREE.Box3().setFromObject(parts.get(id).userData.wings[0].g);
const SETS = {
  'upper-ball-nuts': ['upper-ball', 'upper-arms', 2],
  'lower-ball-nuts': ['lower-ball', 'lower-arms', 2],
  'arm-frame-bolts': ['arm-frame', 'lower-arms', 4],
  'arm-mount-bolts': ['arm-body', 'upper-arms', 4],
  'strut-bolts-lower': ['strut-lower', 'struts', 2],
  'strut-bolts-upper': ['strut-upper', 'struts', 6],
  'strut-mount-bolts': [undefined, 'struts', 8],
  'sway-link-bolts': ['sway-link', 'sway-links', 4],
  'tie-rod-nuts': ['tie-rod', 'tie-rods', 2],
};

test('each set of bolts touches the part it holds, and names its torque value', () => {
  const items = m.diagrams.find((d) => d.id === 'front-suspension').items;
  for (const [id, [torque, holds, count]] of Object.entries(SETS)) {
    assert.ok(side(id).intersectsBox(side(holds).expandByScalar(12)), `${id} at the ${holds}`);
    assert.equal(partOf(id).torque, torque, id);
    assert.equal(items.find((i) => i.part === id)?.count, count, id);
    if (!torque) assert.match(partOf(id).about, /no torque value/, id);
  }
  for (const p of m.parts)
    if (p.torque)
      assert.ok(
        m.torque.some((t) => t.id === p.torque),
        p.id,
      );
});

test('two of the three upper strut bolts are toward the firewall, as Eurowise says', () => {
  const heads = parts.get('strut-bolts-upper').userData.heads;
  assert.equal(heads.length, 3);
  const z = heads.map((h) => h.getWorldPosition(new THREE.Vector3()).z);
  assert.equal(z.filter((v) => v < AXLE.front).length, 2);
});

test('in the diagram each bolt comes off before the part it holds', () => {
  const at = (id) => m.diagrams.find((d) => d.id === 'front-suspension').items.findIndex((i) => i.part === id);
  for (const [id, [, holds]] of Object.entries(SETS)) assert.ok(at(id) < at(holds), id);
});

test('the control arm job takes the bolts off and puts them back', () => {
  const { steps } = m.jobs.find((j) => j.id === 'upper-arms');
  for (const id of [
    'upper-ball-nuts',
    'strut-bolts-lower',
    'strut-bolts-upper',
    'sway-link-bolts',
    'arm-mount-bolts',
  ]) {
    const off = steps.findIndex((s) => s.takes?.includes(id)),
      on = steps.findIndex((s) => s.fits?.includes(id));
    assert.ok(off >= 0 && on > off, id);
  }
  assert.equal(find(m, 'tie rod nut').parts[0].id, 'tie-rod-nuts');
});

test('the front and rear axle shafts are separate parts, each in its own diagram', () => {
  const inDiagram = (d, id) => m.diagrams.find((x) => x.id === d).items.some((i) => i.part === id);
  assert.ok(side('axle-shafts').min.z > 0 && side('rear-axle-shafts').max.z < 0);
  assert.ok(inDiagram('front-suspension', 'axle-shafts') && inDiagram('rear-suspension', 'rear-axle-shafts'));
});

test('the oil change, hitch and winch bolts are parts, with their counts and torque values', () => {
  const sets = {
    'oil-drain-plug': ['engine-bottom', 'oil-drain', 'oil-pan', undefined],
    'oil-filter-cap': ['engine-bottom', 'oil-cap', 'oil-filter', undefined],
    'oil-filter-plug': ['engine-bottom', 'oil-cap-drain', 'oil-filter-cap', undefined],
    'hitch-bolts': ['body', 'hitch-m12', 'hitch', 8],
    'winch-bolts': ['winch', 'winch-feet', 'winch', 4],
    'winch-fairlead-bolts': ['winch', 'winch-fairlead', 'winch-fairlead', 2],
  };
  const whole = (id) => new THREE.Box3().setFromObject(parts.get(id));
  for (const [id, [diagram, torque, holds, count]] of Object.entries(sets)) {
    const items = m.diagrams.find((d) => d.id === diagram).items;
    const at = (x) => items.findIndex((i) => i.part === x);
    assert.ok(at(id) >= 0 && at(id) < at(holds), id);
    assert.equal(items[at(id)].count, count, id);
    assert.equal(partOf(id).torque, torque, id);
    assert.ok(whole(id).intersectsBox(whole(holds).expandByScalar(12)), `${id} at the ${holds}`);
  }
});

test('the oil change takes the plugs, cap and filter out and puts them back', () => {
  const { steps } = m.jobs.find((j) => j.id === 'oil-change');
  for (const id of ['oil-drain-plug', 'oil-filter-plug', 'oil-filter-cap', 'oil-filter-element']) {
    const off = steps.findIndex((s) => s.takes?.includes(id)),
      on = steps.findIndex((s) => s.fits?.includes(id));
    assert.ok(off >= 0 && on >= off, id);
  }
  assert.equal(find(m, 'oil drain plug').parts[0].id, 'oil-drain-plug');
  assert.ok(m.torque.find((t) => t.id === 'winch-feet').range, 'one source gives a low and a high value');
});

test('two sources that round to the same value print it once, in either unit', () => {
  const drain = m.torque.find((t) => t.id === 'oil-drain');
  assert.equal(drain.values.length, 3);
  for (const unit of ['nm', 'lb']) assert.equal(numbers(drain, unit).length, 1, unit);
  assert.equal(
    numbers(
      m.torque.find((t) => t.id === 'winch-feet'),
      'nm',
    ).length,
    2,
  );
});
