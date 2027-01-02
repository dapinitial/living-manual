// How people correct the manual and see what it still needs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { needed, reportLink } from '../site/help.js';

const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const m = JSON.parse(read('site/data/touareg-t1.json'));
const builds = [JSON.parse(read('site/data/builds/dapinitial-2006-v8.json'))];

test('a report opens the right form with the page filled in, and nothing about the reader', () => {
  const url = new URL(reportLink('fix', 'Alternator, step 7', '#job/alternator/7'));
  assert.equal(url.origin + url.pathname, 'https://github.com/dapinitial/living-manual/issues/new');
  assert.equal(url.searchParams.get('template'), 'fix.yml');
  assert.equal(url.searchParams.get('where'), 'Alternator, step 7 (#job/alternator/7)');
  assert.deepEqual([...url.searchParams.keys()], ['template', 'where']);
  for (const form of ['fix', 'tip']) assert.match(read(`.github/ISSUE_TEMPLATE/${form}.yml`), /id: where/);
});

test('the list of what is needed comes from the data', () => {
  const list = needed(m, builds);
  const names = (id) => list.find((g) => g.id === id).items.map((i) => i.hash);
  assert.ok(names('bolts').includes('diagram/rear-suspension'));
  assert.ok(!names('bolts').includes('diagram/transfer-motor'), 'every bolt is drawn');
  assert.ok(names('torque').includes('find/Strut mount bolts'));
  assert.ok(!names('torque').includes('find/Alternator mounting bolts'), 'VW gives it');
  assert.ok(!names('torque').includes('find/Tie rod nuts'), 'has a value');
  assert.ok(names('confirm').includes('job/oil-change'));
  assert.ok(!names('confirm').includes('job/alternator'), 'an owner did it');
  assert.ok(names('videos').includes('job/oil-change'));
  assert.ok(!names('videos').includes('job/center-bearing'));
});

test('every correction says what it was, what it is now, and how we know', () => {
  assert.ok(m.corrections.length);
  const pages = new Set([
    'fluids',
    'tires',
    ...m.jobs.map((j) => `job/${j.id}`),
    ...m.diagrams.map((d) => `diagram/${d.id}`),
    ...m.parts.map((p) => `find/${p.name}`),
  ]);
  let last = '9999';
  for (const c of m.corrections) {
    assert.match(c.date, /^\d{4}-\d\d-\d\d$/);
    assert.ok(c.date <= last, 'newest first');
    last = c.date;
    assert.ok(c.was && c.now && c.was !== c.now, c.name);
    assert.ok(m.sources[c.source], c.name);
    assert.ok(pages.has(c.hash), c.hash);
  }
});
