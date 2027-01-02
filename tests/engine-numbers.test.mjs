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
    ['Timing belt, 4.2 V8 (AXQ)', '078109119J'],
    ['Timing belt rollers and tensioner, 4.2 V8 (AXQ)', '077109244C', '077109244E', '077109485F', '077109479D'],
    [
      'Timing belt covers, 4.2 V8 (AXQ)',
      '077109194A',
      '077109107E',
      '077109108A',
      '077109098B',
      '077109118C',
      'N10051507',
    ],
    ['Camshaft sprockets, 4.2 V8 (AXQ)', '078109111B', 'N90637102'],
    ['Camshaft adjuster gaskets, 4.2 V8 (AXQ)', '077198217'],
    ['Valve stem seals, 4.2 V8 (AXQ)', '40', '036109675A'],
    ['Ribbed belt, 4.2 V8 (AXQ)', '077903137AB', '24.92 x 2365'],
    ['Ribbed belt tensioner and idler, 4.2 V8 (AXQ)', '077903133F', '077903341G', 'N90315102'],
    ['Alternator mounting bolts, 4.2 V8 (AXQ)', 'M8 x 95', 'M8 x 90', 'N90660202'],
    ['Oil filter housing seals, 4.2 V8 (AXQ)', '077198405', '077198070A', '077115401AD'],
    ['Oil filter cap plug, 4.2 V8 (AXQ)', 'WHT000897A', '021115434', 'N90405402'],
    ['Oil dipstick, 4.2 V8 (AXQ)', '077115607K', '077115630P', '034115427B'],
    ['Valve cover gasket set, 4.2 V8 (AXQ)', 'Two', '077198025A'],
    ['Valve covers, 4.2 V8 (AXQ)', '077103472L', '077103471P'],
    ['Valve cover bolts, 4.2 V8 (AXQ)', '077103831B', '077103831C', '077103831D', '077103831E', '080 000'],
    ['Oil filler cap, 4.2 V8 (AXQ)', '06C103485N', '036115111B', '7L6115303'],
    ['Head gaskets, 4.2 V8 (AXQ)', '077103383BN', '077103383BS', '077103383BP', '077103383BT'],
    ['Cylinder head bolts, 4.2 V8 (AXQ)', '20', '077103385D'],
    ['Camshaft oil seals, 4.2 V8 (AXQ)', 'Four', '026103085D'],
    ['Ignition coils, 4.2 V8 (AXQ)', '077905115M', '077905115S', '077905115AA', '040 000'],
    ['Coil plates and seals, 4.2 V8 (AXQ)', '077905390', '058905261A'],
    ['Camshaft position sensors, 4.2 V8 (AXQ)', 'Two', '058905161B', 'N90537502'],
    [
      'Engine covers, 4.2 V8 (AXQ or BHX)',
      '7L6103925A',
      '7L6103505A',
      '7L6103505',
      '07C103226',
      '7L6109321',
      '7L6103733',
    ],
    ['Alternator, 4.2 V8 (AXQ)', '190', '077903023C', '059903018'],
    ['Alternator pulley and regulator, 4.2 V8 (AXQ)', '07C903119C', '079903237', '077903803C', '059903193D'],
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

test('the oil filter is the one VW lists for AXQ, and the old number says it has no second source', () => {
  const filter = fact('Oil filter part number, 4.2 V8 (AXQ)');
  assert.match(filter.value, /077115562/);
  assert.doesNotMatch(filter.value, /079|7005/);
  assert.match(filter.note, /079115561/);
  assert.equal(m.sources[filter.source].kind, 'maker');
  assert.ok(m.corrections.some((c) => /079 115 561/.test(c.was)));
});

test('the sensors page names no engine, so its numbers say 8-cylinder', () => {
  for (const [name, ...numbers] of [
    ['Oil level sensor, 8-cylinder', '1J0907660B', '038103196'],
    ['Oil pressure switch, 8-cylinder', '06A919081J', '06A919081D'],
    ['Coolant temperature sensor, 8-cylinder', '06A919501A', '06A919501', 'N90316801', '032121142'],
  ]) {
    assert.ok(fact(name), name);
    for (const n of numbers) assert.ok(`${fact(name).value} ${fact(name).note}`.includes(n), `${name}: ${n}`);
    assert.match(fact(name).note, /does not name AXQ/);
  }
});

test('no number for the later BAR engine got in with the coils and plugs', () => {
  const all = JSON.stringify(m).replaceAll(' ', '');
  for (const n of ['06E905115', '101905621', '07L905163', '06E907660']) assert.ok(!all.includes(n), n);
});
