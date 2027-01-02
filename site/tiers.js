// tiers.js: how the whole truck comes apart. First into modules, then each module into its assemblies, then into parts.
// Pure functions, so the rules are tested without a browser. Distances are in millimeters: +x is the driver side, +y is up, +z is the front.

export const STOPS = ['Together', 'Modules', 'Assemblies', 'Parts'].map((name, i) => ({ name, at: (i * 100) / 3 }));
// the stop nearest to a place on the slider, from 0 to 100; anything moved at all is no longer together
export const stopAt = (v) => STOPS[v > 0 ? Math.max(1, Math.round((v * 3) / 100)) : 0];

// where each module goes, and where its assemblies go from there
export const MODULES = [
  { id: 'body', name: 'Body', at: [0, 2000, 0], assemblies: { body: [0, 0, 0] } },
  {
    id: 'interior',
    name: 'Interior',
    at: [0, 750, -400],
    assemblies: { cabin: [0, 200, 500], cargo: [0, 200, -700], 'spare-well': [0, -350, -900], ecoflow: [1000, 0, 0] },
  },
  {
    id: 'engine',
    name: 'Engine and gearbox',
    at: [0, 0, 1500],
    assemblies: {
      'intake-manifold': [0, 1000, 0],
      'engine-top': [0, 450, 0],
      'engine-front': [0, 0, 550],
      'engine-bottom': [0, -300, 0],
      'cooling-air': [0, 300, 1300],
    },
  },
  {
    id: 'driveline',
    name: 'Driveline',
    at: [0, 0, 0],
    assemblies: {
      'transfer-motor': [0, 0, 500],
      'center-bearing': [0, 0, 0],
      'jxb-carrier': [0, 350, 0],
      'rear-lock': [0, 0, -500],
    },
  },
  {
    id: 'running-gear',
    name: 'Suspension and brakes',
    at: [0, -1250, 0],
    assemblies: { 'front-suspension': [0, 0, 0], 'rear-suspension': [0, 0, 0], 'wheel-brakes': [0, 0, 0] },
  },
  {
    id: 'underneath',
    name: 'Underneath',
    at: [0, -700, -900],
    assemblies: { underbody: [0, -400, 0], 'exhaust-fuel': [0, 300, 0], 'air-supply': [900, 300, 0] },
  },
  { id: 'winch', name: 'Winch', at: [0, 0, 2500], assemblies: { winch: [0, 0, 300] } },
];
// the wheels are two pairs, so as an assembly they move out to each side
const PAIRS = new Set(['wheel-brakes']);

// which module and assembly each part goes with; a part in two assemblies goes with the first
export function tierOf(diagrams) {
  const out = new Map();
  for (const d of diagrams) {
    const module = MODULES.find((x) => d.id in x.assemblies);
    for (const i of d.items)
      for (const id of [i.part, i.or])
        if (id && !out.has(id)) out.set(id, { module, assembly: module.assemblies[d.id], pair: PAIRS.has(d.id) });
  }
  return out;
}
export const moduleOf = (id, diagrams) => tierOf(diagrams).get(id)?.module;

const part = (v, i) => Math.min(1, Math.max(0, v * 3 - i));
// how far a part has moved when the truck is v apart, from 0 to 1. off is the part's own way out; wide is how far a pair has spread.
export function moved(tier, off, v) {
  const [a, b, c] = [0, 1, 2].map((i) => part(v, i)),
    { module, assembly, pair } = tier;
  const sum = (i, own) => module.at[i] * a + assembly[i] * b + own * c;
  return { x: sum(0, off.x), y: sum(1, off.y), z: sum(2, off.z), wide: pair ? (b + c) / 2 : c };
}
// The body would hide everything inside it, so it fades before the first stop. It stays when the part asked about is on it.
export const faded = (tier, v, held) =>
  tier?.module.id === 'body' && held?.module !== tier.module ? Math.min(1, v * 3 * 1.2) : 0;
