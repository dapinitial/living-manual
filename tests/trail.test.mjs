// The trail past the yard: bumps, mud, a hill and a rock ridge, and the three easy choices that help with them.
import assert from 'node:assert/strict';
import test from 'node:test';
import { drive, parked } from '../site/drive.js';
import { buildTrail, groundAt, road, START, settle, surfaceAt, TRAIL } from '../site/trail.js';
import { hookUp, layOut, tow, tumble } from '../site/yard.js';

const THREE = await import('../site/vendor/three/three.module.min.js');
const at0 = () => ({ ...parked(), ...START });
// drive straight down the trail with the same choices all the way
const run = (at, seconds, { raised = false, locked = false, gas = 0.5 } = {}, each) => {
  for (let i = 0; i < seconds * 60; i++) {
    const r = road(at, { clear: raised ? 0.3 : 0.215, locked });
    drive(at, { gas: at.speed > 5 ? 0 : gas, steer: 0, brake: false }, 1 / 60, r);
    settle(at, 1 / 60);
    each?.(r);
  }
  return at;
};

test('the yard stays flat, and the trail joins it without a step', () => {
  for (const t of layOut().filter((i) => i.z < TRAIL.from)) assert.equal(groundAt(t.x, t.z), 0);
  for (let x = -TRAIL.half; x <= TRAIL.half; x += 0.5) {
    assert.ok(Math.abs(groundAt(x, TRAIL.from)) < 0.005);
    assert.ok(Math.abs(groundAt(x, TRAIL.to)) < 0.005);
  }
  for (let z = TRAIL.from; z < TRAIL.to; z += 0.5) assert.ok(Math.abs(groundAt(TRAIL.half, z)) < 0.005, `side at ${z}`);
  const all = [];
  for (let z = TRAIL.from; z < TRAIL.to; z += 0.25) all.push(surfaceAt(0, z));
  for (const kind of ['dirt', 'mud', 'rock']) assert.ok(all.includes(kind), kind);
});

test('on flat ground the truck sits exactly as it always did', () => {
  const at = parked();
  settle(at, 1 / 60);
  assert.equal(at.y, 0);
  assert.deepEqual(at.bumps, [0, 0, 0, 0]);
  assert.ok(at.air.every((a) => !a));
});

test('each wheel follows the ground by itself, and over the big bumps one hangs in the air', () => {
  let apart = 0,
    hung = 0;
  const at = at0();
  run(at, 14, { locked: true, raised: true }, () => {
    apart = Math.max(apart, Math.max(...at.bumps) - Math.min(...at.bumps));
    hung = Math.max(hung, at.air.filter(Boolean).length);
    assert.ok(
      at.bumps.every((b) => Math.abs(b) <= 0.121),
      `${at.bumps}`,
    );
    assert.ok(Math.abs(at.tilt.pitch) < 0.5 && Math.abs(at.tilt.roll) < 0.4);
  });
  assert.ok(apart > 0.12, `${apart}`);
  assert.ok(hung >= 1);
});

test('with a wheel in the air or in the mud, locking the diffs helps, and the truck says so', () => {
  let plain = null,
    easy = null;
  const end = START.z + 30;
  for (const locked of [false, true]) {
    const at = at0();
    let time = 0,
      asked = false;
    while (at.z < end && time < 120) {
      run(at, 0.25, { locked, raised: true }, (r) => {
        asked ||= r.wants === 'lock';
      });
      time += 0.25;
    }
    if (locked) easy = { time, asked };
    else plain = { time, asked };
  }
  assert.ok(plain.time < 60, `nobody gets stuck for good: ${plain.time}`);
  assert.ok(easy.time < plain.time * 0.8, `${easy.time} and ${plain.time}`);
  assert.ok(plain.asked && !easy.asked);
});

test('without the locks a wheel with no grip spins; with them the two back wheels turn together', () => {
  const spread = (locked) => {
    const at = at0();
    let most = 0;
    run(at, 14, { locked, raised: true }, () => {
      most = Math.max(most, Math.abs(at.turns[2] - at.turns[3]));
    });
    return most;
  };
  assert.ok(spread(false) > 3);
  assert.ok(spread(true) < 1e-6);
});

test('the rock ridge scrapes the truck at street height and not when it is raised', () => {
  const scraped = (raised) => {
    const at = { ...at0(), z: TRAIL.ridge - 9 };
    let most = 0,
      wants = false;
    run(at, 14, { raised, locked: true }, (r) => {
      most = Math.max(most, r.scrape);
      wants ||= r.wants === 'raise';
    });
    assert.ok(at.z > TRAIL.ridge + 4, `it gets over either way: ${at.z}`);
    return { most, wants };
  };
  assert.ok(scraped(false).most > 0 && scraped(false).wants);
  assert.equal(scraped(true).most, 0);
});

test('it climbs the hill, and stands still on it with the gas off', () => {
  const at = { ...at0(), z: TRAIL.hill - 4 };
  run(at, 30, { raised: true, locked: true, gas: 0 });
  const was = at.z;
  run(at, 5, { gas: 0 });
  assert.equal(at.z, was);
  run(at, 15, { raised: true, locked: true });
  assert.ok(at.z > TRAIL.hill + 8);
});

test('the strap goes to the nearest thing behind or in front, and only when one is close', () => {
  const log = layOut().find((t) => t.kind === 'log'),
    behind = { ...parked(), x: log.x, z: log.z + 5 },
    ahead = { ...parked(), x: log.x, z: log.z - 6 };
  assert.equal(hookUp(behind, [log]).end, 'back');
  assert.equal(hookUp(ahead, [log]).end, 'front');
  assert.equal(hookUp({ ...parked(), x: log.x + 60 }, [log]), null);
});

test('pulling away drags the thing behind on a tight strap, and a heavy log slows the truck', () => {
  const pull = (hooked) => {
    const log = layOut().find((t) => t.kind === 'log'),
      things = [log],
      at = Object.assign(parked(), { x: log.x, z: log.z + 5 }),
      strap = hooked ? hookUp(at, things) : null,
      was = log.z;
    for (let i = 0; i < 360; i++) {
      drive(at, { gas: 1, steer: 0, brake: false }, 1 / 60);
      if (strap) tow(at, strap, things, 1 / 60);
      tumble(things, 1 / 60);
      if (strap && i > 200) assert.ok(strap.tight > 0, 'tight');
    }
    return { speed: at.speed, moved: log.z - was, gap: at.z - log.z, long: strap?.long };
  };
  const free = pull(false),
    tied = pull(true);
  assert.equal(free.moved, 0);
  assert.ok(tied.moved > 10, `${tied.moved}`);
  assert.ok(tied.gap < tied.long + 4, `it does not stretch away: ${tied.gap}`);
  assert.ok(tied.speed < free.speed * 0.95, `${tied.speed} and ${free.speed}`);
});

test('the trail is light enough to draw', () => {
  const trail = buildTrail(THREE, {
    truck: { value: new THREE.Vector3() },
    night: { value: 0 },
    lamp: { value: 0 },
    seen: { value: 1 },
  });
  assert.ok(trail.mesh.geometry.index.count / 3 < 60000);
  assert.equal(trail.mesh.visible, false);
});

test('with the gas held all the way down it still gets caught on the ridge, and never races over the trail', () => {
  const at = at0();
  let scraped = 0,
    fastest = 0;
  for (let i = 0; i < 60 * 40 && at.z < TRAIL.ridge + 6; i++) {
    const r = road(at, { clear: 0.247, locked: true });
    drive(at, { gas: 1, steer: 0, brake: false }, 1 / 60, r);
    settle(at, 1 / 60);
    if (r.scrape) scraped += 1 / 60;
    if (at.z > TRAIL.from + 12 && at.z < TRAIL.to - 8) fastest = Math.max(fastest, at.speed);
  }
  assert.ok(scraped > 0.8, `long enough to see which button helps: ${scraped}`);
  assert.ok(fastest < 10, `${fastest}`);
});
