// The air filter boxes: two halves on each side with a tall filter between them, and a pipe from each back to the throttle.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const m = JSON.parse(fs.readFileSync(new URL('../site/data/touareg-t1.json', import.meta.url)));
const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts } = buildDriveline(THREE);
root.updateMatrixWorld(true);
// the pieces of one part on one side of the truck
const side = (id, s) => {
  const box = new THREE.Box3();
  parts.get(id).traverse((o) => {
    if (!o.isMesh) return;
    const b = new THREE.Box3().setFromObject(o);
    if (Math.sign(b.getCenter(new THREE.Vector3()).x) === s) box.union(b);
  });
  return box;
};

test('on each side the filter stands between the two halves', () => {
  for (const s of [-1, 1]) {
    const [inner, filter, outer] = ['air-box-covers', 'air-filters', 'air-boxes'].map((id) =>
      side(id, s).getCenter(new THREE.Vector3()),
    );
    assert.ok(Math.abs(inner.x) < Math.abs(filter.x) && Math.abs(filter.x) < Math.abs(outer.x));
    const { x, y, z } = side('air-filters', s).getSize(new THREE.Vector3());
    assert.ok(y > z * 1.6 && z > x * 2, 'tall, half as wide, and thin');
  }
});

test('air can get from the box to the throttle with no gap', () => {
  for (const s of [-1, 1]) {
    const [cover, meter, pipe] = ['air-box-covers', 'air-meters', 'air-pipes'].map((id) => side(id, s));
    assert.ok(meter.max.z >= cover.min.z - 2, 'the sensor is on the back of the box');
    assert.ok(pipe.max.z >= meter.min.z - 2, 'the pipe is on the sensor');
  }
  const pipes = new THREE.Box3().setFromObject(parts.get('air-pipes'));
  assert.ok(pipes.intersectsBox(new THREE.Box3().setFromObject(parts.get('throttle'))));
});

test('whatever hides behind the boxes also waits for the new pieces', () => {
  for (const p of m.parts.filter((x) => x.behind?.includes('air-boxes')))
    for (const id of ['air-box-covers', 'air-filters', 'air-pipes']) assert.ok(p.behind.includes(id), `${p.id}: ${id}`);
});

// The owner says the front of the engine lines up with the front of the air boxes, with two to three inches from there to the
// radiator. Photos of other trucks show the same. The electric fans stand in that space.
test('the front of the engine is level with the air boxes, and two to three inches behind the radiator', () => {
  const box = (id) => new THREE.Box3().setFromObject(parts.get(id));
  const level = box('timing-covers').max.z - box('air-box-covers').max.z;
  assert.ok(Math.abs(level) < 25, `${level.toFixed()} mm from the front of the boxes`);
  // the radiator without its hoses, against every piece of its neighbors
  const core = new THREE.Box3();
  parts.get('radiator').traverse((o) => {
    if (o.isMesh && o.geometry.type !== 'TubeGeometry') core.union(new THREE.Box3().setFromObject(o));
  });
  const gap = core.min.z - box('crank-pulley').max.z;
  assert.ok(gap >= 50 && gap <= 76, `${gap.toFixed()} mm from the engine to the radiator`);
  for (const id of ['crank-pulley', 'drive-belt', 'alternator-pulley', 'ac-compressor', 'timing-covers'])
    assert.ok(box(id).max.z < box('fans').min.z - 10, `${id} clears the fans`);
  for (const id of [
    'air-box-covers',
    'air-boxes',
    'subframe-front',
    'sway-bar',
    'steering-rack',
    'front-diff',
    'fans',
    'winch',
  ])
    parts.get(id)?.traverse((o) => {
      if (o.isMesh) assert.ok(!core.intersectsBox(new THREE.Box3().setFromObject(o)), `${id} runs into the radiator`);
    });
});
