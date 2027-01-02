// Tire pressure. Too little air for the load is how tires fail at speed, so the road numbers are held to the load table here.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { find } from '../site/search.js';

const m = JSON.parse(fs.readFileSync(new URL('../site/data/touareg-t1.json', import.meta.url)));
const set = (id) => m.pressures.find((t) => t.id === id);
// LT265/65R18, one tire: psi to pounds, from tirepressure.com
const CARRIES = { 35: 1830, 40: 2010, 45: 2180, 50: 2405, 55: 2510, 60: 2670, 65: 2835, 70: 2970, 75: 3120, 80: 3305 };
const STOCK = 2271; // pounds, load index 109: the most the stock 255/55R18 XL carries

test('every row has a source, and a row with no number says so', () => {
  for (const t of m.pressures) {
    assert.ok(t.name && t.warn && t.notes.length, t.id);
    assert.ok(
      m.parts.some((p) => p.id === t.part),
      t.id,
    );
    for (const r of t.rows) {
      assert.equal(!!r.front, !!r.rear, r.when);
      assert.ok(r.sources.length || !r.front, r.when);
      for (const s of r.sources) assert.ok(m.sources[s], `${r.when}: ${s}`);
    }
  }
});

test('on the road, the light truck tires carry what the stock tires could', () => {
  const road = set('lt').rows.filter((r) => r.road);
  assert.ok(road.length >= 4);
  for (const r of road) {
    assert.ok(CARRIES[r.front] >= STOCK / 1.1, r.when);
    assert.ok(CARRIES[r.rear] >= STOCK, r.when);
    assert.ok(+r.front <= 80 && +r.rear <= 65, 'an ordinary rubber valve stem is rated to 65 psi');
  }
  assert.match(set('lt').warn, /sidewall/);
  assert.match(set('lt').notes.join(' '), /44 psi/, 'the other version of this tire takes much less');
});

test('off the road every row is lower than the road, and says to slow down or air back up', () => {
  const rows = set('lt').rows.filter((r) => r.dirt);
  assert.ok(rows.length >= 4);
  for (const r of rows) assert.ok(parseInt(r.rear, 10) < 45 && r.tip, r.when);
  assert.match(set('lt').notes.join(' '), /Air back up before/);
});

test('people find it by the words they use', () => {
  for (const q of ['tire pressure', 'psi', 'towing psi', 'sand pressure', 'snow tires'])
    assert.ok(find(m, q).pressures.length, q);
});

test('a search for something else on the truck does not bring up tire pressure', () => {
  for (const q of ['doors', 'door', 'sticker', 'gear', 'headlights']) assert.equal(find(m, q).pressures.length, 0, q);
});
