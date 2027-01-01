// The party in the back: the owner's stove, a mirror ball and a string of solar lights, which come out with the hatch open.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { swingTo, zonesBehind } from '../site/corners.js';
import { buildParty, twinkle } from '../site/party.js';
import { find } from '../site/search.js';

const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts, hinges } = buildDriveline(THREE);
const read = (f) => JSON.parse(fs.readFileSync(new URL(`../site/data/${f}`, import.meta.url), 'utf8'));
const m = read('touareg-t1.json'),
  build = read('builds/dapinitial-2006-v8.json');
const swing = (id, open) => {
  const { groups, ...h } = hinges.get(id);
  for (const g of groups) swingTo(g, h, open);
  root.updateMatrixWorld(true);
};
swing('liftgate', 1);
swing('party', 1);
const pieces = (id, name) => {
  const found = [];
  parts.get(id).traverse((o) => o.userData.piece === name && found.push(o));
  return found;
};
const boxOf = (o) => new THREE.Box3().setFromObject(o, true);
const ray = new THREE.Raycaster();
const first = (ids, from, way) => {
  ray.set(from, new THREE.Vector3(...way));
  return ray.intersectObjects(
    ids.map((id) => parts.get(id)),
    true,
  )[0];
};

test('the party is out of sight until you ask for it', () => {
  swing('party', 0);
  assert.ok(hinges.get('party').groups.every((g) => !g.visible));
  swing('party', 1);
  assert.ok(hinges.get('party').groups.every((g) => g.visible));
  assert.ok(zonesBehind(['party']).has('cabin'));
});

test('the stove is the size of the real one and stands on the cargo floor, inside the hatch opening', () => {
  const pot = boxOf(pieces('camp-stove', 'pot')[0]),
    all = boxOf(parts.get('camp-stove')),
    size = pot.getSize(new THREE.Vector3());
  assert.ok(Math.abs(size.y - 160) < 15, `the pot is ${size.y.toFixed()} mm tall`);
  assert.ok(size.x > 125 && size.x < 150, `and ${size.x.toFixed()} mm wide`);
  const middle = pot.getCenter(new THREE.Vector3()),
    floor = first(['cargo-liner', 'cargo-floor'], new THREE.Vector3(middle.x, 700, middle.z), [0, -1, 0]);
  assert.ok(Math.abs(all.min.y - floor.point.y) < 8, `${(all.min.y - floor.point.y).toFixed(1)} mm off the floor`);
  assert.ok(all.min.z > -1880 && all.max.x < 560 && all.min.x > -560);
});

// sizes from the makers and shops: the Nalgene is 8.25 x 3.5 inches, the Klean Kanteen 10.9 x 2.9 with its cap
test('a mug, a Klean Kanteen and a Nalgene stand beside the stove, each on the floor and clear of the others', () => {
  const boxes = ['mug', 'klean kanteen', 'nalgene'].map((id) => {
    const list = [...pieces('camp-drinks', id), ...pieces('camp-drinks', `${id} cap`)];
    assert.ok(list.length, id);
    return list.reduce((b, o) => b.union(boxOf(o)), new THREE.Box3());
  });
  const nalgeneBox = boxes[2],
    [, kanteen, nalgene] = boxes.map((b) => b.getSize(new THREE.Vector3()));
  assert.ok(Math.abs(kanteen.y - 277) < 6 && Math.abs(kanteen.x - 74) < 4, kanteen.toArray().join());
  assert.ok(Math.abs(nalgene.y - 210) < 6 && Math.abs(nalgene.x - 89) < 6, nalgene.toArray().join());
  const stove = boxOf(pieces('camp-stove', 'pot')[0]),
    // the strap sticks out past the bottle, so it has to clear its neighbors too
    strap = boxOf(pieces('camp-drinks', 'nalgene strap')[0]),
    all = [boxes[0], boxes[1], nalgeneBox.clone().union(strap), stove];
  for (const b of boxes) assert.ok(Math.abs(b.min.y - 294) < 8, `${b.min.y}`);
  all.forEach((a, i) => {
    for (const b of all.slice(i + 1)) assert.ok(!a.intersectsBox(b));
  });
});

test('the ball and every light hang inside, below the roof', () => {
  const ball = boxOf(pieces('party-lights', 'ball')[0]),
    bulbs = pieces('party-lights', 'bulb');
  assert.ok(bulbs.length >= 20);
  for (const o of [ball, ...bulbs.map(boxOf)]) {
    const at = o.getCenter(new THREE.Vector3()),
      roof = first(['cargo-trim', 'headliner', 'liftgate', 'hatch-trim', 'body-shell'], at, [0, 1, 0]);
    assert.ok(roof && roof.point.y > o.max.y - 2, `${at.toArray().map(Math.round)} is under ${roof?.point.y}`);
  }
});

test('the spots of light land on the cargo area and on the ground behind the truck, and move as the ball turns', () => {
  const party = buildParty(THREE, parts, root);
  party.trace();
  const a = party.spots(0),
    b = party.spots(0.1);
  assert.ok(a.length > 60);
  assert.ok(a.filter((s) => s.on === 'ground').length > 5, 'some on the ground');
  assert.ok(a.filter((s) => s.on === 'truck').length > 20, 'some inside');
  assert.ok(a.some((s, i) => b[i] && s.at.distanceTo(b[i].at) > 10));
  for (const s of a) if (s.on === 'ground') assert.ok(s.at.z < -1500, 'only out of the open hatch');
});

test('the lights breathe slowly and never flash', () => {
  for (const phase of [0, 1, 2.5]) {
    const at = Array.from({ length: 1001 }, (_, i) => twinkle(i / 100, phase));
    assert.ok(Math.min(...at) > 0.3 && Math.max(...at) <= 1);
    const ups = at.filter((v, i) => i > 1 && v > at[i - 1] && at[i - 1] <= at[i - 2]).length;
    assert.ok(ups / 10 < 1, `${ups} times in ten seconds`);
  }
});

test('it is the owner’s gear, search finds it, and the manual says to cook outside', () => {
  const gear = build.changes.find((c) => c.id === 'party');
  assert.deepEqual([gear.kind, gear.parts], ['gear', ['camp-stove', 'camp-drinks', 'party-lights']]);
  for (const [q, id] of [
    ['msr reactor', 'camp-stove'],
    ['melt snow', 'camp-stove'],
    ['disco ball', 'party-lights'],
    ['nalgene', 'camp-drinks'],
    ['water bottle', 'camp-drinks'],
  ])
    assert.ok(
      find(m, q).parts.some((p) => p.id === id),
      q,
    );
  assert.match(m.parts.find((p) => p.id === 'camp-stove').about, /outside.*carbon monoxide/i);
});
