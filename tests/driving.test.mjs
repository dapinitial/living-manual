// What the driver holds down, from keys and from the buttons on a phone.
import assert from 'node:assert/strict';
import test from 'node:test';
import { HOLDS, helpFor, holds, KEYS } from '../site/driving.js';

test('the arrows and W A S D do the same things', () => {
  for (const [a, b] of [
    ['ArrowUp', 'KeyW'],
    ['ArrowDown', 'KeyS'],
    ['ArrowLeft', 'KeyA'],
    ['ArrowRight', 'KeyD'],
  ])
    assert.equal(KEYS[a], KEYS[b]);
  assert.equal(KEYS.Space, 'brake');
});

test('what is held adds up, and opposite ways cancel out', () => {
  const h = holds();
  h.down('go', 'KeyW');
  h.down('left', 'KeyA');
  assert.deepEqual(h.input(), { gas: 1, steer: 1, brake: false });
  h.down('right', 'KeyD');
  assert.equal(h.input().steer, 0);
  h.up('KeyA');
  assert.equal(h.input().steer, -1);
});

test('two fingers or keys on the same thing hold it until both let go', () => {
  const h = holds();
  h.down('go', 'KeyW');
  h.down('go', 'ArrowUp');
  h.up('KeyW');
  assert.equal(h.input().gas, 1);
  h.up('ArrowUp');
  assert.equal(h.input().gas, 0);
});

test('leaving the page lets go of everything, so the truck never drives on by itself', () => {
  const h = holds();
  for (const [i, what] of HOLDS.map((p) => p.what).entries()) h.down(what, i);
  h.clear();
  assert.deepEqual(h.input(), { gas: 0, steer: 0, brake: false });
});

test('a phone has a button for everything the keys do', () => {
  assert.deepEqual(new Set(HOLDS.map((p) => p.what)), new Set(Object.values(KEYS)));
});

test('when the truck is hung up it says which button to press, and otherwise it says nothing', () => {
  assert.equal(helpFor({ wants: '' }), '');
  assert.match(helpFor({ wants: 'raise' }), /raise it/i);
  assert.match(helpFor({ wants: 'lock', mud: true }), /mud.*lock the diffs/i);
  assert.match(helpFor({ wants: 'lock', mud: false }), /air.*lock the diffs/i);
});
