// The fluids card: how much, which kind, and who says so. Fluids live in one list, so a value is never written twice.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { merged } from '../site/needs.js';
import { find, leading, standing } from '../site/search.js';

const m = JSON.parse(fs.readFileSync(new URL('../site/data/touareg-t1.json', import.meta.url)));
const fluid = (id) => m.fluids.find((f) => f.id === id);
const torque = (id) => m.torque.find((t) => t.id === id);

test('the card covers every fluid in the truck', () => {
  assert.deepEqual(
    m.fluids.map((f) => f.id),
    [
      'engine-oil',
      'coolant',
      'transmission',
      'transfer-case',
      'front-diff',
      'rear-diff-locker',
      'rear-diff',
      'brake-fluid',
      'power-steering',
      'refrigerant',
      'compressor-oil',
      'washer',
      'fuel',
    ],
  );
});

test('every amount and every kind names its source, and a missing one is said out loud', () => {
  for (const f of m.fluids) {
    for (const x of [...f.amounts, ...f.use]) {
      assert.ok(x.text, f.id);
      assert.ok(m.sources[x.source], `${f.id}: ${x.source}`);
    }
    if (!f.amounts.length || !f.use.length) assert.ok(f.missing, `${f.id} has a gap and does not say so`);
    for (const id of f.torque || []) assert.ok(torque(id), `${f.id}: ${id}`);
  }
});

test('the amounts match the two VW pages', () => {
  const from = (id, source) =>
    fluid(id)
      .amounts.filter((a) => a.source === source)
      .map((a) => a.text)
      .join();
  for (const [id, liters] of Object.entries({
    'engine-oil': /^7\.5 liters \(7\.9 quarts\)/,
    coolant: /^9 liters \(9\.5 quarts\)/,
    transmission: /^9 liters \(9\.5 quarts\)/,
    'transfer-case': /^0\.85 liters \(0\.9 quarts\)/,
    'front-diff': /^1 liter \(1\.1 quarts\)/,
    'rear-diff-locker': /^1\.6 liters \(1\.7 quarts\)/,
    'rear-diff': /^1\.25 liters \(1\.3 quarts\)/,
    washer: /^6 liters \(6\.3 quarts\)/,
  }))
    assert.match(from(id, 'fluidchart'), liters, id);
  assert.match(from('engine-oil', 'vwbook'), /^7\.6 liters \(8 quarts\)/, 'the book disagrees, and the card shows it');
  assert.equal(m.sources.fluidchart.kind, 'factory');
});

test('amounts that two sources share are shown once, with both sources', () => {
  assert.deepEqual(
    merged([
      { text: '9 liters', source: 'a' },
      { text: '9 liters', source: 'b' },
      { text: '8 liters', source: 'c' },
    ]),
    [
      { text: '9 liters', sources: ['a', 'b'] },
      { text: '8 liters', sources: ['c'] },
    ],
  );
});

test('the plugs on the card use the torque list', () => {
  for (const [id, nm] of Object.entries({ 'atf-drain': 28, 'transfer-plug': 20, 'coolant-drain': 10 })) {
    assert.equal(leading(torque(id), m.sources)[0].nm, nm, id);
    assert.equal(standing(torque(id), m.sources), 'checked', id);
  }
  assert.equal(standing(torque('diff-plugs'), m.sources), 'unchecked', 'one shop, so it says it is not checked');
});

test('search finds fluids in the words people use', () => {
  const first = (q) => find(m, q).fluids[0]?.id;
  for (const [q, id] of Object.entries({
    'oil capacity': 'engine-oil',
    'how much coolant': 'coolant',
    antifreeze: 'coolant',
    'transmission fluid': 'transmission',
    atf: 'transmission',
    'transfer case fluid': 'transfer-case',
    'brake fluid': 'brake-fluid',
    'power steering fluid': 'power-steering',
    freon: 'refrigerant',
    'washer fluid': 'washer',
  }))
    assert.equal(first(q), id, q);
  assert.equal(find(m, 'rear diff oil').fluids.length, 2);
  assert.ok(find(m, 'fluids').fluids.length === m.fluids.length, 'the word on its own lists them all');
});

test('no fluid amount is also kept as a fact', () => {
  for (const f of m.facts) assert.doesNotMatch(f.name, /^How much (oil|fluid|coolant)|^Engine oil amount/, f.name);
});

test('each fluid reads like a recipe: a plug to tighten comes with the tools to reach it', () => {
  for (const f of m.fluids) {
    for (const x of [...(f.tools || []), ...(f.parts || [])]) assert.ok(x.text && m.sources[x.source], f.id);
    assert.ok(!f.job || m.jobs.some((j) => j.id === f.job), f.id);
    if (f.torque) assert.ok(f.job || f.tools?.length, f.id);
  }
  assert.equal(fluid('engine-oil').job, 'oil-change');
  assert.match(fluid('rear-diff-locker').warn, /Check with a dealer/, 'a warning is never folded away');
});
