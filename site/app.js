// app.js: one search box over one machine. It knows nothing about the car: everything it says comes from the manual file.

import {
  allChanges,
  changesOf,
  confirmedOn,
  conflicts,
  diagramParts,
  doneBy,
  draft,
  dress,
  keyOf,
  levelFacts,
  modified,
  paintFacts,
  pieceAt,
  tireLift,
  vehicleName,
  worn,
} from './builds.js';
import { callouts } from './callouts.js';
import { chaseView } from './cameras.js';
import { BOARDS_OUT } from './corners.js';
import { VIEWS as RIDES } from './drive.js';
import { KEYS as DRIVE_KEYS, HOLDS, helpFor, holds } from './driving.js';
import { needed, reportLink } from './help.js';
import { POPULAR, TRAYS, trail } from './homepage.js';
import { LOOKS } from './looks.js';
import { HEADINGS, sections, turnTo } from './menu.js';
import { SEATS } from './move.js';
import { buildMusic } from './music.js';
import { merged, shopping } from './needs.js';
import { setup } from './pose.js';
import { both, diagramOf, find, kept, leading, numbers, pull, standing } from './search.js';
import { stage } from './stage.js';
import { STOPS, stopAt } from './tiers.js';
import { seatAt, TOUCH, words as touchWords } from './touch.js';

const $ = (s, at = document) => at.querySelector(s);
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...kids.flat().filter((x) => x != null && x !== false));
  return el;
}
const store = {
  get: (k, d) => {
    try {
      return JSON.parse(localStorage.getItem(k)) ?? d;
    } catch {
      return d;
    }
  },
  set: (k, v) => {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {
      /* private window */
    }
  },
};

const m = await (await fetch('data/touareg-t1.json')).json();
document.title = `${m.machine.name} · The living manual`;
const by = (list, id) => list.find((x) => x.id === id);
const builds = await Promise.all(
  (await (await fetch('data/builds/index.json')).json()).map(async (id) =>
    (await fetch(`data/builds/${id}.json`)).json(),
  ),
);
const panel = $('.panel'),
  input = $('#q'),
  sheet = $('.sheet'),
  body = document.body;
let look = LOOKS.includes(store.get('manual-look')) ? store.get('manual-look') : 'line',
  unit = store.get('manual-unit', 'nm'),
  tab = 'tools',
  world = null;
const known = new Set(allChanges(builds).map((x) => keyOf(x.build, x.change)));
let picked = store.get(`manual-picked-${m.machine.id}`, []).filter((k) => known.has(k));
let truck = store.get(`manual-truck-${m.machine.id}`, 'stock');
if (truck !== 'stock' && truck !== 'mine' && !by(builds, truck)) truck = 'stock';
m.facts.push(...paintFacts(m.paints), ...levelFacts(m.levels));
const usual = m.levels.find((l) => l.usual);
let level = usual.id;
let paint = store.get(`manual-paint-${m.machine.id}`, m.paints[0].id);
if (!by(m.paints, paint)) paint = m.paints[0].id;
// an owner's truck keeps its own color; stock and your build take the one you choose
const paintOf = (id) => by(m.paints, by(builds, id)?.vehicle.paint || paint);
const got = new Set(store.get(`manual-got-${m.machine.id}`, []));

const photo = (t) => `media/tools/${look === 'real' ? '' : `${look}/`}${t.photo}.jpg`;
document.body.dataset.look = look;
$('.name').textContent = m.machine.name;
$('.what').textContent = `${m.machine.year} ${m.machine.code}, ${m.machine.engine}`;

const source = (id, said) => {
  const s = m.sources[id];
  return h(
    'p',
    { class: 'src' },
    said ? `${said}. ` : '',
    s.url ? h('a', { href: s.url, target: '_blank', rel: 'noopener' }, s.name) : s.name,
  );
};
const STATE = {
  none: 'No source yet',
  disagree: 'Sources disagree. Check the factory manual.',
  unchecked: 'Not checked against the factory manual',
  maker: 'From the part manufacturer',
  agree: 'Owners agree. Not checked against the factory manual.',
  checked: 'Factory value',
};
const number = (nm) => {
  const v = both(nm);
  return h('span', { class: 'big' }, v[unit], h('small', {}, unit === 'nm' ? 'Nm' : 'lb ft'));
};

function torqueRow(t) {
  const state = standing(t, m.sources),
    nums = [];
  numbers(t, unit, m.sources).forEach((nm, i) => {
    if (i) nums.push(h('span', { class: 'or' }, t.range ? 'to' : 'or'));
    nums.push(number(nm));
  });
  if (t.stage) nums.push(h('span', { class: 'or' }, `then ${t.stage}`));
  const lead = leading(t, m.sources),
    rest = t.values.filter((v) => !lead.includes(v));
  return h(
    'div',
    { class: 'row' },
    h('b', {}, t.name),
    t.values.length ? h('div', { class: 'nums' }, nums) : null,
    h('p', { class: `state${state === 'disagree' || state === 'none' ? ' bad' : ''}` }, STATE[state]),
    t.note ? h('p', {}, t.note) : null,
    [...lead, ...rest].map((v) => source(v.source, v.written)),
  );
}
const toolRow = (t) =>
  h(
    'button',
    { type: 'button', class: 'row', onclick: () => openTool(t) },
    h('b', {}, t.name),
    h('p', {}, t.line || t.use[0]),
  );
const jobRow = (j) =>
  h(
    'button',
    {
      type: 'button',
      class: 'row',
      onclick: () => {
        tab = 'tools';
        location.hash = `job/${j.id}`;
      },
    },
    h('b', {}, j.name),
    h('p', {}, `${j.line}. ${j.steps.length} steps, ${j.tools.length} tools.`),
  );
// the one hinge a part is on by itself, like the hood or the engine covers
const ownHinge = (p) => (p.opens?.length === 1 && TOUCH[p.opens[0]] ? p.opens[0] : null);
const partRow = (p, bare = false) => {
  const row = h(
    'button',
    {
      type: 'button',
      class: 'row',
      onclick: () => {
        input.blur();
        showPart([p]);
        if (!p.puts) return;
        world?.open(p.opens, true); // gear goes on the truck when you ask for it
        toggle.say();
      },
    },
    h('b', {}, p.name),
    h('p', {}, p.about),
  );
  const pour = p.id === 'wine-bottle' && offerWine() && wineButton(),
    words = p.puts
      ? ['Put it on', 'Take it off']
      : pour
        ? ['Open the glove box', 'Close the glove box']
        : [touchWords(ownHinge(p) ?? 'hood', false), touchWords(ownHinge(p) ?? 'hood', true)];
  const toggle = p.opens && swing(p.opens, ...words);
  if (bare === true && !p.puts && !pour) return row;
  return toggle ? h('div', { class: 'opens' }, row, toggle, pour) : row;
};
// take one part off the truck, or put it back
function takeButton(id) {
  const button = h('button', {
    type: 'button',
    class: 'see',
    onclick: () => {
      world?.take(id, !world.isTaken(id));
      button.say();
      sayMoves();
    },
  });
  button.say = () => {
    const it = /[^s]s$/.test(by(m.parts, id).name) ? 'them' : 'it';
    button.textContent = world?.isTaken(id) ? `Put ${it} back` : `Take ${it} off`;
  };
  button.say();
  return button;
}
// what you can do with the part a search found, above everything else
function partActions(p) {
  const [touch] = (p.opens || []).filter((id) => TOUCH[id]),
    list = [];
  if (p.puts || p.id === 'wine-bottle') return null; // these have their own buttons below
  if (p.opens) {
    const key = ownHinge(p) ?? touch;
    list.push(swing(p.opens, ...(key ? [touchWords(key, false), touchWords(key, true)] : ['Open it', 'Close it'])));
  }
  if (!p.opens) list.push(takeButton(p.id));
  const seat = TOUCH[touch]?.seat ?? seatAt(p.id, 1);
  if (seat) list.push(h('button', { type: 'button', class: 'see', onclick: () => sit(seat) }, 'Get in'));
  return list.length ? h('div', { class: 'acts' }, list) : null;
}
// what else has to open for you to see it: the drawer is behind the door
const WITH = { 'seat-drawer': ['doors-off'] };
// a button that opens or shuts part of the body; turn faces the camera to it
function swing(ids, open, shut = open, turn = null, also = ids.flatMap((id) => WITH[id] || [])) {
  const button = h('button', {
    type: 'button',
    class: 'see',
    onclick: () => {
      const on = !world?.isOpen(ids);
      world?.open(ids, on);
      if (on && also.length) world?.open(also, true);
      if (on && turn) world?.turn(...turn);
      sayAll(button); // one button can change what another one says
    },
  });
  const say = () => {
    const on = !!world?.isOpen(ids);
    button.textContent = on ? shut : open;
    if (open === shut) button.setAttribute('aria-pressed', String(on));
  };
  say();
  return Object.assign(button, { say, on: () => !!world?.isOpen(ids) });
}
const diagramRow = (d) =>
  h(
    'a',
    { class: 'row', href: `#diagram/${d.id}` },
    h('b', {}, d.name),
    h('p', {}, `${d.items.length} pieces, all at once or one at a time.`),
  );
const taller = () => tireLift(m.parts, worn(changesOf(truck, builds, picked)).fitted);
let jacked = false; // jack mode: the air suspension is off
function setLevel(id) {
  level = id;
  world?.raise(by(m.levels, id).mm - usual.mm);
}
const factRow = (f) =>
  h(
    'div',
    { class: 'row' },
    h('b', {}, f.name),
    h('div', { class: f.value.length > 34 ? 'big long' : 'big' }, f.value),
    f.note ? h('p', {}, f.note) : null,
    f.level
      ? h(
          'button',
          {
            type: 'button',
            class: 'see',
            onclick: () => {
              world?.look('outside');
              world?.show([]);
              jacked = false;
              world?.jack(false);
              setLevel(f.level);
            },
          },
          'Show this height',
        )
      : null,
    source(f.source, f.page ? `Page ${f.page}` : ''),
  );

// one fluid, laid out like a recipe: how much, which kind, what to have ready, and how tight the plugs go
const fluidRow = (f) => {
  const much = merged(f.amounts),
    job = by(m.jobs, f.job),
    said = (list) => merged(list).map((x) => x.text);
  const plug = (t) =>
    h(
      'li',
      {},
      h(
        'b',
        {},
        numbers(t, unit, m.sources)
          .map((nm) => (unit === 'nm' ? `${both(nm).nm} Nm` : `${both(nm).lb} lb ft`))
          .join(' or '),
      ),
      ` ${t.name.replace(/, 4\.2 V8.*$/, '')}`,
      standing(t, m.sources) === 'checked' ? '' : ' (not checked against the factory manual)',
    );
  const line = (name, ...what) => [h('dt', {}, name), h('dd', {}, ...what)];
  const list = (items) =>
    h(
      'ul',
      {},
      items.map((x) => (typeof x === 'string' ? h('li', {}, x) : x)),
    );
  return h(
    'article',
    { class: 'row fluid' },
    h('h2', {}, f.name),
    much.length
      ? h('div', { class: 'much' }, list(much.map((a) => a.text)))
      : h('p', { class: 'much none' }, 'Amount not found yet'),
    h(
      'dl',
      {},
      line('Use', list(said(f.use))),
      f.parts ? line('Parts', list(said(f.parts))) : null,
      f.tools ? line('Tools', list(said(f.tools))) : null,
      f.torque ? line('Tighten', list(f.torque.map((id) => plug(by(m.torque, id))))) : null,
      job ? line('Steps', h('a', { href: `#job/${job.id}` }, job.name)) : null,
    ),
    f.warn ? h('p', { class: 'careful' }, f.warn) : null,
    h(
      'details',
      {},
      h('summary', {}, f.note || f.missing ? 'Notes and sources' : 'Sources'),
      f.note ? h('p', {}, f.note) : null,
      f.missing ? h('p', {}, `Not found yet: ${f.missing}`) : null,
      merged([...f.amounts, ...f.use, ...(f.parts || []), ...(f.tools || [])]).flatMap((x) => [
        h('p', { class: 'whose' }, x.text),
        ...x.sources.map((id) => source(id)),
      ]),
    ),
  );
};
// tire pressure: one row for each kind of driving
const pressureRow = (t) =>
  h(
    'article',
    { class: 'row tires' },
    h('h2', {}, t.name),
    h('p', { class: 'careful' }, t.warn),
    h(
      'table',
      {},
      h(
        'thead',
        {},
        h(
          'tr',
          {},
          h('th', { scope: 'col' }, 'Cold, in psi'),
          ['Front', 'Rear'].map((x) => h('th', { scope: 'col' }, x)),
        ),
      ),
      h(
        'tbody',
        {},
        t.rows.map((r) =>
          h(
            'tr',
            {},
            h('th', { scope: 'row' }, r.when, r.tip ? h('small', {}, r.tip) : null),
            r.front
              ? [h('td', {}, r.front), h('td', {}, r.rear)]
              : h('td', { colSpan: 2, class: 'none' }, 'Not found yet'),
          ),
        ),
      ),
    ),
    h(
      'details',
      {},
      h('summary', {}, 'Notes and sources'),
      t.notes.map((n) => h('p', {}, n)),
      [...new Set(t.rows.flatMap((r) => r.sources))].map((id) => source(id)),
    ),
  );
const tiresPage = () =>
  plainPage(
    h('h1', {}, 'Tire pressure'),
    h('p', { class: 'soft' }, 'Check it cold, before you drive. Starting points, not limits.'),
    h('button', { type: 'button', class: 'plain print', onclick: () => print() }, 'Print this page'),
    h('div', {}, m.pressures.map(pressureRow)),
  );
const fluidsPage = () =>
  plainPage(
    h('h1', {}, 'Fluids'),
    h(
      'p',
      { class: 'soft' },
      `${m.machine.year} ${m.machine.name} ${m.machine.engine}. Ask for the current VW number, because they change.`,
    ),
    h('button', { type: 'button', class: 'plain print', onclick: () => print() }, 'Print this page'),
    h('div', { class: 'fluids' }, m.fluids.map(fluidRow)),
  );

// what to buy for a job, and how long it takes
function needsList(j) {
  const said = h('p', { class: 'src', role: 'status' });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shopping(m, j));
      said.textContent = 'Copied.';
    } catch {
      said.textContent = 'Your browser blocked the copy.';
    }
  };
  const line = (count, name, more, from) =>
    h(
      'li',
      {},
      h('span', { class: 'count' }, count),
      h(
        'div',
        {},
        h('b', {}, name),
        more.filter(Boolean).map((x) => h('p', {}, x)),
        from,
      ),
    );
  return [
    h('h2', {}, 'Time'),
    ...(j.needs.time || [{ text: 'No one has timed this job for the manual yet.' }]).map((t) =>
      h('div', { class: 'took' }, h('p', {}, t.text), t.source ? source(t.source) : null),
    ),
    h('h2', {}, 'Parts'),
    h(
      'ul',
      { class: 'buy' },
      j.needs.parts.map((p) =>
        line(p.count, p.name, [p.number || (p.open && 'Part number not found yet'), p.maybe], source(p.source)),
      ),
    ),
    j.needs.fluids
      ? [
          h('h2', {}, 'Fluids'),
          h(
            'ul',
            { class: 'buy' },
            j.needs.fluids.map((f) =>
              line('', by(m.fluids, f.id).name, [f.text], h('a', { href: '#fluids' }, 'See all the fluids')),
            ),
          ),
        ]
      : '',
    h('button', { type: 'button', class: 'plain', onclick: copy }, 'Copy the shopping list'),
    said,
    h('h2', {}, 'Tools'),
  ].flat();
}

// every page ends with a way to correct it
function fill(...kids) {
  panel.replaceChildren(...kids.filter(Boolean));
  const words = ['h1', '.step h3, .step h2'].map((q) => $(q, panel)?.textContent).filter(Boolean);
  const where = words.join(', ') || input.value.trim() || 'Living Manual';
  const out = (form, text) =>
    h('a', { href: reportLink(form, where, location.hash), target: '_blank', rel: 'noopener' }, text);
  panel.append(
    h(
      'p',
      { class: 'help' },
      out('fix', 'Report a mistake'),
      out('tip', 'Share a tip'),
      h('a', { href: '#needed' }, 'What we still need'),
      h('a', { href: '#corrections' }, 'Corrections'),
    ),
  );
}
function plainPage(...kids) {
  body.dataset.view = 'find';
  input.value = '';
  fill(...kids);
  panel.scrollTop = 0;
  world?.look('truck');
  world?.show([]);
}
const repairsPage = () =>
  plainPage(
    h('h1', {}, 'All repairs'),
    h('p', { class: 'soft' }, 'Each one has the tools, the parts and every step.'),
    h('div', {}, m.jobs.map(jobRow)),
  );
const neededPage = () =>
  plainPage(
    h('h1', {}, 'What we still need'),
    ...needed(m, builds).flatMap((g) => [
      h('h2', {}, `${g.name} (${g.items.length})`),
      h('p', { class: 'soft' }, g.about),
      ...g.items.map((i) => h('a', { class: 'row', href: `#${encodeURI(i.hash)}` }, h('b', {}, i.name))),
    ]),
  );
const correctionsPage = () =>
  plainPage(
    h('h1', {}, 'Corrections'),
    h('p', { class: 'soft' }, 'What we had wrong or could not confirm, what it says now, and how we know.'),
    ...m.corrections.map((c) =>
      h(
        'div',
        { class: 'row' },
        h('b', {}, h('a', { href: `#${encodeURI(c.hash)}` }, c.name)),
        h('p', {}, `Before: ${c.was}`),
        h('p', {}, `Now: ${c.now}`),
        source(c.source, c.date),
      ),
    ),
  );

function results(q) {
  body.dataset.view = 'find';
  const r = find(m, q),
    out = [];
  const add = (title, list, row) => {
    if (list.length) out.push(h('h2', {}, title), ...list.map(row));
  };
  // the best kind of answer first: a number when one was asked for, otherwise the job
  const wantsNumber = /torque|spec|tight|nm\b|bolt|plug/i.test(q);
  if (!wantsNumber) add('Jobs', r.jobs, jobRow);
  const wantsAir = /tire|tyre|psi|pressure|inflat/i.test(q);
  if (wantsAir) add('Tire pressure', r.pressures, pressureRow);
  add('Fluids', r.fluids, fluidRow);
  const words = q.toLowerCase().split(/\s+/);
  const drawn = m.diagrams.filter(
    (d) =>
      d === diagramOf(m, r.parts[0]?.id) || words.every((x) => `${d.name} ${d.also || ''}`.toLowerCase().includes(x)),
  );
  add('Take it apart', drawn, diagramRow);
  add('Facts', r.facts, factRow);
  add('Torque', r.torque, torqueRow);
  if (wantsNumber) add('Jobs', r.jobs, jobRow);
  add('Tools', r.tools, toolRow);
  add('Parts', r.parts, (p, i) => partRow(p, i === 0)); // the first one has its buttons at the top
  if (!wantsAir) add('Tire pressure', r.pressures, pressureRow);
  if (!r.count)
    out.push(
      h(
        'div',
        { class: 'empty' },
        h('p', { class: 'big' }, 'No results.'),
        h('p', {}, 'Try one word, like “bearing”, “brace” or “torque”.'),
      ),
    );
  const [first] = r.parts;
  // a cover you took off earlier is back on when you ask about it, so its button starts from the truth
  if (first && ownHinge(first) && TOUCH[ownHinge(first)].says[1] !== 'Close it' && first.id !== holdingWas)
    world?.open(first.opens, false);
  holdingWas = first?.id ?? null;
  fill(first && partActions(first), ...out);
  panel.scrollTop = 0;
  world?.look(r.parts[0]?.view || r.jobs[0]?.view || r.facts[0]?.view || 'find');
  holding = r.parts[0]?.id ?? null;
  world?.show(holding ? [holding] : []);
  // a small part brings its own close-up
  if (r.parts[0]?.close) world?.turn(...r.parts[0].close);
}

function openTool(t) {
  const tip = (name, d) => {
    const f = h('figure', {});
    f.innerHTML = `<svg viewBox="-60 -60 120 120" aria-hidden="true"><circle r="56" fill="#b9bbb8"/><path d="${d}" fill="#131415"/></svg>`;
    f.append(name);
    return f;
  };
  const poly = (n, f) =>
    'M' +
    Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2,
        r = f(a, i);
      return `${(Math.sin(a) * r).toFixed(1)} ${(-Math.cos(a) * r).toFixed(1)}`;
    }).join('L') +
    'Z';
  const pic = h('div', { class: 'pic' }, t.photo ? h('img', { src: photo(t), alt: t.name }) : null);
  if (t.tips)
    pic.append(
      h(
        'div',
        { class: 'tips' },
        tip(
          'Hex, 6 flats',
          poly(6, () => 36),
        ),
        tip(
          'Torx, 6 rounded points',
          poly(120, (a) => 31 + 5.5 * Math.cos(6 * a)),
        ),
        tip(
          'Triple square, 12 sharp points',
          poly(24, (_, i) => (i % 2 ? 29.3 : 36)),
        ),
      ),
    );
  const say = h(
    'div',
    { class: 'say' },
    h('h2', {}, t.name),
    t.line ? h('p', { class: 'soft' }, t.line) : null,
    h('h3', {}, 'How to use it'),
    h(
      'ol',
      {},
      t.use.map((x) => h('li', {}, x)),
    ),
    h('h3', {}, 'In a pinch'),
    h('p', {}, t.pinch),
    h('p', { class: 'never' }, h('br'), t.never),
  );
  if (t.sum) {
    const [min, max] = t.range,
      big = min >= 40,
      out = h('output', {}),
      a = h('input', { type: 'range', min, max, step: 1, value: big ? 60 : Math.round(min * 2) }),
      b = h('input', { type: 'range', min: 10, max: 60, step: 1, value: big ? 50 : 20 });
    const la = h('span', {}),
      lb = h('span', {}),
      work = () => {
        const p = pull(+a.value, b.value / 100),
          v = both(+a.value);
        la.textContent = `Torque: ${v.nm} Nm, ${v.lb} lb ft`;
        lb.textContent = `Handle length: ${b.value} cm`;
        out.textContent = `Pull to ${p.kg} kg, or ${p.lb} lb`;
      };
    a.oninput = b.oninput = work;
    work();
    say.append(
      h(
        'div',
        { class: 'sum' },
        h('h3', {}, 'With a luggage scale'),
        h('label', {}, la, a),
        h('label', {}, lb, b),
        out,
        h('p', { class: 'src' }, 'Measure from the center of the bolt to the hook. Pull at a right angle.'),
      ),
    );
  }
  sheet.replaceChildren(
    h('button', { type: 'button', class: 'close', 'aria-label': 'Close', onclick: () => sheet.close() }, '×'),
    h('div', { class: 'in' }, pic, say),
  );
  sheet.showModal();
  sheet.scrollTop = 0;
}
sheet.addEventListener('click', (e) => {
  if (e.target === sheet) sheet.close();
});

// the face of the transfer case motor, drawn for this manual: the pocket is up, and the wide spline sits at the angle given
function dial(deg) {
  const a = (deg * Math.PI) / 180,
    at = (r, t = a) => `${(Math.sin(t) * r).toFixed(1)} ${(-Math.cos(t) * r).toFixed(1)}`,
    teeth = Array.from({ length: 11 }, (_, i) => {
      const t = a + ((i + 1) * Math.PI) / 6;
      return `M${at(15, t)}L${at(20, t)}`;
    }).join('');
  const f = h('figure', { class: 'dial' }),
    ear = (x, y) => `<circle cx="${x}" cy="${y}" r="10"/><circle cx="${x}" cy="${y}" r="4"/>`;
  f.innerHTML = `<svg viewBox="-84 -84 168 152" role="img" aria-label="Motor face with the pocket at the top. The wide spline points about ${deg} degrees clockwise from straight up."><g fill="none" stroke="currentColor" stroke-width="2">${ear(-52, -24)}${ear(56, 10)}${ear(0, 55)}<path fill="var(--paper)" d="M-24 -34V-56Q-24 -62 -18 -62H18Q24 -62 24 -56V-34A42 42 0 1 1 -24 -34Z"/><circle r="20"/><path d="${teeth}"/></g><path d="M0 -20V-78" stroke="currentColor" stroke-width="1.5" stroke-dasharray="4 4"/><path d="M${at(20)}L${at(76)}" stroke="var(--hot)" stroke-width="2"/><path d="M${at(12)}L${at(21)}" stroke="var(--hot)" stroke-width="9"/><path d="M0 -70A70 70 0 0 1 ${at(70)}" fill="none" stroke="var(--hot)" stroke-width="2"/><text x="${(Math.sin(a / 2) * 82 + 4).toFixed(1)}" y="${(-Math.cos(a / 2) * 82 + 4).toFixed(1)}" text-anchor="middle" font-size="13" font-weight="600" fill="currentColor">${deg}°</text></svg>`;
  f.append(h('figcaption', {}, 'Mounting face toward you. Low range not selected.'));
  return f;
}

// what an earlier step did to the truck that is still true: a close view of the engine cannot show it
function stateOf(steps, i) {
  const { raised, steer } = setup(steps, i);
  if (!raised) return null;
  return h(
    'p',
    { class: 'state' },
    `The front is on stands and the rear wheels are chocked.${steer ? ' The front wheels are turned.' : ''}`,
  );
}
function job(stock, n) {
  const j = { ...stock, steps: dress(stock.steps, m.diagrams, worn(changesOf(truck, builds, picked))) };
  body.dataset.view = 'job';
  input.value = '';
  const go = (t, i = 0) => {
    tab = t;
    const next = `job/${j.id}${t === 'steps' ? `/${i + 1}` : ''}`;
    if (location.hash.slice(1) === next) route();
    else location.hash = next;
  };
  if (n != null) tab = 'steps';
  else if (tab === 'steps') tab = 'tools';
  const names = {
      tools: 'What you need',
      ...(j.ways?.length ? { ways: 'Which fix?' } : {}),
      steps: 'Steps',
      torque: 'Torque',
      watch: 'Videos',
    },
    list = [...new Set(j.steps.flatMap((s) => s.torque || []))];
  const tabs = h(
    'div',
    { class: 'tabs', role: 'tablist' },
    Object.entries(names)
      .filter(([k]) => k !== 'watch' || j.videos.length)
      .map(([k, v]) =>
        h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === k), onclick: () => go(k) }, v),
      ),
  );
  const view = h(
    'div',
    { class: 'job' },
    h('h1', {}, j.name),
    doneBy(j.id, builds).map((x) =>
      h('blockquote', { class: 'done' }, h('b', {}, `Done on ${x.build.name}`), h('p', {}, x.change.did)),
    ),
    fitment(j),
    h('p', { class: 'warn' }, j.warn),
    tabs,
  );
  if (tab === 'ways' && !j.ways?.length) tab = 'tools';
  const still = () => (m.scene ? world?.pose(j.steps, -1, j.keeps) : world?.job([], []));
  if (tab === 'ways') {
    view.append(
      ...j.ways.map((w) =>
        h(
          'div',
          { class: 'row' },
          h('b', {}, w.name),
          h('div', { class: 'cost' }, w.cost),
          h('p', {}, w.text),
          source(w.source),
        ),
      ),
    );
    world?.look(j.view || 'engine');
    still();
  } else if (tab === 'tools') {
    const count = h('p', { class: 'count' }),
      say = () => {
        const n2 = j.tools.filter((t) => got.has(t)).length;
        count.textContent =
          n2 === j.tools.length ? 'You have all the tools.' : `${n2} of ${j.tools.length} tools ready`;
      };
    say();
    view.append(
      ...needsList(j),
      count,
      h(
        'div',
        { class: 'mat' },
        j.tools.map((id) => {
          const t = by(m.tools, id),
            box = h('div', { class: `tool${got.has(id) ? ' got' : ''}` });
          box.append(
            h(
              'button',
              { type: 'button', class: 'open', onclick: () => openTool(t) },
              t.photo
                ? h('img', { src: photo(t), alt: '', loading: 'lazy' })
                : h('span', { class: 'nopic' }, 'No picture yet'),
              h('b', {}, t.name),
            ),
            h(
              'label',
              { class: 'have' },
              h('input', {
                type: 'checkbox',
                checked: got.has(id),
                onchange: (e) => {
                  got[e.target.checked ? 'add' : 'delete'](id);
                  box.classList.toggle('got', e.target.checked);
                  store.set(`manual-got-${m.machine.id}`, [...got]);
                  say();
                },
              }),
              'Got it',
            ),
          );
          return box;
        }),
      ),
      h(
        'div',
        { class: 'go' },
        h('button', { type: 'button', class: 'next', onclick: () => go('steps') }, 'Start the job'),
      ),
      j.checks ? h('h2', {}, 'Cross-checked') : '',
      ...(j.checks || []).map((c) => h('div', { class: 'row' }, h('p', {}, c.text), source(c.source))),
    );
    world?.look(j.view || (j.car ? 'car' : 'engine'));
    still();
  } else if (tab === 'steps') {
    const i = Math.min(Math.max(n ?? 0, 0), j.steps.length - 1),
      s = j.steps[i];
    view.append(
      h(
        'div',
        { class: 'step' },
        h('p', { class: 'n' }, `Step ${i + 1} of ${j.steps.length}`),
        h('h3', {}, s.title),
        s.danger ? h('p', { class: 'stop' }, 'Do not skip this step.') : null,
        h('p', {}, s.text),
        s.dial ? dial(s.dial) : null,
        source(s.source),
        s.raised ? null : stateOf(j.steps, i),
        s.tools?.length
          ? h(
              'div',
              { class: 'uses' },
              s.tools.map((id) =>
                h('button', { type: 'button', onclick: () => openTool(by(m.tools, id)) }, by(m.tools, id).name),
              ),
            )
          : null,
        h(
          'div',
          { class: 'go' },
          h('button', { type: 'button', disabled: i === 0, onclick: () => go('steps', i - 1) }, 'Back'),
          h(
            'button',
            { type: 'button', class: 'next', disabled: i === j.steps.length - 1, onclick: () => go('steps', i + 1) },
            i === j.steps.length - 1 ? 'Done' : j.steps[i + 1].title,
          ),
        ),
        (s.torque || []).map((id) => torqueRow(by(m.torque, id))),
      ),
    );
    world?.look(s.view || j.view || (j.car ? 'car' : 'engine'));
    world?.aim?.(s.aim);
    if (m.scene) world?.pose(j.steps, i, j.keeps);
    else if (s.back)
      world?.job(
        [],
        j.steps.slice(0, i).flatMap((x) => x.takes || []),
        true,
      );
    else
      world?.job(
        j.steps.slice(0, i).flatMap((x) => x.takes || []),
        [...(s.takes || [])],
        false,
        s.shows || [],
      );
  } else if (tab === 'torque') {
    view.append(
      ...(list.length ? list.map((id) => torqueRow(by(m.torque, id))) : [h('p', {}, 'No torque values for this job.')]),
    );
    world?.look(j.view || 'engine');
    still();
  } else
    view.append(
      ...j.videos.map((v) =>
        h(
          'a',
          { class: 'row', href: `https://www.youtube.com/watch?v=${v.id}`, target: '_blank', rel: 'noopener' },
          h('b', {}, v.title),
          h('p', {}, `${v.by}, on YouTube`),
        ),
      ),
    );
  const top = panel.dataset.job === `${j.id}/${tab}` ? panel.scrollTop : 0;
  panel.dataset.job = `${j.id}/${tab}`;
  fill(view);
  panel.scrollTop = tab === 'steps' ? 0 : top;
  toStep();
}
// on a phone the step comes first, above the buttons that stay at the bottom
function toStep() {
  const step = $('.step', panel);
  if (step && matchMedia('(max-width: 760px)').matches) panel.scrollTop = step.offsetTop - 8;
}

const money = (n) => `$${n.toLocaleString('en-US')}`;
const truckName = (id) => (id === 'stock' ? 'Stock' : id === 'mine' ? 'My build' : by(builds, id).name);
function setTruck(id) {
  choose(id);
  dressTruck();
}
function choose(id) {
  truck = id;
  store.set(`manual-truck-${m.machine.id}`, id);
}
// gear that is on the truck when it arrives
let carrying = [];
const putOn = (ids) => {
  for (const id of ids) world?.open(by(m.parts, id).opens, true);
};
// put what the chosen truck has on the 3D
function dressTruck() {
  const wearing = worn(changesOf(truck, builds, picked));
  world?.wear(wearing);
  if (!wearing.fitted.has('sun-shades')) world?.open(SUN_SHADES[1], false);
  for (const id of ['roof-box', 'board-carriers']) {
    const { opens } = by(m.parts, id);
    if (!wearing.fitted.has(id) && world?.isOpen(opens)) world.open(opens, false); // the bars slide back together
  }
  const fresh = wearing.carried.filter((id) => !carrying.includes(id));
  carrying = wearing.carried;
  putOn(fresh);
  world?.stand(taller());
  world?.paint(paintOf(truck).color);
  world?.fogs(wearing.fogs);
}
function pick(keys, on) {
  picked = on ? [...new Set([...picked, ...keys])] : picked.filter((k) => !keys.includes(k));
  store.set(`manual-picked-${m.machine.id}`, picked);
}
function costLines({ cost }) {
  if (!cost) return [];
  return [
    h('div', { class: 'cost' }, `${money(cost.paid)} spent, ${money(cost.quoted)} quoted`),
    cost.shopHours ? h('p', {}, `${cost.ownHours} hours at home. The shop quoted ${cost.shopHours}.`) : null,
  ];
}
function showPart(list) {
  world?.look(list[0].view || 'find');
  world?.show(list.map((p) => p.id));
}
function changeRow({ key, build, change }) {
  const job = change.job && by(m.jobs, change.job);
  const seen = (change.parts || change.on || []).map((id) => by(m.parts, id));
  const box = h('input', {
    type: 'checkbox',
    checked: picked.includes(key),
    onchange: (e) => {
      pick([key], e.target.checked);
      if (truck === 'mine') route();
    },
  });
  return h(
    'div',
    { class: 'row' },
    h('b', {}, change.name),
    costLines(change),
    change.note ? h('p', {}, change.note) : null,
    truck === 'mine' ? h('p', { class: 'src' }, `From ${build.name}`) : null,
    job ? h('p', {}, h('a', { href: `#job/${job.id}` }, `Do this job: ${job.name}`)) : null,
    seen.length && diagramOf(m, seen[0].id)
      ? h('p', {}, h('a', { href: `#diagram/${diagramOf(m, seen[0].id).id}` }, 'Take it apart, piece by piece'))
      : null,
    seen.length
      ? h('button', { type: 'button', class: 'see', onclick: () => showPart(seen) }, 'Show it on the truck')
      : null,
    (change.links || []).map((l) =>
      h('p', { class: 'src' }, h('a', { href: l.url, target: '_blank', rel: 'noopener' }, l.name)),
    ),
    h('label', { class: 'have' }, box, 'In my build'),
  );
}
function fitment(j) {
  const trucks = confirmedOn(j.id, builds, m.generations);
  const confirmed = trucks.length ? `Confirmed on: ${trucks.join('; ')}.` : 'Not confirmed on any truck yet.';
  return h(
    'div',
    { class: 'fits' },
    h('p', {}, confirmed),
    j.fits ? [h('p', {}, j.fits.text), source(j.fits.source)] : null,
    h('p', { class: 'soft' }, 'Check the part number before you use this on any other year, engine or market.'),
  );
}
function stockFacts() {
  const line = (x) => [x.years, x.codes?.length ? `Engine code ${x.codes.join(', ')}` : '', x.state].filter(Boolean);
  const row = (x) =>
    h('div', { class: 'row' }, h('b', {}, x.name), h('p', {}, `${line(x).join('. ')}.`), x.note && h('p', {}, x.note));
  return [
    h('h2', {}, 'Generations'),
    ...m.generations.map(row),
    h('h2', {}, 'T1 engines'),
    ...m.engines.map(row),
    source('wiki'),
  ];
}
function savings(changes) {
  const costs = changes.map((x) => x.change.cost).filter(Boolean);
  if (!costs.length) return null;
  const k = kept(costs);
  const hours = k.hours
    ? ` This does not include ${k.hours} hours of labor savings, because the shops did not quote an hourly rate.`
    : '';
  const total = by(builds, truck)?.total;
  return h(
    'div',
    {},
    total
      ? h(
          'p',
          {},
          `Close to ${money(total.saved)} saved over ${total.years} years of ownership, by the owner's own count.`,
        )
      : null,
    h(
      'p',
      { class: 'soft' },
      `${total ? 'The jobs listed here with prices: ' : ''}${money(k.kept)} saved, ${money(k.quoted)} quoted by shops and ${money(k.paid)} spent.${hours}`,
    ),
  );
}
function buildActions(changes) {
  if (truck !== 'mine') {
    const start = () => {
      pick(
        changes.map((x) => x.key),
        true,
      );
      location.hash = 'build/mine';
    };
    return h('button', { type: 'button', class: 'next', onclick: start }, 'Copy all to my build');
  }
  if (!changes.length) return null;
  const said = h('p', { class: 'src', role: 'status' });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(draft(changes, m.machine.id, paint), null, 2));
      said.textContent = 'Copied. CONTRIBUTING.md on GitHub explains how to send it in.';
    } catch {
      said.textContent = 'Your browser blocked the copy.';
    }
  };
  return h('div', {}, h('button', { type: 'button', class: 'next', onclick: copy }, 'Copy my build file'), said);
}
function build(id) {
  body.dataset.view = 'build';
  input.value = '';
  const was = truck;
  choose(id);
  const changes = changesOf(truck, builds, picked);
  const systems = [...new Set(changes.map((x) => x.change.system))];
  const intro =
    id === 'stock'
      ? 'The truck as VW built it. Every build starts here.'
      : id === 'mine'
        ? 'Start from stock, then add changes from any build below. Your list is saved in this browser only.'
        : `${vehicleName(by(builds, id).vehicle, m.generations)}. ${modified(changes).length} changes from stock.`;
  const rest = allChanges(builds).filter((x) => id === 'mine' && !picked.includes(x.key));
  fill(
    h(
      'div',
      { class: 'job' },
      truckPicker(),
      h('h1', {}, truckName(id)),
      h('p', {}, intro),
      savings(changes),
      by(builds, id)?.profile
        ? h(
            'p',
            { class: 'src' },
            h(
              'a',
              { href: by(builds, id).profile.url, target: '_blank', rel: 'noopener' },
              by(builds, id).profile.name,
            ),
          )
        : null,
      by(builds, id)?.vehicle.paint ? h('p', {}, `Paint: ${paintOf(id).name}, code ${paintOf(id).code}.`) : null,
      by(builds, id)?.options ? h('p', {}, `Factory options: ${by(builds, id).options.join(', ')}.`) : null,
      conflicts(changes).map(([a, b]) =>
        h('p', { class: 'warn' }, `${a.change.name} and ${b.change.name} replace the same part. Choose one.`),
      ),
      id === 'stock' ? null : h('div', { class: 'go' }, buildActions(changes)),
    ),
    ...(by(builds, id) ? [] : palette()),
    ...(id === 'stock' ? stockFacts() : []),
    ...systems.flatMap((s) => [h('h2', {}, s), ...changes.filter((x) => x.change.system === s).map(changeRow)]),
    ...(rest.length ? [h('h2', {}, 'Add from other builds'), ...rest.map(changeRow)] : []),
  );
  // another truck drives in when this one is in view
  const swap = was !== id && world?.view().startsWith('outside');
  if (!swap) dressTruck();
  world?.look('outside');
  if (swap) {
    if (world.isOpen(BOARDS_OUT)) world.open(BOARDS_OUT, false); // the boards go back up before it drives off
    world.swap(dressTruck);
  } else {
    world?.show([]);
    if (was !== id) world?.settle(); // the new parts are on it at once
  }
}
const tightness = (t) => {
  const said = numbers(t, unit, m.sources).map((nm) => both(nm)[unit]);
  return said.length
    ? `${said.join(t.range ? ' to ' : ' or ')} ${unit === 'nm' ? 'Nm' : 'lb ft'}${t.stage ? `, then ${t.stage}` : ''}`
    : 'No torque value yet';
};
const BOLTS = {
  all: 'Every bolt is drawn.',
  some: 'Only some of the bolts are drawn so far.',
  none: 'The bolts are not drawn yet.',
};
// One assembly, two ways: every piece pulled out with a number on it, or one piece at a time.
const layer = callouts((id) => choosePiece(id));
let choosePiece = () => {},
  laidOut = ''; // the diagram the camera already fits
function diagram(d, n) {
  body.dataset.view = 'diagram';
  input.value = '';
  const items = diagramParts(d, worn(changesOf(truck, builds, picked))),
    at = n == null ? null : Math.min(Math.max(n, 0), items.length - 1),
    named = items.map((i) => by(m.parts, i.part));
  const go = (k) => {
    location.hash = `diagram/${d.id}${k == null ? '' : `/${k + 1}`}`;
  };
  const tab = (label, on, k) =>
    h('button', { type: 'button', role: 'tab', 'aria-selected': String(on), onclick: () => go(k) }, label);
  const head = [
    truckPicker(),
    h('h1', {}, d.name),
    h(
      'div',
      { class: 'tabs', role: 'tablist' },
      tab('All the pieces', at == null, null),
      tab('One at a time', at != null, 0),
    ),
  ];
  const rows = items.map((i, k) =>
    h(
      'button',
      { type: 'button', class: 'row piece', 'data-part': i.part, onclick: () => choosePiece(i.part) },
      h('span', { class: 'no' }, i.n),
      h(
        'span',
        {},
        h('b', {}, named[k].name, i.count > 1 ? h('small', {}, ` x ${i.count}`) : null),
        h('p', {}, named[k].about),
        named[k].torque ? h('p', { class: 'nm' }, tightness(by(m.torque, named[k].torque))) : null,
      ),
    ),
  );
  choosePiece = (id) => {
    const k = items.findIndex((i) => i.part === id);
    if (k < 0) return;
    if (at != null) return go(k);
    for (const [r, row] of rows.entries()) row.setAttribute('aria-pressed', String(r === k));
    rows[k].scrollIntoView({ block: 'nearest' });
    layer.point(id);
    world?.point(id);
  };
  const about = [
    h('p', {}, d.about),
    h('p', { class: 'soft' }, `${d.missing} ${BOLTS[d.bolts]}`),
    d.source ? source(d.source) : null,
    d.job ? h('p', {}, h('a', { href: `#job/${d.job}` }, `Repair steps: ${by(m.jobs, d.job).name}`)) : null,
  ];
  if (at == null) fill(h('div', { class: 'job' }, ...head, ...about.filter(Boolean)), ...rows);
  else {
    const last = at === items.length - 1;
    fill(
      h(
        'div',
        { class: 'job' },
        ...head,
        h(
          'div',
          { class: 'step' },
          h('p', { class: 'n' }, `Piece ${at + 1} of ${items.length}`),
          h('h3', {}, named[at].name),
          h('p', {}, named[at].about),
          source(named[at].source),
          named[at].torque ? torqueRow(by(m.torque, named[at].torque)) : null,
          h(
            'div',
            { class: 'go' },
            h('button', { type: 'button', disabled: at === 0, onclick: () => go(at - 1) }, 'Back'),
            h(
              'button',
              { type: 'button', class: 'next', onclick: () => go(last ? 0 : at + 1) },
              last ? 'Start over' : named[at + 1].name,
            ),
          ),
        ),
        ...about.slice(1).filter(Boolean),
      ),
    );
  }
  panel.scrollTop = 0;
  slide.value = 100;
  layer.set(at == null ? items : []);
  world?.look('apart');
  const fit = `${d.id}${at == null}`;
  world?.diagram(
    items,
    items.map((_, k) => pieceAt(k, at)),
    laidOut === fit ? null : { aim: d.aim, close: d.close },
  );
  if (world) laidOut = fit;
}
// every assembly on the truck, in one list
function assemblies() {
  body.dataset.view = 'find';
  input.value = '';
  fill(h('h2', {}, 'Take it apart'), ...m.diagrams.map(diagramRow));
  panel.scrollTop = 0;
  world?.look('truck');
  world?.show([]);
}
function choosePaint(id) {
  paint = id;
  store.set(`manual-paint-${m.machine.id}`, id);
  world?.paint(paintOf(truck).color);
  world?.fogs(worn(changesOf(truck, builds, picked)).fogs);
}
function palette() {
  const said = h('p', { 'aria-live': 'polite' });
  const say = () => {
    said.textContent = `${paintOf(truck).name}, code ${paintOf(truck).code}.`;
  };
  const row = h(
    'div',
    { class: 'paints', role: 'group', 'aria-label': 'Paint color' },
    m.paints.map((p) => {
      const chip = h('button', {
        type: 'button',
        title: p.name,
        'aria-label': p.name,
        'aria-pressed': String(p.id === paint),
        onclick: () => {
          choosePaint(p.id);
          for (const b of row.children) b.setAttribute('aria-pressed', String(b === chip));
          say();
        },
      });
      chip.style.setProperty('--paint', p.color);
      return chip;
    }),
  );
  say();
  return [
    h('h2', {}, `${m.machine.year} paint colors`),
    row,
    said,
    h(
      'p',
      { class: 'soft' },
      'The colors on screen are matched by eye. Check the code on the label in the back of your truck before you buy paint.',
    ),
    source('paintlist'),
    source('paintshop'),
  ];
}
function paintPicker() {
  const select = h(
    'select',
    { onchange: (e) => choosePaint(e.target.value) },
    m.paints.map((p) => h('option', { value: p.id, selected: p.id === paint }, p.name)),
  );
  return h('label', { class: 'truck' }, 'Paint', select);
}
// on a diagram, changing trucks stays on the diagram
function truckPicker() {
  const ids = ['stock', ...builds.map((b) => b.id), 'mine'];
  const select = h(
    'select',
    {
      onchange: (e) => {
        if (body.dataset.view !== 'diagram') location.hash = `build/${e.target.value}`;
        else {
          setTruck(e.target.value);
          route();
        }
      },
    },
    ids.map((id) => h('option', { value: id, selected: id === truck }, truckName(id))),
  );
  return h('label', { class: 'truck' }, 'Truck', select);
}

function levelPicker() {
  const select = h(
    'select',
    { onchange: (e) => setLevel(e.target.value) },
    m.levels.map((l) => h('option', { value: l.id, selected: l.id === level }, `${l.name}, ${l.mm + taller()} mm`)),
  );
  const jack = h(
    'button',
    {
      type: 'button',
      class: 'see jack',
      title: 'Turns the air suspension off, so the truck stays at the height it has',
      onclick: () => setJack(!jacked),
    },
    'Jack mode',
  );
  const setJack = (on) => {
    jacked = on;
    world?.jack(on);
    select.disabled = on;
    jack.setAttribute('aria-pressed', String(on));
  };
  setJack(jacked);
  return h('div', { class: 'ride' }, h('label', { class: 'truck' }, 'Ride height', select), jack);
}

// How far apart the truck is, from 0 to 100. Each page keeps its own, so a repair never leaves the home page in pieces.
const spreads = new Map();
let page = 'home';
let holdingWas = null; // the part the last search found
let holding = null; // the part a search found: it stays put while the rest of the truck moves away
const staged = () => ['home', 'find'].includes(body.dataset.view);
function pullApart() {
  world?.apart((spreads.get(page) || 0) / 100, { stops: staged(), hold: holding });
}
function spreadTo(v) {
  spreads.set(page, v);
  pullApart();
}
// the names under the slider: press one to go to that stop
function stopButtons(go) {
  const row = h(
    'div',
    { class: 'stops', role: 'group', 'aria-label': 'How far to take it apart' },
    STOPS.map((s) => h('button', { type: 'button', onclick: () => go(Math.round(s.at)) }, s.name)),
  );
  const say = (v) => {
    for (const [i, b] of [...row.children].entries()) b.setAttribute('aria-pressed', String(STOPS[i] === stopAt(+v)));
  };
  return { row, say };
}
// the page goes dark with the truck's lights on, and only the home page does this
const LIGHTS_TURN = [0.62, 0.13];
const night = () => document.body.classList.toggle('night', !!(world?.isLit() || world?.isParty() || world?.isDim()));
function setLights(on) {
  world?.light(on);
  night();
}
// the stove, the mirror ball and the string lights come out, and the hatch opens on them
const partying = () => !!world?.isParty() && !world.isWine();
const PARTY = ['party', 'liftgate'],
  PARTY_TURN = [2.86, 0.06, { x: -0.05, y: 0.62, z: -1.5, r: 3.5 }];
function setParty(on, wine = false) {
  if (!wine) music.stop();
  world?.open(PARTY, on);
  world?.open(['blanket'], on && wine);
  world?.party(on, wine);
  night();
}
// The quiet evening: the bottle comes out of the glove box, the hatch opens, and the tune plays until someone stops it
// on a wide screen the camera stands farther back, so the truck stays clear of the buttons around it
const wineTurn = () =>
  innerWidth <= 760
    ? [2.93, 0.24, { x: -0.05, y: 0.45, z: -1.6, r: 3 }]
    : [2.95, 0.3, { x: -0.05, y: 0.9, z: -1.6, r: 5.9 }];
const music = buildMusic();
const offerWine = () => ['wine-bottle', 'camp-drinks', 'party-lights'].every(has);
function openWine() {
  goAround('outside');
  history.replaceState(null, '', '#explore'); // the buttons for the music and for closing the bottle are there
  route();
  putTogether();
  world?.open(['glove-box'], false);
  setParty(true, true);
  music.start();
  world?.turn(...wineTurn());
  heading = 'Gear';
  showOpeners();
  $('.openers .wine')?.focus();
}
function wineButton() {
  const on = !!world?.isWine(),
    button = h('button', {
      type: 'button',
      class: 'see wine',
      'aria-pressed': String(on),
      onclick: () => {
        if (!world?.isWine()) return openWine();
        setParty(false);
        world.turn(2.55, 0.16);
        showOpeners();
        $('.openers .wine')?.focus();
      },
    });
  button.textContent = 'Open the wine (plays music)';
  return Object.assign(button, { on: () => !!world?.isWine() });
}
function musicButton() {
  const button = h('button', {
    type: 'button',
    class: 'see',
    onclick: () => {
      if (music.isOn()) music.stop();
      else music.start();
      button.setAttribute('aria-pressed', String(music.isOn()));
    },
  });
  button.textContent = 'Music';
  button.setAttribute('aria-pressed', String(music.isOn()));
  return Object.assign(button, { on: () => music.isOn() });
}
// the real song, on its own page: this site never carries a recording
const songLink = () =>
  h(
    'a',
    { class: 'see', href: SONG, target: '_blank', rel: 'noopener', onclick: () => music.isOn() && musicOff() },
    'Play Lebanese Blonde (Apple Music)',
  );
function musicOff() {
  music.stop();
  showOpeners();
}
function partyButton() {
  const button = h('button', {
    type: 'button',
    class: 'see',
    onclick: () => {
      const on = !partying();
      if (on) putTogether();
      setParty(on);
      world?.turn(...(on ? PARTY_TURN : [2.55, 0.16]));
      showOpeners();
    },
  });
  button.textContent = 'Party in the back';
  button.setAttribute('aria-pressed', String(partying()));
  return Object.assign(button, { on: partying });
}
function lightsButton() {
  const button = h('button', {
    type: 'button',
    class: 'see',
    onclick: () => {
      const on = !world?.isLit();
      if (on) putTogether();
      setLights(on);
      if (on) world?.turn(...LIGHTS_TURN);
      sayAll(button);
    },
  });
  button.say = () => {
    button.textContent = 'Lights';
    button.setAttribute('aria-pressed', String(!!world?.isLit()));
  };
  button.say();
  return Object.assign(button, { on: () => !!world?.isLit() });
}
// a button that does one thing and is done, with nothing left on
const once = (name, act) => h('button', { type: 'button', class: 'see', onclick: act }, name);
const restButton = () =>
  once('REST: heat with the engine off', () => {
    location.hash = '#find/REST button';
  });
const washersButton = () =>
  once('Headlight washers', () => {
    putTogether();
    world?.turn(0.5, 0.1, { x: 0.25, y: 0.42, z: 2.3, r: 2.9 });
    world?.wash();
  });
// the road trip cameras: on the truck, the view from the mast, and off the truck to go with you
// what else the cameras do shows once they are on the truck, which keeps the list short
function cameraButtons() {
  const rig = swing(['cameras'], 'Road trip cameras', 'Road trip cameras', [
    2.5,
    0.14,
    { x: 0.1, y: 0.72, z: -0.5, r: 10.5 },
  ]);
  rig.classList.add('rig');
  rig.addEventListener('click', () => {
    showOpeners();
    $('.openers .rig')?.focus();
  });
  if (!rig.on()) return [rig];
  return [
    rig,
    once('See what the chase camera sees', () => {
      putTogether();
      world?.open(['cameras'], true);
      const { turn, fov } = chaseView();
      world?.turn(...turn, fov);
      sayAll();
    }),
    swing(['cameras-off'], 'Take the cameras with you', 'Put the cameras back on the truck', [
      0.95,
      0.24,
      { x: 1.33, y: -0.16, z: 2.25, r: 2.1 },
    ]),
  ];
}
// turn the lights down to see the bottle glow
function glowButton() {
  let on = false;
  const lit = () => on && !!world?.isDim(),
    button = h('button', {
      type: 'button',
      class: 'see',
      onclick: () => {
        on = !lit();
        world?.dim(on);
        if (on) world?.turn(...by(m.parts, 'cup-bottle').close);
        night();
        sayAll(button);
      },
    });
  button.say = () => {
    button.textContent = 'Nalgene in the dark';
    button.setAttribute('aria-pressed', String(lit()));
  };
  button.say();
  return Object.assign(button, { on: lit });
}
// the room goes dark enough to see the light in it
function gloveBox() {
  const turn = by(m.parts, 'glove-box').close,
    button = swing(['glove-box'], 'Glove box', 'Glove box', turn);
  button.classList.add('glove');
  button.addEventListener('click', () => {
    world?.dim(button.on());
    night();
  });
  return button;
}
const has = (id) => worn(changesOf(truck, builds, picked)).fitted.has(id);
// what you can change in the Cabin view
const cabinOpeners = () => ({
  Open: [
    gloveBox(),
    ...(offerWine() ? [wineButton()] : []),
    swing(['seat-drawer'], 'Drawer under the seat', 'Drawer under the seat', [
      -0.95,
      0.62,
      { x: -0.4, y: 0.22, z: 0.72, r: 1.9 },
    ]),
    swing(by(m.parts, 'door-panels').opens, 'Doors', 'Doors', [2.3, 0.3, { x: 0.4, y: 0.45, z: 0.6, r: 4 }]),
    swing(BED, 'Make a flat bed', 'Put the back seat up', [2.7, 0.62, { x: 0, y: 0.4, z: -0.9, r: 4.6 }]),
  ],
  'Take off': [swing(['doors-off'], 'Remove doors', 'Put doors back')],
  Gear: [
    ...(has('camera-dash') ? [swing(['cameras'], 'Dash camera', 'Dash camera', by(m.parts, 'camera-dash').close)] : []),
    ...(has('seat-beads')
      ? [
          swing(['beads'], 'Put bead seat covers on', 'Remove bead seat covers', [
            2.4,
            0.5,
            { x: 0, y: 0.6, z: 0.2, r: 4.2 },
          ]),
        ]
      : []),
  ],
  'Try it': [
    ...(has('cup-bottle') ? [glowButton()] : []),
    swing(['heaters'], 'Show heating wires', 'Hide heating wires'),
    restButton(),
  ],
});
function outsideOpeners() {
  const gear = [ROOF_BARS, SNOWBOARDS, ROOF_BOX].map((o) => o[0]),
    button = ([name, ids, turn]) => swing(ids, name, name, turn),
    all = openersFor();
  return {
    Open: [
      ...all.filter(([name]) => !gear.includes(name)).map(button),
      // you can only see into it from the seats, so this goes to the Cabin view
      once('Glove box', () => {
        goAround('cabin');
        route();
        $('.openers .glove')?.click();
        $('.openers .glove')?.focus();
      }),
    ],
    'Take off': [
      swing(['covers'], 'Remove engine covers', 'Put engine covers back', BAY_TURN, ['hood']),
      swing(['covers-timing'], 'Remove timing belt covers', 'Put timing belt covers back', BELT_TURN, ['hood']),
      swing(['doors-off'], 'Remove doors', 'Put doors back'),
      swing(['panels'], 'Remove underbody panels', 'Put panels back on', UNDER_TURN),
      // taking the mats out opens the hatch too, so you can see the floor
      ...(has('cargo-liner')
        ? [swing(MATS, 'Remove floor mats', 'Put floor mats back', SPARE_TURN, ['liftgate'])]
        : []),
    ],
    Gear: [
      ...all.filter(([name]) => gear.includes(name)).map(button),
      ...(has('board-carriers')
        ? [swing(BOARDS_OUT, 'Check out the boards', 'Put the boards back on the roof', CHECK_OUT)]
        : []),
      ...(has('recovery-kit')
        ? [swing(by(m.parts, 'recovery-kit').opens, 'Recovery kit', 'Recovery kit', KIT_TURN)]
        : []),
      ...(has('camera-mast') ? cameraButtons() : []),
      ...(has('party-lights') ? [partyButton()] : []),
      ...(offerWine() ? [wineButton()] : []),
      ...(world?.isWine() ? [musicButton(), songLink()] : []),
    ],
    'Try it': [
      once('Drive it', () => driveIt()),
      lightsButton(),
      washersButton(),
      swing(['tow-eyes'], 'Tow eyes, front and back', 'Tow eyes, front and back', TOW_TURN),
      swing(['heaters'], 'Show heating wires', 'Hide heating wires', [1.05, 0.3], DOORS),
      restButton(),
    ],
  };
}
// the menu beside the truck: a few headings, with one open at a time
let heading = 'Open';
const menuItems = () => ({
  Angles: angles(),
  ...(around === 'home' ? {} : around === 'cabin' ? cabinOpeners() : outsideOpeners()),
});
function showOpeners(pressed = null) {
  const list = sections(menuItems());
  fillTray();
  heading = turnTo(
    heading,
    pressed,
    list.map((s) => s.name),
  );
  const focus = pressed && document.activeElement?.closest?.('.openers');
  openers.replaceChildren(
    ...list.map(({ name, items }) => {
      const open = name === heading,
        head = h('button', {
          type: 'button',
          class: 'head',
          'aria-expanded': String(open),
          'aria-controls': `menu-${HEADINGS.indexOf(name)}`,
          onclick: () => showOpeners(name),
        });
      head.say = () => {
        const on = items.filter((i) => i.on?.()).length;
        head.replaceChildren(name, ...(on ? [h('small', {}, `${on} on`)] : []));
      };
      head.say();
      return h(
        'div',
        { class: 'part' },
        head,
        h(
          'div',
          { class: 'list', id: `menu-${HEADINGS.indexOf(name)}`, role: 'group', 'aria-label': name, hidden: !open },
          ...items,
        ),
      );
    }),
  );
  if (focus) openers.querySelector(`[aria-controls="menu-${HEADINGS.indexOf(pressed)}"]`)?.focus();
}
const sayAll = (...also) => {
  for (const b of [...also, ...openers.querySelectorAll('button'), ...tray.querySelectorAll('button')]) b.say?.();
};
let putTogether = () => {}; // the home page sets this
// the whole truck, taken apart and put back together on the home page
function wholeTruck() {
  const range = h('input', {
    type: 'range',
    min: 0,
    max: 100,
    value: spreads.get('home') || 0,
    'aria-label': 'How far apart the truck is',
    oninput: () => move(+range.value),
  });
  const button = h('button', {
    type: 'button',
    class: 'see',
    onclick: () => {
      const together = +range.value > 0;
      range.value = together ? 0 : 100;
      if (together) {
        for (const [, ids] of [
          ...OPENERS,
          EMBLEM,
          ROOF_BOX,
          SNOWBOARDS,
          SUN_SHADES,
          ['', MATS],
          ['', ['heaters']],
          ['', ['cameras', 'cameras-off']],
          ['', BED],
          ['', ['covers', 'covers-timing']],
          ['', ['doors-off']],
          ['', ['panels']],
        ])
          world?.open(ids, false);
        putOn(carrying);
        showOpeners();
      }
      move(+range.value);
    },
  });
  const say = () => {
    button.textContent = +range.value > 0 ? 'Put it back together' : 'Take it apart';
    range.setAttribute('aria-valuetext', stopAt(+range.value).name);
    stops.say(range.value);
  };
  const stops = stopButtons((v) => {
    range.value = v;
    move(v);
  });
  const move = (v) => {
    spreadTo(v);
    const out = world?.isOpen(BOARDS_OUT);
    if (v > 0 && (world?.isLit() || world?.isParty() || out)) {
      setLights(false);
      if (world.isParty()) setParty(false);
      if (out) world.open(BOARDS_OUT, false);
      showOpeners();
    }
    say();
  };
  putTogether = () => {
    if (+range.value === 0) return;
    range.value = 0;
    move(0);
  };
  say();
  return h('div', { class: 'whole' }, button, h('div', { class: 'slider' }, range, stops.row));
}

let around = 'outside'; // every truck opens with its body on
let jobOpens = []; // panels this job holds open; they shut when you leave it
function openFor(j) {
  const next = j?.opens || [],
    shut = jobOpens.filter((id) => !next.includes(id));
  if (shut.length) world?.open(shut, false);
  if (next.length) world?.open(next, true);
  jobOpens = next;
}
let here = 'home', // this page, as it is written in the address
  behind = []; // the pages the back button goes through
function route() {
  const [kind, a, b] = decodeURIComponent(location.hash.slice(1)).split('/');
  closeCard();
  const was = page;
  holding = null;
  const exploring = kind === 'explore',
    left = body.hasAttribute('data-explore') && !exploring;
  page = kind && !exploring ? `${kind}/${a}` : 'home';
  const now = [kind, a].filter(Boolean).join('/') || 'home';
  behind = trail(behind, here, now);
  here = now;
  body.toggleAttribute('data-explore', exploring);
  menu.close();
  if (!exploring) {
    trayOpen = '';
    world?.park();
  }
  if (left) leaveExplore();
  if (page !== was) {
    // another page starts from its own view, with its words showing
    world?.getOut();
    world?.reset();
    hideWords(false);
  }
  world?.dim(false);
  if (page !== 'home') {
    setLights(false);
    if (world?.isParty()) setParty(false);
  }
  if (!['home', 'find'].includes(kind || 'home')) world?.putBack(); // a repair starts with everything on
  if (!['home', 'find'].includes(kind || 'home') && world?.isOpen(BOARDS_OUT)) world.open(BOARDS_OUT, false);
  openFor(kind === 'job' && by(m.jobs, a));
  if (kind === 'job' && by(m.jobs, a)) job(by(m.jobs, a), b ? +b - 1 : null);
  else if (kind === 'diagram' && by(m.diagrams, a)) diagram(by(m.diagrams, a), b ? b - 1 : null);
  else if (kind === 'apart') assemblies();
  else if (kind === 'fluids') fluidsPage();
  else if (kind === 'tires') tiresPage();
  else if (kind === 'needed') neededPage();
  else if (kind === 'repairs') repairsPage();
  else if (kind === 'corrections') correctionsPage();
  else if (kind === 'build') build(a === 'stock' || a === 'mine' || by(builds, a) ? a : builds[0].id);
  else if (kind === 'find' && a) {
    if (input.value.trim() !== a) input.value = a;
    results(a);
  } else {
    body.dataset.view = 'home';
    panel.replaceChildren();
    homeTruck.replaceChildren(
      wholeTruck(),
      truckPicker(),
      ...(by(builds, truck) ? [] : [paintPicker()]),
      levelPicker(),
      h(
        'div',
        { class: 'more' },
        h('a', { href: '#fluids' }, 'Fluids and amounts'),
        h('a', { href: '#tires' }, 'Tire pressure'),
        h('a', { href: `#build/${truck}` }, 'See what is on it'),
        h('a', { href: '#apart' }, 'One assembly at a time'),
        h('a', { href: '#needed' }, 'What we still need'),
      ),
    );
    if (document.activeElement !== input) input.value = '';
    world?.look($('.round .in')?.getAttribute('aria-pressed') === 'true' ? 'inside' : around, true);
    world?.show([]);
  }
  const onDiagram = body.dataset.view === 'diagram';
  if (!onDiagram) {
    layer.set([]);
    laidOut = '';
  }
  const searched = kind === 'find' && !!holding;
  $('.apart')?.toggleAttribute(
    'hidden',
    onDiagram ? !!b : !searched && (body.dataset.view !== 'job' || !!by(m.jobs, a)?.car),
  );
  slideStops.row.hidden = !searched;
  showOpeners();
  if (!onDiagram) slide.value = spreads.get(page) || 0;
  slideStops.say(slide.value);
  pullApart();
  makeRoom();
}
const ask = (q) => {
  const t = q.trim().replaceAll('/', ' ');
  history.replaceState(null, '', t ? `#find/${encodeURIComponent(t)}` : '#');
  route();
};
input.addEventListener('input', () => ask(input.value));
$('.ask').addEventListener('submit', (e) => {
  e.preventDefault();
  input.blur();
});
addEventListener('hashchange', route);
addEventListener('keydown', (e) => {
  if (e.key === '/' && document.activeElement !== input && !sheet.open) {
    e.preventDefault();
    input.focus();
  }
  if (e.key === 'Escape' && !sheet.open && !menu.open && world?.driving()) parkIt();
  else if (e.key === 'Escape' && !sheet.open && world?.seat()) world.getOut();
  else if (e.key === 'Escape' && !sheet.open && wordless) hideWords(false);
  else if (e.key === 'Escape' && !sheet.open && body.dataset.view !== 'home') {
    input.blur();
    location.hash = '';
  } else if (e.key === 'Escape' && !sheet.open && !menu.open && body.hasAttribute('data-explore')) location.hash = '';
});
const goHome = (e) => {
  e?.preventDefault();
  input.blur();
  if (location.hash.length > 1) location.hash = '';
  else route();
};
$('.home').addEventListener('click', goHome);
$('header .back').addEventListener('click', (e) => {
  if (!behind.length) return goHome(e);
  e.preventDefault();
  input.blur();
  location.hash = behind.at(-1).split('/').map(encodeURIComponent).join('/');
});
// The home page: search and repairs first, and everything else behind Explore.
const menu = h('dialog', { class: 'menu', 'aria-label': 'Menu' });
const tray = h('div', { class: 'tray', role: 'group', hidden: true });
const nudge = h('p', { class: 'nudge' });
let trayOpen = ''; // which button of the bar is open
const bar = h(
  'div',
  { class: 'bar', role: 'group', 'aria-label': 'What to do with the truck' },
  Object.keys(TRAYS).map((name) =>
    h('button', { type: 'button', 'aria-expanded': 'false', onclick: () => openTray(name) }, name),
  ),
  h('button', { type: 'button', class: 'drive-it', onclick: () => driveIt() }, 'Drive'),
);
function openTray(name) {
  trayOpen = trayOpen === name ? '' : name;
  closeCard();
  // from underneath there is nothing to open, so the buttons go back to the whole truck
  if (trayOpen && trayOpen !== 'Look' && around === 'home') {
    goAround('outside');
    route();
  } else showOpeners();
  makeRoom();
}
function fillTray() {
  for (const b of bar.querySelectorAll('[aria-expanded]'))
    b.setAttribute('aria-expanded', String(b.textContent === trayOpen));
  tray.hidden = !trayOpen;
  if (!trayOpen) return tray.replaceChildren();
  const had = tray.contains(document.activeElement) ? document.activeElement.textContent : null,
    items = menuItems();
  tray.setAttribute('aria-label', trayOpen);
  tray.replaceChildren(
    ...(trayOpen === 'Look'
      ? [
          h(
            'div',
            { class: 'list' },
            ...[...arounds.children].map((b) =>
              h(
                'button',
                {
                  type: 'button',
                  class: 'see',
                  'aria-pressed': b.getAttribute('aria-pressed'),
                  onclick: () => b.click(),
                },
                b.textContent,
              ),
            ),
            h('button', { type: 'button', class: 'see', onclick: () => sit('driver') }, 'Sit inside'),
          ),
        ]
      : []),
    ...TRAYS[trayOpen].flatMap((name) => [
      ...(TRAYS[trayOpen].length > 1 || trayOpen === 'Look' ? [h('h2', {}, name)] : []),
      h('div', { class: 'list' }, ...(items[name] || [])),
    ]),
    ...(trayOpen === 'More' ? [h('h2', {}, 'Air suspension'), levelPicker()] : []),
  );
  if (had) [...tray.querySelectorAll('button')].find((b) => b.textContent === had)?.focus();
}
function leaveExplore() {
  goAround('outside');
  setLights(false);
  if (world?.isParty()) setParty(false);
  putTogether();
  world?.getOut();
  world?.reset();
  hideWords(false);
}
// tell the camera how much of the screen the words cover, so the truck stands in the middle of the rest
function makeRoom() {
  if (!world) return;
  const phone = innerWidth <= 760,
    explore = body.hasAttribute('data-explore'),
    top = $('header').getBoundingClientRect().bottom,
    words = (explore ? $('.ask') : main).getBoundingClientRect();
  if (body.dataset.view !== 'home') return world.leave(null);
  nudge.style.left = `${phone ? innerWidth / 2 : (words.right + innerWidth) / 2}px`;
  nudge.style.bottom = `${phone ? innerHeight - words.top + 14 : 40}px`;
  world.leave({
    left: !phone && !explore ? words.right : 0,
    right: !phone && explore ? 190 : 0,
    top: phone ? top : 40,
    bottom: phone ? innerHeight - words.top + (explore ? 10 : 34) : explore ? innerHeight - words.top : 40,
  });
}
const main = $('main');
{
  input.placeholder = 'Search a repair, part or torque';
  const group = (name, ...kids) => h('div', { class: 'set' }, h('h2', {}, name), ...kids);
  const [drawing, torqueIn] = document.querySelectorAll('header .units');
  $('.home').append(h('span', { class: 'is' }, 'repair manual'));
  const pickers = h('div', {});
  const openMenu = () => {
    pickers.replaceChildren(truckPicker(), ...(by(builds, truck) ? [] : [paintPicker()]));
    menu.showModal();
  };
  menu.append(
    h('button', { type: 'button', class: 'shut', onclick: () => menu.close() }, 'Close'),
    group('Drawing', drawing),
    group('Torque', torqueIn),
    group('Truck', pickers, h('a', { href: `#build/${truck}`, class: 'on-it' }, 'See what is on it')),
    group(
      'The manual',
      h('a', { href: '#repairs' }, 'All repairs'),
      h('a', { href: '#apart' }, 'One assembly at a time'),
      h('a', { href: '#needed' }, 'What we still need'),
      h('a', { href: '#corrections' }, 'Corrections'),
    ),
  );
  // the truck can change after this is made
  $('.on-it', menu).addEventListener('click', (e) => {
    e.currentTarget.href = `#build/${truck}`;
  });
  menu.addEventListener('click', (e) => {
    if (e.target === menu || e.target.closest('a')) menu.close();
  });
  $('header').append(
    h('button', { type: 'button', class: 'done', onclick: () => goHome() }, 'Done'),
    h('button', { type: 'button', class: 'menu-button', 'aria-haspopup': 'dialog', onclick: openMenu }, 'Menu'),
  );
  body.append(menu);
  const touchy = matchMedia('(pointer: coarse)').matches;
  $('.ask').before(
    h(
      'div',
      { class: 'hello' },
      h('h1', {}, 'What are you fixing?'),
      h('p', {}, 'Repair steps, part numbers and torque for the first Touareg.'),
    ),
  );
  $('.ask').after(
    h(
      'div',
      { class: 'front' },
      h('div', { class: 'top' }, h('h2', {}, 'Popular repairs'), h('a', { href: '#repairs' }, `All ${m.jobs.length}`)),
      h(
        'ul',
        {},
        POPULAR.map((id) => h('li', {}, h('a', { href: `#job/${id}` }, by(m.jobs, id).name))),
      ),
      h('div', { class: 'quick' }, h('a', { href: '#fluids' }, 'Fluids'), h('a', { href: '#tires' }, 'Tire pressure')),
      h('a', { href: '#explore', class: 'go' }, 'Explore the truck'),
    ),
  );
  $('.ask').append(tray, bar);
  nudge.textContent = `${touchy ? 'Tap' : 'Click'} any part of the truck`;
  body.append(nudge);
  addEventListener('resize', makeRoom);
  new ResizeObserver(makeRoom).observe(main);
  new ResizeObserver(makeRoom).observe($('.ask'));
}
const homeTruck = h('div', { class: 'which' });
$('.try').before(homeTruck);
$('.try').addEventListener('pointerdown', (e) => e.preventDefault()); // keeps the search box active, so the list stays
$('.try').append(
  ...m.try.map((q) =>
    h(
      'button',
      {
        type: 'button',
        onclick: () => {
          input.value = q;
          ask(q);
        },
      },
      q,
    ),
  ),
);
const units = () =>
  document.querySelectorAll('[data-unit]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.unit === unit));
  });
for (const b of document.querySelectorAll('[data-unit]'))
  b.addEventListener('click', () => {
    unit = b.dataset.unit;
    store.set('manual-unit', unit);
    units();
    route();
  });
units();
const looks = () =>
  document.querySelectorAll('button[data-look]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.look === look));
  });
for (const b of document.querySelectorAll('button[data-look]'))
  b.addEventListener('click', () => {
    look = document.body.dataset.look = b.dataset.look;
    store.set('manual-look', look);
    looks();
    world?.style(look);
    route();
  });
looks();
// what the home page shows: the whole truck, underneath, or the cabin
function goAround(id) {
  around = id;
  if (id !== 'outside' && world?.isWine()) setParty(false); // its buttons are on the Body tab
  for (const b of arounds.children) b.setAttribute('aria-pressed', String(b.dataset.id === id));
}
const arounds = h(
  'div',
  { class: 'arounds', role: 'group', 'aria-label': 'What to show' },
  [
    ['outside', 'Body'],
    ['home', 'Underneath'],
    ['cabin', 'Cabin'],
  ].map(([id, name]) =>
    h(
      'button',
      {
        type: 'button',
        'aria-pressed': String(id === around),
        'data-id': id,
        onclick: () => {
          world?.getOut();
          goAround(id);
          route();
        },
      },
      name,
    ),
  ),
);
// what opens, on the home page
const DOORS = by(m.parts, 'doors').opens;
const SPARE_TURN = [2.95, 0.56, { x: 0, y: 0.02, z: -1.5, r: 5.4 }]; // from behind, down into the cargo floor
const UNDER_TURN = [0.55, -0.6, { x: 0.1, y: -0.35, z: 0.5, r: 10.4 }]; // from below, at the engine and transmission
const OPENERS = [
  ['Hood', ['hood'], [0.62, 0.36]],
  ['Doors', DOORS, [1.05, 0.22]],
  ['Rear hatch', ['liftgate'], [2.55, 0.16]],
  ['Sunroof', ['sunroof'], [0.9, 0.5]],
  ['Hatch glass', ['glass'], [2.55, 0.3]],
  ['Spare tire', by(m.parts, 'cargo-floor').opens, SPARE_TURN],
  ['Battery', by(m.parts, 'battery').opens, [1.6, 0.5, { x: 0.45, y: 0.55, z: 0.5, r: 3.6 }]],
];
const ROOF_BARS = ['Roof bars', ['bar-front', 'bar-rear'], [2.2, 0.35]];
const KIT_TURN = [2.95, 0.85, { x: 0, y: 0.25, z: -1.5, r: 2.7 }]; // down into the spare tire well
const TOW_TURN = [-0.42, 0.06, { x: -0.25, y: 0.15, z: 2.2, r: 4 }]; // the front one; the back one shows from the Rear
const EMBLEM = ['Grille emblem', ['emblem'], [0.3, 0.1, { x: 0, y: 0.24, z: 1.9, r: 6.4 }]];
const MATS = ['mats', 'mats-cargo'];
const BED = ['seat-back-left', 'seat-back-right', 'seat-bottoms'];
const BAY_TURN = [0.35, 0.75, { x: 0, y: 0.5, z: 1.75, r: 4.2 }]; // down into the engine bay
const BELT_TURN = [0.2, 0.62, { x: 0, y: 0.4, z: 1.95, r: 3.4 }]; // the front of the engine
const SUN_SHADES = ['Sun shades', by(m.parts, 'sun-shades').opens, [1.15, 0.16]];
const CHECK_OUT = [-0.82, 0.12, { x: -0.7, y: 0.25, z: -0.1, r: 7 }]; // the boards standing at the passenger's rear door, tops toward you
const SNOWBOARDS = ['Snowboards', by(m.parts, 'board-carriers').opens, [0.95, 0.62]];
const ROOF_BOX = ['Roof box', by(m.parts, 'roof-box').opens, [0.75, 0.24]];
// only what this truck has: the emblem comes off on a truck with the winch, and the box goes on a truck that has one
const openersFor = () => {
  const { fitted } = worn(changesOf(truck, builds, picked));
  return [
    ...OPENERS,
    ROOF_BARS,
    ...[
      ['emblem-magnetic', EMBLEM],
      ['board-carriers', SNOWBOARDS],
      ['roof-box', ROOF_BOX],
      ['sun-shades', SUN_SHADES],
    ].flatMap(([id, opener]) => (fitted.has(id) ? [opener] : [])),
  ];
};
const openers = h('div', { class: 'openers', role: 'group', 'aria-label': 'Look around the truck' });
const angles = () =>
  (m.scene
    ? [
        ['From below', 0.95, -0.5],
        ['Straight up', 0, -1.45],
        ['Side', Math.PI / 2, -0.06],
        ['Front', 0.12, -0.2],
        ['Rear', Math.PI - 0.12, -0.2],
      ]
    : [
        ['Front', 0, 0.08],
        ['Side', Math.PI / 2, 0.05],
        ['Back', Math.PI, 0.1],
        ['Top', Math.PI / 2, 1.45],
        ['Under', Math.PI / 2, -1.2],
      ]
  ).map(([n, a, e]) => h('button', { type: 'button', class: 'see', onclick: () => world?.turn(a, e) }, n));
// walk round it, or see through it
const inside = h(
  'button',
  {
    type: 'button',
    class: 'in',
    'aria-pressed': 'false',
    onclick: () => {
      const on = inside.getAttribute('aria-pressed') !== 'true';
      inside.setAttribute('aria-pressed', String(on));
      world?.look(on ? 'inside' : 'home');
    },
  },
  'See inside',
);
body.append(
  h('div', { class: 'round', role: 'group', 'aria-label': 'View angle' }, m.scene ? arounds : inside, openers),
);
// Moving the view: put the words away, slide or turn, come closer, sit inside, and go back to where the page had it
const SONG = 'https://music.apple.com/us/album/lebanese-blonde/1874945076?i=1874945300';
let wordless = false,
  sliding = false;
const tool = (name, act, more = {}) => h('button', { type: 'button', onclick: act, ...more }, name);
function hideWords(on) {
  wordless = on;
  body.toggleAttribute('data-wordless', on);
  world?.alone(on);
  sayMoves();
}
function slideOn(on) {
  sliding = on;
  world?.slides(on);
  sayMoves();
}
function sit(id) {
  closeCard();
  goAround('outside');
  if (page !== 'home') {
    location.hash = '';
    route();
  }
  putTogether();
  heading = ''; // the menu stays small, out of the view
  showOpeners();
  world?.sit(id);
}
const tools = {
  words: tool('Hide text', () => hideWords(!wordless), { class: 'words' }),
  turn: tool('Turn', () => slideOn(false)),
  slide: tool('Move', () => slideOn(true), { title: 'Drag to slide the view. Shift and drag does this too.' }),
  closer: tool('+', () => world?.zoom(0.8), { 'aria-label': 'Closer' }),
  farther: tool('\u2212', () => world?.zoom(1.25), { 'aria-label': 'Farther' }),
  reset: tool('Reset view', () => world?.reset()),
  back: tool('', () => {
    world.putBack();
    closeCard();
    sayAll(...panel.querySelectorAll('button'));
    sayMoves();
  }),
  drive: tool('Drive it', () => driveIt()),
  sit: tool('Sit inside', () => {
    sit('driver');
    seats.firstChild.focus();
  }),
};
// Driving: the truck in a yard full of things to knock over. Keys on a computer, and buttons to hold on a phone.
const wheel = holds(),
  steer = () => world?.steer(wheel.input());
const VIEW_BUTTONS = RIDES.map(({ id, name }) =>
  h('button', { type: 'button', 'data-ride': id, onclick: () => world?.drive(id) }, name),
);
const driveLights = h(
    'button',
    {
      type: 'button',
      onclick: () => {
        setLights(!world?.isLit());
        sayDriving();
      },
    },
    'Lights',
  ),
  raiseIt = h('button', { type: 'button', onclick: () => setRaised(!raised) }, 'Raise it'),
  lockIt = h('button', { type: 'button', onclick: () => setLocked(!locked) }, 'Lock the diffs'),
  hookIt = h('button', { type: 'button', onclick: () => hookStrap() }, 'Hook the strap'),
  tell = h('p', { class: 'tell', role: 'status' }),
  // the four wheels from above, front at the top, and the two locks
  gauge = h('span', { class: 'gauge', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('i'), h('u'), h('u')),
  toTrail = h('button', { type: 'button', onclick: () => goTo(!onTrail) }, 'Trail'),
  speed = h('b', {}, '0'),
  score = h('span', { class: 'score' }),
  cockpit = h(
    'div',
    { class: 'cockpit', role: 'group', 'aria-label': 'Driving', tabIndex: -1, hidden: true },
    h(
      'div',
      { class: 'aid' },
      tell,
      h('div', { class: 'can', role: 'group', 'aria-label': 'What the truck can do' }, raiseIt, lockIt, hookIt),
    ),
    h('p', { class: 'speed' }, gauge, speed, ' mph', score),
    h('div', { class: 'views', role: 'group', 'aria-label': 'Where to watch from' }, VIEW_BUTTONS),
    h(
      'div',
      { class: 'extras' },
      driveLights,
      toTrail,
      h('button', { type: 'button', onclick: () => resetYard() }, 'Reset'),
      h('button', { type: 'button', onclick: () => driveInfo() }, 'Info'),
      h('button', { type: 'button', class: 'park', onclick: () => parkIt() }, 'Park'),
    ),
    h(
      'p',
      { class: 'keys' },
      'W A S D or the arrows to drive. Space is the hand brake. 1 raises it, 2 locks the diffs, and 3 hooks the strap.',
    ),
  ),
  pads = h(
    'div',
    { class: 'pads', hidden: true },
    ['left', 'right'].map((hand) =>
      h(
        'div',
        {},
        HOLDS.filter((p) => p.hand === hand).map(({ what, name, sign }) => {
          const let_go = (e) => {
            wheel.up(e.pointerId);
            steer();
          };
          return h(
            'button',
            {
              type: 'button',
              'data-hold': what,
              'aria-label': name,
              onpointerdown: (e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                wheel.down(what, e.pointerId);
                steer();
              },
              onpointerup: let_go,
              onpointercancel: let_go,
              onlostpointercapture: let_go,
              oncontextmenu: (e) => e.preventDefault(),
            },
            sign,
          );
        }),
      ),
    ),
  );
body.append(cockpit, pads);
// a click on a button would leave the space bar pressing it again, so the keys go back to the truck
cockpit.addEventListener('click', (e) => {
  if (e.detail && !cockpit.hidden) cockpit.focus({ preventScroll: true });
});
// The three choices. Each is one press, and the same press takes it back.
let raised = false,
  locked = false,
  hooked = false,
  onTrail = false,
  was = null, // the ride height to go back to after driving
  said = { words: '', until: 0 };
function setRaised(on) {
  raised = on;
  say('', 0);
  if (on) was ??= level;
  setLevel(on ? 'xtra' : (was ?? level));
  raiseIt.textContent = on ? 'Lower it' : 'Raise it';
  raiseIt.setAttribute('aria-pressed', String(on));
}
function setLocked(on) {
  locked = on;
  say('', 0);
  world?.lock(on);
  lockIt.textContent = on ? 'Unlock the diffs' : 'Lock the diffs';
  lockIt.setAttribute('aria-pressed', String(on));
}
function sayHooked(on) {
  hooked = on;
  hookIt.textContent = on ? 'Unhook the strap' : 'Hook the strap';
  hookIt.setAttribute('aria-pressed', String(on));
}
function say(words, seconds) {
  said = { words, until: performance.now() + seconds * 1000 };
  if (tell.textContent !== words) tell.textContent = words;
}
function hookStrap() {
  const had = hooked;
  sayHooked(!!world?.hook());
  if (!had)
    say(
      hooked ? 'Hooked up. Drive away and it comes along.' : 'Nothing close enough. Park near a log and try again.',
      4,
    );
}
function goTo(trail) {
  world?.goTo(trail);
  sayHooked(false);
  say(trail ? 'Bumps, mud, a hill and a ridge of rock. Drive straight on.' : '', 5);
}
function resetYard() {
  world?.setUpYard();
  sayHooked(false);
}
const DRIVE_FACTS = [
  'Ground clearance with air suspension',
  'Fastest speed at Xtra level',
  'Low range gear ratio',
  'How to shift into low range',
  'Water depth the V8 is built for',
];
function driveInfo() {
  letGo();
  const part = (id) => by(m.parts, id),
    about = (title, words, id) =>
      h('div', { class: 'row' }, h('b', {}, title), h('p', {}, words), id ? source(part(id).source) : null);
  sheet.replaceChildren(
    h('button', { type: 'button', class: 'close', 'aria-label': 'Close', onclick: () => sheet.close() }, '×'),
    h(
      'div',
      { class: 'info' },
      h('h2', {}, 'What the truck can do'),
      about(
        'Raise it',
        `The air suspension lifts the body to its highest level, called Xtra: ${by(m.levels, 'xtra').mm} mm of clearance on stock tires, up from ${usual.mm} mm.`,
      ),
      source(by(m.levels, 'xtra').source),
      about(
        'Lock the diffs',
        `Normally a wheel with no grip spins and the others get little power. The center lock makes the front and back axles turn together. The rear lock makes both back wheels turn together, and not every Touareg has one. ${part('lock-motor').about}`,
        'lock-motor',
      ),
      about(
        'Hook the strap',
        'Pick up the slack gently and pull in a straight line. Real straps store a lot of energy: use only points made for towing, and keep everyone well away.',
        'recovery-kit',
      ),
      h('h3', {}, 'From the manual'),
      DRIVE_FACTS.map((name) => m.facts.find((f) => f.name === name)).flatMap((f) => [
        factRow({ ...f, level: null }),
        source(f.source),
      ]),
      h('h3', {}, 'Keys'),
      h(
        'p',
        {},
        'W A S D or the arrows drive. Space is the hand brake. 1 raises or lowers it, 2 locks the diffs, 3 hooks the strap. C changes the view, L turns on the lights, T goes to the trail and back, R resets the yard, and Esc parks.',
      ),
      h(
        'p',
        { class: 'src' },
        'The trail, the speed and the grip here are made up for fun. They are not facts about the truck.',
      ),
    ),
  );
  sheet.showModal();
  sheet.scrollTop = 0;
}
function driveIt() {
  if (!world) return;
  closeCard();
  trayOpen = '';
  goAround('outside');
  if (page !== 'home') {
    location.hash = '#explore';
    route();
  }
  if (world.isParty()) setParty(false);
  putTogether();
  showOpeners();
  world.drive('behind');
  setLocked(false);
  sayHooked(false);
  setRaised(false);
  say('', 0);
  cockpit.focus({ preventScroll: true });
}
function parkIt() {
  const back = cockpit.contains(document.activeElement);
  world?.park();
  setRaised(false);
  was = null;
  setLights(false);
  showOpeners();
  makeRoom();
  if (back) (innerWidth <= 760 ? $('.drive-it', bar) : tools.drive).focus();
}
function sayDriving() {
  const at = world?.driving() ?? '',
    was = !cockpit.hidden;
  body.toggleAttribute('data-driving', !!at);
  cockpit.hidden = pads.hidden = !at;
  if (was && !at) wheel.clear();
  for (const b of VIEW_BUTTONS) b.setAttribute('aria-pressed', String(b.dataset.ride === at));
  driveLights.setAttribute('aria-pressed', String(!!world?.isLit()));
}
function sayDrive(now) {
  const { speed: v, down } = now;
  const fast = String(Math.round(Math.abs(v) * 2.237)),
    words = down ? `${down} knocked over` : '';
  if (speed.textContent !== fast) speed.textContent = fast;
  if (score.textContent !== words) score.textContent = words;
  const help = raised && now.wants === 'raise' ? '' : helpFor(now); // it is already on its way up
  if (help) say(help, 1.5);
  else if (said.words && performance.now() > said.until) say('', 0);
  raiseIt.toggleAttribute(
    'data-wanted',
    (!raised && now.wants === 'raise') || (said.words === helpFor({ wants: 'raise' }) && !raised),
  );
  lockIt.toggleAttribute('data-wanted', !locked && / diffs/.test(said.words));
  for (const [i, state] of now.wheels.entries())
    if (gauge.children[i].className !== state) gauge.children[i].className = state;
  gauge.toggleAttribute('data-locked', now.locked);
  if (hooked !== now.hooked) sayHooked(now.hooked);
  if (onTrail !== now.onTrail) {
    onTrail = now.onTrail;
    toTrail.textContent = onTrail ? 'Yard' : 'Trail';
  }
}
const nextView = () => {
  const i = RIDES.findIndex((v) => v.id === world.driving());
  world.drive(RIDES[(i + 1) % RIDES.length].id);
};
addEventListener('keydown', (e) => {
  if (!world?.driving() || menu.open || sheet.open || e.metaKey || e.ctrlKey || e.altKey) return;
  // the space bar still presses a button you reached with the Tab key
  if (e.code === 'Space' && e.target.closest?.('button')) return;
  const extra = {
      KeyC: nextView,
      KeyL: () => driveLights.click(),
      KeyR: resetYard,
      KeyT: () => goTo(!onTrail),
      Digit1: () => setRaised(!raised),
      Digit2: () => setLocked(!locked),
      Digit3: hookStrap,
    }[e.code],
    what = DRIVE_KEYS[e.code];
  if (!extra && !what) return;
  e.preventDefault();
  if (extra) return e.repeat || extra();
  wheel.down(what, e.code);
  steer();
});
addEventListener('keyup', (e) => {
  if (!DRIVE_KEYS[e.code]) return;
  wheel.up(e.code);
  steer();
});
const letGo = () => {
  wheel.clear();
  steer();
};
addEventListener('blur', letGo);
document.addEventListener('visibilitychange', letGo);
const seats = h(
    'div',
    { class: 'seats', role: 'group', 'aria-label': 'Where to sit', hidden: true },
    ...Object.entries(SEATS).map(([id, s]) => tool(s.name, () => world?.sit(id), { 'data-seat': id })),
    tool('Get out', () => {
      world?.getOut();
      tools.sit.focus();
    }),
  ),
  hint = h('p', { class: 'hint', hidden: true });
const moves = h(
  'div',
  { class: 'moves', role: 'group', 'aria-label': 'Move the view' },
  h(
    'div',
    { class: 'tools' },
    tools.words,
    h('span', { class: 'pair', role: 'group', 'aria-label': 'What a drag does' }, tools.turn, tools.slide),
    h('span', { class: 'pair' }, tools.farther, tools.closer),
    tools.sit,
    tools.drive,
    tools.reset,
    tools.back,
  ),
  seats,
  hint,
);
function sayMoves() {
  const at = world?.seat() || '';
  sayDriving();
  body.toggleAttribute('data-seated', !!at);
  tools.words.textContent = wordless ? 'Show text' : 'Hide text';
  tools.turn.textContent = at ? 'Look' : 'Turn';
  tools.turn.setAttribute('aria-pressed', String(!sliding));
  tools.slide.setAttribute('aria-pressed', String(sliding));
  tools.reset.disabled = !world?.strayed();
  const off = world?.takenOff().length ?? 0;
  tools.back.classList.add('back');
  tools.back.hidden = !off;
  tools.back.textContent = `Put ${off} ${off === 1 ? 'part' : 'parts'} back`;
  tools.sit.hidden = tools.drive.hidden = tools.words.hidden = !!at;
  seats.hidden = hint.hidden = !at;
  for (const b of seats.children) if (b.dataset.seat) b.setAttribute('aria-pressed', String(b.dataset.seat === at));
  hint.textContent = matchMedia('(pointer: coarse)').matches
    ? 'Drag to look around. Pinch to move, or drag with two fingers.'
    : 'Drag to look around. Scroll to move, or use W, A, S and D.';
}
if (m.scene) body.append(moves);
function askAbout(id) {
  input.value = by(m.parts, id).name;
  ask(input.value);
}
// a click on the truck does the obvious thing first, and a small card beside it has the rest
const card = h('div', { class: 'card', role: 'group', hidden: true });
body.append(card);
function closeCard() {
  card.hidden = true;
}
function openCard(id, hinge, e) {
  const part = by(m.parts, id),
    spot = TOUCH[hinge],
    seat = spot?.seat && world.isOpen([hinge]) && spot.seat;
  const act = hinge
    ? h('button', { type: 'button', onclick: () => touch({ id, hinge }, e) }, touchWords(hinge, world.isOpen([hinge])))
    : takeButton(id);
  card.setAttribute('aria-label', spot?.name ?? part.name);
  card.replaceChildren(
    h('b', {}, spot?.name ?? part.name),
    act,
    ...(seat ? [h('button', { type: 'button', onclick: () => sit(seat) }, 'Get in')] : []),
    ...(body.dataset.view === 'home'
      ? [h('button', { type: 'button', onclick: () => askAbout(id) }, 'Parts and repairs')]
      : []),
  );
  card.hidden = false;
  // the same tap also lands a click where the card has just appeared, so its buttons wait for that to pass
  card.inert = true;
  setTimeout(() => {
    card.inert = false;
  }, 350);
  const { width, height } = card.getBoundingClientRect();
  card.style.left = `${Math.max(8, Math.min(e.clientX + 14, innerWidth - width - 8))}px`;
  // it stays off the search box and the controls under it
  const over =
      body.dataset.view === 'home'
        ? body.hasAttribute('data-explore')
          ? $('.ask')
          : innerWidth <= 760
            ? main
            : null
        : input,
    floor = body.dataset.view === 'home' && over ? over.getBoundingClientRect().top : innerHeight,
    low = innerWidth < 760 ? floor : e.clientY + 14;
  card.style.top = `${Math.max(8, Math.min(low, floor - height - 8))}px`;
}
addEventListener(
  'pointerdown',
  (e) => {
    if (!card.contains(e.target)) closeCard();
  },
  true,
);
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeCard();
});
function touch({ id, hinge }, e) {
  const on = world.isOpen([hinge]);
  world.open(on ? [hinge] : (TOUCH[hinge].opens ?? [hinge]), !on);
  sayAll(...panel.querySelectorAll('button'));
  openCard(id, hinge, e);
}
sayMoves();
// arrows turn the view, W A S D moves it, + and - come closer and go back, and 0 puts it back
const KEYS = {
  ArrowLeft: () => world.drag(-40, 0),
  ArrowRight: () => world.drag(40, 0),
  ArrowUp: () => world.drag(0, -40),
  ArrowDown: () => world.drag(0, 40),
  w: () => world.step(1, 0),
  s: () => world.step(-1, 0),
  a: () => world.step(0, -1),
  d: () => world.step(0, 1),
  '+': () => world.zoom(0.85),
  '=': () => world.zoom(0.85),
  '-': () => world.zoom(1.18),
  0: () => world.reset(),
};
addEventListener('keydown', (e) => {
  if (world?.driving()) return;
  const act = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
  if (!act || !world || !m.scene || sheet.open || e.metaKey || e.ctrlKey || e.altKey) return;
  // a key that types, picks from a list or scrolls the words keeps doing that
  if (e.target.closest?.('input, select, textarea, .panel')) return;
  e.preventDefault();
  act();
});
const slide = h('input', {
  type: 'range',
  min: 0,
  max: 100,
  value: 0,
  'aria-label': 'Take it apart',
  oninput: () => slid(),
});
const slideStops = stopButtons((v) => {
  slide.value = v;
  slid();
});
function slid() {
  slideStops.say(slide.value);
  if (body.dataset.view === 'diagram') world?.spreadOut(slide.value / 100);
  else spreadTo(+slide.value);
}
body.append(layer.svg);
body.append(
  h(
    'div',
    { class: 'apart', hidden: true },
    h(
      'span',
      {},
      'Take it apart',
      h(
        'small',
        {},
        m.scene
          ? 'Shapes are based on pictures and not measured yet.'
          : 'Main dimensions from Audi. Shapes are estimated.',
      ),
    ),
    h('div', { class: 'slider' }, slide, slideStops.row),
  ),
);
route();
// Safari can run this before the styles arrive, when the panel has no height to scroll. Place the step again once they are in.
if (document.readyState !== 'complete')
  addEventListener('load', () => document.fonts.ready.then(() => panel.scrollTop || toStep()), { once: true });

// the words work without the 3D; the 3D joins when it is ready
try {
  world = await stage($('.stage'), m, {
    style: look,
    builds,
    name: ({ id, hinge, x }) => {
      const seat = world?.view().startsWith('outside') && body.dataset.view === 'home' ? seatAt(id, x) : null;
      if (seat) return `${by(m.parts, id).name}. Click to sit here`;
      if (!hinge) return by(m.parts, id)?.name;
      return `${TOUCH[hinge].name}. Click to ${touchWords(hinge, world.isOpen([hinge])).toLowerCase()}`;
    },
    // a tap on the part that is already orange, or beside the truck, lets go of it
    pick: (on, hot, e) => {
      closeCard();
      const view = body.dataset.view;
      if (view === 'diagram') return on && choosePiece(on.id);
      if (on?.hinge && (view === 'home' || view === 'find')) return touch(on, e);
      if (!on || (hot && view === 'find')) return view === 'find' && goHome();
      if (view === 'home') {
        const seat = world.view().startsWith('outside') && seatAt(on.id, on.x);
        return seat ? sit(seat) : openCard(on.id, null, e);
      }
      askAbout(on.id);
    },
    onView: () => sayMoves(),
    onDrive: (now) => sayDrive(now),
    tag: $('.tag'),
    calm: matchMedia('(prefers-reduced-motion: reduce)').matches,
  });
  setTruck(truck);
  makeRoom();
  world.follow((points) => {
    const phone = innerWidth <= 760,
      words = panel.getBoundingClientRect();
    layer.draw(points, {
      left: phone || wordless ? 8 : words.right + 24,
      top: phone ? (wordless ? 110 : 60) : wordless ? 130 : 84,
      right: innerWidth - 8,
      bottom: (phone && !wordless ? words.top - 44 : innerHeight - 70) - 8,
    });
  });
  // The truck rolls in first, whatever page this is. On the home page it shows its lights, and the controls come in after it. On
  // any other page the words are there from the start, and the 3D turns to them once the truck has stopped. Anyone who starts
  // doing something gets the truck in its place right away.
  const home = body.dataset.view === 'home';
  if (home) {
    route();
    body.dataset.arriving = '';
  } else {
    world.look('outside');
    world.show([]);
  }
  await world.arrive({
    show: home,
    done: () => (home ? delete body.dataset.arriving : route()),
  });
  body.dataset.ready = '1';
  for (const type of ['keydown', 'wheel', 'pointerdown']) addEventListener(type, () => world.land(), { capture: true });
} catch (e) {
  console.warn('No 3D here:', e.message);
  delete body.dataset.arriving;
  body.dataset.ready = 'flat';
}
window.__manual = { world: () => world };
