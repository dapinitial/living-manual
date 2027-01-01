// With the hood open, the front air suspension drops to its lowest level so the engine is easier to reach. Jack mode holds it still.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { AXLE, kneelOf, rideRow, stance } from '../site/corners.js';
import { find } from '../site/search.js';

const m = JSON.parse(fs.readFileSync(new URL('../site/data/touareg-t1.json', import.meta.url)));
const LOW = m.levels.find((l) => l.id === 'loading').mm - m.levels.find((l) => l.usual).mm;

test('the front drops to the loading level from any height, and no lower', () => {
  for (const l of m.levels) {
    const higher = l.mm - m.levels.find((x) => x.usual).mm;
    assert.equal(higher + kneelOf({ hood: true, higher, low: LOW }), LOW, l.name);
    assert.equal(kneelOf({ hood: false, higher, low: LOW }), 0);
  }
});

test('in jack mode it stays where it is, up or down', () => {
  for (const was of [0, -55])
    for (const hood of [true, false]) assert.equal(kneelOf({ hood, higher: 0, low: LOW, jack: true, was }), was);
});

test('the truck tips over its rear axle, and every wheel stays on the ground', () => {
  const { y, pitch, front, rear } = stance(85, -140);
  const at = (z) => y - z * Math.sin(pitch);
  assert.ok(Math.abs(at(AXLE.front) + 55) < 0.01, 'the front is at its lowest');
  assert.ok(Math.abs(at(AXLE.rear) - 85) < 0.01, 'the rear has not moved');
  for (const [z, higher] of [
    [AXLE.front, front],
    [AXLE.rear, rear],
  ])
    assert.ok(Math.abs(at(z) + rideRow({ wheel: true }, higher)[2]) < 0.01, `the wheel at ${z}`);
});

test('the manual says who reported it, and that it is disputed', () => {
  const f = find(m, 'hood open front lowers').facts[0];
  assert.equal(m.sources[f.source].kind, 'forum');
  assert.match(f.note, /disagree/);
});
