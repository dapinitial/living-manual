// pose.js: where every part is at a given step. takes: comes off here. brings: a new part appears, waiting beside the truck. fits: goes on.
export const fresh = (jobs) => new Set(jobs.flatMap((j) => j.steps.flatMap((s) => s.brings || [])));
// Whether the front is up on stands at this step, and which way the front wheels are turned: -1 to the passenger side, 1 to the
// driver side, 0 straight. A step says when it changes, and it stays that way until another step says so.
const SIDES = { passenger: -1, driver: 1 };
export function setup(steps, i) {
  const past = steps.slice(0, i + 1),
    last = (k) => past.findLast((s) => k in s)?.[k];
  return { raised: last('raised') === 'front', steer: SIDES[last('steer')] || 0 };
}
export function pose(steps, i) {
  const out = new Map(),
    at = (id) => out.get(id) ?? out.set(id, { gone: 0, out: 0, hot: 0 }).get(id),
    added = fresh([{ steps }]);
  for (const id of added) at(id).gone = 1;
  steps.slice(0, i + 1).forEach((s, n) => {
    const now = n === i ? 1 : 0;
    // a part with a piece on each side, or at each axle, can come off one of them alone
    if (s.side)
      for (const id of [...(s.takes || []), ...(s.fits || []), ...(s.shows || [])])
        at(id).side = SIDES[s.side] ?? s.side;
    for (const id of s.takes || []) Object.assign(at(id), { gone: now ? 0 : 1, out: now, hot: now });
    for (const id of s.brings || []) Object.assign(at(id), { gone: 0, out: 1, hot: now });
    for (const id of s.fits || []) Object.assign(at(id), { gone: 0, out: 0, hot: now });
    if (now) for (const id of s.shows || []) at(id).hot = 1;
  });
  return out;
}
