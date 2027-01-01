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
