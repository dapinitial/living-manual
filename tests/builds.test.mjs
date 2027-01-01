// Stock and builds: every build file must stand on the stock truck, and changes can be mixed between builds.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {
  allChanges,
  changesOf,
  confirmedOn,
  conflicts,
  doneBy,
  draft,
  fits,
  modified,
  paintFacts,
  swapsOf,
  worn,
} from '../site/builds.js';
import { find, kept } from '../site/search.js';

const data = new URL('../site/data/', import.meta.url);
const read = (file) => JSON.parse(fs.readFileSync(new URL(file, data)));
const manual = read('touareg-t1.json');
const listed = read('builds/index.json');
const builds = listed.map((id) => read(`builds/${id}.json`));
const partIds = new Set(manual.parts.map((p) => p.id));
const generationIds = new Set(manual.generations.map((g) => g.id));
const jobIds = new Set(manual.jobs.map((j) => j.id));

const change = (id, replaces = [], parts = []) => ({ id, name: id, system: 'Driveline', kind: 'mod', replaces, parts });
const two = [
  { id: 'a', name: 'A', changes: [change('mount', ['rubber'], ['upper']), change('winch')] },
  { id: 'b', name: 'B', changes: [change('mount', ['rubber'], ['hoses'])] },
];

test('every build file is listed, and every listed build has a file with the same ID', () => {
  const files = fs.readdirSync(new URL('builds/', data)).filter((f) => f !== 'index.json');
  assert.deepEqual(files.sort(), listed.map((id) => `${id}.json`).sort());
  for (const [i, b] of builds.entries()) assert.equal(b.id, listed[i]);
});

test('every change is complete and only names parts and jobs the manual has', () => {
  for (const b of builds) {
    assert.ok(b.name && b.by, b.id);
    assert.ok(generationIds.has(b.vehicle.generation) && b.vehicle.engine && b.vehicle.market, `${b.id}: vehicle`);
    assert.ok(b.vehicle.year >= 2002 && b.vehicle.year <= 2026, `${b.id}: year`);
    if (b.vehicle.paint)
      assert.ok(
        manual.paints.some((p) => p.id === b.vehicle.paint),
        `${b.id}: paint`,
      );
    if (b.profile) assert.ok(b.profile.name && b.profile.url.startsWith('https://'), `${b.id}: profile`);
    assert.equal(b.base, manual.machine.id, b.id);
    assert.equal(new Set(b.changes.map((c) => c.id)).size, b.changes.length, `${b.id} repeats a change ID`);
    for (const c of b.changes) {
      const at = `${b.id}/${c.id}`;
      assert.match(c.id, /^[a-z0-9-]+$/, at);
      assert.ok(c.name && c.system && ['mod', 'repair', 'option', 'look', 'gear'].includes(c.kind), at);
      for (const id of [...(c.parts || []), ...(c.replaces || []), ...(c.on || [])])
        assert.ok(partIds.has(id), `${at}: no part ${id}`);
      if (c.job) assert.ok(jobIds.has(c.job), `${at}: no job ${c.job}`);
      for (const l of c.links || []) assert.ok(l.name && l.url.startsWith('https://'), `${at}: ${l.url}`);
      if (c.cost) assert.ok(c.cost.paid >= 0 && c.cost.quoted >= 0, `${at}: cost needs paid and quoted`);
    }
    assert.deepEqual(conflicts(changesOf(b.id, builds)), [], `${b.id} replaces the same part twice`);
  }
});

test('stock has no changes, a build has its own, and my build has only what was picked', () => {
  assert.deepEqual(changesOf('stock', two), []);
  assert.deepEqual(
    changesOf('a', two).map((x) => x.key),
    ['a/mount', 'a/winch'],
  );
  assert.deepEqual(
    changesOf('mine', two, ['b/mount', 'a/winch', 'gone/x']).map((x) => x.key),
    ['a/winch', 'b/mount'],
  );
});

test('a build puts its parts on and takes the stock ones off', () => {
  const w = worn(changesOf('a', two));
  assert.deepEqual([[...w.fitted], [...w.replaced]], [['upper'], ['rubber']]);
});

test('two changes that replace the same part are flagged', () => {
  const found = conflicts(allChanges(two));
  assert.equal(found.length, 1);
  assert.deepEqual(
    found[0].map((x) => x.key),
    ['a/mount', 'b/mount'],
  );
});

test('a copied build credits its source and leaves out the costs and stories', () => {
  const first = changesOf(builds[0].id, builds);
  const copy = draft(first, manual.machine.id);
  assert.equal(copy.changes[0].from, first[0].key);
  for (const c of copy.changes) assert.ok(!('cost' in c) && !('did' in c) && !('note' in c));
});

test("the first build's savings add up, and hours are never turned into dollars", () => {
  const costs = builds[0].changes.map((c) => c.cost).filter(Boolean);
  assert.deepEqual(kept(costs), { paid: 3570, quoted: 18900, kept: 15330, hours: 17 });
  assert.equal(doneBy('transfer-motor', builds).length, 1);
});

test('a job is confirmed only on trucks whose owner did it', () => {
  const at = (id) => confirmedOn(id, builds, manual.generations);
  assert.deepEqual(at('transfer-motor'), ['2006 T1 (7L), 4.2 V8, United States']);
  assert.deepEqual(at('hose-fix'), []);
});

test('generations, engines and fitment claims all name a source', () => {
  for (const x of [...manual.generations, ...manual.engines]) assert.ok(manual.sources[x.source] && x.years, x.id);
  for (const j of manual.jobs) if (j.fits) assert.ok(j.fits.text && manual.sources[j.fits.source], j.id);
});

test("the name on dapinitial's liftgate says RAGEOUT, and it is not counted as a change to the real truck", () => {
  const sorted = (s) => [...s].sort().join('');
  assert.equal(sorted('RAGEOUT'), sorted('TOUAREG'));
  const all = changesOf('dapinitial-2006-v8', builds);
  const on = worn(all);
  assert.ok(on.fitted.has('name-rageout') && on.replaced.has('name-touareg'));
  assert.ok(!modified(all).some((x) => x.change.id === 'rageout'));
});

test("a factory option shows on the owner's truck and not on stock", () => {
  assert.equal(modified(changesOf('dapinitial-2006-v8', builds)).length, 13, 'an option is not a change from stock');
  const swaps = swapsOf(builds);
  const on = worn(changesOf('dapinitial-2006-v8', builds));
  for (const id of ['seat-heaters-rear', 'steering-heater']) {
    assert.equal(fits(id, [], on, swaps), true, id);
    assert.equal(fits(id, [], worn([]), swaps), false, id);
  }
});

test('every 2006 paint has its own name, code and color, and can be found by either', () => {
  assert.equal(manual.paints.length, 10);
  for (const key of ['id', 'name', 'code', 'color'])
    assert.equal(new Set(manual.paints.map((p) => p[key])).size, 10, key);
  for (const p of manual.paints)
    assert.match(`${p.code} ${p.color}`, /^L[A-Z0-9]{3} \/ [A-Z0-9]{2} #[0-9a-f]{6}$/, p.id);
  const all = { ...manual, facts: [...manual.facts, ...paintFacts(manual.paints)] };
  for (const f of paintFacts(manual.paints)) assert.ok(manual.sources[f.source], f.name);
  assert.equal(find(all, 'offroad grey').facts[0].value, 'LD7U / M3');
  assert.equal(find(all, 'offroad gray').facts[0].value, 'LD7U / M3');
  assert.equal(find(all, 'LD7U').facts.length, 1);
  assert.equal(find(all, 'paint colors').facts.length, 10);
});

test("the owner's own total stays apart from the jobs that are added up", () => {
  const b = builds.find((x) => x.id === 'dapinitial-2006-v8');
  assert.deepEqual(b.total, { saved: 30000, years: 7 });
  assert.equal(kept(b.changes.map((c) => c.cost).filter(Boolean)).kept, 15330);
});
