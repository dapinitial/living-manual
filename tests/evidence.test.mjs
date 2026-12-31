// Research files in research/ hold what was found before any of it goes into the manual.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { problems } from '../tools/evidence.mjs';

const root = new URL('../', import.meta.url);
const m = JSON.parse(fs.readFileSync(new URL('site/data/touareg-t1.json', root)));
const good = () => ({
  diagram: 'rear-suspension',
  vehicle: '2006 T1 (7L), 4.2 V8, air suspension',
  sources: {
    guide: {
      name: 'A guide',
      kind: 'maker',
      url: 'https://example.com/a.pdf',
      read: 'picture',
      covers: '2004 to 2010',
    },
    result: { name: 'A result', kind: 'forum', url: 'https://example.com/b', read: 'search', covers: 'Not stated' },
  },
  joints: [
    {
      name: 'Rear strut, bottom',
      holds: ['rear-struts', 'rear-knuckles'],
      found: { torque: [{ value: '90 Nm, then 90 degrees', source: 'guide', where: 'page 3, step 7' }] },
      status: 'needs-person',
      open: 'Size and part number',
    },
    ...m.diagrams
      .find((d) => d.id === 'rear-suspension')
      .items.map((i) => ({ name: i.part, holds: [i.part], found: {}, status: 'not-found', open: 'Everything' })),
  ],
  unmatched: [],
  tips: [],
  videos: [],
  ask: ['Where does the strut bolt on?'],
});
const says = (change, expected) => {
  const e = good();
  change(e);
  assert.match(problems(e, m).join('\n'), expected);
};

test('a complete research file has no problems', () => assert.deepEqual(problems(good(), m), []));

test('a value needs a source, and the exact place in it', () => {
  says((e) => delete e.joints[0].found.torque[0].where, /Rear strut, bottom: torque does not say where/);
  says((e) => (e.joints[0].found.torque[0].source = 'nobody'), /unknown source "nobody"/);
  says((e) => delete e.sources.guide.covers, /guide does not say which trucks it covers/);
  says((e) => (e.sources.guide.read = 'skimmed'), /guide: read has to be one of/);
});

test('a joint is ready only when every value was seen on the page and nothing is open', () => {
  const ready = (e) => Object.assign(e.joints[0], { status: 'ready', open: '' });
  says((e) => {
    ready(e);
    e.joints[0].found.torque[0].source = 'result';
  }, /ready, but torque was only seen in search results/);
  says(ready, /ready, but has no size, count/);
  says((e) => (e.joints[0].open = ''), /does not say what is still open/);
});

test('a match somebody worked out is marked, and a part the manual does not have is named', () => {
  says((e) => (e.joints[0].found.torque[0].inferred = true), /torque is inferred, so say because of what/);
  says((e) => {
    Object.assign(e.joints[0], { status: 'ready', open: '' });
    Object.assign(e.joints[0].found.torque[0], { inferred: true, because: 'The numbers match' });
  }, /ready, but torque is only inferred/);
  says((e) => (e.joints[0].holds = []), /Rear strut, bottom holds nothing: name the parts the manual does not have/);
  const e = good();
  Object.assign(e.joints[0], { holds: [], missing: ['Rear sway bar'] });
  assert.doesNotMatch(problems(e, m).join(), /holds nothing/);
});

test('every part in the diagram is covered, and leftovers are listed with a reason', () => {
  says((e) => e.joints.splice(1), /no joint holds rear-upper-arms/);
  says((e) => (e.joints[0].holds = ['made-up']), /holds "made-up", which is not a part/);
  says((e) => e.unmatched.push({ name: 'M14 bolt', source: 'guide', where: 'page 2' }), /M14 bolt: say why/);
  says((e) => e.videos.push({ id: 'abc', title: 'A video' }), /A video: say when/);
});

test('the research files in the repo pass', () => {
  const dir = new URL('research/', root);
  for (const f of fs.existsSync(dir) ? fs.readdirSync(dir).filter((x) => x.endsWith('.json')) : [])
    assert.deepEqual(problems(JSON.parse(fs.readFileSync(new URL(f, dir))), m), [], f);
});
