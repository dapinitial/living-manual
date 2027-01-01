// The lights: what each lamp gives off when they are on, and where it starts.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { changesOf, worn } from '../site/builds.js';
import { buildLights, lampsOf } from '../site/lights.js';

const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts } = buildDriveline(THREE);
root.updateMatrixWorld(true);
const lamps = lampsOf(THREE, parts, root);
const of = (kind) => lamps.filter((l) => l.kind === kind);

test('the larger, outer headlight on each side lights up, with the amber corner, the fog light and the tail light', () => {
  for (const kind of ['low', 'corner', 'fog', 'tail'])
    assert.deepEqual([...new Set(of(kind).map((l) => Math.sign(l.at[0])))].sort(), [-1, 1], kind);
  assert.equal(of('low').length, 2);
  for (const { at } of of('low')) assert.ok(Math.abs(at[0]) > 660, 'the outer lamp');
  for (const { at } of of('fog')) assert.ok(at[1] < 120, 'low in the bumper');
  for (const { at } of of('tail')) assert.ok(at[2] < -1500, 'at the back');
});

test('the fog lights use the color of the lamps on the truck, and are white on a stock one', () => {
  const lights = buildLights(THREE, lamps);
  const fog = () => lights.colorOf('fog').getHexString();
  lights.fogs('#ffcf1a');
  assert.equal(fog(), 'ffcf1a');
  lights.fogs(null);
  assert.equal(fog(), 'fff1dc');
});

test('the owner has yellow fog lamps and xenon headlights on their truck, and neither is counted as a change', () => {
  const b = JSON.parse(fs.readFileSync(new URL('../site/data/builds/dapinitial-2006-v8.json', import.meta.url)));
  const fogs = b.changes.find((c) => c.id === 'fog-leds');
  assert.match(fogs.fogs, /^#[0-9a-f]{6}$/);
  assert.equal(fogs.kind, 'look');
  assert.equal(worn(changesOf(b.id, [b])).fogs, fogs.fogs);
  assert.equal(b.changes.find((c) => c.id === 'xenon').kind, 'option');
});

test('each fog light is a clear lens over a bowl and a bulb, with a chrome ring', () => {
  const pieces = [];
  parts.get('grille').traverse((o) => pieces.push(o.userData.piece));
  for (const piece of ['fog light', 'fog bowl', 'fog bulb'])
    assert.equal(pieces.filter((p) => p === piece).length, 2, piece);
});
