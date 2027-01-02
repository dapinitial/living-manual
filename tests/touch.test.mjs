// What a click on the truck does: a door opens, a cover comes off, a seat is somewhere to sit.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { SEATS } from '../site/move.js';
import { seatAt, TOUCH, touched, words } from '../site/touch.js';

const m = JSON.parse(fs.readFileSync(new URL('../site/data/touareg-t1.json', import.meta.url)));
const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { parts, hinges } = buildDriveline(THREE);
const chain = (o) => {
  const names = [];
  for (let at = o; at; at = at.parent) for (const [name, h] of hinges) if (h.groups.includes(at)) names.push(name);
  return names;
};
const onPart = (id) => {
  const out = new Set();
  parts.get(id).traverse((o) => o.isMesh && out.add(touched(chain(o))));
  return [...out];
};

test('everything a click can move is a real hinge, and every seat is a real seat', () => {
  for (const [name, t] of Object.entries(TOUCH)) {
    assert.ok(hinges.has(name), name);
    for (const id of t.opens || []) assert.ok(hinges.has(id), id);
    if (t.seat) assert.ok(SEATS[t.seat], t.seat);
  }
});

test('a click on a door, its window or its handle opens that door and no other', () => {
  for (const id of ['doors', 'door-panels'])
    assert.deepEqual(
      onPart(id).sort(),
      ['door-front-left', 'door-front-right', 'door-rear-left', 'door-rear-right'],
      id,
    );
  assert.ok(onPart('door-handles').every((n) => n?.startsWith('door-')));
  assert.deepEqual(onPart('hood'), ['hood']);
  assert.deepEqual(onPart('engine-cover'), ['covers']);
  assert.deepEqual(onPart('timing-covers'), ['covers-timing']);
  assert.ok(onPart('liftgate').includes('liftgate'));
  assert.deepEqual(onPart('battery'), [null]);
});

test('a click on a seat sits you in it', () => {
  assert.equal(seatAt('seats-front', 0.4), 'driver');
  assert.equal(seatAt('seats-front', -0.4), 'passenger');
  assert.equal(seatAt('seats-rear', 0.1), 'back');
  assert.equal(seatAt('hood', 0), null);
  assert.equal(TOUCH['door-front-left'].seat, 'driver');
});

test('the words say what the next click does', () => {
  assert.deepEqual([words('hood', false), words('hood', true)], ['Open it', 'Close it']);
  assert.deepEqual([words('covers', false), words('covers', true)], ['Take them off', 'Put them back']);
  assert.ok(m.parts.some((p) => p.id === 'engine-cover'));
});
