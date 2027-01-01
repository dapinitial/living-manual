// The back of the body: measured from a straight rear photo of a 2006 V8, using the width of the body as the ruler.
// Heights are in mm from the middle of the wheels.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { swingTo } from '../site/corners.js';

const m = JSON.parse(fs.readFileSync(new URL('../site/data/touareg-t1.json', import.meta.url)));
const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts, hinges } = buildDriveline(THREE);
root.updateMatrixWorld(true);
const boxOf = (o) => new THREE.Box3().setFromObject(o);
const pieces = (id, piece) => {
  const found = [];
  parts.get(id).traverse((o) => o.userData.piece === piece && found.push(boxOf(o)));
  return found;
};
const middle = (b) => b.getCenter(new THREE.Vector3());
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a.toFixed()} is not ${b}`);

test('each tail light is two pieces, with a round lamp in each and a clear strip along the bottom', () => {
  const round = pieces('taillights', 'round lamp'),
    clear = pieces('taillights', 'clear strip');
  assert.equal(round.length, 4);
  assert.equal(clear.length, 4);
  for (const b of round) {
    near(b.max.y - b.min.y, 128, 12, 'the size of a round lamp');
    near(middle(b).y, 668, 12, 'the height of a round lamp');
  }
  for (const b of clear) assert.ok(b.max.y < 612 && b.min.y > 540, 'the clear strip is at the bottom');
  near(Math.min(...clear.map((b) => b.min.y)), 552, 12, 'the bottom of the lamps');
  const inner = round.filter((b) => Math.abs(middle(b).x) < 640);
  assert.equal(inner.length, 2);
  for (const g of hinges.get('liftgate').groups) swingTo(g, hinges.get('liftgate'), 1);
  root.updateMatrixWorld(true);
  const moved = pieces('taillights', 'round lamp').filter((b) => middle(b).y > 800);
  assert.equal(moved.length, 2, 'the inner pieces go up with the hatch');
  for (const g of hinges.get('liftgate').groups) swingTo(g, hinges.get('liftgate'), 0);
  root.updateMatrixWorld(true);
});

test('a third brake light is over the rear window', () => {
  const [b] = pieces('taillights', 'third brake light');
  near(b.max.x - b.min.x, 396, 40, 'its width');
  assert.ok(b.min.y > boxOf(parts.get('liftgate-glass')).max.y - 25, 'above the glass');
});

test('the license plate is the US size, in a recess the color of the body', () => {
  const [plate] = pieces('liftgate', 'license plate'),
    [recess] = pieces('liftgate', 'plate recess');
  near(plate.max.x - plate.min.x, 305, 2, 'its width');
  near(middle(plate).y, 413, 8, 'its height off the wheels');
  near(recess.max.x - recess.min.x, 360, 20, 'the recess');
});

test('the black bumper ends over a metal skid panel, and the hitch sticks out below it', () => {
  const [skid] = pieces('body-shell', 'rear skid panel');
  near(skid.max.y, 76, 10, 'its top');
  near(skid.min.y, 3, 12, 'its bottom');
  near(skid.max.x, 510, 25, 'half its width');
  const v = new THREE.Vector3();
  let low = 1e9;
  parts.get('body-shell').traverse((o) => {
    if (!o.isMesh || o.userData.piece) return;
    const at = o.geometry.attributes.position;
    for (let i = 0; i < at.count; i++) {
      v.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld);
      if (v.z < -1900) low = Math.min(low, v.y);
    }
  });
  near(low, 72, 12, 'the bottom of the bumper');
  assert.ok(boxOf(parts.get('hitch')).min.y < skid.min.y - 30, 'the hitch is below it');
});

test('the exhaust tips are wide ovals at the corners of the bumper', () => {
  const tips = pieces('muffler', 'exhaust tip');
  assert.equal(tips.length, 2);
  for (const b of tips) {
    assert.ok((b.max.x - b.min.x) / (b.max.y - b.min.y) > 1.7, 'wider than tall');
    near(Math.abs(middle(b).x), 645, 20, 'how far out');
    near(middle(b).y, 38, 14, 'how high');
    assert.ok(b.min.z > -1960, 'they end about where the bumper does');
  }
});

test('the rear window is narrower at the bottom than the glass was, and reaches down to the paint', () => {
  const b = boxOf(parts.get('liftgate-glass'));
  assert.ok(b.max.x < 645, `half its width is ${b.max.x.toFixed()}`);
  assert.ok(b.min.y < 815, `its bottom is at ${b.min.y.toFixed()}`);
  assert.match(m.parts.find((p) => p.id === 'taillights').also, /third brake light/);
});
