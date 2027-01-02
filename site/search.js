// search.js: one box, every answer. Pure functions, so the rules are tested without a browser.
const NOISE = new Set(
  "a an and are the for of to on in my is it how do i does what what's whats spec specs specification specifications tight tighten value values much many need rs4 b7 audi vw volkswagen touareg truck car nm lb ft".split(
    ' ',
  ),
);
const KIND = {
  torque: 'torque',
  torques: 'torque',
  tool: 'tools',
  tools: 'tools',
  job: 'jobs',
  jobs: 'jobs',
  part: 'parts',
  parts: 'parts',
  fluid: 'fluids',
  fluids: 'fluids',
};
const words = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
const stem = (w) => (w.length > 3 ? w.replace(/(ies)$/, 'y').replace(/s$/, '') : w);

function score(item, terms, kinds = []) {
  const name = words(item.name).map(stem),
    also = words([item.also || '', item.about || '', item.line || ''].join(' ')).map(stem);
  let sum = 0;
  for (const t of terms) {
    const hit = name.includes(t)
      ? 6
      : name.some((w) => w.startsWith(t))
        ? 4
        : also.includes(t)
          ? 3
          : also.some((w) => w.startsWith(t))
            ? 2
            : 0;
    if (!hit) return 0; // every word must land, or the answer is not an answer
    sum += hit;
  }
  // a word like "torque" also picks a section, so it only breaks ties: a torque converter beats a catalytic converter
  const said = kinds.filter((t) => name.includes(stem(t))).length;
  return sum + said + 1 / (1 + name.length);
}

export function find(manual, query) {
  const said = words(query),
    only = said.map((w) => KIND[w]).find(Boolean);
  const terms = said.filter((w) => !NOISE.has(w) && !KIND[w]).map(stem);
  const kinds = said.filter((w) => KIND[w]);
  const out = { count: 0 };
  for (const kind of ['torque', 'jobs', 'tools', 'parts', 'facts', 'fluids', 'pressures']) {
    if (!terms.length) out[kind] = only === kind ? [...manual[kind]] : [];
    else
      out[kind] = manual[kind]
        .map((x) => [score(x, terms, kinds), x])
        .filter(([s]) => s)
        .sort((a, b) => b[0] - a[0])
        .map(([, x]) => x);
    out.count += out[kind].length;
  }
  return out;
}

// none: no source yet. disagree: sources more than 15% apart, unless one source gives them as a range. checked: a factory source gives it. maker: the part's own maker gives it.
// agree: two or more owners give the same number, and no factory source does. unchecked: the rest.
export function standing(torque, sources) {
  const v = torque.values;
  if (!v.length) return 'none';
  const nm = v.map((x) => x.nm),
    apart = !torque.range && Math.max(...nm) / Math.min(...nm) > 1.15;
  if (v.some((x) => sources[x.source]?.kind === 'factory')) return 'checked';
  if (apart) return 'disagree';
  if (v.some((x) => sources[x.source]?.kind === 'maker')) return 'maker';
  return new Set(v.map((x) => x.source)).size > 1 ? 'agree' : 'unchecked';
}

const short = (n) => (n < 20 ? n.toFixed(1).replace(/\.0$/, '') : String(Math.round(n)));
export const both = (nm) => ({ nm: short(nm), lb: short(nm * 0.737562) });
// what a luggage scale reads when it pulls square to a handle this long, in metres
export const pull = (nm, metres) => ({
  kg: (nm / metres / 9.80665).toFixed(1),
  lb: (nm / metres / 4.44822).toFixed(1),
});

// what an owner kept by doing the work. Hours stay hours: without a shop's rate they are not dollars.
export const kept = (saved) => {
  const sum = (k) => saved.reduce((n, x) => n + (x[k] || 0), 0);
  return {
    paid: sum('paid'),
    quoted: sum('quoted'),
    kept: sum('quoted') - sum('paid'),
    hours: sum('shopHours') - sum('ownHours'),
  };
};

// the values to tighten to: the factory's own when there is one, otherwise every source's
export function leading(t, sources) {
  const factory = t.values.filter((v) => sources[v.source]?.kind === 'factory');
  return factory.length ? factory : t.values;
}

// the different numbers a torque has, as they print in this unit: one when its sources agree. Pass the sources to let a factory value lead.
export const numbers = (t, unit = 'nm', sources = {}) => {
  const values = leading(t, sources),
    printed = values.map((v) => both(v.nm)[unit]);
  return values.map((v) => v.nm).filter((_, i) => printed.indexOf(printed[i]) === i);
};

// the diagram a part is in, if it is in one
export const diagramOf = (manual, id) =>
  id && manual.diagrams.find((d) => d.items.some((i) => i.part === id || i.or === id));
