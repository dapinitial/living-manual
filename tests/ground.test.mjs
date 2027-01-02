// The floor under the truck on the home page.
import assert from 'node:assert/strict';
import test from 'node:test';
import { marks } from '../site/arrive.js';
import { buildGround, floorSeen, GROUND } from '../site/ground.js';

const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');

test('the floor shows under the whole truck, and never in the way of a look from below or a truck in pieces', () => {
  const home = { mode: 'outside', up: 0.2, open: 0 };
  assert.equal(floorSeen(home), 1);
  assert.equal(floorSeen({ ...home, up: -0.3 }), 0, 'from below');
  assert.equal(floorSeen({ ...home, open: 0.5 }), 0, 'taken apart');
  assert.equal(floorSeen({ ...home, mode: 'under' }), 0, 'another page');
});

test('there are no tire marks until the truck has rolled in', () => {
  const ground = buildGround(THREE),
    strips = ground.scene.children.find((o) => o.geometry.attributes.mark),
    { time } = strips.material.uniforms;
  assert.ok(time.value < Math.min(...marks().flatMap((k) => k.points.map((p) => p.when))));
  ground.at({ x: 0, z: 0, yaw: 0 }, 1);
  assert.equal(time.value, 1);
});

test('the tires stand on the floor', () => {
  const { parts } = buildDriveline(THREE);
  const low = new THREE.Box3().setFromObject(parts.get('tires')).min.y / 1000;
  assert.ok(Math.abs(low - GROUND) < 0.004, `${low}`);
});

test('while you drive the floor goes with the truck and reaches much farther, and then it goes back', () => {
  const ground = buildGround(THREE),
    floor = ground.scene.children[0],
    { middle, reach, truck } = floor.material.uniforms,
    was = { x: middle.value.x, y: middle.value.y, reach: reach.value };
  ground.follow({ x: 30, z: -12, yaw: 1 });
  assert.deepEqual([truck.value.x, truck.value.y, truck.value.z], [30, -12, 1]);
  assert.ok(Math.hypot(middle.value.x - 30, middle.value.y + 12) < 1, 'under the truck');
  assert.ok(Math.hypot(floor.position.x - 30, floor.position.z + 12) < 1);
  assert.ok(reach.value > 6);
  ground.follow(null);
  assert.deepEqual({ x: middle.value.x, y: middle.value.y, reach: reach.value }, was);
  assert.deepEqual([truck.value.x, truck.value.y, truck.value.z], [0, 0, 0]);
});

test('scraping tires draw a mark behind them, a new mark does not join an old one, and it never runs out of room', () => {
  const { scene, mark, follow } = buildGround(THREE),
    trail = scene.getObjectByName('trail'),
    drawn = () => trail.geometry.attributes.dark.array.filter((v) => v > 0).length / 4;
  assert.equal(drawn(), 0);
  mark([[0, 0]], 1);
  assert.equal(drawn(), 0, 'one spot is not a line');
  mark([[0, 0.3]], 1);
  assert.equal(drawn(), 1);
  mark([[0, 0.6]], 0);
  mark([[9, 9]], 1);
  assert.equal(drawn(), 1, 'the tire was off the brakes in between');
  for (let i = 0; i < 5000; i++) mark([[9, 9 + i * 0.3]], 1);
  assert.ok(drawn() <= trail.geometry.attributes.position.count / 4);
  follow(null);
  assert.equal(drawn(), 0, 'gone once the truck is parked');
});

test('the headlights light the floor only while you drive', () => {
  const ground = buildGround(THREE),
    { lamp } = ground.scene.children[0].material.uniforms;
  assert.equal(lamp.value, 0);
  ground.follow({ x: 0, z: 0, yaw: 0 }, 0.8);
  assert.equal(lamp.value, 0.8);
  ground.follow(null);
  assert.equal(lamp.value, 0);
});
