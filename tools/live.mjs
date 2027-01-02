// live.mjs: is the live site the same as the files here?   node tools/live.mjs [address]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const address = process.argv[2] ?? 'https://living-manual-three.vercel.app/',
  top = fileURLToPath(new URL('..', import.meta.url)),
  files = execFileSync('git', ['ls-files', '-z', 'site'], { cwd: top, encoding: 'utf8' }).split('\0').filter(Boolean),
  left = [...files],
  wrong = [];
await Promise.all(
  Array.from({ length: 8 }, async () => {
    while (left.length) {
      const file = left.pop(),
        res = await fetch(new URL(file.slice('site/'.length), address), { cache: 'no-store' }),
        there = Buffer.from(await res.arrayBuffer());
      if (!res.ok) wrong.push(`${file}: ${res.status}`);
      else if (!there.equals(fs.readFileSync(top + file))) wrong.push(`${file}: different`);
    }
  }),
);
console.log(`${files.length - wrong.length} of ${files.length} files are the same`);
for (const w of wrong.sort()) console.log(w);
process.exit(wrong.length ? 1 : 0);
