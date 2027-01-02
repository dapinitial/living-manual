// Driving the truck around: how it goes, turns and stops, and what happens to the things it hits.
import assert from 'node:assert/strict';
import test from 'node:test';
import { TIRE } from '../site/arrive.js';
import { RIDE, rideOn } from '../site/corners.js';
import { bump, drive, lensFor, parked, rest, TOP, VIEWS } from '../site/drive.js';
import { LOCK } from '../site/stands.js';

const THREE = await import('../site/vendor/three/three.module.min.js');

const go = (at, input, seconds, each) => {
  for (let i = 0; i < seconds * 60; i++) {
    drive(at, { gas: 0, steer: 0, brake: false, ...input }, 1 / 60);
    each?.(at);
  }
  return at;
};
const near = (a, b, by, why) => assert.ok(Math.abs(a - b) <= by, `${why}: ${a} and ${b}`);

test('it pulls away, tops out, and the brakes stop it for good', () => {
  const at = go(parked(), { gas: 1 }, 2);
  assert.ok(at.z > 5, `it went forward: ${at.z}`);
  near(at.x, 0, 1e-9, 'straight');
  go(at, { gas: 1 }, 20);
  assert.ok(at.speed <= TOP && at.speed > TOP * 0.9, `${at.speed}`);
  go(at, { gas: -1 }, 0.5);
  assert.ok(at.speed > 0, 'backing up brakes first');
  go(at, { brake: true }, 5);
  assert.equal(at.speed, 0);
  assert.ok(rest(at));
});

test('let go and it rolls to a stop by itself', () => {
  const at = go(go(parked(), { gas: 1 }, 2), {}, 25);
  assert.equal(at.speed, 0);
  assert.ok(rest(at));
});

test('it backs up, slower than it goes forward', () => {
  const at = go(parked(), { gas: -1 }, 8);
  assert.ok(at.z < -5 && at.speed < 0 && at.speed > -TOP / 2, `${at.speed}`);
});

test('steering turns the truck only while it rolls, to the side you steer, and the other way in reverse', () => {
  const still = go(parked(), { steer: 1 }, 2);
  assert.equal(still.yaw, 0);
  near(still.steer, LOCK, 0.01, 'the wheels still turn');
  const left = go(parked(), { gas: 0.4, steer: 1 }, 2);
  assert.ok(left.yaw > 0.1 && left.x > 0, 'left is the driver side');
  assert.ok(go(parked(), { gas: 0.4, steer: -1 }, 2).yaw < -0.1);
  assert.ok(go(parked(), { gas: -1, steer: 1 }, 2).yaw < -0.1, 'backing up');
});

test('the wheels roll as far as the truck goes', () => {
  const at = parked();
  let far = 0,
    was = { x: 0, z: 0 };
  go(at, { gas: 0.6 }, 3, (now) => {
    far += Math.hypot(now.x - was.x, now.z - was.z);
    was = { x: now.x, z: now.z };
  });
  near(at.turn * TIRE, far, 0.05, 'rolled');
});

test('the nose rises pulling away and dips braking, it leans out of a turn, and it settles level', () => {
  const at = parked();
  let high = 0,
    low = 0,
    lean = 0;
  go(at, { gas: 1 }, 2, (s) => {
    high = Math.min(high, s.pitch);
  });
  go(at, { brake: true }, 1, (s) => {
    low = Math.max(low, s.pitch);
  });
  go(at, { gas: 1 }, 1.5);
  go(at, { gas: 1, steer: 1 }, 1, (s) => {
    lean = Math.max(lean, s.roll);
  });
  assert.ok(high < -0.004 && low > 0.01 && lean > 0.01, `${high} ${low} ${lean}`);
  assert.ok(low < 0.06 && lean < 0.09, 'never so far it looks broken');
  go(at, { brake: true }, 8);
  for (const k of ['pitch', 'roll', 'heave']) near(at[k], 0, 1e-3, k);
});

test('the hand brake in a turn lets the back slide out', () => {
  const run = (input) => {
    const at = go(parked(), { gas: 1 }, 4);
    let most = 0;
    go(at, { steer: 1, ...input }, 1, (s) => {
      most = Math.max(most, Math.abs(s.slide));
    });
    return most;
  };
  const grip = run({}),
    loose = run({ brake: true });
  assert.ok(grip < 1, `it holds the road: ${grip}`);
  assert.ok(loose > grip + 1, `it slides: ${loose}`);
});

test('a long frame gives the same drive as short ones', () => {
  const [a, b] = [parked(), parked()];
  for (let i = 0; i < 120; i++) drive(a, { gas: 1, steer: 0.3, brake: false }, 1 / 60);
  for (let i = 0; i < 40; i++) drive(b, { gas: 1, steer: 0.3, brake: false }, 1 / 20);
  near(a.z, b.z, 0.05, 'z');
  near(a.yaw, b.yaw, 0.01, 'yaw');
});

test('a hit slows the truck and rocks it, and it never hits hard enough to throw it', () => {
  const at = go(parked(), { gas: 1 }, 4),
    was = at.speed;
  bump(at, { x: 0, z: -4000 });
  assert.ok(at.speed < was && at.speed > 0, `${at.speed}`);
  let rock = 0;
  go(at, { gas: 1 }, 1, (s) => {
    rock = Math.max(rock, Math.abs(s.pitch));
  });
  assert.ok(rock > 0.005 && rock < 0.08, `${rock}`);
});

test('there are views from outside and from inside', () => {
  assert.ok(VIEWS.some((v) => v.inside) && VIEWS.some((v) => !v.inside));
  assert.equal(new Set(VIEWS.map((v) => v.id)).size, VIEWS.length);
});

test('a tall, narrow screen gets a wider lens, so you still see the road from the seat', () => {
  const seat = VIEWS.find((v) => v.inside);
  assert.equal(lensFor(seat, 1.6), seat.fov);
  assert.ok(lensFor(seat, 0.46) > seat.fov + 10);
  assert.ok(lensFor(seat, 0.1) <= 95, 'never a fisheye');
});

test('a moment of no time at all changes nothing', () => {
  const at = go(parked(), { gas: 1, steer: 0.5 }, 1),
    was = structuredClone(at);
  drive(at, { gas: 1, steer: 1, brake: false }, 0);
  assert.deepEqual(at, was);
});

test('a raised truck keeps its wheels round their own middle as they roll', () => {
  const row = new THREE.Matrix4(),
    middle = new THREE.Vector3();
  for (const higher of [-60, 0, 75])
    for (let turn = 0; turn < 7; turn += 0.5) {
      const wheel = new THREE.Object3D();
      wheel.rotation.x = turn;
      wheel.updateMatrix();
      middle.setFromMatrixPosition(rideOn(wheel.matrix, row, RIDE.wheels, higher));
      assert.ok(Math.abs(middle.y + higher) < 1e-6 && Math.abs(middle.z) < 1e-6, `${higher} up, turned ${turn}`);
    }
});

test('at any speed the five spokes are seen to roll forward, and never to stand still or run backward', () => {
  const at = parked(),
    spoke = (Math.PI * 2) / 5;
  let last = 0;
  for (let i = 0; i < 60 * 12; i++) {
    drive(at, { gas: 1, steer: 0, brake: false }, 1 / 60);
    const by = at.turns[0] - last;
    last = at.turns[0];
    assert.ok(by > 0 && by < spoke * 0.3, `${by} in one picture at ${at.speed}`);
  }
  assert.ok(at.speed > 15, 'it got up to speed');
});
