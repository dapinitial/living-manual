// The front of the truck, compared with a photo of a T1. The sizes are estimates, so these tests hold what is there and where.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { paintEdge } from '../site/body.js';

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

test('each headlight has two round projectors, two small lamps beside them and a turn signal at the outer end', () => {
  const big = named('headlights', 'projector').map(middle),
    small = named('headlights', 'small lamp').map(middle),
    turn = named('headlights', 'turn signal').map(middle);
  assert.deepEqual([big.length, small.length, turn.length], [4, 4, 2]);
  const reach = (list) => Math.max(...list.map((c) => Math.abs(c.x)));
  assert.ok(reach(turn) > reach(big) + 50, 'the turn signal is outside the projectors');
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
});

test('the manual describes the front the way it is drawn', () => {
  const about = (id) => m.parts.find((p) => p.id === id).about;
  assert.match(about('grille'), /two chrome bars/i);
  assert.match(about('headlights'), /turn signal/i);
});
