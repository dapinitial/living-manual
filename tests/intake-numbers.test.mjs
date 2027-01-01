import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const m = JSON.parse(fs.readFileSync(new URL('../site/data/touareg-t1.json', import.meta.url), 'utf8'));
const part = (id) => m.parts.find((p) => p.id === id).about;
const fact = (name) => m.facts.find((f) => f.name === name);

test('where the parts catalog and the owners give different numbers, both are shown', () => {
  for (const n of ['N10190701', 'N10695301']) assert.ok(part('manifold-bolts').includes(n), n);
  assert.match(part('vacuum-solenoids'), /077906283E/);
  assert.match(part('vacuum-solenoids'), /077906283(?!E)/);
  const rings = fact('Fuel injector O-rings');
  for (const n of ['035906149A', 'WHT005422B', '3.53', '3.51'])
    assert.ok(`${rings.value} ${rings.note}`.includes(n), n);
});

test('the intake numbers read from the AXQ pages name the catalog they came from', () => {
  for (const [name, number] of [
    ['Intake vacuum hose set part number', '077133331D'],
    ['Fuel injector part number, 4.2 V8 (AXQ)', '077133551M'],
    ['Throttle body bolts, 4.2 V8 (AXQ)', 'M6 x 50'],
  ]) {
    assert.ok(fact(name)?.value.includes(number), name);
    assert.equal(fact(name).source, 'partscopy');
  }
  assert.equal(m.sources.partscopy.kind, 'copy');
});
