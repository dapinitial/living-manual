// The seams around the doors: with the doors shut, you see a dark post or a rubber seal through the gap, never into the truck.
import assert from 'node:assert/strict';
import test from 'node:test';

const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, hinges } = buildDriveline(THREE);
root.updateMatrixWorld(true);
const shown = (o) => {
  for (let p = o; p; p = p.parent) if (!p.visible) return false;
  return true;
};
const solid = ['body-shell', 'doors', 'door-seals', 'door-handles', 'glass'];
const meshes = [];
root.traverse((o) => o.isMesh && solid.includes(o.userData.part) && shown(o) && meshes.push(o));
const ray = new THREE.Raycaster();

// where the back door's edge runs, read from the door itself
const backDoor = (side, y) => {
  let edge = 205;
  const doors = meshes.filter((o) => o.userData.part === 'doors');
  for (let z = -400; z > -900; z -= 4) {
    ray.set(new THREE.Vector3(side * 1400, y, z), new THREE.Vector3(-side, 0, 0));
    if (!ray.intersectObjects(doors, false).length) break;
    edge = z;
  }
  return edge;
};

test('you cannot see into the truck through a seam around a door', () => {
  const open = [];
  for (const side of [1, -1]) {
    for (let y = 20; y <= 760; y += 40)
      for (const [name, middle] of [
        ['between the doors', 205],
        ['ahead of the front door', 1314 - Math.max(0, y - 600) * 0.12],
        ['behind the back door', backDoor(side, y) - 3],
      ])
        for (const off of [-3, 0, 3])
          for (const turn of [-0.5, -0.2, 0, 0.2, 0.5]) {
            // through the seam at the paint, from straight on and from both sides
            const aim = new THREE.Vector3(-side * Math.cos(turn), 0, Math.sin(turn)),
              from = new THREE.Vector3(side * 950, y, middle + off).addScaledVector(aim, -400);
            ray.set(from, aim);
            const hit = ray.intersectObjects(meshes, false)[0];
            if (!hit || Math.abs(hit.point.x) < 800)
              open.push(`${name}, side ${side}, y ${y}, ${off} mm, turn ${turn}`);
          }
  }
  assert.equal(
    open.length,
    0,
    `${open.length} ways in, such as ${open.filter((_, i) => i % Math.ceil(open.length / 8) === 0).join(' | ')}`,
  );
});

test('the seals stay on the body when a door opens', () => {
  for (const [name, { groups }] of hinges)
    if (name.startsWith('door'))
      for (const g of groups) g.traverse((o) => assert.notEqual(o.userData.part, 'door-seals', name));
});
