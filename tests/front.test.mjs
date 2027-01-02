// The front of the truck, compared with a photo of a T1. The sizes are estimates, so these tests hold what is there and where.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { paintEdge } from '../site/body.js';
import { hiddenCorner } from '../site/corners.js';
import { tintFog } from '../site/front.js';

const m = JSON.parse(fs.readFileSync(new URL('../site/data/touareg-t1.json', import.meta.url)));
const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts } = buildDriveline(THREE);
root.updateMatrixWorld(true);
const named = (id, piece) => {
  const found = [];
  parts.get(id).traverse((o) => {
    if (o.userData.piece === piece) found.push(new THREE.Box3().setFromObject(o));
  });
  return found;
};
const middle = (b) => b.getCenter(new THREE.Vector3());

// Measured from a square front photo of a T1. The one before it was taken at an angle, which put the lamps too far out.
test('each headlight is a clear lens over a chrome bowl, with two round lamps and two bulbs at the outer end', () => {
  const big = named('headlights', 'projector'),
    bulbs = [...named('headlights', 'turn signal'), ...named('headlights', 'small lamp')].map(middle);
  assert.deepEqual([big.length, bulbs.length], [4, 4]);
  const x = big.map((b) => Math.abs(middle(b).x)).sort((a, b) => a - b);
  for (const [got, want] of [
    [x[0], 581],
    [x[3], 703],
  ])
    assert.ok(Math.abs(got - want) < 15, `${got.toFixed()} is not ${want}`);
  const wide = (b) => b.max.y - b.min.y;
  const [inner, outer] = [big.find((b) => Math.abs(middle(b).x) < 640), big.find((b) => Math.abs(middle(b).x) > 660)];
  assert.ok(wide(outer) > wide(inner) + 8, 'the outer lamp is the larger one');
  assert.ok(Math.min(...bulbs.map((c) => Math.abs(c.x))) > x[3] + 70, 'the bulbs are outside both lamps');
  const [turn] = named('headlights', 'turn signal').map(middle),
    [small] = named('headlights', 'small lamp').map(middle);
  assert.ok(small.y > turn.y + 30, 'the turn signal is the lower bulb');
});

// Read from two front photos and a square side photo, with the camera worked out from the width of the truck.
test('the headlights start close to the grille and wrap back to the wheel opening', () => {
  const lamps = new THREE.Box3().setFromObject(parts.get('headlights')),
    [frame] = named('grille', 'grille frame');
  assert.ok(Math.abs(lamps.max.x - 855) < 20, `the outer end is at ${lamps.max.x.toFixed()}`);
  assert.ok(lamps.min.z < 2385, `it reaches back to ${lamps.min.z.toFixed()}`);
  assert.ok(Math.abs(frame.max.x - 450) < 15, `the grille is ${(frame.max.x * 2).toFixed()} wide`);
  const edges = [];
  parts.get('headlights').traverse((o) => {
    if (o.userData.piece !== 'edge') return;
    const a = o.geometry.attributes.position;
    for (let i = 0; i < a.count; i++)
      edges.push(new THREE.Vector3().fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld));
  });
  const inner = (low, high) => Math.min(...edges.filter((p) => p.x > 0 && p.y > low && p.y < high).map((p) => p.x));
  const gap = inner(565, 600) - frame.max.x;
  assert.ok(gap > 45 && gap < 95, `${gap.toFixed()} mm of paint beside the grille`);
  assert.ok(inner(440, 470) < inner(565, 600) - 10, 'the inner end leans in toward the bottom');
});

test('the headlights are set into the body behind a lens you can see through', () => {
  const hit = (ids) =>
    new THREE.Raycaster(new THREE.Vector3(640.5, 515.5, 2900), new THREE.Vector3(0, 0, -1), 0, 700).intersectObjects(
      ids.map((id) => parts.get(id)),
      true,
    );
  assert.ok(!hit(['body-shell']).some((h) => h.point.z > 2480), 'the body is open behind the lens');
  const through = hit(['headlights']),
    [lens, back] = [through[0], through.at(-1)];
  assert.ok(lens.object.material.opacity < 0.4, 'the lens is clear');
  assert.ok(lens.point.z - back.point.z > 30, `${(lens.point.z - back.point.z).toFixed()} mm deep`);
});

test('the glass is tinted and not solid, and darker behind the front doors', () => {
  const seen = (x, y, z, way) =>
    new THREE.Raycaster(new THREE.Vector3(x, y, z), new THREE.Vector3(...way))
      .intersectObjects([parts.get('glass'), parts.get('doors')], true)
      .find((h) => h.object.material.transparent).object.material.opacity;
  const front = seen(0, 1000, 2500, [0, 0, -1]),
    side = seen(1500, 1000, 400, [-1, 0, 0]),
    rear = seen(1500, 1000, -400, [-1, 0, 0]);
  // the owner has the darker glass in the back, and a windshield lighter than the door glass
  assert.ok(front < 0.5 && side > front && side < 0.65, `${front} and ${side}`);
  assert.ok(rear > side + 0.2 && rear < 0.9, `${rear}`);
  for (const view of ['outside', 'outside-back', 'outside-hatch'])
    assert.equal(
      hiddenCorner(
        m.parts.find((p) => p.id === 'seats-front'),
        view,
        [],
      ),
      false,
      'the seats show through it',
    );
});

test('the grille has two wide chrome bars on each side of the badge, and no more', () => {
  const bars = named('grille', 'chrome bar');
  assert.equal(bars.length, 4);
  for (const b of bars) assert.ok(b.max.y - b.min.y > 12, 'wide enough to see');
  assert.equal(new Set(bars.map((b) => Math.round(middle(b).y / 10))).size, 2);
});

test('the lower openings are mesh: two on each side with a painted bar between, and one in the middle with a chrome surround', () => {
  const mesh = named('grille', 'mesh').map(middle);
  assert.equal(mesh.filter((c) => Math.abs(c.x) < 30).length, 1);
  for (const side of [1, -1]) {
    const mine = mesh.filter((c) => c.x * side > 300 && c.y > 150);
    assert.equal(mine.length, 2);
    const [bar] = named('grille', 'painted bar')
      .map(middle)
      .filter((c) => c.x * side > 0);
    assert.ok(bar.y > Math.min(...mine.map((c) => c.y)) && bar.y < Math.max(...mine.map((c) => c.y)));
  }
  const [chrome] = named('grille', 'chrome surround');
  assert.ok(chrome.max.x - chrome.min.x > 650 && chrome.max.y < 300);
});

test('the side markers and the fog lights sit in the black trim, and the paint ends above them', () => {
  const low = [...named('grille', 'side marker'), ...named('grille', 'fog light'), ...named('grille', 'sensor')];
  assert.equal(low.length, 8);
  for (const b of low) assert.ok(b.max.y < paintEdge(b.min.z) + 8, `${b.max.y} at ${b.min.z}`);
  assert.equal(named('grille', 'washer').length, 2);
  for (const b of named('grille', 'washer'))
    assert.ok(b.max.y - b.min.y < 52 && b.max.y < 440, 'a small door under the headlight');
  // under the inner lamp, a little toward the outer one, as in the owner's photo
  const lamps = named('headlights', 'projector')
    .map((b) => Math.abs(middle(b).x))
    .sort((a, b) => a - b);
  for (const b of named('grille', 'washer')) {
    const x = Math.abs(middle(b).x);
    assert.ok(
      x > lamps[0] - 10 && x < (lamps[0] + lamps[3]) / 2,
      `${x.toFixed(0)} across, lamps at ${lamps.map(Math.round)}`,
    );
  }
});

test('the manual describes the front the way it is drawn', () => {
  const about = (id) => m.parts.find((p) => p.id === id).about;
  assert.match(about('grille'), /two chrome bars/i);
  assert.match(about('headlights'), /turn signal/i);
});

test('the black mesh ends under the edge of each opening, and nothing black shows outside it', () => {
  const grille = parts.get('grille'),
    shell = parts.get('body-shell'),
    bands = [];
  grille.traverse((o) => ['edge', 'chrome surround'].includes(o.userData.piece) && bands.push(o));
  assert.equal(bands.length, 9);
  const ray = new THREE.Raycaster();
  let over = 0,
    outside = 0;
  for (const o of bands) {
    const at = o.geometry.attributes.position,
      v = (i) => new THREE.Vector3().fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld),
      center = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()),
      rows = at.count / 4;
    // each row across the edge: outer foot, two corners of the flat top, inner foot
    for (let i = 0; i < rows - 1; i++) {
      const [a, b, c, d] = [0, 1, 2, 3].map((k) => v(i * 4 + k)),
        top = b.clone().add(c).multiplyScalar(0.5),
        foot = a.distanceTo(center) > d.distanceTo(center) ? a : d,
        out = top.clone().sub(a.clone().add(d).multiplyScalar(0.5)).normalize();
      const first = (p) => {
        ray.set(p.clone().addScaledVector(out, 60), out.clone().negate());
        return ray.intersectObjects([grille, shell], true)[0]?.object.userData.piece;
      };
      if (first(top) === 'mesh') over++;
      const beyond = foot.clone().add(foot.clone().sub(top).setLength(4));
      if (['mesh', 'mesh backing'].includes(first(beyond))) outside++;
    }
  }
  assert.deepEqual([over, outside], [0, 0]);
});

// the first of these pieces that a line of sight meets, looking along way at a point
const firstSeen = (list, point, way) => {
  const from = point.clone().addScaledVector(way, -300);
  return new THREE.Raycaster(from, way).intersectObjects(list, false)[0]?.object.userData.piece;
};
const piecesOf = (id, ...names) => {
  const out = [];
  parts.get(id).traverse((o) => names.includes(o.userData.piece) && out.push(o));
  return out;
};

test('the nozzle stays behind the painted lid, so nothing black shows in front of it', () => {
  const lids = piecesOf('headlight-washers', 'cover'),
    ahead = new THREE.Vector3(0, 0, -1);
  for (const o of piecesOf('headlight-washers', 'nozzle')) {
    const at = o.geometry.attributes.position;
    for (let i = 0; i < at.count; i++) {
      const p = o.localToWorld(new THREE.Vector3().fromBufferAttribute(at, i));
      assert.equal(firstSeen([...lids, o], p, ahead), 'cover', `${p.toArray().map(Math.round)}`);
    }
  }
});

test('the washer lid leans and has round corners, and is wider than it is high', () => {
  for (const o of piecesOf('headlight-washers', 'cover')) {
    const b = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
    assert.ok(b.y > 42 && b.y < 52, `${b.y} high`);
    assert.ok(Math.hypot(b.x, b.z) > b.y * 1.3, 'wider than it is high');
  }
});

test('the mesh behind a fog light does not show through its bowl', () => {
  const bowls = piecesOf('grille', 'fog bowl'),
    rest = piecesOf('grille', 'mesh', 'mesh backing');
  assert.equal(bowls.length, 2);
  for (const bowl of bowls) {
    const at = bowl.geometry.attributes.position,
      { array } = bowl.geometry.index,
      v = (i) => bowl.localToWorld(new THREE.Vector3().fromBufferAttribute(at, i)),
      // the way the lamp faces, which is turned out a little toward its side
      side = Math.sign(new THREE.Box3().setFromObject(bowl).getCenter(new THREE.Vector3()).x);
    for (let i = 0; i < array.length; i += 3) {
      const p = v(array[i])
        .add(v(array[i + 1]))
        .add(v(array[i + 2]))
        .divideScalar(3);
      for (const lean of [0, 0.5, 1])
        assert.equal(
          firstSeen([bowl, ...rest], p, new THREE.Vector3(-side * lean, 0, -1).normalize()),
          'fog bowl',
          `${lean}`,
        );
    }
  }
});

test('two slots sit side by side low in the black trim, between the fog lights', () => {
  const slots = named('grille', 'mesh')
    .map(middle)
    .filter((c) => c.y < 100 && Math.abs(c.x) < 300);
  assert.equal(slots.length, 2);
  assert.ok(Math.abs(slots[0].x + slots[1].x) < 2 && Math.abs(slots[0].x) > 60);
  for (const c of slots) assert.ok(c.y > 30 && c.y < 100, `${c.y}`);
});

test('the fog light sits in its opening: it follows the bumper and stands out no more than the edge around it', () => {
  const flat = [];
  for (const o of piecesOf('grille', 'mesh backing')) {
    const at = o.geometry.attributes.position,
      order = o.geometry.index?.array ?? Array.from({ length: at.count }, (_, i) => i),
      v = (i) => o.localToWorld(new THREE.Vector3().fromBufferAttribute(at, i));
    for (let i = 0; i < order.length; i += 3)
      flat.push(new THREE.Triangle(v(order[i]), v(order[i + 1]), v(order[i + 2])));
  }
  const near = new THREE.Vector3();
  for (const o of piecesOf('grille', 'fog bowl', 'fog bulb', 'fog light', 'fog ring')) {
    const at = o.geometry.attributes.position;
    let most = 0;
    for (let i = 0; i < at.count; i += 3) {
      const p = o.localToWorld(new THREE.Vector3().fromBufferAttribute(at, i));
      most = Math.max(most, Math.min(...flat.map((t) => t.closestPointToPoint(p, near).distanceTo(p))));
    }
    assert.ok(most < 11, `${o.userData.piece} stands ${most.toFixed(1)} mm out`);
  }
  assert.equal(piecesOf('grille', 'fog ring').length, 2);
});

test('the fog light lenses have a material of their own, so yellow lamps can tint them and a stock truck stays clear', () => {
  const [a, b] = piecesOf('grille', 'fog light');
  assert.equal(a.material, b.material);
  parts.get('headlights').traverse((o) => assert.notEqual(o.material, a.material));
  tintFog(a.material, '#ffcf1a');
  assert.equal(a.material.color.getHexString(), 'ffcf1a');
  assert.ok(a.material.opacity > 0.3 && a.material.opacity < 0.8, 'the bulb still shows');
  tintFog(a.material, null);
  assert.equal(a.material.color.getHexString(), 'ffffff');
  const staged = a.material.clone();
  Object.assign(staged.userData, { own: staged.color.clone(), solid: staged.opacity });
  tintFog(staged, '#ffcf1a');
  assert.equal(staged.userData.own.getHexString(), 'ffcf1a', 'the stage puts this color back on every frame');
  assert.equal(staged.userData.solid, staged.opacity);
  assert.ok(a.material.opacity < 0.2);
});
