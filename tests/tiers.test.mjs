// The whole truck comes apart in three stops: into modules, then assemblies, then parts.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { faded, MODULES, moduleOf, moved, STOPS, stopAt, tierOf } from '../site/tiers.js';

const m = JSON.parse(fs.readFileSync(new URL('../site/data/touareg-t1.json', import.meta.url)));
const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts } = buildDriveline(THREE);
root.updateMatrixWorld(true);
const tiers = tierOf(m.diagrams);
const at = (id, v) => moved(tiers.get(id), { x: 0, y: 100, z: 0 }, v);

test('the stops run from one truck to loose parts', () => {
  assert.deepEqual(
    STOPS.map((s) => s.name),
    ['Together', 'Modules', 'Assemblies', 'Parts'],
  );
  assert.deepEqual(
    [0, 20, 34, 60, 70, 100].map(stopAt).map((s) => s.name),
    ['Together', 'Modules', 'Modules', 'Assemblies', 'Assemblies', 'Parts'],
  );
});

test('every assembly is in one module, and every part in an assembly has its place', () => {
  const all = MODULES.flatMap((x) => Object.keys(x.assemblies));
  assert.deepEqual([...all].sort(), m.diagrams.map((d) => d.id).sort());
  for (const d of m.diagrams) for (const i of d.items) assert.ok(tiers.has(i.part), i.part);
  for (const d of m.diagrams) for (const i of d.items) if (i.or) assert.ok(tiers.has(i.or), i.or);
});

test('together, nothing has moved; at modules, a module moves as one piece', () => {
  for (const d of m.diagrams) for (const i of d.items) assert.deepEqual(at(i.part, 0), { x: 0, y: 0, z: 0, wide: 0 });
  const third = STOPS[1].at / 100;
  assert.deepEqual(at('block', third), at('radiator', third), 'the engine and its cooling go together');
  assert.notDeepEqual(at('block', third), at('hood', third));
  const two = STOPS[2].at / 100;
  assert.deepEqual(at('heads', two), at('pistons', two), 'one assembly');
  assert.notDeepEqual(at('heads', two), at('radiator', two), 'two assemblies of one module');
  assert.notDeepEqual(at('heads', 1), at('heads', two), 'the parts come last');
});

test('at modules, the modules stand clear of each other', () => {
  const v = STOPS[1].at / 100,
    gear = new Set(
      m.parts.filter((p) => p.puts || /^(board|bindings|camera|roof-box|sno)/.test(p.id)).map((p) => p.id),
    ),
    boxes = new Map();
  for (const [id, g] of parts) {
    if (!tiers.has(id) || gear.has(id)) continue;
    const to = moved(tiers.get(id), g.userData.off, v),
      box = new THREE.Box3().setFromObject(g).translate(new THREE.Vector3(to.x, to.y, to.z)),
      name = moduleOf(id, m.diagrams).id;
    boxes.set(name, (boxes.get(name) || new THREE.Box3()).union(box));
  }
  const size = (b) =>
    b
      .getSize(new THREE.Vector3())
      .toArray()
      .reduce((a, n) => a * n, 1);
  const list = [...boxes];
  for (const [i, [a, x]] of list.entries())
    for (const [b, y] of list.slice(i + 1)) {
      const both = x.clone().intersect(y),
        share = both.isEmpty() ? 0 : size(both) / Math.min(size(x), size(y));
      assert.ok(share < 0.25, `${a} and ${b} share ${(share * 100).toFixed(0)}%`);
    }
});

test('the body fades as the truck comes apart, so it hides nothing, unless it is what was asked about', () => {
  const hood = tiers.get('hood'),
    block = tiers.get('block'),
    first = STOPS[1].at / 100;
  assert.equal(faded(hood, 0, null), 0);
  assert.ok(faded(hood, first / 2, null) > 0.3);
  assert.equal(faded(hood, first, null), 1);
  assert.equal(faded(hood, 1, null), 1);
  assert.equal(faded(hood, 1, hood), 0, 'a search for the hood keeps the body');
  assert.equal(faded(hood, 1, block), 1);
  assert.equal(faded(block, 1, null), 0);
  assert.equal(faded(undefined, 1, null), 0);
});
