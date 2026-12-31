// pose.js: where every part is at a given step. takes: comes off here. brings: a new part appears, waiting beside the truck. fits: goes on.
export const fresh = (jobs) => new Set(jobs.flatMap((j) => j.steps.flatMap((s) => s.brings || [])));
export function pose(steps, i) {
  const out = new Map(),
    at = (id) => out.get(id) ?? out.set(id, { gone: 0, out: 0, hot: 0 }).get(id),
    added = fresh([{ steps }]);
  for (const id of added) at(id).gone = 1;
  steps.slice(0, i + 1).forEach((s, n) => {
    const now = n === i ? 1 : 0;
    for (const id of s.takes || []) Object.assign(at(id), { gone: now ? 0 : 1, out: now, hot: now });
    for (const id of s.brings || []) Object.assign(at(id), { gone: 0, out: 1, hot: now });
    for (const id of s.fits || []) Object.assign(at(id), { gone: 0, out: 0, hot: now });
    if (now) for (const id of s.shows || []) at(id).hot = 1;
  });
  return out;
}
