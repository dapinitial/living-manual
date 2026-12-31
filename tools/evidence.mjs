// Checks a research file before a person reads it: node tools/evidence.mjs research/<diagram>.json
// The layout of a research file is in .claude/skills/researching-a-job/SKILL.md.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const READ = ['page', 'picture', 'person', 'search'];
const FACTS = ['size', 'count', 'partNumber', 'torque', 'singleUse'];

export function problems(e, manual) {
  const out = [];
  const parts = new Set(manual.parts.map((p) => p.id));
  const diagram = manual.diagrams.find((d) => d.id === e.diagram);
  if (!diagram) return [`"${e.diagram}" is not a diagram in the manual`];
  if (!e.vehicle) out.push('vehicle is missing');
  for (const [id, s] of Object.entries(e.sources || {})) {
    if (!s.name || !s.kind) out.push(`${id} needs a name and a kind`);
    if (!READ.includes(s.read)) out.push(`${id}: read has to be one of ${READ.join(', ')}`);
    if (!s.covers) out.push(`${id} does not say which trucks it covers`);
  }
  const cited = (what, x) => {
    if (!e.sources?.[x.source]) out.push(`${what}: unknown source "${x.source}"`);
    if (!x.where) out.push(`${what} does not say where in the source`);
  };
  for (const j of e.joints || []) {
    for (const id of j.holds || []) if (!parts.has(id)) out.push(`${j.name} holds "${id}", which is not a part`);
    for (const [fact, values] of Object.entries(j.found || {})) {
      if (!FACTS.includes(fact)) out.push(`${j.name}: "${fact}" is not one of ${FACTS.join(', ')}`);
      for (const v of values) {
        cited(`${j.name}: ${fact}`, v);
        if (v.inferred && !v.because) out.push(`${j.name}: ${fact} is inferred, so say because of what`);
      }
    }
    if (!j.holds?.length && !j.missing?.length)
      out.push(`${j.name} holds nothing: name the parts the manual does not have in missing`);
    if (j.status === 'ready') {
      const missing = ['size', 'count', 'torque'].filter((f) => !j.found?.[f]?.length);
      if (missing.length) out.push(`${j.name} is ready, but has no ${missing.join(', ')}`);
      for (const [fact, values] of Object.entries(j.found || {})) {
        if (values.length && values.every((v) => v.inferred))
          out.push(`${j.name} is ready, but ${fact} is only inferred`);
        if (values.length && values.every((v) => e.sources?.[v.source]?.read === 'search'))
          out.push(`${j.name} is ready, but ${fact} was only seen in search results`);
      }
    } else if (!['needs-person', 'not-found'].includes(j.status)) out.push(`${j.name}: unknown status "${j.status}"`);
    else if (!j.open) out.push(`${j.name} does not say what is still open`);
  }
  const held = new Set((e.joints || []).flatMap((j) => j.holds || []));
  for (const i of diagram.items) if (!held.has(i.part) && !held.has(i.or)) out.push(`no joint holds ${i.part}`);
  for (const u of e.unmatched || []) {
    cited(u.name, u);
    if (!u.why) out.push(`${u.name}: say why it could not be matched to a joint`);
  }
  for (const t of e.tips || []) cited(`tip "${t.text?.slice(0, 40)}"`, t);
  for (const v of e.videos || [])
    if (!v.at || !v.shows) out.push(`${v.title}: say when in the video, and what it shows`);
  if (!Array.isArray(e.ask)) out.push('ask is missing: list the questions for someone with the truck');
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const manual = JSON.parse(fs.readFileSync(new URL('../site/data/touareg-t1.json', import.meta.url)));
  const found = problems(JSON.parse(fs.readFileSync(process.argv[2])), manual);
  console.log(found.length ? found.join('\n') : 'No problems. A person still has to check the values.');
  process.exitCode = found.length ? 1 : 0;
}
