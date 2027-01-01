// The truck rolls in when the home page opens: it comes in from the side, brakes, slides round and stops where it always stands.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { AXLES, arrival, BRAKE, END, marks, STOP, TIRE } from '../site/arrive.js';
import { AXLE } from '../site/corners.js';

const at = Array.from({ length: 241 }, (_, i) => arrival((i / 240) * END));
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} is not ${b}`);

test('it starts out of sight and ends standing still in its usual place', () => {
  assert.ok(Math.hypot(at[0].x, at[0].z) > 9, 'well off to the side');
  const last = arrival(END);
  for (const k of ['x', 'z', 'yaw', 'pitch', 'roll', 'steer']) near(last[k], 0, 1e-9, k);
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
  assert.ok((c.turn - b.turn) * TIRE < slid * 0.4, 'sliding');
});

test('the back swings round while it slides, and the body dips and settles', () => {
  assert.ok(Math.abs(arrival(BRAKE).yaw) > 0.6);
  near(arrival(STOP).yaw, 0, 0.001, 'straight by the time it stops');
  assert.ok(Math.max(...at.map((p) => p.pitch)) > 0.01 && Math.max(...at.map((p) => p.pitch)) < 0.04, 'the nose dips');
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
    assert.ok(Math.hypot(points[0].x - x, points[0].z - z) > 3, 'long enough to see');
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
