// The Touareg's file: same rules as every machine, plus parts that go on the truck as well as come off it, and money that adds up.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { fresh, pose } from '../site/pose.js';
import { find, numbers, standing } from '../site/search.js';

const at = new URL('../site/', import.meta.url),
  m = JSON.parse(fs.readFileSync(new URL('data/touareg-t1.json', at)));
const ids = (l) => new Set(l.map((x) => x.id));

test('every value, step, way and step names a source the manual lists', () => {
  for (const t of m.torque) for (const v of t.values) assert.ok(m.sources[v.source], t.id);
  for (const j of m.jobs) {
    for (const s of j.steps) assert.ok(m.sources[s.source], s.title);
    for (const w of j.ways) assert.ok(m.sources[w.source], w.name);
  }
  for (const f of m.facts) assert.ok(m.sources[f.source], f.name);
});
test('jobs only name parts, tools and torques that exist, and every tool has its picture in all three looks', () => {
  const tools = ids(m.tools),
    torque = ids(m.torque),
    parts = ids(m.parts);
  for (const j of m.jobs) {
    for (const t of j.tools) assert.ok(tools.has(t), t);
    for (const s of j.steps) {
      for (const p of ['takes', 'brings', 'fits', 'shows'].flatMap((k) => s[k] || []))
        assert.ok(parts.has(p), `${j.id}: ${p}`);
      assert.ok([undefined, 'front', 'no'].includes(s.raised), `${j.id}: raised ${s.raised}`);
      assert.ok([undefined, 'passenger', 'driver', 'straight'].includes(s.steer), `${j.id}: steer ${s.steer}`);
      assert.ok([undefined, 'passenger', 'driver', 'front', 'rear'].includes(s.side), `${j.id}: side ${s.side}`);
      for (const t of s.torque || []) assert.ok(torque.has(t), t);
      for (const t of s.tools || []) assert.ok(j.tools.includes(t), `${t} is used but not laid out`);
    }
  }
  for (const t of m.tools) {
    assert.ok(t.use.length && t.pinch && t.never, t.id);
    if (!t.photo) continue; // no picture yet
    for (const l of ['', 'line/', 'simple/'])
      assert.ok(fs.existsSync(new URL(`media/tools/${l}${t.photo}.jpg`, at)), `${l}${t.photo}`);
  }
});
test('a maker speaks for its own part; owners who agree are said to agree; neither is called a factory check', () => {
  const src = { a: { kind: 'forum' }, b: { kind: 'forum' }, k: { kind: 'maker' }, f: { kind: 'factory' } };
  assert.equal(
    standing(
      {
        values: [
          { nm: 60, source: 'a' },
          { nm: 60, source: 'b' },
        ],
      },
      src,
    ),
    'agree',
  );
  assert.equal(standing({ values: [{ nm: 60, source: 'a' }] }, src), 'unchecked');
  assert.equal(
    standing(
      {
        values: [
          { nm: 60, source: 'a' },
          { nm: 90, source: 'b' },
        ],
      },
      src,
    ),
    'disagree',
  );
  assert.equal(standing({ values: [{ nm: 10, source: 'k' }] }, src), 'maker');
  const range = [
    { nm: 3, source: 'k' },
    { nm: 4, source: 'k' },
  ];
  assert.equal(standing({ range: true, values: range }, src), 'maker', 'a range from one source is not a disagreement');
  assert.equal(
    standing(
      m.torque.find((t) => t.id === 'brace'),
      m.sources,
    ),
    'checked',
  );
  assert.equal(
    standing(
      m.torque.find((t) => t.id === 'clamp'),
      m.sources,
    ),
    'maker',
  );
});
test('a part comes off, a new part waits, then it is on the truck', () => {
  const steps = [{ takes: ['old', 'bolt'] }, { brings: ['new'] }, { fits: ['new'] }, { fits: ['bolt'] }],
    p = (i) => pose(steps, i);
  assert.deepEqual(p(-1).get('new'), { gone: 1, out: 0, hot: 0 });
  assert.equal(p(-1).get('old'), undefined);
  assert.deepEqual(p(0).get('old'), { gone: 0, out: 1, hot: 1 });
  assert.deepEqual(p(1).get('old'), { gone: 1, out: 0, hot: 0 });
  assert.deepEqual(p(1).get('new'), { gone: 0, out: 1, hot: 1 });
  assert.deepEqual(p(2).get('new'), { gone: 0, out: 0, hot: 1 });
  assert.deepEqual(p(3).get('new'), { gone: 0, out: 0, hot: 0 });
  assert.equal(p(2).get('bolt').gone, 1);
  assert.deepEqual(p(3).get('bolt'), { gone: 0, out: 0, hot: 1 });
});
test('at the end of each job every bolt is back and nothing is left hanging', () => {
  for (const j of m.jobs) {
    const end = pose(j.steps, j.steps.length - 1),
      added = fresh(m.jobs.filter((x) => x === j));
    for (const id of added) assert.deepEqual([end.get(id).gone, end.get(id).out], [0, 0], `${j.id}: ${id}`);
    for (const [id, p] of end)
      if (/bolts|plugs|holder/.test(id) && id !== 'old-bolts')
        assert.deepEqual([p.gone, p.out], [0, 0], `${j.id}: ${id}`);
  }
});
test('the search finds the job by what it is called and by what it feels like', () => {
  for (const q of ['center support bearing', 'carrier bearing', 'driveshaft thump', 'jxb', 'cardan'])
    assert.equal(find(m, q).jobs[0]?.id, 'center-bearing', q);
  assert.equal(find(m, 'jimi fix').jobs[0].id, 'hose-fix');
  assert.ok(find(m, 'torque').torque.length === m.torque.length);
});
test('sources that agree show one number; sources that differ show each', () => {
  assert.deepEqual(numbers({ values: [{ nm: 60 }, { nm: 60 }] }), [60]);
  assert.deepEqual(numbers({ values: [{ nm: 60 }, { nm: 90 }] }), [60, 90]);
  assert.deepEqual(numbers({ values: [] }), []);
});
test('no part that comes down leaves the picture', async () => {
  const src = ['driveline.js', 'shifter.js'].map((f) => fs.readFileSync(new URL(f, at), 'utf8')).join('\n');
  for (const [, id, y] of src.matchAll(/part\('([\w-]+)', -?\d+, (-?\d+), -?\d+\)/g))
    if (m.jobs.some((j) => j.steps.some((s) => [...(s.takes || []), ...(s.brings || [])].includes(id))))
      assert.ok(Math.abs(+y) <= 200, `${id} moves ${y} mm`);
});
test('the transfer case motor is found by its names and by what goes wrong', () => {
  for (const q of [
    'transfer case stepper motor',
    'shift motor',
    'servo motor',
    'stuck in low range',
    'V253',
    '0AD341601C',
    'vag-com',
    'coding',
  ])
    assert.equal(find(m, q).jobs[0]?.id, 'transfer-motor', q);
  assert.equal(find(m, 'center bearing').jobs[0].id, 'center-bearing');
});
test('every part in the file is drawn, every drawn part is in the file, and each step has a torque wrench that reaches its value', async () => {
  const THREE = await import('../site/vendor/three/three.module.min.js'),
    { buildDriveline } = await import('../site/driveline.js'),
    { parts } = buildDriveline(THREE);
  assert.deepEqual([...parts.keys()].sort(), m.parts.map((p) => p.id).sort());
  for (const j of m.jobs)
    for (const s of j.steps)
      for (const id of s.torque || [])
        for (const nm of numbers(m.torque.find((t) => t.id === id)))
          assert.ok(
            s.tools.some((t) => {
              const r = m.tools.find((x) => x.id === t).range;
              return r && r[0] <= nm && nm <= r[1];
            }),
            `${j.id}: ${id} ${nm} Nm`,
          );
});
