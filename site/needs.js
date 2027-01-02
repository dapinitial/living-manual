// needs.js: what a job takes before the first step, and how much of each fluid. Pure functions, so the rules are tested without a browser.

// entries that read the same are one entry with two sources
export function merged(list) {
  const out = [];
  for (const { text, source } of list) {
    const same = out.find((x) => x.text === text);
    if (same) same.sources.push(source);
    else out.push({ text, sources: [source] });
  }
  return out;
}

const partLine = (p) =>
  `${p.count} x ${p.name}${p.number ? `, ${p.number}` : ''}${p.open ? ' (part number not found yet)' : ''}${p.maybe ? ` (${p.maybe})` : ''}`;

// the list as plain text, to paste into a message or a store's search
export function shopping(manual, job) {
  const { machine, fluids, tools } = manual,
    named = (list, id) => list.find((x) => x.id === id).name;
  const block = (title, lines) => (lines?.length ? [[title, ...lines].join('\n')] : []);
  return [
    `${job.name}, ${machine.year} ${machine.name} ${machine.engine}`,
    ...block('Parts', job.needs.parts.map(partLine)),
    ...block(
      'Fluids',
      job.needs.fluids?.map((f) => `${named(fluids, f.id)}: ${f.text}`),
    ),
    ...block(
      'Tools',
      job.tools.map((id) => named(tools, id)),
    ),
  ].join('\n\n');
}
