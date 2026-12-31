// The oil change and the alternator: found by name, honest about where the sources disagree.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { pose } from '../site/pose.js';
import { find } from '../site/search.js';

const m = JSON.parse(fs.readFileSync(new URL('../site/data/touareg-t1.json', import.meta.url)));

test('the oil change and the alternator are found by the words people use', () => {
  for (const [q, id] of [
    ['oil change', 'oil-change'],
    ['drain plug', 'oil-change'],
    ['alternator', 'alternator'],
    ['battery light', 'alternator'],
  ])
    assert.equal(find(m, q).jobs[0]?.id, id, q);
});

test('no torque value contradicts itself', () => {
  for (const t of m.torque)
    for (const v of t.values) {
      const lb = v.written?.match(/([\d.]+)\s*(?:lb ft|ft-?lbs?)/i);
      if (lb) assert.ok(Math.abs(lb[1] * 1.3558 - v.nm) < Math.max(1, v.nm * 0.03), `${t.id}: ${v.written}`);
    }
});

test('a job that no owner has confirmed says so', () => {
  for (const id of ['oil-change', 'alternator', 'hitch', 'upper-arms'])
    assert.match(m.jobs.find((j) => j.id === id).warn, /No owner has confirmed/, id);
});

test('the belt is off while the alternator comes out, and back on at the end', () => {
  const { steps } = m.jobs.find((j) => j.id === 'alternator');
  const out = steps.findIndex((x) => x.takes?.includes('alternator'));
  assert.equal(pose(steps, out).get('drive-belt')?.gone, 1);
  assert.equal(pose(steps, steps.length - 1).get('drive-belt')?.gone, 0);
});

test('the alternator comes out with the engine in the truck, and its pulley and bolts are parts of their own', () => {
  const j = m.jobs.find((x) => x.id === 'alternator');
  const off = (id) => j.steps.findIndex((x) => x.takes?.includes(id));
  assert.ok(off('air-boxes') < off('drive-belt') && off('drive-belt') < off('alternator-bolts'));
  assert.ok(off('alternator-bolts') <= off('alternator') && off('alternator') === off('alternator-pulley'));
  assert.match(j.line, /engine stays in/);
  assert.ok(
    j.steps.some((x) => /ribs/.test(x.text)),
    'match the pulley to the belt',
  );
  assert.ok(
    j.steps.some((x) => /jack mode/.test(x.text) && x.danger),
    'raise it safely',
  );
  for (const [, p] of pose(j.steps, j.steps.length - 1)) assert.deepEqual([p.gone, p.out], [0, 0]);
});
