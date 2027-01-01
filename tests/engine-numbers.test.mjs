// The engine part numbers the owner read from the catalog pages marked AXQ.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { find } from '../site/search.js';

const m = JSON.parse(fs.readFileSync(new URL('../site/data/touareg-t1.json', import.meta.url), 'utf8'));
const fact = (name) => m.facts.find((f) => f.name === name);

test('the engine numbers name the catalog they came from', () => {
  for (const [name, ...numbers] of [
    ['Oil drain plug and washer, 4.2 V8 (AXQ)', '028103059A', 'WHT000406', '24.3 x 31.9 x 2'],
    ['Lower oil pan, 4.2 V8 (AXQ)', '077103604D', 'N10340801'],
    ['Upper oil pan, 4.2 V8 (AXQ)', '077103603AA', 'N90853801'],
    ['Front crankshaft seal, 4.2 V8 (AXQ)', '077115147B', '55 x 68 x 8'],
    ['Air filters, 4.2 V8 (AXQ)', '7L0129620'],
    ['Mass air flow sensors, 4.2 V8 (AXQ)', '06A906461G'],
    ['Secondary air pump, 4.2 V8 (AXQ)', '06A959253E'],
    ['Secondary air valves, 4.2 V8 (AXQ)', '078131101AC', '078131102L'],
    ['Fuel rail, 4.2 V8 (AXQ)', '077133681AB'],
    ['Crankcase breather valve (PCV), 4.2 V8 (AXQ)', '077103245B'],
    ['Crankcase breather hoses, 4.2 V8 (AXQ)', '077103221AP', '077103221N', '077103221P', '077103221S', 'N10418001'],
    ['Crankcase breather pipes, 4.2 V8 (AXQ)', '077103215', '077103215C', '077103215H', 'N90851401'],
  ]) {
    assert.ok(fact(name), name);
    for (const n of numbers) assert.ok(`${fact(name).value} ${fact(name).note}`.includes(n), `${name}: ${n}`);
    assert.equal(fact(name).source, 'partscopy');
  }
});

test('a number another site calls replaced says so, with the new number', () => {
  assert.match(fact('Lower oil pan, 4.2 V8 (AXQ)').note, /N10340802/);
  assert.match(fact('Secondary air valves, 4.2 V8 (AXQ)').note, /078131102N/);
});

test('a PCV search finds the breather valve', () => {
  assert.match(JSON.stringify(find(m, 'pcv valve')), /077103245B/);
});

test('no number from the 2011 and later engines got in', () => {
  const all = JSON.stringify(m);
  for (const n of ['079103925', '057103925', '057130755', '079103245'])
    assert.ok(!all.replaceAll(' ', '').includes(n), n);
});

test('a smog pump search finds the secondary air parts', () => {
  assert.match(JSON.stringify(find(m, 'secondary air pump')), /06A959253E/);
});
