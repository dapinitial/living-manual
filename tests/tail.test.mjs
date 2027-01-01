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

// Four photos from behind agree: the wide silver piece under the bumper is the muffler. An earlier drawing had it as a skid panel.
test('the silver piece under the bumper is the muffler, with ribs around it and a pipe out of each end', () => {
  assert.equal(pieces('body-shell', 'rear skid panel').length, 0);
  const [drum] = pieces('muffler', 'drum');
  near(drum.max.x - drum.min.x, 880, 30, 'its width');
  assert.ok(drum.min.z < -1700, 'it reaches back to the bumper');
  assert.ok(drum.max.y < 45, 'it is below the bumper');
  for (const b of pieces('muffler', 'tailpipe')) {
    assert.ok(Math.min(Math.abs(b.min.x), Math.abs(b.max.x)) < 445, 'the pipe starts at the end of the drum');
    assert.ok(Math.max(Math.abs(b.min.x), Math.abs(b.max.x)) > 640, 'and ends at the tip');
  }
});

test('the receiver and the trailer plug sit in a notch in the bumper, above the muffler', () => {
  const [receiver] = pieces('hitch', 'receiver'),
    [plug] = pieces('trailer-plug', 'socket'),
    [drum] = pieces('muffler', 'drum');
  for (const b of [receiver, plug]) assert.ok(middle(b).y > drum.max.y, 'above the muffler');
  assert.ok(middle(plug).x > 60 && middle(plug).x < 150, 'the plug is beside the receiver, on the left from behind');
  assert.ok(receiver.min.z < drum.min.z - 150, 'the receiver reaches past the muffler');
  const hit = new THREE.Raycaster(new THREE.Vector3(0.5, middle(receiver).y + 0.5, -3000), new THREE.Vector3(0, 0, 1))
    .intersectObjects([parts.get('body-shell'), parts.get('hitch')], true)
    .filter((h) => h.point.z < receiver.min.z + 130);
  assert.equal(hit.length, 0, 'it is open for a ball mount');
});

// from a photo the owner sent, taken from low at the corner of the bumper
test('the receiver has a thick collar, and a plate with a round eye on each side for the trailer chains', () => {
  const [collar] = pieces('hitch', 'collar'),
    [receiver] = pieces('hitch', 'receiver'),
    plates = pieces('hitch', 'chain plate');
  assert.ok(collar.max.x > receiver.max.x + 4, 'the collar is wider than the tube');
  assert.equal(plates.length, 2);
  for (const b of plates) {
    assert.ok(b.min.z > collar.max.z + 40, 'the tube reaches out past the plates');
    assert.ok(b.min.y < receiver.min.y - 25, 'the eye hangs below the tube');
  }
  // an eye is a hole you can see through from the side
  const y = plates[0].min.y + 30,
    z = middle(plates[0]).z;
  const side = new THREE.Raycaster(new THREE.Vector3(200, y, z), new THREE.Vector3(-1, 0, 0), 0, 400);
  assert.equal(side.intersectObject(parts.get('hitch'), true).length, 0);
});

test('the bumper has a lip in the middle and tucks in toward the muffler under it', () => {
  const tuck = pieces('body-shell', 'bumper tuck');
  assert.equal(tuck.length, 2, 'one on each side of the hitch');
  for (const b of tuck) {
    assert.ok(b.max.z - b.min.z > 110, 'it slopes forward');
    assert.ok(b.min.y < 40, 'down to the muffler');
  }
  assert.equal(pieces('body-shell', 'tow eye cover').length, 2);
});

test('the plate is set back into a pocket in the hatch', () => {
  const [plate] = pieces('liftgate', 'license plate'),
    [pocket] = pieces('liftgate', 'plate recess');
  assert.ok(plate.min.z - pocket.min.z > 20, `${(plate.min.z - pocket.min.z).toFixed()} mm deep`);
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
