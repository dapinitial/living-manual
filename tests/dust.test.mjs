// Gravel and dust: they come off the tires, only while the truck is moving, and are gone when it has stopped.
import assert from 'node:assert/strict';
import test from 'node:test';
import { AXLES, departing, SHOW, STOP, sliding } from '../site/arrive.js';
import { thrown } from '../site/dust.js';

test('every piece starts under a tire, while the truck is moving', () => {
  for (const [way, at] of [
    ['in', sliding],
    ['out', departing],
  ])
    for (const list of Object.values(thrown[way])) {
      assert.ok(list.length > 50);
      for (const p of list) {
        const truck = at(p.born),
          far = Math.min(
            ...AXLES.flatMap((z) =>
              [-0.82, 0.82].map((x) => {
                const [c, s] = [Math.cos(truck.yaw), Math.sin(truck.yaw)];
                return Math.hypot(truck.x + x * c + z * s - p.from[0], truck.z - x * s + z * c - p.from[2]);
              }),
            ),
          );
        assert.ok(far < 0.001, `${far} m from a tire`);
      }
    }
});

test('sliding in, it is thrown ahead; driving off, behind; and the air is clear at the end', () => {
  const along = (list, at) =>
    list.reduce((sum, p) => sum + p.fling[0] * Math.sin(at(p.born).push) + p.fling[2] * Math.cos(at(p.born).push), 0);
  assert.ok(along(thrown.in.grit, sliding) > 0 && along(thrown.out.grit, departing) > 0);
  const way = sliding(1);
  assert.ok(way.push < 0, 'the way it travels');
  for (const p of [...thrown.in.grit, ...thrown.in.haze]) {
    assert.ok(p.born <= STOP && p.born + p.life <= SHOW && p.life > 0);
    assert.ok(p.fling[1] > 0, 'upward');
  }
});
