// pages.mjs: open every page of the manual at phone size and look for script errors, missing files, sideways scroll and broken
// words.   node tools/pages.mjs [address=http://localhost:4500/] [tabs=4]
// It needs Playwright, which this project does not install for you:   npm i --no-save playwright && npx playwright install webkit
// PLAYWRIGHT can name a folder that already has it.
import { createRequire } from 'node:module';
import path from 'node:path';

const [address = 'http://localhost:4500/', tabs = 4] = process.argv.slice(2);
let webkit;
try {
  const from = process.env.PLAYWRIGHT ? path.join(path.resolve(process.env.PLAYWRIGHT), 'x.js') : import.meta.url;
  ({ webkit } = createRequire(from)('playwright'));
} catch {
  console.error('Playwright is missing. Run: npm i --no-save playwright && npx playwright install webkit');
  process.exit(2);
}
const m = await (await fetch(new URL('data/touareg-t1.json', address))).json(),
  numbered = (base, list) => [base, ...list.map((_, i) => `${base}/${i + 1}`)];
const pages = [
  ...m.jobs.flatMap((j) => numbered(`job/${j.id}`, j.steps)),
  ...m.parts.map((p) => `find/${encodeURIComponent(p.name)}`),
  ...m.diagrams.flatMap((d) => numbered(`diagram/${d.id}`, d.items)),
  ...['build/stock', 'build/dapinitial-2006-v8', 'apart', 'fluids', 'tires', 'needed', 'corrections', 'explore'],
];
const problems = [];
let seen = 0,
  restarts = 0;

const inTime = (job, ms) =>
  Promise.race([
    job,
    new Promise((_, no) => {
      setTimeout(() => no(new Error('too slow')), ms).unref();
    }),
  ]);
async function open(say) {
  const browser = await webkit.launch(),
    size = { width: 390, height: 844 };
  const tab = await (await browser.newContext({ viewport: size, isMobile: true, reducedMotion: 'reduce' })).newPage();
  tab.on('pageerror', (e) => say(e.message));
  tab.on('response', (r) => r.status() >= 400 && say(`${r.status()} ${r.url()}`));
  await tab.goto(address);
  await tab.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  return { browser, tab };
}
const look = (tab, hash) =>
  tab.evaluate(async (to) => {
    location.hash = to;
    await new Promise((done) => setTimeout(done, 25));
    const words = document.querySelector('.panel').textContent;
    return {
      wide: document.documentElement.scrollWidth - innerWidth,
      empty: to !== 'explore' && words.length < 20,
      broken: /undefined|NaN|\[object/.exec(words)?.[0],
    };
  }, hash);
async function walk(list) {
  let at = 'home';
  const say = (words) => problems.push(`${at}: ${words}`);
  let { browser, tab } = await open(say);
  for (at of list) {
    let now = null;
    // WebKit sometimes runs out of room for the 3D picture, and then the page loads again or stops. Count it, and look once more
    // in a new browser.
    for (let tries = 0; !now && tries < 3; tries++)
      try {
        now = await inTime(look(tab, at), 10000);
      } catch {
        restarts++;
        inTime(browser.close(), 5000).catch(() => {});
        ({ browser, tab } = await open(say));
      }
    if (!now) {
      say('did not open in three tries');
      continue;
    }
    if (now.wide > 0) say(`${now.wide} px wider than the screen`);
    if (now.empty) say('empty');
    if (now.broken) say(`says ${now.broken}`);
    seen++;
  }
  await inTime(browser.close(), 5000).catch(() => {});
}
const lists = Array.from({ length: 8 }, (_, i) => pages.filter((_, k) => k % 8 === i));
await Promise.all(
  Array.from({ length: Math.min(8, +tabs) }, async () => {
    while (lists.length) await walk(lists.pop());
  }),
);
console.log(`${seen} of ${pages.length} pages, ${problems.length} problems, ${restarts} browser restarts`);
for (const p of problems.slice(0, 40)) console.log(p);
process.exit(problems.length || seen < pages.length ? 1 : 0);
