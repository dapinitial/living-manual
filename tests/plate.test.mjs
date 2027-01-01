// The license plate: plain on the stock truck, and the owner's own words on their build.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { changesOf, modified, worn } from '../site/builds.js';
import { isDesign, strokes } from '../site/plate.js';

const build = JSON.parse(fs.readFileSync(new URL('../site/data/builds/dapinitial-2006-v8.json', import.meta.url)));

test('the owner has a Washington national parks plate, and it is not counted as a change', () => {
  const changes = changesOf(build.id, [build]),
    { tag } = worn(changes);
  assert.deepEqual(tag, { design: 'wa-national-parks', text: 'UNAKN' });
  assert.ok(isDesign(tag.design));
  assert.ok(!modified(changes).some((x) => x.change.tag));
  assert.equal(worn([]).tag, undefined);
});

test('a word fills its box, letter after letter, and a letter we cannot draw is an error', () => {
  const box = { x: 100, y: 50, wide: 500, tall: 200 },
    at = strokes('UNAKN', box).flat(),
    xs = at.map((p) => p[0]),
    ys = at.map((p) => p[1]);
  assert.ok(Math.abs(Math.min(...xs) - 100) < 1 && Math.abs(Math.max(...xs) - 600) < 1);
  assert.ok(Math.min(...ys) === 50 && Math.max(...ys) === 250);
  for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789') assert.ok(strokes(letter, box).length, letter);
  assert.throws(() => strokes('é', box));
});
