// What opens, how high the truck stands, the winch behind the bumper, and the parts diagram.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { diagramParts, levelFacts, tireLift } from '../site/builds.js';
import { place } from '../site/callouts.js';
import { hiddenCorner, openNow, RIDE, rideRow, swingTo, zonesBehind } from '../site/corners.js';
import { find } from '../site/search.js';

const read = (file) => JSON.parse(fs.readFileSync(new URL(`../site/data/${file}`, import.meta.url)));
const m = read('touareg-t1.json');
const build = read('builds/dapinitial-2006-v8.json');
const THREE = await import('../site/vendor/three/three.module.min.js');
const { buildDriveline } = await import('../site/driveline.js');
const { root, parts, hinges, lifts } = buildDriveline(THREE);
root.updateMatrixWorld(true);
const box = (o) => new THREE.Box3().setFromObject(o);
const middle = (id) => box(parts.get(id)).getCenter(new THREE.Vector3());
const partOf = (id) => m.parts.find((p) => p.id === id);
const swing = (name, amount) => {
  const h = hinges.get(name);
  h.open = amount;
  for (const [id, x] of hinges) for (const g of x.groups) swingTo(g, x, openNow(id, hinges));
  for (const lift of lifts) lift.follow();
  root.updateMatrixWorld(true);
};
const boxOf = (name) => hinges.get(name).groups.reduce((b, g) => b.union(box(g)), new THREE.Box3());

test('the hood, four doors, the liftgate, its glass and the cargo floor each open on their own hinge, and close again', () => {
  const names = [
    'armrest',
    'bar-front',
    'bar-rear',
    'beads',
    'blanket',
    'cameras',
    'cameras-off',
    'cargo-floor',
    'covers',
    'covers-timing',
    'door-front-left',
    'door-front-right',
    'door-rear-left',
    'door-rear-right',
    'doors-off',
    'driver-seat',
    'emblem',
    'glass',
    'glove-box',
    'heaters',
    'holder-arms',
    'hood',
    'liftgate',
    'mats',
    'mats-cargo',
    'panels',
    'party',
    'roof-box',
    'seat-back-left',
    'seat-back-right',
    'seat-base-left',
    'seat-base-right',
    'seat-bottoms',
    'seat-drawer',
    'shade',
    'shade-cloth',
    'show-bataleon',
    'show-orca',
    'ski-door',
    'snow-strip',
    'snowboards',
    'sunroof',
    'sunshade-left',
    'sunshade-right',
    'tow-eyes',
    'washers',
  ];
  const seats = ['armrest', 'seat-back-left', 'seat-back-right', 'ski-door'];
  assert.deepEqual([...hinges.keys()].sort(), names);
  for (const name of names) {
    const shut = boxOf(name);
    swing(name, 1);
    const open = boxOf(name);
    if (name.startsWith('door')) {
      const out = name.endsWith('left') ? open.max.x - shut.max.x : shut.min.x - open.min.x;
      assert.ok(out > 450, `${name} swings out ${out.toFixed(0)} mm`);
    } else if (name === 'emblem') assert.ok(open.min.z - shut.max.z > 50, 'the emblem comes off the front');
    else if (name.startsWith('sunshade')) assert.ok(open.max.y - shut.max.y > 250, `${name} pulls up`);
    else if (name === 'doors-off')
      continue; // tests/doors.test.mjs takes them off
    else if (name === 'glove-box') assert.ok(shut.max.y - open.max.y > 20, 'the door tips down');
    else if (name === 'seat-drawer') assert.ok(open.max.z - shut.max.z > 250, 'the drawer slides out');
    else if (name === 'blanket') assert.ok(hinges.get(name).groups[0].visible, 'the blanket shows');
    else if (name === 'party') assert.ok(hinges.get(name).groups[0].visible, 'the stove and the lights show');
    else if (name === 'cameras') assert.ok(hinges.get(name).groups[0].visible, 'the mast shows');
    else if (name === 'cameras-off')
      continue; // tests/cameras.test.mjs takes them off
    else if (name === 'tow-eyes') assert.ok(hinges.get(name).groups[0].visible, 'the eyes show');
    else if (name === 'washers') assert.ok(open.max.z - shut.max.z > 60, 'the nozzles slide out');
    else if (name === 'beads') assert.ok(hinges.get(name).groups[0].visible, 'the beads show');
    else if (name === 'heaters') assert.ok(hinges.get(name).groups[0].visible, 'the wires show');
    else if (name === 'driver-seat') assert.ok(shut.min.z - open.min.z > 200, 'the seat tips back');
    else if (name.startsWith('bar')) assert.ok(open.min.z - shut.min.z > 300, `${name} slides forward`);
    else if (name === 'panels') assert.ok(shut.min.y - open.min.y > 200, 'the panels drop');
    else if (name.startsWith('mats')) assert.ok(open.max.y - shut.max.y > 50, `${name} lifts out`);
    else if (seats.includes(name)) assert.ok(shut.max.y - open.max.y > 60, `${name} folds down`);
    else if (name.startsWith('shade')) assert.ok(shut.min.z - open.min.z > 400, `${name} pulls back`);
    else if (name === 'sunroof') assert.ok(open.max.y - shut.max.y > 25, 'the back of the sunroof tilts up');
    else if (name.startsWith('show')) assert.ok(open.min.x < -1100, 'the board stands beside the truck');
    else if (name === 'snow-strip') assert.ok(open.max.x - shut.max.x > 200, 'the strip goes onto the door');
    else if (name === 'snowboards') assert.ok(shut.min.y - open.min.y > 300, 'the boards come down onto the bars');
    else if (name === 'roof-box') assert.ok(shut.min.y - open.min.y > 300, 'the box comes down onto the bars');
    else assert.ok(open.max.y - shut.max.y > 100, `${name} lifts`);
    swing(name, 0);
    assert.ok(boxOf(name).min.distanceTo(shut.min) < 0.01, `${name} closes`);
  }
});

test('the magnetic emblem is on the truck with the winch, and the stock emblem does not come off', () => {
  const winch = build.changes.find((c) => c.id === 'winch');
  assert.ok(winch.parts.includes('emblem-magnetic') && winch.replaces.includes('grille-emblem'));
  assert.deepEqual(partOf('emblem-magnetic').opens, ['emblem']);
  assert.ok(!partOf('grille-emblem').opens);
  assert.ok(middle('grille-emblem').distanceTo(middle('emblem-magnetic')) < 30, 'both sit in the middle of the grille');
});

test('a hand fits through the grille behind the magnetic emblem, all the way to the winch', () => {
  const ray = new THREE.Raycaster();
  const inFront = (x, y) => {
    ray.set(new THREE.Vector3(x, y, 2900), new THREE.Vector3(0, 0, -1));
    return ray
      .intersectObjects(
        ['grille', 'body-shell', 'hood', 'emblem-magnetic'].map((id) => parts.get(id)),
        true,
      )
      .filter((h) => h.point.z > 2300)
      .map((h) => h.object.userData.part);
  };
  assert.ok(inFront(0, 498).includes('emblem-magnetic'), 'the emblem covers it');
  swing('emblem', 1);
  for (let a = 0; a < 2 * Math.PI; a += Math.PI / 12)
    // the grille leans back there, so a round opening looks a little flatter from straight ahead
    for (const r of [0, 30, 58])
      assert.deepEqual(inFront(Math.cos(a) * r, 498 + Math.sin(a) * r * 0.8), [], `open at ${r} mm, ${a.toFixed(1)}`);
  swing('emblem', 0);
  assert.ok(inFront(110, 498).includes('grille'), 'the grille goes on around it');
  assert.ok(zonesBehind(['emblem']).has('winch'), 'the winch shows through it');
});

test('the roof box goes on over bars that slide apart, and is out of sight until then', () => {
  const gear = build.changes.find((c) => c.id === 'roof-box');
  assert.equal(gear.kind, 'gear');
  assert.deepEqual(partOf('roof-box').opens, ['roof-box', 'bar-front', 'bar-rear']);
  assert.ok(
    hinges.get('roof-box').groups.every((g) => !g.visible),
    'hidden at first',
  );
  const ids = ['roof-box', 'bar-front', 'bar-rear'];
  for (const id of ids) swing(id, 1);
  assert.ok(
    hinges.get('roof-box').groups.every((g) => g.visible),
    'shown once it is on',
  );
  const size = box(parts.get('roof-box').getObjectByName('box')).getSize(new THREE.Vector3());
  for (const [got, want] of [
    [size.z, 2337],
    [size.x, 914],
    [size.y, 406],
  ])
    assert.ok(Math.abs(got - want) < 12, `${got.toFixed(0)} is not ${want}`);
  const middleOf = (id) => boxOf(id).getCenter(new THREE.Vector3()).z;
  const apart = middleOf('bar-front') - middleOf('bar-rear');
  assert.ok(apart > 610 && apart < 1067, `24 to 42 inches between the bars, not ${apart.toFixed(0)} mm`);
  const low = box(parts.get('roof-box').getObjectByName('box')).min.y,
    bars = boxOf('bar-front').max.y;
  assert.ok(low >= bars - 2 && low - bars < 25, `it rests on the bars: ${low.toFixed(0)} over ${bars.toFixed(0)}`);
  swing('liftgate', 1);
  assert.ok(!boxOf('liftgate').intersectsBox(box(parts.get('roof-box'))), 'the liftgate opens under it');
  swing('liftgate', 0);
  for (const id of ids) swing(id, 0);
});

test('an open panel leaves a hole behind it, not another skin', () => {
  const ray = new THREE.Raycaster();
  const skins = (from, way, id) => {
    ray.set(new THREE.Vector3(...from), new THREE.Vector3(...way));
    return ray.intersectObject(parts.get(id), true).filter((x) => x.distance < 170).length;
  };
  for (const side of [1, -1])
    for (const z of [800, -300]) {
      assert.equal(skins([side * 1040, 400, z], [-side, 0, 0], 'body-shell'), 0, `door hole at ${side}, ${z}`);
      assert.ok(skins([side * 1040, 400, z], [-side, 0, 0], 'doors') > 0, 'the door fills it');
    }
  assert.equal(skins([100, 860, 2000], [0, -1, 0], 'body-shell'), 0, 'hood hole');
  assert.ok(skins([100, 860, 2000], [0, -1, 0], 'hood') > 0, 'the hood fills it');
  assert.equal(skins([200, 540, -2060], [0, 0, 1], 'body-shell'), 0, 'liftgate hole');
  assert.ok(skins([200, 540, -2060], [0, 0, 1], 'liftgate') > 0, 'the liftgate fills it');
});

test('the hatch glass rides on the liftgate and also opens alone', () => {
  const low = box(parts.get('liftgate-glass')).min.y;
  swing('liftgate', 1);
  assert.ok(box(parts.get('liftgate-glass')).min.y > low + 100);
  swing('liftgate', 0);
  const gate = box(parts.get('liftgate')).min.clone();
  swing('glass', 1);
  assert.ok(box(parts.get('liftgate')).min.distanceTo(gate) < 0.01, 'the liftgate stays shut');
  swing('glass', 0);
});

test('two gas struts hold up the hood, the hatch and the hatch glass, and each pair grows to its full length', () => {
  const pairs = (id) => lifts.filter((l) => l.id === id);
  // the full lengths are a strut seller's: 540, 317 and 315 mm
  for (const [id, panel, full] of [
    ['hood-struts', 'hood', 540],
    ['hatch-struts', 'liftgate', 317],
    ['glass-struts', 'glass', 315],
  ]) {
    const two = pairs(id);
    assert.equal(two.length, 2, id);
    const shut = two.map((l) => l.length());
    swing(panel, 1);
    for (const [i, l] of two.entries()) {
      assert.ok(Math.abs(l.length() - full) < 3, `${id} open: ${l.length().toFixed(0)} mm, not ${full}`);
      assert.ok(shut[i] < full - 45, `${id} is shorter shut: ${shut[i].toFixed(0)} mm`);
    }
    const ends = box(parts.get(id));
    assert.ok(ends.min.x < -300 && ends.max.x > 300, 'one on each side');
    swing(panel, 0);
  }
});

test('the rear struts lie in the roof, the hatch pair outside the glass pair', () => {
  const [hatch, glass] = ['hatch-struts', 'glass-struts'].map((id) => box(parts.get(id)));
  assert.ok(hatch.max.x > glass.max.x + 30);
  const up = new THREE.Raycaster();
  for (const b of [hatch, glass]) {
    assert.ok(b.max.z - b.min.z > 3 * (b.max.y - b.min.y), 'they run front to back');
    up.set(new THREE.Vector3(b.max.x - 15, b.max.y - 20, b.max.z - 40), new THREE.Vector3(0, 1, 0));
    assert.ok(up.intersectObject(parts.get('body-shell'), true).length > 0, 'the roof is over them');
  }
});

test('nothing on a rear strut reaches past its two ends', () => {
  for (const amount of [0, 1]) {
    swing('liftgate', amount);
    for (const id of ['hatch-struts', 'glass-struts']) {
      const b = box(parts.get(id)),
        long = b.max.z - b.min.z;
      assert.ok(long < 370, `${id} at ${amount}: ${long.toFixed(0)} mm from end to end`);
    }
  }
  swing('liftgate', 0);
});

test('the glass never folds back past the open hatch', () => {
  swing('liftgate', 1);
  const alone = box(parts.get('liftgate-glass'));
  swing('glass', 1);
  const both = box(parts.get('liftgate-glass'));
  assert.ok(both.max.y - alone.max.y < 130, `${(both.max.y - alone.max.y).toFixed(0)} mm higher`);
  for (const l of lifts.filter((x) => x.id === 'glass-struts'))
    assert.ok(l.length() < 325, 'the strut is not pulled apart');
  swing('glass', 0);
  swing('liftgate', 0);
});

test('the cargo floor covers the spare tire well, and lifts at the back to uncover it', () => {
  const down = new THREE.Raycaster(new THREE.Vector3(150, 700, -1540), new THREE.Vector3(0, -1, 0));
  const first = () =>
    down.intersectObjects(
      ['cargo-floor', 'body-shell', 'spare-tire', 'spare-well'].map((id) => parts.get(id)),
      true,
    )[0].object.userData.part;
  assert.equal(first(), 'cargo-floor');
  swing('cargo-floor', 1);
  assert.equal(first(), 'spare-tire');
  assert.ok(boxOf('cargo-floor').max.y < 1150, 'it stays under the roof');
  swing('cargo-floor', 0);
  assert.deepEqual(partOf('cargo-floor').opens, ['liftgate', 'mats-cargo', 'cargo-floor']);
});

test('five ride heights, as VW prints them', () => {
  assert.deepEqual(
    m.levels.map((l) => l.mm),
    [160, 190, 215, 240, 300],
  );
  assert.deepEqual(
    m.levels.filter((l) => l.usual).map((l) => l.mm),
    [215],
  );
  for (const l of m.levels) assert.ok(l.name && l.speed && m.sources[l.source], l.id);
  const all = { ...m, facts: [...m.facts, ...levelFacts(m.levels)] };
  assert.equal(find(all, 'off-road level').facts[0].value, '240 mm (9.4 in)');
  assert.ok(find(all, 'ride height').facts.length >= 5);
});

test('taller tires raise the whole truck by the extra radius', () => {
  const radius = (id) => {
    const b = box(parts.get(id));
    return (b.max.y - b.min.y) / 2;
  };
  const extra = radius('tires-at') - radius('tires');
  assert.ok(Math.abs(tireLift(m.parts, new Set(['tires-at'])) - extra) < 1.5, `${extra} mm in the drawing`);
  assert.equal(tireLift(m.parts, new Set()), 0);
});

test('when the truck rises, the wheels stay down and each arm still meets both of its ends', () => {
  const drop = 85;
  const moved = (id, x, y) => {
    const [kx, ky, c] = rideRow(RIDE[id], drop);
    return kx * x + ky * y + c;
  };
  const near = (a, b, what) => assert.ok(Math.abs(a - b) < 0.01, `${what}: ${a}`);
  near(moved('tires', 822, 0), -drop, 'tires');
  for (const [arm, inner, outer] of [
    ['lower-arms', 372, 748],
    ['upper-arms', 455, 650],
    ['rear-lower-arms', 372, 752],
    ['rear-upper-arms', 440, 712],
  ]) {
    near(moved(arm, inner, 0), 0, `${arm} at the frame`);
    near(moved(arm, outer, 0), -drop, `${arm} at the wheel`);
  }
  near(moved('struts', 528, 520), 0, 'the top of the strut');
  assert.ok(moved('struts', 612, -166) < -40, 'the bottom goes down with the arm');
  for (const id of Object.keys(RIDE)) assert.ok(parts.get(id).userData.wings, id);
});

test('the winch is the size its maker prints, and sits between the bumper and the radiator', () => {
  const body = box(parts.get('winch').userData.body),
    size = body.getSize(new THREE.Vector3());
  for (const [axis, mm] of [
    ['x', 590],
    ['z', 169.5],
    ['y', 253],
  ])
    assert.ok(Math.abs(size[axis] - mm) < 4, `${axis}: ${size[axis].toFixed(0)}, not ${mm}`);
  assert.ok(body.min.z > box(parts.get('radiator')).max.z, 'in front of the radiator');
  assert.ok(body.max.z < 2740, 'behind the bumper');
  assert.deepEqual(build.changes.find((c) => c.id === 'winch').parts, [
    'winch',
    'winch-mount',
    'winch-bolts',
    'winch-fairlead',
    'winch-hook',
    'winch-fairlead-bolts',
    'emblem-magnetic',
  ]);
  assert.equal(hiddenCorner(partOf('winch'), 'bay', []), true);
  assert.equal(hiddenCorner(partOf('winch'), 'outside', []), false);
});

// the owner says it is on the outside of the bumper, mounted onto the lower grille
test('the silver fairlead is on the outside of the lower grille, and the rope runs through it', () => {
  const lead = box(parts.get('winch-fairlead')),
    { x, y } = lead.getCenter(new THREE.Vector3());
  assert.ok(Math.abs(x) < 1 && lead.min.y > 165 && lead.max.y < 262, `in the opening: ${lead.min.y} to ${lead.max.y}`);
  const first = (at) =>
    new THREE.Raycaster(new THREE.Vector3(at, y, 3400), new THREE.Vector3(0, 0, -1)).intersectObjects(
      ['winch-fairlead', 'grille', 'body-shell'].map((id) => parts.get(id)),
      true,
    )[0].object.userData.part;
  for (const at of [-145, -100, 100, 145]) assert.equal(first(at), 'winch-fairlead', `at ${at}`);
  const hook = box(parts.get('winch-hook'));
  assert.ok(hook.min.z > lead.max.z && hook.min.z < lead.max.z + 30, 'the hook hangs just in front of it');
  assert.equal(hiddenCorner(partOf('winch-fairlead'), 'outside', []), false);
  for (const q of ['fairlead', 'hawse']) assert.equal(find(m, q).parts[0].id, 'winch-fairlead', q);
});

// from three photos the owner sent of the same winch and hook
test('the winch hook has a fork and pin for the rope, a latch that closes its mouth, and a red pull strap', () => {
  const at = {};
  parts.get('winch-hook').traverse((o) => {
    if (o.userData.piece) at[o.userData.piece] = box(o);
  });
  const { body, pin, latch, strap } = at;
  assert.ok(pin.max.y - pin.min.y > 80, 'the pin goes across the fork');
  assert.ok(body.max.x - body.min.x > 1.4 * (body.max.y - body.min.y), 'it lies across the fairlead');
  assert.ok(latch.min.x > body.min.x + 30 && latch.max.x < body.max.x - 40, 'from the neck to the tip');
  assert.ok(strap.min.y < body.min.y - 120, 'the strap hangs below it');
  assert.ok(strap.max.y > body.min.y + 15 && strap.max.z > body.max.z && strap.min.z < body.min.z, 'wrapped around it');
  assert.equal(hiddenCorner(partOf('winch-hook'), 'outside', []), false);
  for (const q of ['winch hook', 'red strap']) assert.equal(find(m, q).parts[0].id, 'winch-hook', q);
});

test('from the front, the body of the winch stays behind the bumper and the grille', () => {
  const body = parts.get('winch').userData.body,
    skin = ['body-shell', 'grille', 'winch-fairlead', 'winch-hook', 'grille-emblem'].map((id) => parts.get(id));
  for (let x = -300; x <= 300; x += 25)
    for (let y = 200; y <= 470; y += 15) {
      const ray = new THREE.Raycaster(new THREE.Vector3(x, y, 3400), new THREE.Vector3(0, 0, -1));
      const winch = ray.intersectObject(body, true)[0],
        front = ray.intersectObjects(skin, true)[0];
      if (winch && front) assert.ok(winch.point.z < front.point.z, `${x}, ${y}`);
    }
});

// the owner has them in the back doors, and sent photos of the mesh and the bar along its top
test('a sun shade never comes through the outside of its door on the way up or down', () => {
  const skin = ['doors', 'glass', 'body-shell', 'sun-shades'].map((id) => parts.get(id));
  for (const [side, s] of [
    ['left', 1],
    ['right', -1],
  ]) {
    for (const open of [0.05, 0.2, 0.4, 0.6, 0.8, 1]) {
      swing(`sunshade-${side}`, open);
      for (let y = 450; y < 1250; y += 25)
        for (let z = -560; z < 200; z += 40) {
          const ray = new THREE.Raycaster(new THREE.Vector3(s * 1400, y, z), new THREE.Vector3(-s, 0, 0));
          const first = ray.intersectObjects(skin, true)[0];
          assert.notEqual(first?.object.userData.part, 'sun-shades', `${side} at ${open}: ${y}, ${z}`);
        }
    }
    swing(`sunshade-${side}`, 0);
  }
});

test('the sun shades pull up inside the back windows, go out of sight, and ride on their doors', () => {
  for (const side of ['left', 'right']) {
    const shade = `sunshade-${side}`,
      s = side === 'left' ? 1 : -1;
    swing(shade, 0);
    assert.ok(
      hinges.get(shade).groups.every((g) => !g.visible),
      'down, it is inside the door',
    );
    swing(shade, 1);
    root.updateMatrixWorld(true);
    const up = boxOf(shade),
      ray = (x) =>
        new THREE.Raycaster(new THREE.Vector3(s * 1400, x, -300), new THREE.Vector3(-s, 0, 0)).intersectObjects(
          [parts.get('glass'), parts.get('sun-shades')],
          true,
        );
    assert.ok(up.max.y - up.min.y > 250 && up.max.z - up.min.z > 500, 'it covers the window');
    assert.deepEqual(
      ray(1000)
        .slice(0, 2)
        .map((h) => h.object.userData.part),
      ['glass', 'sun-shades'],
      'inside the glass',
    );
    const before = boxOf(shade);
    swing(`door-rear-${side}`, 1);
    assert.ok(Math.abs(boxOf(shade).max.x - before.max.x) + Math.abs(boxOf(shade).min.x - before.min.x) > 300);
    swing(`door-rear-${side}`, 0);
    swing(shade, 0);
  }
  for (const q of ['sun shades', 'window mesh']) assert.equal(find(m, q).parts[0].id, 'sun-shades', q);
});

test('the fairlead is taller in the middle than at its ends', () => {
  const tall = (x) => {
    const hits = [];
    for (let y = 150; y < 280; y += 2)
      if (
        new THREE.Raycaster(new THREE.Vector3(x, y, 3400), new THREE.Vector3(0, 0, -1)).intersectObject(
          parts.get('winch-fairlead'),
          true,
        ).length
      )
        hits.push(y);
    return hits.at(-1) - hits[0];
  };
  for (const s of [1, -1]) assert.ok(tall(s * 60) > tall(s * 146) + 20);
});

test('the throttle is at the back of the manifold, and the vacuum units are at the front', () => {
  const intake = box(parts.get('intake-manifold'));
  assert.ok(middle('throttle').z < intake.min.z + 10);
  for (const id of ['vacuum-pods', 'flap-levers', 'vacuum-solenoids', 'check-valve'])
    assert.ok(middle(id).z > intake.max.z - 25, id);
  assert.ok(box(parts.get('vacuum-pods')).max.z < box(parts.get('fans')).min.z, 'the pods clear the fans');
});

test('the parts diagram numbers every piece once, and each piece has a place to go', () => {
  const d = m.diagrams.find((x) => x.id === 'intake-manifold');
  assert.ok(d.items.length >= 14);
  assert.equal(d.items.find((i) => i.part === 'vacuum-elbows').count, 4);
  assert.equal(parts.get('vacuum-elbows').userData.pieces, 4);
  assert.equal(new Set(d.items.map((i) => i.part)).size, d.items.length);
  for (const i of d.items) {
    assert.ok(partOf(i.part) && parts.has(i.part), i.part);
    assert.equal(i.away.length, 3, i.part);
  }
});

test("on the owner's truck the diagram shows the owner's parts", () => {
  const change = build.changes.find((c) => c.id === 'intake-manifold');
  const ids = (fitted, replaced) =>
    diagramParts(m.diagrams[0], { fitted: new Set(fitted), replaced: new Set(replaced) }).map((i) => i.part);
  const stock = ids([], []),
    mine = ids(change.parts, change.replaces);
  assert.equal(stock.length, mine.length);
  assert.ok(stock.includes('flap-flanges') && stock.includes('pod-arms') && !stock.includes('flap-flanges-cnc'));
  assert.ok(mine.includes('flap-flanges-cnc') && mine.includes('pod-arms-alu') && !mine.includes('flap-flanges'));
  assert.match(change.finish['intake-manifold'], /^#[0-9a-f]{6}$/);
});

test('callout numbers never cover each other and stay on the screen', () => {
  const at = Array.from({ length: 16 }, (_, i) => ({ x: 200 + (i % 4) * 9, y: 200 + i * 3 }));
  const spots = place(at, { left: 0, top: 0, right: 390, bottom: 400 }, 28);
  for (const [i, a] of spots.entries()) {
    assert.ok(a.x >= 14 && a.x <= 376 && a.y >= 14 && a.y <= 386, `${i} is on the screen`);
    for (const b of spots.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= 27, `${i} is clear`);
  }
});

test('people find these by the words they use', () => {
  for (const [q, id] of [
    ['hood', 'hood'],
    ['rear hatch', 'liftgate'],
    ['hatch glass', 'liftgate-glass'],
    ['hatch struts', 'hatch-struts'],
    ['hood struts', 'hood-struts'],
    ['doors', 'doors'],
    ['winch', 'winch'],
    ['vacuum pod', 'vacuum-pods'],
    ['vacuum elbow', 'vacuum-elbows'],
    ['intake manifold', 'intake-manifold'],
  ])
    assert.equal(find(m, q).parts[0]?.id, id, q);
});

test('every painted panel faces the way its shading does, so the paint is lit from outside', () => {
  const [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3()),
    n = new THREE.Vector3();
  for (const id of ['body-shell', 'hood', 'doors', 'liftgate']) {
    let wrong = 0;
    parts.get(id).traverse((o) => {
      if (!o.isMesh || o.geometry.index || !o.geometry.attributes.normal || !o.material.userData.paint) return;
      const { position, normal } = o.geometry.attributes;
      for (let i = 0; i < position.count; i += 3) {
        [a, b, c].forEach((v, j) => {
          v.fromBufferAttribute(position, i + j);
        });
        const face = b.clone().sub(a).cross(c.clone().sub(a));
        n.fromBufferAttribute(normal, i);
        if (face.length() > 1 && face.normalize().dot(n) < 0) wrong++;
      }
    });
    assert.equal(wrong, 0, id);
  }
});

test('the winch view shows the mount too, and heating wires stay inside the seats', () => {
  assert.equal(hiddenCorner(partOf('winch-mount'), 'winch', ['winch']), false);
  assert.equal(hiddenCorner(partOf('winch-mount'), 'outside', []), false);
  for (const id of ['seat-heaters', 'seat-heaters-rear']) assert.deepEqual(partOf(id).opens, ['heaters'], id);
});
