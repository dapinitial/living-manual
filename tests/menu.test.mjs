// The menu beside the truck: a few headings with one open at a time, so the list stays short as more things open.
import assert from 'node:assert/strict';
import test from 'node:test';
import { HEADINGS, sections, turnTo } from '../site/menu.js';

const item = (name, on = false) => ({ name, on: () => on });

test('the headings come in one order, and a heading with nothing under it is left out', () => {
  const list = sections({ Gear: [item('Roof box')], Open: [item('Hood'), item('Doors', true)], 'Take off': [] });
  assert.deepEqual(
    list.map((s) => s.name),
    ['Open', 'Gear'],
  );
  assert.ok(HEADINGS.indexOf('Open') < HEADINGS.indexOf('Gear'));
});

test('a heading says how many things under it are on, so nothing is hidden by closing it', () => {
  const [open, gear] = sections({ Open: [item('Hood'), item('Doors', true)], Gear: [item('Roof box')] });
  assert.equal(open.on, 1);
  assert.equal(gear.on, 0);
});

test('a button under a heading nobody knows is a mistake, not a lost button', () => {
  assert.throws(() => sections({ Misc: [item('Hood')] }), /Misc/);
});

test('one heading is open at a time, pressing it again shuts it, and one that is gone falls back to the first', () => {
  assert.equal(turnTo('Open', 'Gear', HEADINGS), 'Gear');
  assert.equal(turnTo('Gear', 'Gear', HEADINGS), '');
  assert.equal(turnTo('', 'Gear', HEADINGS), 'Gear');
  assert.equal(turnTo('Gear', null, ['Angles']), 'Angles');
  assert.equal(turnTo('', null, ['Angles', 'Open']), '', 'shut stays shut');
});
