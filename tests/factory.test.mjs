// VW's own 2006 specification book leads where it has a value, and other sources stay visible beside it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { find, leading, numbers, standing } from '../site/search.js';

const m = JSON.parse(fs.readFileSync(new URL('../site/data/touareg-t1.json', import.meta.url)));
const by = (id) => m.torque.find((t) => t.id === id);
const shown = (id) => numbers(by(id), 'nm', m.sources);

test('a factory value is the one shown, and the other sources are still listed', () => {
  const src = { f: { kind: 'factory' }, k: { kind: 'maker' } };
  const t = {
    values: [
      { nm: 106, source: 'k' },
      { nm: 150, source: 'f' },
    ],
  };
  assert.deepEqual(numbers(t, 'nm', src), [150]);
  assert.deepEqual(leading(t, src), [t.values[1]]);
  assert.deepEqual(
    numbers({ values: [t.values[0]] }, 'nm', src),
    [106],
    'with no factory value, every source is shown',
  );
  assert.ok(by('strut-lower').values.some((v) => v.source === 'ewguide'));
});

test('the front suspension uses the values and extra turns in the book', () => {
  const book = {
    'strut-lower': [150, 'another quarter turn'],
    'arm-body': [50, 'another quarter turn'],
    'strut-upper': [50, 'another quarter turn'],
    'upper-ball': [95],
    'lower-ball': [105],
    'arm-frame': [180],
    'tie-rod': [90],
    'wheel-bolts': [160],
  };
  for (const [id, [nm, stage]] of Object.entries(book)) {
    assert.deepEqual(shown(id), [nm], id);
    assert.equal(by(id).stage, stage, id);
    assert.equal(standing(by(id), m.sources), 'checked', id);
  }
});

test('every value from the book names its page', () => {
  const mine = m.torque.flatMap((t) => t.values.filter((v) => v.source === 'vwbook').map((v) => [t.id, v.written]));
  assert.ok(mine.length > 25);
  for (const [id, written] of mine) assert.match(written, /, page \d+$/, id);
});

test('a step that gives a torque in words gives the one the book has', () => {
  const words = JSON.stringify(m.jobs.find((j) => j.id === 'upper-arms').steps);
  assert.ok(!/half turn/.test(words));
  assert.match(words, /quarter turn/);
  assert.match(words, /160 Nm/);
  for (const id of ['strut-lower', 'arm-body', 'upper-ball', 'wheel-bolts'])
    assert.ok(
      m.corrections.some((c) => c.source === 'vwbook' && c.torque === id),
      id,
    );
});

test('people find the new values by the names they use', () => {
  for (const [q, id] of [
    ['caliper bolts front', 'caliper-front'],
    ['spark plug', 'spark-plugs'],
    ['alternator pulley', 'alternator-pulley'],
    ['axle nut', 'axle-nut'],
    ['rear shock bottom', 'rear-strut-lower'],
  ])
    assert.equal(find(m, q).torque[0]?.id, id, q);
});
