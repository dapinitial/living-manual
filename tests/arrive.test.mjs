// The truck rolls in when the home page opens: it comes in from the side, brakes, slides round and stops where it always stands.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {
  AWAY,
  AXLES,
  arrival,
  BRAKE,
  departure,
  END,
  flare,
  LIT,
  marks,
  SHOW,
  STOP,
  shine,
  TIRE,
  wink,
} from '../site/arrive.js';
import { AXLE } from '../site/corners.js';

const at = Array.from({ length: 241 }, (_, i) => arrival((i / 240) * END));
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} is not ${b}`);

test('it starts out of sight and ends standing still in its usual place', () => {
  assert.ok(Math.hypot(at[0].x, at[0].z) > 9, 'well off to the side');
  const last = arrival(END);
  for (const k of ['x', 'z', 'yaw', 'pitch', 'roll', 'heave', 'steer']) near(last[k], 0, 1e-6, k);
  assert.deepEqual(arrival(END + 5), last, 'and stays there');
  assert.ok(END < 3, 'it does not keep anyone waiting');
});

test('it moves without a jump, and never backs up', () => {
  for (let i = 1; i < at.length; i++) {
    const step = Math.hypot(at[i].x - at[i - 1].x, at[i].z - at[i - 1].z);
    assert.ok(step < 0.16, `${step} m in one step`);
    assert.ok(Math.hypot(at[i].x, at[i].z) <= Math.hypot(at[i - 1].x, at[i - 1].z) + 1e-9);
    for (const k of ['yaw', 'pitch', 'roll', 'steer']) near(at[i][k], at[i - 1][k], 0.05, k);
  }
});

test('the wheels roll as far as the truck goes, until the brakes hold them', () => {
  const [a, b] = [arrival(0), arrival(BRAKE)];
  near((b.turn - a.turn) * TIRE, Math.hypot(b.x - a.x, b.z - a.z), 0.001, 'rolling');
  const c = arrival(STOP),
    slid = Math.hypot(c.x - b.x, c.z - b.z);
  // the brakes slow the wheels but do not lock them, so they are still seen turning
  const rolled = (c.turn - b.turn) * TIRE;
  assert.ok(rolled > slid * 0.3 && rolled < slid * 0.75, `sliding: ${rolled} of ${slid}`);
});

test('the back swings round while it slides, and the body dips and settles', () => {
  assert.ok(Math.abs(arrival(BRAKE).yaw) > 0.6);
  near(arrival(STOP).yaw, 0, 0.001, 'straight by the time it stops');
  const most = (k, list = at) => Math.max(...list.map((p) => p[k])),
    least = (k, list = at) => Math.min(...list.map((p) => p[k])),
    after = at.filter((_, i) => (i / 240) * END > STOP);
  assert.ok(most('pitch') > 0.015 && most('pitch') < 0.03, `the nose dips: ${most('pitch')}`);
  assert.ok(most('roll') > 0.015 && most('roll') < 0.035, `it leans: ${most('roll')}`);
  assert.ok(least('heave') < -0.01 && least('heave') > -0.03, `it crouches: ${least('heave')}`);
  // air springs: it comes back a little past level, once, and settles
  for (const k of ['pitch', 'roll']) {
    assert.ok(least(k, after) < -0.001, `${k} rocks back: ${least(k, after)}`);
    assert.ok(-least(k, after) < most(k) * 0.35, `${k} dies down: ${least(k, after)} after ${most(k)}`);
  }
});

test('the wheels only ever roll forward, and come to rest the way they are drawn', () => {
  const turns = Array.from({ length: 600 }, (_, i) => arrival((i / 599) * SHOW).turn);
  for (const [i, turn] of turns.entries()) if (i) assert.ok(turn >= turns[i - 1] - 1e-9, `back at ${i}`);
  near(arrival(END).turn, 0, 1e-9, 'no snap at the end');
  near(arrival(STOP).turn, 0, 1e-6, 'nothing after the stop');
});

test('the flare swells once as the lights come on, and then sits back', () => {
  const at = Array.from({ length: 400 }, (_, i) => flare((i / 399) * SHOW)),
    top = Math.max(...at),
    peak = (at.indexOf(top) / 399) * SHOW;
  assert.equal(flare(LIT[0]), 0);
  assert.equal(flare(SHOW), 0);
  assert.ok(top > 0.9 && peak > LIT[0] && peak < LIT[0] + 0.5);
  assert.ok(flare(LIT[1] - 0.2) > 0.3 && flare(LIT[1] - 0.2) < 0.7);
});

test('its lights come on as it stops, and are off again before the controls come in', () => {
  assert.equal(shine(BRAKE), 0);
  assert.equal(shine(STOP + 0.5), 1);
  assert.equal(shine(SHOW), 0);
  assert.ok(LIT[0] < STOP && SHOW < 4.2);
  // one rise and one fall, never a flicker
  const lit = Array.from({ length: 400 }, (_, i) => shine((i / 399) * SHOW)),
    turns = lit
      .map((v, i) => Math.sign(v - (lit[i - 1] ?? 0)))
      .filter((v, i, all) => v && v !== all.slice(0, i).findLast(Boolean));
  assert.deepEqual(turns, [1, -1]);
});

test('the fog lamps take turns, left and right, slowly enough to be safe', () => {
  const at = Array.from({ length: 2000 }, (_, i) => wink((i / 1999) * SHOW));
  for (const pair of at) assert.ok(Math.max(...pair) > 0.5, 'one of them is always on');
  for (const lamp of [0, 1]) {
    const lit = at.map((pair) => pair[lamp] > 0.5),
      offs = lit.filter((v, i) => i && !v && lit[i - 1]).length;
    assert.ok(offs >= 2, `it goes off ${offs} times`);
    assert.ok(offs / (LIT[1] - LIT[0]) < 2, 'well under three flashes a second');
  }
  assert.deepEqual(wink(LIT[0]), [1, 1]);
});

test('another truck picked: this one squats, turns and drives off the other way', () => {
  const start = departure(0),
    away = departure(AWAY);
  for (const k of ['x', 'z', 'yaw']) near(start[k], 0, 0.001, k);
  const came = arrival(0);
  assert.ok(away.x * came.x + away.z * came.z < 0, 'the far side from where it came in');
  assert.ok(Math.hypot(away.x, away.z) > 9, `out of sight: ${Math.hypot(away.x, away.z)}`);
  assert.ok(departure(0.3).pitch < -0.01, 'the nose lifts');
  assert.ok(away.turn * TIRE > 9, 'its wheels turn as it goes');
});

test('each tire leaves a mark that ends right under it', () => {
  const four = marks();
  assert.equal(four.length, 4);
  near(AXLES[0] * 1000, AXLE.front, 1, 'the front axle');
  near(AXLES[1] * 1000, AXLE.rear, 1, 'the rear axle');
  for (const { x, z, points } of four) {
    const end = points.at(-1);
    near(end.x, x, 0.001, 'x');
    near(end.z, z, 0.001, 'z');
    assert.ok(points[0].when >= BRAKE - 1e-9 && end.when <= STOP + 1e-9, 'only while the brakes are on');
    const long = points.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - points[i].x, p.z - points[i].z), 0);
    assert.ok(long > 2.4, `long enough to see: ${long}`);
  }
});

test('a loader is in the page itself, so it shows before any script has run', () => {
  const read = (f) => fs.readFileSync(new URL(`../site/${f}`, import.meta.url), 'utf8');
  assert.match(read('index.html'), /class="loader" role="status"/);
  const css = read('manual.css');
  assert.match(css, /body\[data-ready\] \.loader/, 'and goes away when the truck is ready');
  assert.match(
    css,
    /prefers-reduced-motion: reduce\)[^}]*\{[^}]*\.loader/,
    'and holds still for people who ask for less motion',
  );
});

const { toShut } = await import('../site/corners.js');
test('a truck with its usual gear on is ready to drive off, and an open hood or door shuts first', () => {
  const swings = new Map(
    Object.entries({
      hood: { to: 0 },
      'door-front-left': { to: 0 },
      'bar-front': { to: 1 },
      'bar-rear': { to: 1 },
      snowboards: { to: 1, comes: true },
      beads: { to: 1 },
      covers: { to: 1, goes: true },
    }),
  );
  const gear = ['snowboards', 'bar-front', 'bar-rear', 'beads'];
  assert.deepEqual(toShut(swings, gear), []);
  swings.get('hood').to = 1;
  swings.get('door-front-left').to = 1;
  assert.deepEqual(toShut(swings, gear), ['hood', 'door-front-left']);
  // the box needs the bars under it, on a truck that did not come with them
  assert.deepEqual(
    toShut(
      new Map([
        ['roof-box', { to: 1, comes: true }],
        ['bar-front', { to: 1 }],
      ]),
      [],
    ),
    [],
  );
});

test('the loader is a V8 from the front: the pistons and rods move the way the crank pushes them', () => {
  const css = fs.readFileSync(new URL('../site/manual.css', import.meta.url), 'utf8'),
    steps = (name, what) => {
      const body = css.slice(css.indexOf(`@keyframes ${name} {`)).split('\n}')[0];
      return [...body.matchAll(new RegExp(`([\\d.]+)% \\{\\s*transform: ${what}\\((-?[\\d.]+)`, 'g'))].map((x) => [
        +x[1],
        +x[2],
      ]);
    };
  const THROW = 13,
    ROD = 42,
    stroke = steps('stroke', 'translateY'),
    swing = steps('rod', 'rotate');
  assert.ok(stroke.length > 16 && swing.length === stroke.length);
  for (const [i, [at, y]] of stroke.entries()) {
    const turn = (at / 100) * 2 * Math.PI,
      side = THROW * Math.sin(turn);
    near(-y, THROW * Math.cos(turn) + Math.sqrt(ROD ** 2 - side ** 2), 0.06, `the piston at ${at}%`);
    near(swing[i][1], (-Math.asin(side / ROD) * 180) / Math.PI, 0.06, `the rod at ${at}%`);
  }
  const html = fs.readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
  assert.equal(html.match(/class="piston"/g).length, 2);
});
