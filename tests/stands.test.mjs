// A truck that has to be off the ground shows that way: on stands at the front, with the rear wheels chocked.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { AXLE } from '../site/corners.js';
import { pose, setup } from '../site/pose.js';
import { buildStands, CHOCK, GAP, jackedUp, LIFT, steered } from '../site/stands.js';

const m = JSON.parse(fs.readFileSync(new URL('../site/data/touareg-t1.json', import.meta.url)));
const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts } = buildDriveline(THREE);
root.updateMatrixWorld(true);
const job = (id) => m.jobs.find((j) => j.id === id),
  near = (a, b, by, why) => assert.ok(Math.abs(a - b) <= by, `${why}: ${a} and ${b}`),
  R = 369;

test('a job that says to raise the front on stands shows it, until the step that lowers the truck', () => {
  const told = m.jobs.filter((j) => j.steps.some((s) => /chock the rear wheels/i.test(s.text)));
  assert.deepEqual(told.map((j) => j.id).sort(), ['alternator', 'front-brakes', 'oil-change', 'upper-arms']);
  for (const { id, steps } of told) {
    const up = steps.findIndex((s) => /chock the rear wheels/i.test(s.text)),
      down = steps.findIndex((s, i) => i > up && /lower the truck/i.test(s.text));
    assert.ok(down > up, id);
    for (const i of steps.keys()) assert.equal(setup(steps, i).raised, i >= up && i < down, `${id}, step ${i + 1}`);
  }
});

test('the front wheels are turned from the step that says so, and straight again before the truck comes down', () => {
  const { steps } = job('alternator'),
    turn = steps.findIndex((s) => /turn the front wheels/i.test(s.text));
  assert.equal(setup(steps, turn - 1).steer, 0);
  assert.equal(setup(steps, turn).steer, 1, 'to the driver side, as the owner turned them');
  // the owner did it at Xtra level, so the stands are our advice and never credited to them
  assert.notEqual(steps[turn].source, 'owner');
  assert.match(steps[turn].text, /Xtra level/);
  assert.notEqual(setup(steps, turn + 3).steer, 0);
  assert.equal(setup(steps, steps.length - 1).steer, 0);
  assert.equal(setup(steps, -1).steer, 0);
});

test('only the passenger side air box comes off, and it has a step of its own to go back on', () => {
  const { steps } = job('alternator'),
    off = steps.findIndex((s) => s.takes?.includes('air-boxes')),
    on = steps.findIndex((s) => s.fits?.includes('air-boxes'));
  assert.match(steps[off].title, /passenger side air box/i);
  assert.match(steps[on].title, /passenger side air box/i);
  for (const id of steps[off].takes) {
    assert.equal(pose(steps, off).get(id).side, -1, id);
    assert.equal(pose(steps, on).get(id).gone, 0, id);
    assert.deepEqual(
      parts
        .get(id)
        .userData.wings.map((w) => w.side)
        .sort(),
      [-1, 1],
      `${id} has two sides`,
    );
  }
});

test('the rear wheels stay on the ground and the front ones clear it', () => {
  const at = jackedUp(1),
    y = (z) => at.y - z * Math.sin(at.pitch);
  near(y(AXLE.rear), 0, 0.01, 'rear');
  near(y(AXLE.front), GAP, 0.01, 'front');
  const flat = jackedUp(0);
  for (const v of Object.values(flat)) near(v, 0, 1e-9, 'flat');
});

test('each stand meets the bottom of the truck, behind the front wheel', () => {
  const ray = new THREE.Raycaster();
  for (const side of [-1, 1]) {
    ray.set(new THREE.Vector3(side * LIFT.x, -900, LIFT.z), new THREE.Vector3(0, 1, 0));
    near(ray.intersectObject(root, true)[0].point.y, LIFT.y, 4, 'underside');
  }
  assert.ok(LIFT.z < AXLE.front - R - 100);
});

test('the chocks sit on the ground and touch the rear tires without cutting into them', () => {
  const { group, set } = buildStands(THREE);
  set({ up: 1, tops: [0.1, 0.1], tires: 0 });
  group.updateMatrixWorld(true);
  const p = new THREE.Vector3();
  let seen = 0;
  group.traverse((o) => {
    if (o.userData.piece !== 'chock') return;
    seen++;
    let close = Number.POSITIVE_INFINITY,
      low = Number.POSITIVE_INFINITY;
    o.traverse((c) => {
      if (!c.isMesh) return;
      const { position } = c.geometry.attributes;
      for (let i = 0; i < position.count; i++) {
        p.fromBufferAttribute(position, i).applyMatrix4(c.matrixWorld).multiplyScalar(1000);
        close = Math.min(close, Math.hypot(p.y, p.z - AXLE.rear));
        low = Math.min(low, p.y);
      }
    });
    near(close, R, 4, 'the tire');
    near(low, -R, 1, 'the ground');
  });
  assert.equal(seen, 4, 'in front of and behind both rear wheels');
  assert.ok(CHOCK.high > 90);
});

test('a turned wheel swings around its ball joints, the same way on both sides', () => {
  for (const side of [-1, 1]) {
    const turn = steered(THREE, new THREE.Matrix4(), side, AXLE.front, 0.5),
      hub = new THREE.Vector3(side * 735, 0, AXLE.front).applyMatrix4(turn),
      ahead = new THREE.Vector3(side * 735, 0, AXLE.front + 300).applyMatrix4(turn);
    near(hub.x, side * 735, 0.01, 'the joint stays');
    assert.ok(ahead.x - side * 735 > 100, 'the front of both tires goes toward the driver side');
  }
});
