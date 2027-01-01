// The sunroof, the antenna and the headliner, compared with photos of T1 roofs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { find } from '../site/search.js';

const m = JSON.parse(fs.readFileSync(new URL('../site/data/touareg-t1.json', import.meta.url)));
const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { swingTo } = await import('../site/corners.js');
const { hull } = await import('../site/body.js');
const { root, parts, hinges } = buildDriveline(THREE);
root.updateMatrixWorld(true);
const box = (id) => new THREE.Box3().setFromObject(parts.get(id));
const look = (x, z, down, ids) =>
  new THREE.Raycaster(
    new THREE.Vector3(x, down ? 1600 : 900, z),
    new THREE.Vector3(0, down ? -1 : 1, 0),
  ).intersectObjects(
    ids.map((id) => parts.get(id)),
    true,
  )[0]?.object.userData.part;

test('the sunroof is glass set in the roof, in front of the grooves', () => {
  const b = box('sunroof');
  assert.ok(Math.abs(b.min.z + 20) < 30, `the back edge is at ${b.min.z}`);
  assert.ok(b.max.z < 560 && b.max.x < 500, 'between the tracks for the cross bars');
  assert.ok(b.max.y < hull.top(0) + 12, 'level with the roof when it is shut');
  for (const [x, z] of [
    [0, 240],
    [380, 240],
    [-200, 30],
  ])
    assert.equal(look(x + 0.5, z + 0.5, true, ['sunroof', 'body-shell']), 'sunroof');
  const metal = new THREE.Raycaster(new THREE.Vector3(0.5, 1600, 240.5), new THREE.Vector3(0, -1, 0), 0, 600);
  assert.equal(metal.intersectObject(parts.get('body-shell'), true).length, 0, 'there is an opening under the glass');
});

test('the back of the sunroof tilts up about 45 mm, as it does in two photos', () => {
  const { groups, ...h } = hinges.get('sunroof');
  const edge = () => box('sunroof').max.y;
  const shut = edge();
  for (const g of groups) swingTo(g, h, 1);
  root.updateMatrixWorld(true);
  const up = edge() - shut;
  for (const g of groups) swingTo(g, h, 0);
  root.updateMatrixWorld(true);
  assert.ok(up > 25 && up < 60, `${up.toFixed(0)} mm`);
  assert.deepEqual(m.parts.find((p) => p.id === 'sunroof').opens, ['sunroof']);
});

test('the antenna is in the middle of the roof, behind the cross bars, and leans back', () => {
  const b = box('roof-antenna'),
    bars = new THREE.Box3().setFromObject(hinges.get('bar-rear').groups[0]);
  assert.ok(Math.abs(b.min.x + b.max.x) < 2);
  assert.ok(b.max.z < bars.min.z && b.min.z > -1520, 'behind the bars and on the roof');
  assert.ok(Math.abs(b.max.y - hull.top(-1240) - 125) < 30, 'about 125 mm tall');
  assert.equal(find(m, 'antenna').parts[0].id, 'roof-antenna');
});

test('the cross bars meet in one fin: each foot is upright where they touch and slopes away on the other side', () => {
  const [front, rear] = ['bar-front', 'bar-rear'].map((id) => hinges.get(id).groups[0]);
  const at = (g, low, high) => {
    const b = new THREE.Box3(),
      v = new THREE.Vector3();
    g.traverse((o) => {
      const p = o.geometry?.attributes.position;
      for (let i = 0; i < (p?.count || 0); i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
        const up = v.y - hull.top(v.z) + 34; // how far over the track
        if (v.x > 480 && up > low && up < high) b.expandByPoint(v);
      }
    });
    return b;
  };
  const [f, r] = [front, rear].map((g) => at(g, -20, 200));
  assert.ok(Math.abs(f.min.z - r.max.z) < 8, `${(f.min.z - r.max.z).toFixed(1)} mm between them`);
  assert.ok(Math.abs(f.max.z - r.min.z - 380) < 40, 'about 380 mm long together, as in a side photo');
  for (const [g, tip, seam] of [
    [front, 'max', 'min'],
    [rear, 'min', 'max'],
  ]) {
    const [low, high] = [at(g, 0, 30), at(g, 90, 130)];
    assert.ok(Math.abs(low[tip].z - high[tip].z) > 70, 'the outside end slopes');
    assert.ok(Math.abs(low[seam].z - high[seam].z) < 6, 'the face where they meet is upright');
    assert.ok(high.max.x < low.max.x - 15, 'the foot leans in toward the top');
  }
});

test('the cross bars sit flush: flat outside faces and a sharp, flat seam from one side to the other', () => {
  for (const name of ['bar-front', 'bar-rear']) {
    const found = {};
    hinges.get(name).groups[0].traverse((o) => {
      if (o.userData.piece) found[o.userData.piece] = o;
    });
    const spread = (o, axis) => {
      const b = new THREE.Box3().setFromObject(o);
      return b.max[axis] - b.min[axis];
    };
    assert.ok(spread(found.seam, 'z') < 0.5, 'the face where they meet is flat');
    assert.ok(spread(found.seam, 'x') > 1100, 'all the way across');
    // next to the seam the paint faces straight out, with no rounding into the gap
    const { position, normal } = found.bar.geometry.attributes,
      edge = new THREE.Box3().setFromObject(found.seam).min.z;
    let n = 0;
    for (let i = 0; i < position.count; i++)
      if (Math.abs(position.getZ(i) - edge) < 0.6) {
        n++;
        assert.ok(Math.abs(normal.getZ(i)) < 0.12, `turns ${normal.getZ(i).toFixed(2)} into the gap`);
      }
    assert.ok(n > 40);
  }
  const at = (name) => {
    const b = new THREE.Box3();
    hinges.get(name).groups[0].traverse((o) => void (o.userData.piece === 'seam' && b.setFromObject(o)));
    return b.min.z;
  };
  assert.ok(at('bar-front') - at('bar-rear') < 2.5, 'a hairline gap');
  // the foot is as thick on the outside of its middle line as on the inside
  const foot = new THREE.Box3().setFromObject(hinges.get('bar-front').groups[0]);
  assert.ok(foot.max.x > 580 && foot.max.x < 595, `the outside face is at ${foot.max.x.toFixed()}`);
});

test('the headliner is under the roof, with an opening under the sunroof', () => {
  assert.equal(look(300.5, -500.5, false, ['headliner', 'body-shell']), 'headliner');
  assert.equal(look(0.5, 240.5, false, ['headliner', 'sunroof', 'body-shell']), 'sunroof');
  assert.equal(look(300.5, -500.5, true, ['headliner']), undefined, 'you can look down through it from above');
});
