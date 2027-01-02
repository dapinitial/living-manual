// What you see with the hood open, compared with photos of T1 engine bays. Most sizes are estimates, so these tests hold
// what covers what.
import assert from 'node:assert/strict';
import test from 'node:test';

const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts } = buildDriveline(THREE);
root.updateMatrixWorld(true);
const box = (id) => new THREE.Box3().setFromObject(parts.get(id));
const away = new Set(['hood', 'hood-struts', 'grille-emblem', 'emblem-magnetic']);
const seen = [...parts].filter(([id]) => !away.has(id)).map(([, g]) => g);
// the first thing under a point, looking straight down with the hood open
const under = (x, z, things = seen) =>
  new THREE.Raycaster(new THREE.Vector3(x, 1100, z), new THREE.Vector3(0, -1, 0)).intersectObjects(things, true)[0];

test('the engine keeps its published size: cylinders 90 mm apart, and covers as wide as the photos show', () => {
  const block = box('block'),
    cover = box('engine-cover');
  assert.ok(block.max.z - block.min.z < 464, 'the block is inside the 464 mm the whole engine measures');
  const wide = cover.max.x - cover.min.x;
  assert.ok(wide > 680 && wide < 800, `the covers are ${wide.toFixed(0)} mm wide`);
  assert.ok(box('timing-covers').max.x - box('timing-covers').min.x > 760);
});

test('the manifold shows through the window in the engine cover', () => {
  for (const x of [-100, 0, 100]) assert.equal(under(x, 1740).object.userData.part, 'intake-manifold', `x ${x}`);
});

test('the tops of the front struts are covered when the hood is open', () => {
  const b = box('struts');
  for (const side of [1, -1])
    for (const x of [430, 470, 512, 560, 600])
      for (const z of [1800, 1830, 1865, 1900, 1930]) {
        const hit = under(side * x, z);
        assert.ok(hit.point.y > b.max.y, `x ${side * x}, z ${z}: ${hit.object.userData.part} at ${hit.point.y}`);
      }
});

test('nothing in the open engine bay shows the ground', () => {
  for (let x = -560; x <= 560; x += 40)
    for (let z = 1400; z <= 2560; z += 40) {
      const hit = under(x, z);
      assert.ok(hit, `x ${x}, z ${z} is open to the ground`);
    }
});

test('the coolant tank is on the passenger side, clear of the strut tower and under the hood', () => {
  const tank = box('coolant-tank');
  assert.ok(tank.max.x < -380, 'passenger side');
  for (const x of [tank.min.x, tank.max.x])
    for (const z of [tank.min.z, tank.max.z]) {
      const lid = under(x, z, [parts.get('hood')]);
      if (lid) assert.ok(lid.point.y - 30 > tank.max.y, 'the hood closes over it');
    }
  assert.ok(tank.max.z < box('struts').min.z || tank.min.y > box('struts').max.y);
});

test('the power steering tank is on the driver side and the washer filler on the passenger side', () => {
  assert.ok(box('steering-tank').min.x > 380);
  assert.ok(box('washer-filler').max.x < -380);
  assert.ok(box('steering-tank').min.y > box('struts').max.y, 'on the shelf over the strut');
});

test('the black panel over the radiator curves back along both sides, so the open bay is narrower than the hood', () => {
  const edge = [];
  parts.get('body-shell').traverse((o) => {
    if (o.userData.piece === 'bay seal') edge.push(new THREE.Box3().setFromObject(o));
  });
  assert.equal(edge.length, 1);
  const wide = edge[0].max.x - edge[0].min.x;
  assert.ok(wide > 1340 && wide < 1460, `${wide.toFixed(0)} mm across`);
  assert.ok(edge[0].min.z < 1450 && edge[0].max.z > 2330, 'from the wall behind the engine to the radiator');
});

test('the hood closes over the engine cover, the air boxes and the strut towers', () => {
  const lid = [parts.get('hood')];
  for (const id of [
    'engine-cover',
    'air-boxes',
    'air-box-covers',
    'air-pipes',
    'air-meters',
    'steering-tank',
    'washer-filler',
  ]) {
    // the highest point in each 40 mm square, so a part may follow the slope of the hood
    const high = new Map(),
      p = new THREE.Vector3();
    parts.get(id).traverse((o) => {
      const at = o.geometry?.attributes.position;
      for (let i = 0; i < (at?.count ?? 0); i++) {
        p.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld);
        const key = `${Math.round(p.x / 40)},${Math.round(p.z / 40)}`;
        if (p.y > (high.get(key)?.y ?? -Infinity)) high.set(key, p.clone());
      }
    });
    for (const { x, y, z } of high.values()) {
      const hit = under(x, z, lid);
      if (hit) assert.ok(hit.point.y - 30 > y, `${id} at x ${x.toFixed(0)}, z ${z.toFixed(0)}`);
    }
  }
});

test('the closed hood clears the panel under it', () => {
  const pieces = [];
  parts.get('body-shell').traverse((o) => {
    if (['radiator panel', 'bay seal'].includes(o.userData.piece)) pieces.push(o);
  });
  for (let x = -600; x <= 600; x += 75)
    for (let z = 1500; z <= 2560; z += 20) {
      const lid = new THREE.Raycaster(new THREE.Vector3(x, 1100, z), new THREE.Vector3(0, -1, 0))
          .intersectObject(parts.get('hood'), true)
          .at(-1),
        panel = under(x, z, pieces);
      if (lid && panel)
        assert.ok(
          panel.point.y < lid.point.y,
          `x ${x}, z ${z}: ${(panel.point.y - lid.point.y).toFixed(1)} mm too high`,
        );
    }
});

test('the panel under the hood stays behind the paint, and closes the gap behind the grille', () => {
  const ray = new THREE.Raycaster();
  for (let x = -480; x <= 480; x += 60) {
    // from above and in front, the way you look at an open hood
    for (const back of [6, 12]) {
      let z = 2640;
      const at = () => under(x, z, [parts.get('body-shell')]);
      while (z > 2300 && (!at() || at().object.userData.piece === 'radiator panel')) z -= 2;
      assert.ok(at(), `x ${x}: painted metal at the front`);
      ray.set(new THREE.Vector3(x, at().point.y + 300, z + 300), new THREE.Vector3(0, -1, -1).normalize());
      assert.notEqual(
        ray.intersectObjects(seen, true)[0].object.userData.piece,
        'radiator panel',
        `x ${x}: paint on top`,
      );
      ray.ray.origin.z -= back * 5;
      const hit = ray.intersectObjects(seen, true)[0];
      assert.match(
        hit.object.userData.part,
        /^(body-shell|grille)$/,
        `x ${x}: ${hit.object.userData.part} shows behind the grille`,
      );
    }
  }
});
