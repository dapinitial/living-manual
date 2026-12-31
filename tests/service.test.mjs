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
