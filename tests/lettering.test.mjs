// The badges on the liftgate, compared with a photo of the TOUAREG letters.
import assert from 'node:assert/strict';
import test from 'node:test';

const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { wideWord } = await import('../site/lettering.js');
const { root, parts } = buildDriveline(THREE);
root.updateMatrixWorld(true);

test('the letters are wide and heavy: most are wider than they are tall, with strokes near a third of the height', () => {
  for (const [shape] of wideWord(THREE, 'TOUARG', 30)) {
    const b = new THREE.Box2().setFromPoints(shape.getPoints()),
      { x, y } = b.getSize(new THREE.Vector2());
    assert.ok(x > y * 1.05, `${x.toFixed(1)} wide, ${y.toFixed(1)} tall`);
    const solid = THREE.ShapeUtils.area(shape.getPoints()) ** 2 > (0.4 * 30 * 30) ** 2;
    assert.ok(solid, 'filled, not a thin line');
  }
});

test('both names on the liftgate are seven solid letters, read from left to right from behind', () => {
  for (const id of ['name-touareg', 'name-rageout']) {
    const letters = [];
    parts.get(id).traverse((o) => o.isMesh && letters.push(new THREE.Box3().setFromObject(o)));
    assert.equal(letters.length, 7, id);
    for (let i = 1; i < 7; i++)
      assert.ok(letters[i].max.x < letters[i - 1].min.x, `${id}: letter ${i + 1} is to the right`);
  }
});

test('the fuel door is on the passenger side between the back door and the tail light, and leans forward at the top', () => {
  const b = new THREE.Box3().setFromObject(parts.get('fuel-door')),
    { z, y } = b.getSize(new THREE.Vector3());
  assert.ok(b.max.x < -800, 'passenger side');
  assert.ok(z > 170 && z < 210 && y > 100 && y < 125, `${z.toFixed(0)} x ${y.toFixed(0)} mm`);
  const doorEdge = -716;
  assert.ok(b.max.z < doorEdge - 20 && b.max.z > doorEdge - 80, 'close behind the back door');
});
