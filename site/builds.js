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

// what the 3D model puts on, and what it takes off
export function worn(changes) {
  return {
    fitted: new Set(changes.flatMap((x) => x.change.parts || [])),
    replaced: new Set(changes.flatMap((x) => x.change.replaces || [])),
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
export function draft(changes, base) {
  return {
    id: 'your-github-name-your-truck',
    name: 'Your truck',
    by: 'your-github-name',
    base,
    vehicle: { generation: 't1', year: 0, engine: '', engineCode: '', market: '' },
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
