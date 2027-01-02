// The front brake job, and the small parts that hold the pads: compared with VW's pictures of the Brembo calipers.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { pose } from '../site/pose.js';
import { find, leading } from '../site/search.js';

const m = JSON.parse(fs.readFileSync(new URL('../site/data/touareg-t1.json', import.meta.url)));
const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts } = buildDriveline(THREE);
root.updateMatrixWorld(true);
const box = (o) => new THREE.Box3().setFromObject(o);
const wing = (id, ahead = true) => {
  const w = parts.get(id).userData.wings.find(({ g }) => g.scale.x === 1 && g.position.z > 0 === ahead);
  return w && box(w.g);
};
const job = m.jobs.find((j) => j.id === 'front-brakes');
const torque = (id) => m.torque.find((t) => t.id === id);

test('the front rotor is drawn 350 by 34 mm, the size for this truck', () => {
  const r = wing('rotors');
  assert.ok(Math.abs(r.max.y - r.min.y - 350) < 2);
  // the pads press on both faces: their steel backs are 17 mm of rotor and about 15 mm of pad from its middle
  const pads = wing('pads'),
    middle = (pads.min.x + pads.max.x) / 2;
  assert.ok(Math.abs(r.min.x - (middle - 17)) < 0.5, 'half of 34 mm on the inner side');
  assert.match(m.parts.find((p) => p.id === 'rotors').about, /350 x 34 mm/);
});

test('one pin crosses the middle of each caliper, and in front a bolt holds it from the inner side', () => {
  for (const ahead of [true, false]) {
    const pin = wing('pad-pins', ahead),
      c = wing('calipers', ahead),
      pads = wing('pads', ahead);
    assert.ok(pin.min.x < pads.min.x && pin.max.x > pads.max.x, 'through both pads');
    assert.ok(Math.abs(pin.min.y + pin.max.y) < 2, 'halfway up');
    assert.ok(pin.max.z < c.max.z, 'inside the caliper');
    const spring = wing('pad-springs', ahead);
    assert.ok(spring.min.x < pads.min.x + 20 && spring.max.x > pads.max.x - 20, 'the spring reaches over both pads');
  }
  const bolt = wing('pad-pin-bolts');
  assert.ok(bolt.max.x < wing('rotors').min.x, 'on the inner side');
  assert.equal(wing('pad-pin-bolts', false), undefined, 'a clip holds the pin at the back');
});

test('a small screw holds each rotor to its hub, between two wheel bolts', () => {
  for (const ahead of [true, false]) {
    const s = wing('rotor-screws', ahead).getCenter(new THREE.Vector3()),
      z = s.z - (ahead ? 1865 : -990),
      turn = (Math.atan2(z, s.y) * 180) / Math.PI,
      off = ((turn % 72) + 72) % 72;
    assert.ok(off > 20 && off < 52, `${off} degrees from a wheel bolt`);
  }
});

test('the front brake job only takes the front apart, and puts it all back', () => {
  assert.ok(job);
  job.steps.forEach((s, i) => {
    if (s.takes || s.fits) assert.equal(s.side, 'front', s.title);
    for (const id of s.takes || []) assert.equal(pose(job.steps, i).get(id).side, 'front', id);
  });
  const end = pose(job.steps, job.steps.length - 1);
  for (const [id, p] of end) assert.deepEqual([p.gone, p.out], [0, 0], id);
  const axles = parts.get('wheels').userData.wings.map((w) => w.side);
  assert.deepEqual([...new Set(axles)].sort(), ['front', 'rear']);
});

test('the job has the safety steps, in order', () => {
  const at = (rx) => job.steps.findIndex((s) => rx.test(`${s.title} ${s.text}`));
  const order = [/chock the rear wheels/i, /reservoir/i, /remove the pads/i, /32 mm/, /lower the truck/i, /pedal/i];
  for (const rx of order) assert.ok(at(rx) >= 0, String(rx));
  const last = job.steps.findLastIndex((s) => /pedal/i.test(s.text));
  assert.ok(last > job.steps.findIndex((s) => s.fits?.includes('pads')), 'pump the pedal once the pads are in');
  for (const id of ['caliper-front', 'pad-pin-bolt', 'brake-bracket-bolt', 'rotor-screw', 'wheel-bolts'])
    assert.ok(
      job.steps.some((s) => s.torque?.includes(id)),
      id,
    );
});

test('the values come from the pages for this caliper', () => {
  const nm = (id) => torque(id).values.map((v) => v.nm);
  assert.deepEqual([...new Set(nm('caliper-front'))], [270]);
  assert.deepEqual([...new Set(nm('pad-pin-bolt'))], [30]);
  assert.deepEqual([...new Set(nm('brake-bracket-bolt'))], [9]);
  for (const id of ['rotor-screw']) assert.equal(m.sources[torque(id).values[0].source].kind, 'forum');
});

test('the rear caliper shows both VW values, and the quarter turn belongs to one of them', () => {
  const t = torque('caliper-rear');
  assert.deepEqual(
    t.values.map((v) => v.nm),
    [150, 180],
  );
  assert.deepEqual(
    leading(t, m.sources).map((v) => v.nm),
    [150],
  );
  assert.match(t.note, /180 Nm/);
  assert.match(t.note, /disagree/i);
});

test('people find the job by what they call it', () => {
  for (const q of ['front brakes', 'brake pads', 'squealing brakes', 'brake rotor'])
    assert.equal(find(m, q).jobs[0]?.id, 'front-brakes', q);
});
