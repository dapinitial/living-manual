// The body and the cabin. VW publishes the length, width and height; the shape between them is an estimate.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { hull } from '../site/body.js';
import { AXLE, badge, hiddenCorner } from '../site/corners.js';
import { find } from '../site/search.js';

const m = JSON.parse(fs.readFileSync(new URL('../site/data/touareg-t1.json', import.meta.url)));
const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts } = buildDriveline(THREE);
root.updateMatrixWorld(true);
const box = (id) => new THREE.Box3().setFromObject(parts.get(id));
const mirrorBoxes = (name) => {
  const list = [];
  parts.get('mirrors').traverse((o) => {
    if (o.userData.mirror === name) list.push(new THREE.Box3().setFromObject(o));
  });
  return list;
};
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a.toFixed(0)} is not ${b}`);

test('the body is as long, wide and tall as VW says', () => {
  const b = box('body-shell'),
    ground = box('tires').min.y;
  near(b.max.z - b.min.z, 4754, 15, 'length');
  near(b.max.x - b.min.x, 1928, 15, 'width');
  near(box('mirrors').max.x - box('mirrors').min.x, 2230, 15, 'width with the mirrors');
  // listed heights run from 1,703 to 1,726 mm, and do not say whether roof rails count. This is the bare roof.
  near(hull.top(-369) - ground, 1703, 15, 'height');
});

test('the face is upright and the lamps wrap around the corners, as in the photos', () => {
  const lamps = box('headlights'),
    grille = box('grille');
  near(hull.top(2594), 600, 15, 'the front edge of the hood');
  near(grille.max.y, 588, 20, 'the top of the grille');
  near(lamps.max.y, 594, 20, 'the top of the headlights');
  assert.ok(lamps.max.z - lamps.min.z > 200 && lamps.max.x > 835, 'the headlights wrap around the corner');
  const rear = box('taillights');
  assert.ok(rear.max.x > 830 && rear.max.z - rear.min.z > 200, 'so do the tail lights');
  // the third brake light is in the same part, up over the glass
  const rearLamps = [];
  parts.get('taillights').traverse((o) => o.isMesh && o.userData.piece !== 'third brake light' && rearLamps.push(o));
  const top = Math.max(...rearLamps.map((o) => new THREE.Box3().setFromObject(o).max.y));
  near(top, 744, 20, 'the top of the tail lights');
  const bars = parts
    .get('cross-bars')
    .children.map((o) => new THREE.Box3().setFromObject(o))
    .filter((b) => b.max.x - b.min.x > 1000);
  assert.equal(bars.length, 2);
  for (const b of bars) assert.ok(b.max.z < -700, 'the cross bars are slid to the back');
  const gap = Math.max(bars[0].min.z, bars[1].min.z) - Math.min(bars[0].max.z, bars[1].max.z);
  assert.ok(gap >= 0 && gap < 25, `the bars sit together, ${gap.toFixed(0)} mm apart`);
});

// Measured from a side photo of a 2004 to 2006 truck: the camera was worked out from its wheels, then each point was read in mm.
test('the windshield, windows, mirrors, hood and wheel openings are where a photo of the truck shows them', () => {
  near(hull.top(1367), 786, 30, 'the hood at the base of the windshield');
  near(hull.top(-369), 1334, 25, 'the roof');
  for (const [z, y] of [
    [1289, 770],
    [144, 800],
    [-615, 822],
    [-1182, 838],
  ])
    near(hull.belt(z), y, 20, `the bottom of the windows at ${z}`);
  near(hull.bottom(AXLE.front), 534, 30, 'the top of the front wheel opening');
  near(hull.bottom(AXLE.rear), 518, 30, 'the top of the rear wheel opening');
  const [mirrors] = mirrorBoxes('shell');
  near(mirrors.max.y, 963, 20, 'the top of the mirrors');
  near((mirrors.max.z + mirrors.min.z) / 2, 1100, 60, 'the mirrors, front to back');
  near(box('glass').min.z, -1240, 60, 'the back of the rear side window, with a thick pillar behind it');
  near(box('glass').max.z, 1367, 40, 'the base of the windshield');
  near(box('doors').max.z, 1310, 25, 'the front edge of the front doors');
});

test('four long grooves run along the back of the roof, between the tracks for the cross bars', () => {
  const grooves = [];
  parts.get('body-shell').traverse((o) => {
    if (o.userData.groove) grooves.push(new THREE.Box3().setFromObject(o));
  });
  assert.equal(grooves.length, 4);
  for (const b of grooves) {
    assert.ok(b.max.z - b.min.z > 900, 'long');
    assert.ok(Math.max(b.max.x, -b.min.x) < 540, 'inside the tracks');
    const z = (b.min.z + b.max.z) / 2;
    assert.ok(b.max.y < hull.top(z) + 12 && b.max.y > hull.top(z) - 25, 'on the roof');
  }
});

test('the hood runs down to the grille and the headlights in one smooth curve', () => {
  const down = new THREE.Raycaster(),
    skins = ['hood', 'body-shell'].map((id) => parts.get(id));
  for (const x of [0, 250, 450, 600]) {
    const heights = [];
    for (let z = 1700; z <= 2640; z += 20) {
      down.set(new THREE.Vector3(x + 0.5, 1100, z + 0.5), new THREE.Vector3(0, -1, 0));
      // the black panel under the hood shows through the gap at the front edge, and it is not part of the curve
      const painted = down.intersectObjects(skins, true).filter((h) => h.object.userData.piece !== 'radiator panel');
      const y = painted[0]?.point.y ?? 0;
      if (y < 590) break; // past the front edge
      heights.push(y);
    }
    assert.ok(heights.length > 30, `${x}: reaches the front`);
    const slopes = heights.slice(1).map((y, i) => y - heights[i]);
    for (const [i, d] of slopes.entries()) {
      const at = `x ${x}, z ${1700 + i * 20}`;
      assert.ok(d < 3, `${at}: the hood goes up by ${d.toFixed(1)}`);
      assert.ok(d > -16, `${at}: the hood drops ${d.toFixed(1)} in 20 mm`);
      if (i) assert.ok(Math.abs(d - slopes[i - 1]) < 7, `${at}: a kink of ${(d - slopes[i - 1]).toFixed(1)}`);
    }
  }
});

test('the front edge of the hood is one smooth curve', () => {
  const down = new THREE.Raycaster(),
    front = (x) => {
      let [on, off] = [2200, 2700];
      for (let i = 0; i < 24; i++) {
        const z = (on + off) / 2;
        down.set(new THREE.Vector3(x, 1100, z), new THREE.Vector3(0, -1, 0));
        if (down.intersectObject(parts.get('hood'), true).length) on = z;
        else off = z;
      }
      return on;
    };
  const edge = Array.from({ length: 56 }, (_, i) => front(3 + i * 10));
  for (let i = 2; i < edge.length; i++) {
    const bend = edge[i] - 2 * edge[i - 1] + edge[i - 2];
    assert.ok(Math.abs(bend) < 1.2, `x ${3 + i * 10}: the edge bends ${bend.toFixed(2)} mm`);
  }
});

test('each mirror has a turn signal strip, a glass that faces back and a black corner piece on the window', () => {
  const found = Object.fromEntries(['shell', 'signal', 'glass', 'corner'].map((id) => [id, mirrorBoxes(id)]));
  for (const id of ['shell', 'signal', 'glass', 'corner']) assert.equal(found[id].length, 2, id);
  const [shell, signal, glass, corner] = ['shell', 'signal', 'glass', 'corner'].map((id) => found[id][0]);
  assert.ok(signal.max.y < shell.min.y + 5, 'the strip runs under the painted shell');
  assert.ok(glass.max.z < shell.min.z + 5, 'the glass is on the back');
  assert.ok(corner.max.y - corner.min.y > 180, 'the corner piece is tall');
  assert.ok(corner.expandByScalar(40).intersectsBox(shell), 'and the mirror is mounted on it');
});

test('the wiper blades lie on the windshield, and come off without it', () => {
  const b = box('wipers'),
    g = box('glass');
  assert.ok(b.min.z > 1150 && b.max.z < 1400 && b.max.y < 860, 'at the bottom of the windshield');
  assert.ok(b.max.x - b.min.x > 900 && b.max.x < g.max.x, 'two blades across the glass');
  const long = [];
  parts.get('wipers').traverse((o) => {
    if (!o.userData.blade) return;
    const { position } = o.geometry.attributes,
      points = Array.from({ length: position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, i));
    long.push(points.at(-1).distanceTo(points[0]));
  });
  assert.equal(long.length, 2);
  for (const mm of long) near(mm, 650, 6, 'a front blade is 26 inches');
});

test('the paint has no crease where the nose, the fenders and the doors meet', () => {
  const across = new THREE.Raycaster();
  const shade = (y, z) => {
    across.set(new THREE.Vector3(1500, y, z), new THREE.Vector3(-1, 0, 0));
    const hit = across.intersectObject(parts.get('body-shell'), true)[0];
    if (!hit || hit.point.x < 800) return null; // an opening
    const { normal } = hit.object.geometry.attributes,
      corners = [hit.face.a, hit.face.b, hit.face.c],
      { position } = hit.object.geometry.attributes,
      [a, b, c] = corners.map((i) => new THREE.Vector3().fromBufferAttribute(position, i)),
      [na, nb, nc] = corners.map((i) => new THREE.Vector3().fromBufferAttribute(normal, i));
    const local = hit.object.worldToLocal(hit.point.clone());
    return THREE.Triangle.getInterpolation(local, a, b, c, na, nb, nc, new THREE.Vector3()).normalize();
  };
  for (const y of [300, 450])
    for (let z = 2330.3; z < 2390; z += 6) {
      const [a, b] = [shade(y, z), shade(y, z + 6)];
      if (a && b) assert.ok(a.angleTo(b) < 0.06, `y ${y}, z ${z}: the shading turns ${a.angleTo(b).toFixed(3)}`);
    }
  for (const y of [300, 450, 560])
    for (let z = 1400.3; z < 1470; z += 6) {
      const [a, b] = [shade(y, z), shade(y, z + 6)];
      if (a && b) assert.ok(a.angleTo(b) < 0.06, `y ${y}, z ${z}: the shading turns ${a.angleTo(b).toFixed(3)}`);
    }
});

test('the wheels turn inside the arches and nothing pokes through the body', () => {
  for (const z of [AXLE.front, AXLE.rear]) assert.ok(hull.bottom(z) > 385, 'the arch clears the tire');
  assert.ok(box('tires').max.x < box('body-shell').max.x + 5);
  for (const id of ['radiator', 'engine-cover', 'fuel-tank', 'seats-front', 'seats-rear', 'dashboard']) {
    const b = box(id),
      z = (b.min.z + b.max.z) / 2;
    assert.ok(b.max.y < hull.top(z), `${id} is under the roof or hood`);
    assert.ok(b.max.x < hull.side(z, Math.min(b.max.y, hull.belt(z))), `${id} is inside the doors`);
  }
});

test('the body stays off until you ask to see it', () => {
  const shell = m.parts.find((p) => p.id === 'body-shell');
  assert.equal(hiddenCorner(shell, 'home', []), true);
  assert.equal(hiddenCorner(shell, 'outside', []), false);
  const seat = m.parts.find((p) => p.id === 'seats-front');
  assert.equal(hiddenCorner(seat, 'cabin', []), false);
  assert.equal(hiddenCorner(shell, 'cabin', ['seats-front']), true);
});

test('the body and the cabin are found by the names people use', () => {
  for (const [q, id] of [
    ['windshield', 'glass'],
    ['headlight', 'headlights'],
    ['tail light', 'taillights'],
    ['heated seats', 'seats-front'],
    ['heated steering wheel', 'steering-wheel'],
    ['rear heated seats', 'seat-heaters-rear'],
    ['range selector', 'console'],
    ['roof rack', 'cross-bars'],
    ['cross bars', 'cross-bars'],
    ['parking brake pedal', 'parking-brake'],
  ])
    assert.equal(find(m, q).parts[0]?.id, id, q);
});

test('the whole truck stays light enough for a phone', () => {
  let triangles = 0;
  root.traverse((o) => {
    if (o.isMesh) triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
  });
  assert.ok(triangles < 1.3e6, `${Math.round(triangles)} triangles`);
});

test('the wheel wells are lined, so you cannot see through the arches', () => {
  const lined = [];
  parts.get('body-shell').traverse((o) => {
    if (o.userData.liner) lined.push(new THREE.Box3().setFromObject(o));
  });
  assert.equal(lined.length, 4);
  for (const b of lined) assert.ok(b.max.y > box('tires-at').max.y + 10, 'the liner clears the tallest tire');
});

test('the taller all terrain tires clear the arches and stay inside the body', () => {
  const tire = box('tires-at');
  for (const z of [AXLE.front, AXLE.rear]) assert.ok(hull.bottom(z) > tire.max.y + 10, 'the arch clears the tire');
  assert.ok(tire.max.x < box('body-shell').max.x + 5);
});

test('the wheel caps and the valve stem caps wear the VW badge, inside their edges', () => {
  for (const id of ['center-caps', 'valve-caps']) {
    let badges = 0;
    parts.get(id).traverse((o) => {
      if (o.userData.badge) badges++;
    });
    assert.equal(badges, 4, id);
  }
  const b = new THREE.Box3().setFromObject(new THREE.Mesh(badge(THREE, 27, 1.6)));
  assert.ok(Math.max(b.max.x, -b.min.x, b.max.y, -b.min.y) <= 27.01, 'the letters stay inside the ring');
  near(b.max.x, -b.min.x, 0.1, 'the badge is the same on the left and the right');
});

test('the rear seat heaters lie on the rear seats, and the wheel heater follows the rim', () => {
  const [heat, seats] = [box('seat-heaters-rear'), box('seats-rear')];
  assert.ok(heat.min.x > seats.min.x && heat.max.x < seats.max.x);
  assert.ok(heat.min.z > seats.min.z && heat.max.z < seats.max.z && heat.max.y < seats.max.y);
  const [warm, wheel] = [box('steering-heater'), box('steering-wheel')];
  near(warm.max.x - warm.min.x, 404, 16, 'as wide as the rim');
  near(warm.getCenter(new THREE.Vector3()).x, wheel.getCenter(new THREE.Vector3()).x, 5, 'centered on the wheel');
});
