// The things in the yard that the truck can knock over.
import assert from 'node:assert/strict';
import test from 'node:test';
import { drive, parked } from '../site/drive.js';
import { beam, buildYard, hookUp, KINDS, layOut, meet, TRUCK, tow, tumble, upright } from '../site/yard.js';

const THREE = await import('../site/vendor/three/three.module.min.js');
const run = (things, seconds, truck, input) => {
  for (let i = 0; i < seconds * 60; i++) {
    if (truck) {
      drive(truck, { gas: 0, steer: 0, brake: false, ...input }, 1 / 60);
      meet(truck, things);
    }
    tumble(things, 1 / 60);
  }
};
const gapTo = (t) => {
  // how far a thing is from the parked truck
  const x = Math.max(Math.abs(t.x) - TRUCK.half, 0),
    z = Math.max(TRUCK.back - t.z, t.z - TRUCK.front, 0);
  return Math.hypot(x, z) - KINDS[t.kind].round;
};
const alone = (kind, x, z) => {
  const t = structuredClone(layOut().find((i) => i.kind === kind && !i.on.length));
  return Object.assign(t, { x, z });
};

test('nothing starts inside the truck or inside another thing', () => {
  const all = layOut();
  assert.ok(all.length > 20);
  for (const t of all) assert.ok(gapTo(t) > 1, `${t.kind} at ${t.x}, ${t.z}`);
  for (const [i, a] of all.entries())
    for (const b of all.slice(i + 1)) {
      const flat = Math.hypot(a.x - b.x, a.z - b.z),
        up = Math.abs(a.y - b.y);
      assert.ok(
        flat > KINDS[a.kind].round * 0.95 + KINDS[b.kind].round * 0.95 || up > KINDS[a.kind].tall * 0.98,
        `${a.kind} and ${b.kind}`,
      );
    }
});

test('everything stands still until something touches it', () => {
  const all = layOut(),
    was = structuredClone(all);
  run(all, 3);
  assert.deepEqual(all, was);
});

test('a cone that is hit flies, comes down, and lies still on the ground', () => {
  const cone = alone('cone', 0, 8),
    truck = parked();
  run([cone], 4, truck, { gas: 1 });
  assert.ok(cone.z > 8.5, `it was thrown: ${cone.z}`);
  assert.ok(!upright(cone), 'it fell over');
  run([cone], 10);
  assert.ok(cone.asleep, 'it came to rest');
  assert.ok(cone.y > 0 && cone.y < KINDS.cone.tall, `on the ground: ${cone.y}`);
});

test('the pile of boxes comes down when its bottom row goes', () => {
  const all = layOut().filter((t) => t.kind === 'box'),
    top = all.reduce((a, b) => (b.y > a.y ? b : a)),
    high = top.y,
    mid = all.filter((t) => t.y < 0.5).reduce((s, t, _, l) => s + t.x / l.length, 0),
    z = all[0].z,
    truck = Object.assign(parked(), { x: mid, z: z - 9 });
  run(all, 4, truck, { gas: 1 });
  run(all, 8);
  assert.ok(top.y < high - 0.5, `${top.y} was ${high}`);
  assert.ok(
    all.every((t) => t.asleep),
    'all still again',
  );
});

test('nothing sinks into the ground or flies off for good, however hard it is hit', () => {
  const all = layOut(),
    truck = parked();
  let t = 0;
  const check = () => {
    for (const i of all) {
      assert.ok(Number.isFinite(i.x + i.y + i.z), i.kind);
      assert.ok(i.y > 0.02, `${i.kind} sank to ${i.y}`);
      assert.ok(i.y < 9, `${i.kind} flew to ${i.y}`);
    }
  };
  while (t < 40) {
    run(all, 0.5, truck, { gas: 1, steer: Math.sin(t * 0.7) });
    check();
    t += 0.5;
  }
  run(all, 15);
  check();
  assert.ok(
    all.every((i) => i.asleep),
    'everything stops in the end',
  );
});

test('a barrel slows the truck more than a cone', () => {
  const after = (kind) => {
    const truck = parked();
    run([alone(kind, 0, 12)], 2.6, truck, { gas: 1 });
    return truck.speed;
  };
  assert.ok(after('barrel') < after('cone'), 'heavier');
});

test('the truck does not drive through what it pushes', () => {
  const barrel = alone('barrel', 0, 6),
    truck = parked();
  for (let i = 0; i < 240; i++) {
    run([barrel], 1 / 60, truck, { gas: 0.5 });
    const c = Math.cos(truck.yaw),
      s = Math.sin(truck.yaw),
      [dx, dz] = [barrel.x - truck.x, barrel.z - truck.z],
      local = { x: dx * c - dz * s, z: dx * s + dz * c };
    const deep = Math.abs(local.x) < TRUCK.half && local.z > TRUCK.back && local.z < TRUCK.front;
    assert.ok(!deep || barrel.y > TRUCK.hood, `inside at ${local.x}, ${local.z}`);
  }
});

test('the yard is light enough to draw, shows only while driving, and can be set up again', () => {
  const yard = buildYard(THREE);
  let triangles = 0;
  yard.group.traverse((o) => {
    if (o.isMesh) triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
  });
  assert.ok(triangles < 40000, `${triangles}`);
  assert.equal(yard.group.visible, false);
  yard.show(true);
  assert.equal(yard.group.visible, true);
  const was = structuredClone(yard.things),
    truck = Object.assign(parked(), { x: was[0].x, z: was[0].z - 5 });
  for (let i = 0; i < 180; i++) {
    drive(truck, { gas: 1, steer: 0, brake: false }, 1 / 60);
    yard.step(truck, 1 / 60);
  }
  assert.notDeepEqual(yard.things, was);
  assert.ok(yard.down() > 0);
  yard.setUp();
  assert.deepEqual(yard.things, was);
  assert.equal(yard.down(), 0);
});

test('the headlights light what is in front of the truck, and not what is behind it', () => {
  const at = parked();
  assert.ok(beam(at, { x: 0, z: 8 }) > 0.5);
  assert.ok(beam(at, { x: 0, z: 30 }) < beam(at, { x: 0, z: 8 }), 'weaker farther out');
  assert.equal(beam(at, { x: 0, z: -8 }), 0);
  assert.equal(beam(at, { x: 12, z: 3 }), 0);
  at.yaw = Math.PI;
  assert.ok(beam(at, { x: 0, z: -8 }) > 0.5, 'it turns with the truck');
});

test('a log on the strap knocks things aside along its whole length, and misses what is past its ends', () => {
  const dragged = (kind, side) => {
    const log = alone('log', 0, -1.5),
      thing = Object.assign(alone(kind, side, 1), { id: 999 }),
      truck = Object.assign(parked(), { z: 5 }),
      things = [log, thing],
      strap = hookUp(truck, [log]);
    for (let i = 0; i < 240; i++) {
      drive(truck, { gas: 0.5, steer: 0, brake: false }, 1 / 60);
      tow(truck, strap, things, 1 / 60);
      tumble(things, 1 / 60);
    }
    assert.ok(log.z > 5, 'the log came along');
    return Math.hypot(thing.x - side, thing.z - 1);
  };
  for (const kind of ['cone', 'box', 'barrel', 'tire']) {
    for (const side of [-1.2, -0.6, 0, 0.6, 1.2])
      assert.ok(dragged(kind, side) > 0.15, `${kind} ${side} m from the middle stayed where it was`);
    assert.equal(dragged(kind, 1.9), 0, `${kind} past the end of the log`);
  }
});

test('the truck hits the end of a log as well as its middle', () => {
  const log = alone('log', TRUCK.half + 1.1, 6),
    truck = parked();
  run([log], 2, truck, { gas: 0.5 });
  assert.ok(Math.hypot(log.x - TRUCK.half - 1.1, log.z - 6) > 0.1, 'its end was in the way');
});
