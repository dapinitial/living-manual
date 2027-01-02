// help.js: how a reader reports a mistake, and the list of what the manual still needs. Both come from the data.
const FORMS = 'https://github.com/dapinitial/living-manual/issues/new';

export function reportLink(form, where, hash) {
  const url = new URL(FORMS);
  url.searchParams.set('template', `${form}.yml`);
  url.searchParams.set('where', hash ? `${where} (${hash})` : where);
  return url.href;
}

const page = (kind, x) => ({ name: x.name, hash: `${kind}/${kind === 'find' ? x.name : x.id}` });

export function needed(m, builds) {
  const done = new Set(builds.flatMap((b) => b.changes.filter((c) => c.did && c.job).map((c) => c.job)));
  const fastener = (p) => /(bolts|nuts|plug)$/.test(p.id) && p.id !== 'trailer-plug';
  const valued = (p) => m.torque.find((t) => t.id === p.torque)?.values.length;
  return [
    {
      id: 'bolts',
      name: 'Bolts to draw',
      about: 'We need the size, the count and where each one goes. A photo or a parts diagram helps.',
      items: m.diagrams.filter((d) => d.bolts !== 'all').map((d) => page('diagram', d)),
    },
    {
      id: 'torque',
      name: 'Torque values to find',
      about: 'We need the value and the page or person it came from.',
      items: m.parts.filter((p) => fastener(p) && !valued(p)).map((p) => page('find', p)),
    },
    {
      id: 'numbers',
      name: 'Part numbers and fluid amounts to find',
      about: 'We need the number or the amount, and the page or person it came from.',
      items: [
        ...m.jobs.filter((j) => j.needs.parts.some((p) => p.open)).map((j) => page('job', j)),
        ...m.fluids.filter((f) => f.missing).map((f) => ({ name: f.name, hash: 'fluids' })),
        ...m.pressures.flatMap((t) =>
          t.rows.filter((r) => !r.front).map((r) => ({ name: `Tire pressure: ${r.when}`, hash: 'tires' })),
        ),
      ],
    },
    {
      id: 'confirm',
      name: 'Jobs no owner has confirmed',
      about: 'If you have done one of these, tell us what matched and what did not.',
      items: m.jobs.filter((j) => !done.has(j.id)).map((j) => page('job', j)),
    },
    {
      id: 'videos',
      name: 'Jobs without a video',
      about: 'Send a link, and the time in the video where the important part is.',
      items: m.jobs.filter((j) => !j.videos?.length).map((j) => page('job', j)),
    },
  ];
}
