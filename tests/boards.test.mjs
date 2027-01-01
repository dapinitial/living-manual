// The owner's snowboards on the roof: the Volkswagen holders on both cross bars, two boards, and two pairs of bindings.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { worn } from '../site/builds.js';
import { find } from '../site/search.js';

const read = (file) => JSON.parse(fs.readFileSync(new URL(`../site/data/${file}`, import.meta.url)));
const m = read('touareg-t1.json');
const build = read('builds/dapinitial-2006-v8.json');
const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { BOARDS_OUT, clashes, needs, swingTo } = await import('../site/corners.js');
const { root, parts, hinges } = buildDriveline(THREE);

const BOARDS = ['board-bataleon', 'board-orca'];
const gearOn = ['snowboards', 'bar-front', 'bar-rear'];
const GEAR = ['board-carriers', ...BOARDS, 'bindings-flow', 'bindings-spark'];
const swing = (id, open) => {
  const { groups, ...h } = hinges.get(id);
  for (const g of groups) swingTo(g, h, open);
  root.updateMatrixWorld(true);
};
const boxOf = (o) => new THREE.Box3().setFromObject(o, true); // measured point by point, since a board can lean
const pieces = (id) => {
  const found = {};
  parts.get(id).traverse((o) => {
    if (o.userData.piece) found[o.userData.piece] = o;
  });
  return found;
};
const near = (got, want, most, what) =>
  assert.ok(Math.abs(got - want) <= most, `${what}: ${got.toFixed(1)}, not ${want}`);

test('the boards are out of sight until they go on', () => {
  swing('snowboards', 0);
  for (const g of hinges.get('snowboards').groups) assert.equal(g.visible, false);
  for (const id of ['snowboards', 'bar-front', 'bar-rear']) swing(id, 1);
  for (const g of hinges.get('snowboards').groups) assert.equal(g.visible, true);
});

// a point and a direction on a board, where it really is
const world = (o, i) => {
  const { position, normal } = o.geometry.attributes;
  return {
    p: new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld),
    n: new THREE.Vector3().fromBufferAttribute(normal, i).transformDirection(o.matrixWorld),
  };
};
const every = (o) => Array.from({ length: o.geometry.attributes.position.count }, (_, i) => world(o, i));

test('each board has its real length and width', () => {
  for (const [id, long, nose, waist] of [
    ['board-bataleon', 1530, 294, 249],
    ['board-orca', 1560, 308, 265],
  ]) {
    const all = every(pieces(id).top).map(({ p }) => p),
      b = new THREE.Box3().setFromPoints(all),
      middle = (b.max.z + b.min.z) / 2,
      thin = new THREE.Box3().setFromPoints(all.filter((p) => Math.abs(p.z - middle) < 60));
    near(b.max.z - b.min.z, long, 3, `${id} length`);
    near(b.max.x - b.min.x, nose, 3, `${id} widest`);
    near(thin.max.x - thin.min.x, waist, 3, `${id} waist`);
  }
});

test('on the roof the boards ride base up with the nose forward, so the bindings are out of the wind', () => {
  for (const [id, bindings] of [
    ['board-bataleon', 'bindings-flow'],
    ['board-orca', 'bindings-spark'],
  ]) {
    const { top, base } = pieces(id),
      { uv } = base.geometry.attributes,
      all = every(base);
    assert.ok(all.every(({ n }) => n.y > 0.8) && every(top).every(({ n }) => n.y < -0.8), `${id} is base up`);
    const first = (f) => all.reduce((a, x, i) => (f(x.p) > f(all[a].p) ? i : a), 0);
    assert.ok(uv.getY(first((p) => p.z)) > 0.99, 'the top of the picture is the nose');
    assert.ok(uv.getX(first((p) => -p.x)) > 0.9, 'from above, with the nose up, the passenger side is on the right');
    const b = boxOf(parts.get(bindings)),
      deck = boxOf(top);
    assert.ok(b.max.y < deck.max.y + 1, 'the bindings hang under the board');
    const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
    for (const x of [b.min.x, (b.min.x + b.max.x) / 2, b.max.x])
      for (const z of [b.min.z, b.max.z]) {
        ray.ray.origin.set(x, 1900, z);
        const roof = ray.intersectObjects([parts.get('body-shell'), parts.get('sunroof')], true)[0];
        assert.ok(
          b.min.y > roof.point.y + 3,
          `${bindings} at ${b.min.y.toFixed()} clears the roof at ${roof.point.y.toFixed()}`,
        );
      }
  }
});

test('the boards lie side by side between the two halves of each holder, which is 30.75 inches long', () => {
  const [a, b] = BOARDS.map((id) => boxOf(parts.get(id)));
  assert.ok(a.min.x > b.max.x || b.min.x > a.max.x, 'they do not touch');
  const holder = pieces('board-carriers');
  for (const end of ['front', 'rear']) {
    const low = boxOf(holder[`${end} rubber below`]),
      high = boxOf(holder[`${end} rubber above`]),
      bar = new THREE.Box3(),
      v = new THREE.Vector3();
    // the flat part of the bar, without its feet
    hinges.get(`bar-${end}`).groups[0].traverse((o) => {
      const at = o.userData.piece === 'bar' && o.geometry.attributes.position;
      for (let i = 0; i < (at?.count ?? 0); i++) {
        v.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld);
        if (Math.abs(v.x) < 260) bar.expandByPoint(v);
      }
    });
    for (const board of [a, b]) {
      assert.ok(low.min.z > board.min.z && low.max.z < board.max.z, 'under the board');
      assert.ok(board.min.x > low.min.x && board.max.x < low.max.x, 'inside the holder');
    }
    for (const id of BOARDS)
      for (const { p } of every(pieces(id).top))
        if (p.z > low.min.z && p.z < low.max.z)
          assert.ok(p.y > low.max.y - 1 && p.y <= high.min.y + 1, `${id} is held at the ${end}`);
    near(low.min.z + low.max.z, bar.min.z + bar.max.z, 40, 'the holder is over the bar');
    const foot = boxOf(holder[`${end} feet`]);
    assert.ok(
      foot.min.y < bar.max.y + 1 && foot.min.y > bar.max.y - 12,
      `it sits on the bar: ${foot.min.y}, ${bar.max.y}`,
    );
    const whole = new THREE.Box3();
    for (const [name, o] of Object.entries(holder)) if (name.startsWith(end)) whole.union(boxOf(o));
    near(whole.max.x - whole.min.x, 781, 4, '30.75 inches');
  }
});

test('two bindings on each board, clear of the holders, and one white and one black on the Bataleon', () => {
  const holder = boxOf(pieces('board-carriers')['front rubber below']),
    rear = boxOf(pieces('board-carriers')['rear rubber below']);
  for (const [id, board] of [
    ['bindings-flow', 'board-bataleon'],
    ['bindings-spark', 'board-orca'],
  ]) {
    const deck = boxOf(pieces(board).top);
    for (const end of ['front', 'rear']) {
      const plate = pieces(id)[`${end} plate`],
        b = boxOf(plate);
      assert.ok(b.max.z < holder.min.z && b.min.z > rear.max.z, `${id} ${end} is between the holders`);
      assert.ok(b.min.x > deck.min.x - 20 && b.max.x < deck.max.x + 20, 'on its own board');
    }
  }
  const tone = (end) => pieces('bindings-flow')[`${end} plate`].material.color.getHSL({}).l;
  assert.ok(tone('front') > 0.7 && tone('rear') < 0.15, `${tone('front')} and ${tone('rear')}`);
});

test('the back door and the sunroof open under the boards, and the antenna stands clear', () => {
  const all = GEAR.map((id) => boxOf(parts.get(id)));
  for (const id of ['liftgate', 'sunroof']) {
    swing(id, 1);
    const open = new THREE.Box3();
    for (const g of hinges.get(id).groups) open.union(boxOf(g));
    for (const b of all) assert.ok(!open.intersectsBox(b), `${id} touches a board`);
    swing(id, 0);
  }
  for (const b of all) assert.ok(!boxOf(parts.get('roof-antenna')).intersectsBox(b), 'the antenna');
});

test('the roof holds the boards or the box, never both, and the bars stay apart under them', () => {
  const gear = ['snowboards', 'bar-front', 'bar-rear'],
    box = ['roof-box', 'bar-front', 'bar-rear'];
  assert.deepEqual(clashes(gear, true), ['roof-box']);
  assert.deepEqual(clashes(box, true), ['snowboards', ...BOARDS_OUT]);
  assert.deepEqual(clashes(['bar-front', 'bar-rear'], true), []);
  assert.deepEqual(clashes(['bar-front', 'bar-rear'], false), ['roof-box', 'snowboards', ...BOARDS_OUT]);
  assert.deepEqual(clashes(gear, false), ['roof-box', ...BOARDS_OUT]);
  assert.deepEqual(clashes(['hood'], false), []);
});

test('the boards come down only from holders on the roof, and go back up before the door behind them opens', () => {
  assert.deepEqual(needs(BOARDS_OUT, true), gearOn);
  assert.deepEqual(needs(BOARDS_OUT, false), []);
  assert.deepEqual(needs(['hood'], true), []);
  assert.deepEqual(clashes(BOARDS_OUT, false), []);
  assert.deepEqual(clashes(BOARDS_OUT, true), ['roof-box', 'door-rear-right', 'doors-off']);
  assert.deepEqual(clashes(['door-rear-right', 'door-front-right'], true), BOARDS_OUT);
  assert.deepEqual(clashes(['doors-off'], true), BOARDS_OUT);
  assert.deepEqual(clashes(['door-rear-right'], false), []);
});

test('checking them out stands each board on edge in an end slot of the strip, so you can walk around and see both sides', () => {
  const shut = boxOf(pieces('board-carriers')['front lock']);
  for (const id of BOARDS_OUT) swing(id, 1);
  assert.ok(boxOf(pieces('board-carriers')['front lock']).min.y > shut.max.y + 300, 'the holders are open');
  const strip = boxOf(parts.get('sno-strip')),
    middle = (strip.min.z + strip.max.z) / 2,
    high = (strip.min.y + strip.max.y) / 2;
  near(strip.max.z - strip.min.z, 406, 3, 'the strip is 16 inches long');
  const [a, b] = BOARDS.map((id) => boxOf(parts.get(id)));
  assert.ok(a.min.z > b.max.z + 150 || b.min.z > a.max.z + 150, 'with room between them');
  for (const id of BOARDS) {
    const { top, base, edge } = pieces(id);
    near(boxOf(parts.get(id)).min.y, -369, 6, `${id} stands on the ground, where a stock tire touches it`);
    // the flat part between the turned-up ends
    const flat = (o) => every(o).filter(({ p }) => p.y > 0 && p.y < 800);
    assert.ok(
      flat(top).every(({ n }) => n.z > 0.95),
      'the top faces the front of the truck',
    );
    assert.ok(
      flat(base).every(({ n }) => n.z < -0.95),
      'the base faces the back',
    );
    const { uv } = top.geometry.attributes,
      all = every(top),
      nose = all.reduce((q, x, k) => (x.p.y > all[q].p.y ? k : q), 0),
      left = all.reduce((q, x, k) => (x.p.x < all[q].p.x ? k : q), 0);
    assert.ok(uv.getY(nose) > 0.99, 'nose up');
    assert.ok(uv.getX(left) < 0.1, 'the picture reads the right way from the front');
    // at the height of the strip, the edge is between two teeth and reaches the bottom of the slot
    const near1 = every(edge).filter(({ p }) => Math.abs(p.y - high) < 60),
      z = near1.map(({ p }) => p.z);
    assert.ok(Math.min(...z) > middle - 198 && Math.max(...z) < middle + 198, 'inside the last tooth');
    assert.ok(
      z.every((v) => Math.abs(v - middle) > 137),
      'and past the next one',
    );
    const deep = Math.max(...near1.map(({ p }) => p.x));
    assert.ok(deep > strip.min.x + 12 && deep < strip.max.x, `${(deep - strip.min.x).toFixed()} mm into the slot`);
  }
  for (const id of BOARDS_OUT) swing(id, 0);
});

test('nothing on the boards goes through the truck while they stand there', () => {
  for (const id of BOARDS_OUT) swing(id, 1);
  const truck = ['doors', 'body-shell', 'glass', 'door-handles', 'tires', 'tires-at'].map((id) => parts.get(id)),
    side = new THREE.Raycaster();
  for (const id of GEAR.filter((x) => x !== 'board-carriers'))
    for (const o of Object.values(pieces(id)))
      for (const { p } of every(o).filter((_, k) => k % 3 === 0)) {
        side.set(new THREE.Vector3(-2200, p.y, p.z), new THREE.Vector3(1, 0, 0));
        const hit = side.intersectObjects(truck, true)[0];
        if (hit) assert.ok(p.x < hit.point.x, `${id} is ${(p.x - hit.point.x).toFixed(1)} mm into the truck`);
      }
  const [flow, back] = [boxOf(parts.get('bindings-flow')), boxOf(parts.get('board-orca'))];
  assert.ok(
    !flow.intersectsBox(back) && !boxOf(parts.get('bindings-spark')).intersectsBox(boxOf(parts.get('board-bataleon'))),
  );
  for (const id of BOARDS_OUT) swing(id, 0);
});

test('a board on a taller truck still stands on the ground', () => {
  const { groups, ...h } = hinges.get('show-orca');
  for (const g of groups) swingTo(g, h, 1, 110);
  root.updateMatrixWorld(true);
  near(boxOf(parts.get('board-orca')).min.y, -479, 6, 'lower than the truck by as much as the truck went up');
  swing('show-orca', 0);
});

test('they are in the build as gear it arrives with, and search finds them', () => {
  const gear = build.changes.find((c) => c.id === 'snowboards');
  assert.equal(gear.kind, 'gear');
  assert.deepEqual(gear.parts, [...GEAR, 'sno-strip']);
  assert.deepEqual(worn([{ change: gear }]).carried, ['board-carriers']);
  assert.deepEqual(worn([{ change: { ...gear, carried: undefined } }]).carried, []);
  for (const id of GEAR) {
    const p = m.parts.find((x) => x.id === id);
    assert.deepEqual([p.opens, p.puts], [['snowboards', 'bar-front', 'bar-rear'], true]);
  }
  assert.deepEqual(m.parts.find((x) => x.id === 'sno-strip').opens, BOARDS_OUT);
  for (const words of ['snowboard', 'bataleon', 'orca', 'nx2', 'spark'])
    assert.ok(
      find(m, words).parts.some((p) => GEAR.includes(p.id)),
      words,
    );
});
