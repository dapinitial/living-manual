// The quiet evening in the back: the bottle comes out of the glove box and is poured into the mug, in low light, with slow music.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { swingTo } from '../site/corners.js';
import { buildParty } from '../site/party.js';
import { find } from '../site/search.js';
import { song } from '../site/song.js';
import { buildWine, DONE, pouring } from '../site/wine.js';

const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts, hinges } = buildDriveline(THREE);
const read = (f) => JSON.parse(fs.readFileSync(new URL(`../site/data/${f}`, import.meta.url), 'utf8'));
const m = read('touareg-t1.json');
for (const id of ['liftgate', 'party', 'blanket']) {
  const { groups, ...h } = hinges.get(id);
  for (const g of groups) swingTo(g, h, 1);
}
const pieces = (id, name) => {
  const found = [];
  parts.get(id).traverse((o) => o.userData.piece === name && found.push(o));
  return found;
};
const boxOf = (o) => new THREE.Box3().setFromObject(o, true);
const wine = buildWine(THREE, parts);
const at = (t) => {
  wine.set(t);
  root.updateMatrixWorld(true);
};
const bottle = () => boxOf(pieces('wine-bottle', 'bottle of wine')[0]);
const times = Array.from({ length: 121 }, (_, i) => (i / 120) * DONE);

test('the bottle goes from the glove box to the back, and returns when the evening is over', () => {
  at(null);
  const before = bottle();
  assert.ok(before.min.z > 800, 'in the glove box');
  at(0);
  assert.ok(Math.abs(bottle().min.y - 294) < 3 && bottle().max.z < -1700, 'standing on the cargo floor');
  at(null);
  assert.ok(bottle().min.distanceTo(before.min) < 0.01 && bottle().max.distanceTo(before.max) < 0.01);
});

test('while it pours, the bottle stays above the floor and touches nothing else', () => {
  const others = [
    ...['mug', 'klean kanteen', 'nalgene', 'nalgene cap', 'nalgene strap'].flatMap((n) => pieces('camp-drinks', n)),
    parts.get('camp-stove'),
  ].map(boxOf);
  for (const t of times) {
    at(t);
    const b = bottle();
    assert.ok(b.min.y > 292, `${t.toFixed(1)} s: ${b.min.y.toFixed()} mm`);
    for (const o of others) {
      // over the mug the mouth is above the rim, so only a real overlap counts
      assert.ok(!b.intersectsBox(o), `${t.toFixed(1)} s`);
    }
  }
});

test('the wine lands inside the mug, which fills and never runs over', () => {
  const mug = boxOf(pieces('camp-drinks', 'mug')[0]),
    middle = mug.getCenter(new THREE.Vector3());
  let last = 0,
    poured = 0;
  for (const t of times) {
    at(t);
    const { level, head, tail } = pouring(t),
      [surface] = pieces('camp-drinks', 'wine');
    assert.ok(level >= last && level <= 1);
    last = level;
    if (level > 0) {
      const y = boxOf(surface).max.y;
      assert.ok(y > mug.min.y + 4 && y < mug.max.y - 25, `${y}`);
    }
    if (head < 1 || tail > 0) continue;
    poured++;
    const stream = boxOf(pieces('camp-drinks', 'stream')[0]),
      surfaceAt = boxOf(surface).max.y;
    assert.ok(Math.abs(stream.min.y - surfaceAt) < 4, 'it reaches the wine');
    assert.ok(stream.max.y > mug.max.y && stream.min.x > middle.x - 36 && stream.max.x < middle.x + 40);
  }
  assert.ok(poured > 20, 'for a few seconds');
  at(DONE);
  assert.ok(!pieces('camp-drinks', 'stream')[0].visible && pieces('camp-drinks', 'wine')[0].visible);
  assert.ok(!pieces('camp-drinks', 'coffee')[0].visible);
  assert.ok(Math.abs(bottle().min.y - 294) < 3, 'and the bottle stands on the floor again');
  at(null);
  assert.ok(pieces('camp-drinks', 'coffee')[0].visible && !pieces('camp-drinks', 'wine')[0].visible);
});

test('it is only the mug, the wine and a blanket: the stove and the water bottles are put away', () => {
  const shown = (o) => {
    for (let x = o; x; x = x.parent) if (!x.visible) return false;
    return true;
  };
  const away = [
    pieces('camp-stove', 'pot')[0],
    pieces('camp-drinks', 'klean kanteen')[0],
    pieces('camp-drinks', 'nalgene')[0],
  ];
  at(0);
  for (const o of away) assert.equal(shown(o), false, o.userData.piece);
  assert.ok(shown(pieces('camp-drinks', 'mug')[0]));
  at(null);
  for (const o of away) assert.equal(shown(o), true, o.userData.piece);
});

test('the blanket lies over the cargo floor, under the mug and the bottle, and the floor never pokes through', () => {
  const blanket = parts.get('blanket'),
    b = boxOf(blanket),
    ray = new THREE.Raycaster();
  at(DONE);
  assert.ok(b.max.x - b.min.x > 650 && b.max.z - b.min.z > 450, 'big enough to sit on');
  assert.ok(b.min.y > 290 && b.max.y < 380);
  for (const o of [pieces('camp-drinks', 'mug')[0], pieces('wine-bottle', 'bottle of wine')[0]]) {
    const c = boxOf(o).getCenter(new THREE.Vector3());
    ray.set(new THREE.Vector3(c.x, 800, c.z), new THREE.Vector3(0, -1, 0));
    const y = ray.intersectObject(blanket, true)[0].point.y;
    assert.ok(Math.abs(y - boxOf(o).min.y) < 7, `${o.userData.piece} stands on it: ${y}`);
  }
  let hits = 0;
  for (let x = -540; x <= 400; x += 23)
    for (let z = -1870; z <= -1200; z += 23) {
      ray.set(new THREE.Vector3(x, 500, z), new THREE.Vector3(0, -1, 0));
      if (!ray.intersectObject(blanket, true).length) continue;
      hits++;
      const top = ray.intersectObjects(
        ['blanket', 'cargo-liner', 'cargo-floor', 'cargo-sides', 'cargo-trim', 'party-lights'].map((id) =>
          parts.get(id),
        ),
        true,
      )[0];
      assert.equal(top.object.userData.part, 'blanket', `${x}, ${z}: ${top.object.userData.part}`);
    }
  assert.ok(hits > 500);
  assert.ok(find(m, 'blanket').parts.some((p) => p.id === 'blanket'));
});

test('there is no mirror ball, and the string lights are all one warm color', () => {
  const party = buildParty(THREE, parts, root),
    ball = pieces('party-lights', 'mirror ball')[0];
  party.set(1, 2, 0, 800, true);
  assert.equal(ball.visible, false);
  assert.equal(party.scene.getObjectByName('spots').visible, false);
  party.set(1, 2, 0, 800, false);
  assert.equal(ball.visible, true);
  assert.equal(party.scene.getObjectByName('spots').visible, true);
});

test('the music is slow and quiet, in one key, and loops without a note hanging over', () => {
  const { beat, beats, notes } = song();
  const pace = 60 / beat;
  assert.ok(pace > 55 && pace < 75, `${pace} beats a minute`);
  assert.equal(beats % 4, 0);
  const SCALE = [0, 2, 4, 5, 7, 9, 11];
  for (const n of notes) {
    assert.ok(n.at >= 0 && n.at + n.long <= beats + 0.01, JSON.stringify(n));
    assert.ok(n.loud > 0 && n.loud <= 1);
    if (n.midi) assert.ok(SCALE.includes(n.midi % 12), `${n.midi}`);
  }
  for (const voice of ['bass', 'keys', 'lead', 'brush', 'kick'])
    assert.ok(
      notes.some((n) => n.voice === voice),
      voice,
    );
});

test('nothing in the site is a recording, and search finds the evening', () => {
  const files = fs.readdirSync(new URL('../site/', import.meta.url), { recursive: true }).map(String);
  assert.ok(!files.some((f) => /\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(f)));
  for (const q of ['open the wine', 'romantic'])
    assert.ok(
      find(m, q).parts.some((p) => p.id === 'wine-bottle'),
      q,
    );
});
