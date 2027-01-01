// builds.js: Stock is the starting point. A build is a list of changes to it, and anyone can mix changes from several builds.
// Pure functions, so the rules are tested without a browser.

// a change is named by its build and its own ID, so two builds can both have a "winch"
export const keyOf = (build, change) => `${build.id}/${change.id}`;

export const allChanges = (builds) =>
  builds.flatMap((build) => build.changes.map((change) => ({ key: keyOf(build, change), build, change })));

// 'stock', 'mine' or a build ID, turned into the list of changes that truck has
export function changesOf(truck, builds, picked = []) {
  const all = allChanges(builds);
  if (truck === 'mine') return all.filter((x) => picked.includes(x.key));
  return all.filter((x) => x.build.id === truck);
}

// a factory option came with the truck, and a look is only drawn here, so neither is a change from stock
export const modified = (changes) => changes.filter((x) => !['option', 'look', 'gear'].includes(x.change.kind));

// what the 3D model puts on, and what it takes off
export function worn(changes) {
  return {
    fitted: new Set(changes.flatMap((x) => x.change.parts || [])),
    replaced: new Set(changes.flatMap((x) => x.change.replaces || [])),
    finish: Object.assign({}, ...changes.map((x) => x.change.finish)), // stock parts the owner painted
    fogs: changes.find((x) => x.change.fogs)?.change.fogs, // the color of the owner's fog lights
    tag: changes.find((x) => x.change.tag)?.change.tag, // what the license plate says
    carried: changes.flatMap((x) => x.change.carried || []), // gear that is on when the truck arrives
  };
}

// two changes that replace the same stock part cannot both be on one truck
export function conflicts(changes) {
  const taken = new Map();
  const found = [];
  for (const x of changes) {
    const clash = (x.change.replaces || []).map((id) => taken.get(id)).find(Boolean);
    if (clash) found.push([clash, x]);
    for (const id of x.change.replaces || []) if (!taken.has(id)) taken.set(id, x);
  }
  return found;
}

// what owners wrote about doing this job themselves
export const doneBy = (jobId, builds) => allChanges(builds).filter((x) => x.change.job === jobId && x.change.did);

// a build file of your own, ready to fill in and send. Costs and stories stay with the person they belong to.
export function draft(changes, base, paint = '') {
  return {
    id: 'your-github-name-your-truck',
    name: 'Your truck',
    by: 'your-github-name',
    base,
    vehicle: { generation: 't1', year: 0, engine: '', engineCode: '', market: '', paint },
    options: [],
    changes: changes.map(({ key, change }) => {
      const { cost, did, note, ...facts } = change;
      return { ...facts, from: key };
    }),
  };
}

// "2006 T1 (7L), 4.2 V8, United States"
export function vehicleName(vehicle, generations) {
  const generation = generations.find((g) => g.id === vehicle.generation);
  return [`${vehicle.year} ${generation.name}`, vehicle.engine, vehicle.engineCode, vehicle.market]
    .filter(Boolean)
    .join(', ');
}

// A job is confirmed on a vehicle only when an owner did it there. Nobody can type "confirmed" into the data.
export const confirmedOn = (jobId, builds, generations) => [
  ...new Set(doneBy(jobId, builds).map((x) => vehicleName(x.build.vehicle, generations))),
];

// a part from a build, matched to its change, so it can be shown in place of what it replaces
export const swapsOf = (builds) =>
  new Map(
    allChanges(builds).flatMap(({ change }) =>
      (change.parts || []).map((id) => [id, { parts: change.parts, replaces: change.replaces || [] }]),
    ),
  );

// Is this part on the truck? Asking about an aftermarket part tries it on; asking about a stock part puts the stock one back.
export function fits(id, asked, worn, swaps) {
  const fitted = new Set(worn.fitted);
  const replaced = new Set(worn.replaced);
  for (const q of asked) {
    const swap = swaps.get(q);
    if (swap) {
      for (const x of swap.parts) fitted.add(x);
      for (const x of swap.replaces) replaced.add(x);
    } else if (replaced.has(q))
      for (const { parts, replaces } of swaps.values())
        if (replaces.includes(q)) {
          for (const x of parts) fitted.delete(x);
          for (const x of replaces) replaced.delete(x);
        }
  }
  return swaps.has(id) ? fitted.has(id) : !replaced.has(id);
}

// each factory color can be found in the search box by its name or its code
export const paintFacts = (paints) =>
  paints.map((p) => ({
    name: `${p.name} paint code`,
    value: p.code,
    also: `${p.code} color colour palette touch up exterior${p.name.includes('Grey') ? ' gray' : ''}`,
    source: 'paintshop',
    view: 'outside',
  }));

// the five heights of the air suspension, so the search box finds them
// taller tires raise the whole truck by the extra radius, in millimeters
export const tireLift = (parts, fitted) => parts.reduce((sum, p) => sum + (fitted.has(p.id) ? p.raises || 0 : 0), 0);

export const levelFacts = (levels) =>
  levels.map(({ id, name, mm, speed, source, page }) => ({
    name: `${name}, ground clearance`,
    value: `${mm} mm (${(mm / 25.4).toFixed(1)} in)`,
    note: speed,
    also: 'air suspension ride height raise lower lift adjust levels',
    level: id,
    view: 'outside',
    source,
    page,
  }));

// a numbered diagram for the truck on screen: a part the owner replaced gives its number to the new one, or is left out
export const diagramParts = (diagram, { fitted, replaced }) =>
  diagram.items
    .map((item) => ({ ...item, part: item.or && fitted.has(item.or) && replaced.has(item.part) ? item.or : item.part }))
    .filter((item) => !replaced.has(item.part))
    .map((item, i) => ({ ...item, n: i + 1 }));

// Taking an assembly apart one piece at a time. n is the piece in hand, and with no n every piece is pulled out at once.
export const pieceAt = (k, n) => (n == null || k === n ? 'out' : k < n ? 'gone' : 'on');

// the steps of a job for the truck on screen: a part the owner replaced comes off and goes on in place of the stock one
export function dress(steps, diagrams, { fitted, replaced }) {
  const swap = new Map(
    diagrams
      .flatMap((d) => d.items.filter((i) => i.or && fitted.has(i.or) && replaced.has(i.part)))
      .map((i) => [i.part, i.or]),
  );
  return steps.map((step) => {
    const out = { ...step };
    for (const k of ['takes', 'fits', 'shows']) if (step[k]) out[k] = step[k].map((id) => swap.get(id) ?? id);
    return out;
  });
}
