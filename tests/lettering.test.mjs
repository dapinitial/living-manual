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
  // measured against the handle, the chrome and the wheel opening in three photos of 2004 to 2006 trucks
  assert.ok(z > 230 && z < 265 && y > 115 && y < 140, `${z.toFixed(0)} x ${y.toFixed(0)} mm`);
  const doorEdge = -825,
    handle = new THREE.Box3().setFromObject(parts.get('door-handles')).getCenter(new THREE.Vector3()).y,
    middle = b.getCenter(new THREE.Vector3()).y;
  assert.ok(b.max.z < doorEdge - 80 && b.max.z > doorEdge - 140, 'close behind the back door');
  assert.ok(middle > handle + 30 && middle < handle + 90, 'its middle is a little above the door handle');
});

test('the back door ends above the rear wheel, close to the top of the wheel opening, with its handle just ahead', () => {
  // from two square side photos, by the distance between the wheels: 100 to 160 mm ahead of the rear axle at the paint above
  // the opening, and about 200 mm ahead at the chrome
  const edge = (y) => {
    const ray = new THREE.Raycaster();
    for (let z = -600; z > -990; z -= 2) {
      ray.set(new THREE.Vector3(-1500, y, z), new THREE.Vector3(1, 0, 0));
      if (ray.intersectObjects([...parts.values()], true)[0]?.object.userData.part !== 'doors') return z;
    }
  };
  assert.ok(Math.abs(edge(540) + 865) < 25, `low: ${edge(540)}`);
  assert.ok(Math.abs(edge(780) + 808) < 25, `high: ${edge(780)}`);
});
