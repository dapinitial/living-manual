// The simpler home page: what it shows first, and where everything else went.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { POPULAR, room, TRAYS, trail } from '../site/homepage.js';
import { HEADINGS } from '../site/menu.js';

const m = JSON.parse(fs.readFileSync(new URL('../site/data/touareg-t1.json', import.meta.url)));

test('the short list is three repairs that exist', () => {
  assert.equal(POPULAR.length, 3);
  for (const id of POPULAR)
    assert.ok(
      m.jobs.some((j) => j.id === id),
      id,
    );
});

test('every heading of the old menu is in one tray, so nothing was lost', () => {
  assert.deepEqual(Object.keys(TRAYS), ['Open', 'Look', 'Gear', 'More']);
  assert.deepEqual(Object.values(TRAYS).flat().sort(), [...HEADINGS].sort());
});

test('the truck sits in the middle of the space the words leave', () => {
  const phone = room({ left: 0, right: 0, top: 50, bottom: 350 }, 400, 700);
  assert.equal(phone.side, 0);
  assert.ok(Math.abs(phone.drop - 150 / 700) < 1e-9, 'words below move it up');
  const desk = room({ left: 400, right: 0, top: 0, bottom: 0 }, 1400, 900);
  assert.ok(desk.side > 0, 'words on the left move it right');
  assert.equal(desk.drop, 0);
  assert.ok(
    phone.far > room({ left: 0, right: 0, top: 50, bottom: 150 }, 400, 700).far - 1e-9,
    'less space, farther back',
  );
});

test('the back button returns to the page before, and with none before it goes home', () => {
  let t = trail([], 'home', 'repairs');
  assert.deepEqual(t, [], 'nothing but home is behind the list');
  t = trail(t, 'repairs', 'job/alternator');
  assert.deepEqual(t, ['repairs']);
  t = trail(t, 'job/alternator', 'fluids');
  assert.deepEqual(t, ['repairs', 'job/alternator']);
  t = trail(t, 'fluids', 'job/alternator');
  assert.deepEqual(t, ['repairs'], 'going back does not add a page');
  assert.deepEqual(trail(t, 'job/alternator', 'home'), []);
  assert.deepEqual(trail([], 'find/alt', 'find/alternator'), [], 'each letter typed is not a page');
});

test('the back arrow is drawn in the middle of its button, with thin round lines, and does not depend on a font', () => {
  const html = fs.readFileSync(new URL('../site/index.html', import.meta.url), 'utf8'),
    link = html.match(/<a class="back".*?<\/a>/s)[0];
  assert.doesNotMatch(link, /[←‹<]\s*<\/span>/);
  assert.match(link, /class="sr">Back</);
  assert.match(link, /stroke-linecap="round" stroke-linejoin="round"/);
  const [, size] = link.match(/viewBox="0 0 (\d+) \1"/),
    [, tip, mid, end] = link.match(/M([\d.]+) ([\d.]+)H([\d.]+)/).map(Number);
  assert.equal(mid, size / 2, 'level with the middle');
  assert.equal(tip + end, +size, 'the same room on both sides');
});
