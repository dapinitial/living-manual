// Moving the view by hand: sliding it, and looking and moving around from a seat.
import assert from 'node:assert/strict';
import test from 'node:test';
import { buildDriveline } from '../site/driveline.js';
import { gaze, pan, SEATS, step } from '../site/move.js';
import * as THREE from '../site/vendor/three/three.module.min.js';

const near = (a, b, why) => assert.ok(Math.abs(a - b) < 1e-9, `${why}: ${a}, not ${b}`);

test('sliding the view moves the truck with the hand, from the front, the back and above', () => {
  const front = { x: 0, y: 0.3, z: 0, r: 5, a: 0, e: 0 };
  pan(front, 100, 0, 0.01);
  near(front.x, -1, 'from the front, a drag to the right moves the camera to its left');
  const back = { x: 0, y: 0.3, z: 0, r: 5, a: Math.PI, e: 0 };
  pan(back, 100, 0, 0.01);
  near(back.x, 1, 'from the back it is the other way around');
  pan(back, 0, 50, 0.01);
  near(back.y, 0.8, 'a drag down raises the camera');
  const top = { x: 0, y: 0.3, z: 0, r: 5, a: 0, e: Math.PI / 2 };
  pan(top, 0, 50, 0.01);
  near(top.y, 0.3, 'from above, a drag down does not change the height');
  near(top.z, -0.5, 'it moves along the truck');
});

test('the view cannot be slid so far that the truck is lost', () => {
  const at = { x: 0, y: 0.3, z: 0, r: 5, a: 0, e: 0 };
  for (let i = 0; i < 100; i++) pan(at, 900, 900, 0.01);
  assert.ok(Math.abs(at.x) <= 3 && at.y <= 3 && Math.abs(at.z) <= 4);
});

test('from a seat, a drag turns the head and never goes past straight up', () => {
  const at = { ...SEATS.driver };
  gaze(at, 100, 0);
  assert.ok(at.a > SEATS.driver.a, 'a drag to the right looks to the left, where the scene is pulled from');
  gaze(at, 0, 9000);
  assert.ok(at.e > -1.5 && at.e < -1.3, 'a drag down looks up');
});

test('from a seat, a step goes the way you look, level, and stays inside the cabin', () => {
  const at = { ...SEATS.back };
  const { x, y, z } = at;
  step(at, 0.1, 0);
  near(at.z, z + 0.1, 'ahead');
  near(at.y, y, 'level');
  step(at, 0, 0.1);
  near(at.x, x - 0.1, 'to the right, which is the passenger side');
  for (let i = 0; i < 100; i++) step(at, 1, 1);
  assert.ok(at.z < 0.8 && at.x > -0.7, 'not through the dash or a door');
});

test('nobody sits inside a seat, the headliner or the steering wheel', () => {
  const { parts, root } = buildDriveline(THREE);
  root.updateMatrixWorld(true);
  const things = ['seats-front', 'seats-rear', 'steering-wheel', 'headliner', 'dashboard', 'console'].map((id) =>
    parts.get(id),
  );
  for (const [id, { x, y, z }] of Object.entries(SEATS)) {
    const eye = new THREE.Vector3(x, y, z).multiplyScalar(1000);
    for (const way of [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
      [0, -1, 0],
      [0, 0, 1],
      [0, 0, -1],
    ]) {
      const [hit] = new THREE.Raycaster(eye, new THREE.Vector3(...way), 0, 75).intersectObjects(things, true);
      assert.ok(!hit, `${id}: ${hit?.object.userData.part} is ${hit?.distance.toFixed(0)} mm away`);
    }
  }
});
