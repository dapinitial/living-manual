// The top of the engine, held to the catalog drawings for engine AXQ.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const m = JSON.parse(fs.readFileSync(new URL('../site/data/touareg-t1.json', import.meta.url), 'utf8'));
const { root, parts } = buildDriveline(THREE);
root.updateMatrixWorld(true);
const box = (o) => new THREE.Box3().setFromObject(typeof o === 'string' ? parts.get(o) : o);
const pieces = (id, piece) => {
  const found = [];
  parts.get(id).traverse((o) => o.userData.piece === piece && found.push(o));
  return found;
};

test('24 bolts hold the two valve covers, 12 on each', () => {
  const bolts = pieces('cam-covers', 'cover bolt');
  assert.equal(bolts.length, 24);
  assert.equal(bolts.filter((b) => box(b).min.x > 0).length, 12);
});

test('the oil filler is on the driver side valve cover, and stays when the engine covers come off', () => {
  const [cap] = pieces('cam-covers', 'oil cap');
  assert.ok(box(cap).min.x > 0);
  assert.ok(box(cap).intersectsBox(box(pieces('cam-covers', 'filler neck')[0])), 'the cap is on its neck');
  assert.equal(pieces('engine-cover', 'oil cap').length, 0);
});

test('every spark plug has a coil, and every coil has a plate and a seal under it', () => {
  assert.equal(pieces('coils', 'coil').length, 8);
  assert.equal(pieces('coil-plates', 'plate').length, 8);
  assert.equal(pieces('coil-plates', 'seal').length, 8);
  const top = m.diagrams.find((d) => d.id === 'engine-top').items.map((i) => i.part);
  assert.deepEqual(top.slice(0, 4), ['coils', 'coil-plates', 'spark-plugs', 'cam-covers']);
});

test('the oil pressure switch is in the filter housing, and the oil level sensor is under the pan', () => {
  const s = box('oil-pressure-switch');
  assert.ok(s.intersectsBox(box('oil-filter')) && s.max.x < 0);
  const l = box('oil-level-sensor'),
    pan = box('oil-pan');
  assert.ok(l.intersectsBox(pan) && l.min.y < pan.min.y);
  assert.ok(!l.intersectsBox(box('oil-drain-plug')));
});

test('taken apart, each layer clears the one under it, in the order it comes off', () => {
  // how far up the driver side cylinders each layer reaches, once it has moved out
  const reach = (id) => {
    const wing = parts.get(id).userData.wings[0],
      bank = wing.g.children[0],
      back = bank.matrixWorld.clone().invert(),
      v = new THREE.Vector3(),
      out = Math.hypot(wing.x, wing.y);
    let low = Infinity,
      high = -Infinity;
    bank.traverse((o) => {
      if (!o.isMesh || ['oil cap', 'filler neck'].includes(o.userData.piece)) return;
      const at = o.geometry.attributes.position;
      for (let i = 0; i < at.count; i++) {
        const y = v.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld).applyMatrix4(back).y + out;
        low = Math.min(low, y);
        high = Math.max(high, y);
      }
    });
    return { low, high };
  };
  const up = ['pistons', 'head-gaskets', 'heads', 'camshafts', 'cam-covers', 'spark-plugs', 'coil-plates', 'coils'];
  for (let i = 1; i < up.length; i++)
    assert.ok(reach(up[i]).low >= reach(up[i - 1]).high, `${up[i]} clears ${up[i - 1]}`);
});
