// What you need: the parts, fluids, time and tools for a job, before the first step.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { shopping } from '../site/needs.js';

const m = JSON.parse(fs.readFileSync(new URL('../site/data/touareg-t1.json', import.meta.url)));
const job = (id) => m.jobs.find((j) => j.id === id);
const part = (id, name) => job(id).needs.parts.find((p) => p.name === name);

test('every job says what to buy, and every line has a source', () => {
  for (const j of m.jobs) {
    assert.ok(j.needs?.parts.length, j.id);
    for (const p of j.needs.parts) {
      assert.ok(p.name && p.count, `${j.id}: ${p.name}`);
      assert.ok(m.sources[p.source], `${j.id}: ${p.name}`);
      assert.ok(!(p.number && p.open), `${j.id}: ${p.name} has a number and says it does not`);
    }
    for (const t of j.needs.time || []) assert.ok(t.text && m.sources[t.source], j.id);
    for (const f of j.needs.fluids || []) assert.ok(m.fluids.some((x) => x.id === f.id) && f.text, `${j.id}: ${f.id}`);
  }
});

test('the numbers match the ones already in the manual', () => {
  const said = JSON.stringify([m.facts, m.parts]);
  for (const j of m.jobs)
    for (const p of j.needs.parts)
      for (const n of p.number?.match(/\b(?:[A-Z]{3}\d{6}[A-Z]?|N\d{6,8}|(?=\w*\d{6})\w{9,12})\b/g) || [])
        assert.ok(said.includes(n), `${j.id}: ${n} is nowhere else in the manual`);
});

test('an oil change lists the filter, the plug, the washer and the oil', () => {
  assert.equal(part('oil-change', 'Oil filter with its seal').number, '077115562');
  assert.equal(part('oil-change', 'Drain plug').number, '028103059A');
  assert.equal(part('oil-change', 'Drain plug washer').number, 'WHT000406');
  assert.deepEqual(
    job('oil-change').needs.fluids.map((f) => f.id),
    ['engine-oil'],
  );
});

test('the shopping list is plain text, and says what is optional or has no number yet', () => {
  const list = shopping(m, job('oil-change'));
  assert.match(list, /^Oil and filter change, 2006 VW Touareg V8\n/);
  assert.match(list, /\n1 x Oil filter with its seal, 077115562\n/);
  assert.match(list, /\nEngine oil: 8 quarts/);
  assert.match(list, /\nTools\n/);
  const made = {
    name: 'A job',
    tools: [],
    needs: {
      parts: [
        { name: 'Seal', count: '2', open: true },
        { name: 'Motor', count: '1', maybe: 'Only if it is worn' },
      ],
    },
  };
  assert.equal(
    shopping(m, made),
    'A job, 2006 VW Touareg V8\n\nParts\n2 x Seal (part number not found yet)\n1 x Motor (Only if it is worn)',
  );
  for (const j of m.jobs) assert.doesNotMatch(shopping(m, j), /undefined|null|NaN/, j.id);
});
