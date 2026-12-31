// Guardrails for anything a person or an AI agent submits. These run on every pull request.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = path.resolve(import.meta.dirname, '..');
const tracked = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: root })
  .toString()
  .split('\n')
  .filter((f) => f && fs.existsSync(path.join(root, f)));
const manual = JSON.parse(fs.readFileSync(path.join(root, 'site/data/touareg-t1.json')));
const KINDS = ['factory', 'maker', 'shop', 'forum', 'copy', 'owner', 'photo', 'practice', 'notes', 'reference'];

function strings(value) {
  if (typeof value === 'string') return [value];
  return value && typeof value === 'object' ? Object.values(value).flatMap(strings) : [];
}

test('copy has no em-dashes, HTML or email addresses', () => {
  for (const file of tracked.filter((f) => f.startsWith('site/data/')))
    for (const s of strings(JSON.parse(fs.readFileSync(path.join(root, file))))) {
      assert.doesNotMatch(s, /—/, `${file}: em-dash in "${s}"`);
      assert.doesNotMatch(s, /<[a-z/!]/i, `${file}: HTML in "${s}"`);
      assert.doesNotMatch(s, /[\w.+-]+@[\w-]+\.\w+/, `${file}: email address in "${s}"`);
    }
});

test('every source has a known kind, and every link is https', () => {
  for (const [id, s] of Object.entries(manual.sources)) {
    assert.ok(s.name, id);
    assert.ok(KINDS.includes(s.kind), `${id}: unknown kind "${s.kind}"`);
    assert.ok(!s.url || s.url.startsWith('https://'), `${id}: ${s.url}`);
  }
});

test('no manuals, videos or oversized images are in the repo', () => {
  for (const f of tracked) {
    assert.doesNotMatch(f, /\.(pdf|mp4|mov|webm|zip|heic)$/i, `${f} does not belong in the repo`);
    if (/\.(jpe?g|png|webp)$/i.test(f))
      assert.ok(fs.statSync(path.join(root, f)).size < 600_000, `${f} is over 600 KB`);
  }
});

test('the site stays safe to serve: no inline scripts, and no code from other sites', () => {
  const html = fs.readFileSync(path.join(root, 'site/index.html'), 'utf8');
  assert.doesNotMatch(html, /<script(?![^>]*\ssrc="[^":]+")/, 'inline or remote script');
  for (const f of tracked.filter((x) => /^site\/[^/]+\.js$/.test(x)))
    assert.doesNotMatch(fs.readFileSync(path.join(root, f), 'utf8'), /\beval\(|new Function\(|from ['"]https?:/, f);
});
