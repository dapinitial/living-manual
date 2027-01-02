// corners.js: the four corners of the truck: suspension, steering, brakes, wheels and tires. Millimeters, same axes as driveline.js.
// Wheelbase from VW. Tire sizes are worked out from the sidewall. Everything else is an estimate drawn from Eurowise's photos of a front corner
// with air suspension; the rear is drawn to match and has not been checked against photos.
export const AXLE = { rear: -990, front: -990 + 2855 };
const HALF = { front: 822.5, rear: 828.5 }; // half the track

import { caliperTools } from './calipers.js';
import { allTerrain } from './tires.js';

// Corner parts would crowd the driveline jobs, and a wheel hides the brakes behind it.
const SHOWN = {
  home: ['wheel', 'inside', 'engine', 'back', 'lock'],
  truck: ['wheel', 'inside', 'engine', 'back', 'lock'],
  back: ['wheel', 'inside', 'back', 'lock'],
  tank: ['back', 'lock'],
  well: ['back'],
  locker: ['lock'],
  outside: ['wheel', 'back', 'shell', 'cabin', 'winch', 'panels', 'inside', 'catalysts', 'gearbox'],
  'outside-back': ['wheel', 'back', 'shell', 'cabin', 'winch', 'panels', 'inside', 'catalysts', 'gearbox'],
  'outside-hatch': ['wheel', 'back', 'shell', 'cabin', 'winch', 'panels', 'inside', 'catalysts', 'gearbox'],
  winch: ['engine', 'winch'],
  manifold: [],
  cabin: ['cabin', 'cargo-floor', 'cargo-liner'],
  cargo: ['cabin', 'battery'],
  wheel: ['wheel', 'inside'],
  valve: ['wheel', 'inside'],
  front: ['inside'],
  rear: ['inside'],
  brake: ['inside'],
  bay: ['engine'],
  'bay-low': ['engine'],
  'bay-front': ['engine'],
  'bay-top': ['engine'],
  under: ['engine'],
};
// a panel turns on its hinge, and the magnetic emblem slides off: 0 is shut, 1 is open. Gear that comes and goes is out of sight at 0
// Something that moves along a path of its own has moves, and sink is how much higher than stock the truck stands over the ground.
export function swingTo(group, { axis, angle, slide, stretch, rolls, at, comes, goes, moves }, open, sink = 0) {
  if (moves) return moves(group, open, sink);
  if (goes) group.visible = open < 0.98;
  if (comes) group.visible = open > 0.02;
  // a shade rolls up along the line it is pulled out of
  if (rolls) group.scale.set(Math.max(open, 0.001), Math.max(open, 0.001), 1);
  else if (stretch) group.scale.z = 1 + (stretch - 1) * open;
  else if (slide) group.position.set(...at.map((v, i) => v + slide[i] * open));
  else group.rotation[axis] = angle * open;
}
// how far open a panel really is: one that rides on another stops at its limit, counting how far the other has turned
export function openNow(id, hinges) {
  const { open = 0, angle, on, limit } = hinges.get(id);
  if (!on) return open;
  const other = hinges.get(on);
  return Math.min(open, (limit - other.angle * (other.open || 0)) / angle);
}
// The cross bars hold one thing at a time, and nothing once they slide back together. The boards come down off the roof to lean on
// the passenger's rear door, so that door stays on, and shut, behind them.
const ON_BARS = ['roof-box', 'snowboards'];
export const BOARDS_OUT = ['snow-strip', 'holder-arms', 'show-bataleon', 'show-orca'];
// what has to shut or come off first; open is what is open now
export function clashes(ids, on, open = []) {
  const shut = [...clashesOf(ids, on, open)],
    has = (...names) => names.some((id) => ids.includes(id)),
    RIG = ['cameras', 'cameras-off'];
  // the camera mast stands right behind the hatch
  if (on && has('liftgate', 'glass')) shut.push(...RIG);
  if (on && has(...RIG)) shut.push('liftgate', 'glass', ...clashesOf(['liftgate'], false, open));
  if (!on && has('cameras')) shut.push('cameras-off');
  return [...new Set(shut)].filter((id) => !ids.includes(id));
}
function clashesOf(ids, on, open) {
  const has = (...names) => names.some((id) => ids.includes(id)),
    other = ON_BARS.filter((id) => !ids.includes(id));
  // the cargo floor comes down before the liner goes back over it or the hatch shuts on it, and the liner goes back with it
  if (!on && open.includes('cargo-floor') && !has('cargo-floor')) {
    if (has('liftgate')) return ['cargo-floor', 'mats-cargo'];
    if (has('mats-cargo')) return ['cargo-floor'];
  }
  if (!on) return has('bar-front') ? [...other, ...BOARDS_OUT] : has('snowboards') ? BOARDS_OUT : [];
  if (has('heaters')) return ['beads']; // the wires would be under the beads
  if (has('beads')) return ['heaters'];
  if (has(...BOARDS_OUT)) return ['roof-box', 'door-rear-right', 'doors-off'];
  if (has('roof-box')) return [...other, ...BOARDS_OUT];
  if (has('snowboards')) return other;
  return has('door-rear-right', 'doors-off') ? BOARDS_OUT : [];
}
// What has to shut before the truck drives off: whatever someone opened. The gear it travels with stays on, and so do the bars
// under it; what is off the truck or comes and goes (the boards, the roof box) does not stop it either.
export const toShut = (swings, gear) =>
  [...swings]
    .filter(([id, s]) => s.to && !s.comes && !s.goes && !gear.includes(id) && !id.startsWith('bar-'))
    .map(([id]) => id);
// what has to be on first
export const needs = (ids, on) => [
  ...(on && ids.some((id) => BOARDS_OUT.includes(id)) ? ['snowboards', 'bar-front', 'bar-rear'] : []),
  ...(on && ids.includes('cameras-off') ? ['cameras'] : []),
];
// what an open panel lets you see
const BEHIND = {
  hood: ['engine'],
  liftgate: ['cabin'],
  glass: ['cabin'],
  door: ['cabin'],
  doors: ['cabin'],
  cargo: ['cabin'],
  emblem: ['winch', 'engine'],
  seat: ['cabin'],
  armrest: ['cabin'],
  driver: ['cabin', 'battery'],
  heaters: [],
  beads: [],
  covers: ['engine'],
  ski: ['cabin'],
  shade: ['cabin'],
  sunshade: [],
  mats: [],
  panels: ['engine'],
  party: ['cabin'],
  blanket: ['cabin'],
  glove: ['cabin'],
  tow: [],
  washers: [],
  cameras: [],
  bar: [],
  roof: [],
  snowboards: [],
  snow: [],
  holder: [],
  show: [],
};
export const zonesBehind = (open) => new Set(open.flatMap((name) => BEHIND[name.split('-')[0]]));

// How each part follows when the body goes up or down on its air suspension. The body is the part that stays put here, and the
// wheel moves away from it. An arm turns around its inner end, and a strut gets longer or shorter.
const WHEEL = { wheel: true };
const arm = (inner, outer) => ({ inner, outer });
const strut = (top, foot, share) => ({ top, foot, share });
export const RIDE = {
  ...Object.fromEntries(
    `tires tires-at wheels center-caps valve-stems valve-caps wheel-bolts rotors rotor-screws calipers caliper-bolts pads pads-ebc
      pad-pins pad-pin-bolts pad-springs wear-sensors brake-brackets knuckles rear-knuckles`
      .split(/\s+/)
      .map((id) => [id, WHEEL]),
  ),
  'brake-hoses': arm(575, 785),
  'brake-hoses-steel': arm(575, 785),
  'lower-arms': arm(372, 748),
  'lower-arms-ew': arm(372, 748),
  'upper-arms': arm(455, 650),
  'upper-arms-ew': arm(455, 650),
  'rear-lower-arms': arm(372, 752),
  'rear-upper-arms': arm(440, 712),
  'rear-links': arm(372, 730),
  'axle-shafts': arm(170, 745),
  'rear-axle-shafts': arm(170, 745),
  'tie-rods': arm(345, 728),
  'upper-ball-nuts': arm(455, 650),
  'lower-ball-nuts': arm(372, 748),
  'tie-rod-nuts': arm(345, 728),
  struts: strut(520, -166, 0.64),
  'strut-bolts-lower': strut(520, -166, 0.64),
  'rear-struts': strut(440, -92, 1),
  'rear-sway-links': strut(110, -92, 1),
  'sway-links': strut(-118, 72, 0.4),
  'sway-link-bolts': strut(-118, 72, 0.4),
};
// how far a point at x and y moves up, as kx * x + ky * y + c, when the body is this much higher than usual
export function rideRow({ wheel, inner, outer, top, foot, share }, higher) {
  if (wheel) return [0, 0, -higher];
  if (inner != null) return [-higher / (outer - inner), 0, (higher * inner) / (outer - inner)];
  const k = (higher * share) / (top - foot);
  return [0, k, -k * top];
}
// Move a part, placed by matrix, to where it is when the body is this much higher than usual. row is a matrix to work with.
export function rideOn(matrix, row, ride, higher) {
  // a wheel goes straight down however far it has turned, so this comes after its turning and not before it
  if (ride.wheel) return matrix.premultiply(row.makeTranslation(0, -higher, 0));
  const [kx, ky, c] = rideRow(ride, higher);
  return matrix.multiply(row.set(1, 0, 0, 0, kx, 1 + ky, 0, c, 0, 0, 1, 0, 0, 0, 0, 1));
}

// With the hood open, the front drops to its lowest level, low, so the engine is easier to reach. Jack mode holds it where it is.
export function kneelOf({ hood, higher, low, jack = false, was = 0 }) {
  if (jack) return was;
  return hood ? Math.min(0, low - higher) : 0;
}
// how the body stands when the front is lower than the rear by kneel: it tips over the rear axle
export function stance(higher, kneel) {
  const pitch = Math.asin(-kneel / (AXLE.front - AXLE.rear));
  return { y: higher + AXLE.rear * Math.sin(pitch), pitch, front: higher + kneel, rear: higher };
}

// Out of sight until asked for: a buried part shows indoors too, and a tucked one, like a wire under the carpet, never does.
export const tuckedAway = (part, ids, indoors) =>
  !ids.includes(part.id) && !!(part.tucked || (part.buried && !indoors));
export const hiddenCorner = (part, view, ids, covers = new Set(), pointed = ids) => {
  if (!part.zone || pointed.includes(part.id)) return false;
  const shown = SHOWN[view] || []; // zones, or a single part by its id
  return covers.has(part.id) || (![part.zone, part.id].some((x) => shown.includes(x)) && !ids.includes(part.id));
};

// how far a part slides out when you ask about it: 1 is all the way, as when the truck is taken apart
export const liftOf = (part) => Number(part.lift || 0);

// what has to come off before you can see the parts you asked about
export const coversOf = (parts, ids) => new Set(parts.filter((p) => ids.includes(p.id)).flatMap((p) => p.behind || []));

// The VW badge, facing +z: a V over a W. Each letter is a line of even width, and r is where the letters end.
export function badge(THREE, r, thick) {
  const half = 0.085;
  const letter = (points) => {
    // walk out along one side of the line and back along the other, with a sharp corner at each bend
    const side = (s) =>
      points.map(([x, y], i) => {
        const normal = ([a, b], [c, d]) => {
          const n = Math.hypot(c - a, d - b);
          return [(b - d) / n, (c - a) / n];
        };
        const one = normal(points[i && i - 1], points[i || 1]),
          two = i && i < points.length - 1 ? normal(points[i], points[i + 1]) : one;
        const reach = (s * half) / (1 + one[0] * two[0] + one[1] * two[1]);
        return new THREE.Vector2((x + (one[0] + two[0]) * reach) * r, (y + (one[1] + two[1]) * reach) * r);
      });
    return new THREE.Shape([...side(1), ...side(-1).reverse()]);
  };
  const v = [
      [-0.4, 0.87],
      [0, 0.2],
      [0.4, 0.87],
    ],
    w = [
      [-0.85, 0.42],
      [-0.41, -0.62],
      [0, 0.0],
      [0.41, -0.62],
      [0.85, 0.42],
    ];
  return new THREE.ExtrudeGeometry([letter(v), letter(w)], { depth: thick, bevelEnabled: false });
}

export function buildCorners(THREE, k, letters) {
  const { part, add, S, extrude, hole, flat, spin, pipe, hex, disc, mat, m } = k,
    PI = Math.PI;
  const tread = mat(0x1f2021, 0, 0.92),
    block = mat(0x34373a, 0, 0.9),
    cut = mat(0x0b0c0c, 0, 1),
    raised = mat(0x595d60, 0, 0.8),
    alloy = mat(0xb4b8ba, 0.75, 0.35),
    iron = mat(0x9b9d9e, 0.7, 0.4),
    caliper = mat(0x6d7174, 0.5, 0.5),
    yellow = mat(0xe3b912, 0, 0.7),
    lining = mat(0x3b3a38, 0, 0.9),
    satin = mat(0x17181a, 0.3, 0.5),
    billet = mat(0xc9cdd0, 0.85, 0.3),
    braid = mat(0xb9bdc0, 0.8, 0.45);

  // Many small pieces become one mesh, so four tires cost four draws instead of hundreds.
  const merge = (list) => {
    const flatList = list.map((g) => (g.index ? g.toNonIndexed() : g));
    const out = new THREE.BufferGeometry();
    for (const [name, size] of [
      ['position', 3],
      ['normal', 3],
      ['uv', 2],
    ]) {
      const all = new Float32Array(flatList.reduce((n, g) => n + g.attributes[name].array.length, 0));
      let i = 0;
      for (const g of flatList) {
        all.set(g.attributes[name].array, i);
        i += g.attributes[name].array.length;
      }
      out.setAttribute(name, new THREE.BufferAttribute(all, size));
    }
    return out;
  };
  // One part covers both sides (and both axles, if given). Each side is drawn for the driver's side and mirrored for the other.
  const corner = (id, spread, axles, draw, drop = 0) => {
    const g = part(id, 0, drop, 0);
    g.userData.wings = [];
    for (const axle of axles)
      for (const side of [1, -1]) {
        const w = new THREE.Group();
        w.userData = { id };
        w.position.z = AXLE[axle];
        w.scale.x = side;
        g.add(w);
        g.userData.wings.push({ g: w, x: side * spread, z: w.position.z, side: axle }); // a job can take one axle apart
        draw(w, axle);
      }
    return g;
  };
  const all = ['front', 'rear'],
    front = ['front'],
    rear = ['rear'];
  const across = (geo) => geo.rotateY(PI / 2); // turns a shape built around z so that it faces out along x
  const ring = (points, seg = 72) => across(spin(points, seg)); // [radius, x]
  const rod = (r, len, seg = 24) => new THREE.CylinderGeometry(r, r, len, seg);
  const arc = (r0, r1, a0, a1, thick) => {
    const s = S();
    s.absarc(0, 0, r1, a0, a1);
    s.absarc(0, 0, r0, a1, a0, true);
    s.closePath();
    return across(extrude(s, thick, Math.min(2, thick / 4), Math.min(24, Math.ceil((a1 - a0) * 13)))); // a short arc needs few facets
  };

  // wheels and tires
  const tire = (radius, width, blocks, deep) => {
    const w = width / 2,
      r = radius - deep,
      wall = [
        [229, w - 24],
        [244, w - 6],
        [(229 + r) / 2, w],
        [r - 34, w - 5],
        [r - 8, w - 20],
        [r, w - 40],
      ],
      list = [ring([...wall.map(([q, x]) => [q, -x]), ...wall.reverse()], 96)];
    for (let i = 0; i < blocks; i++)
      for (const [row, x] of [-1.5, -0.5, 0.5, 1.5].entries()) {
        const outer = row === 0 || row === 3,
          b = new THREE.BoxGeometry(width * (outer ? 0.17 : 0.15), deep + 8, ((2 * PI * radius) / blocks) * 0.74);
        b.rotateY(outer ? 0 : 0.35 * Math.sign(x));
        b.translate(x * width * 0.205, radius - (deep + 8) / 2, 0);
        b.rotateX(((i + (row % 2) / 2) / blocks) * PI * 2);
        list.push(b);
      }
    return merge(list);
  };
  const stockTire = tire(368.85, 255, 64, 6);
  corner('tires', 820, all, (w, a) => add(w, stockTire, tread, HALF[a]));
  const at = allTerrain(THREE, ring, letters, 400.85, 265);
  corner('tires-at', 820, all, (w, a) => {
    for (const [name, material, mark] of [
      ['casing', tread],
      ['blocks', block, 'treadBlocks'],
      ['cuts', cut],
      ['words', raised, 'sidewall'],
    ]) {
      const o = add(w, at[name], material, HALF[a]);
      // the passenger's side is drawn as a mirror image; this turns the tire back, so its words read the right way
      o.scale.z = w.scale.x;
      if (mark) o.userData[mark] = true;
    }
  });
  // VW's five-spoke wheel, drawn from a photo: one wide face with five rounded openings cut through it
  const wheelFace = S();
  wheelFace.absarc(0, 0, 217, 0, PI * 2);
  const SPOKE = 38, // half the width of a spoke
    EDGE = 203; // how far out the openings reach
  for (let i = 0; i < 5; i++) {
    const mid = PI / 2 + ((i + 0.5) * PI * 2) / 5,
      at = (along, out) => [along * Math.cos(mid) - out * Math.sin(mid), along * Math.sin(mid) + out * Math.cos(mid)];
    const tip = SPOKE / Math.sin(PI / 5), // where the sides of two spokes would meet
      side = (d, s) => at(tip + d * Math.cos(PI / 5), s * d * Math.sin(PI / 5)),
      far = Math.sqrt(EDGE ** 2 - SPOKE ** 2) - SPOKE / Math.tan(PI / 5), // along a side, out to the edge
      reach = PI / 5 - Math.asin(SPOKE / EDGE),
      bend = 0.11;
    const opening = new THREE.Path();
    opening.moveTo(...side(56, -1));
    opening.lineTo(...side(far - 34, -1));
    opening.quadraticCurveTo(...side(far, -1), ...at(EDGE * Math.cos(reach - bend), -EDGE * Math.sin(reach - bend)));
    for (const n of [-2, -1, 0, 1, 2, 3]) {
      const a = ((reach - bend) * n) / 3;
      opening.lineTo(...at(EDGE * Math.cos(a), EDGE * Math.sin(a)));
    }
    opening.quadraticCurveTo(...side(far, 1), ...side(far - 34, 1));
    opening.lineTo(...side(56, 1));
    opening.quadraticCurveTo(...at(tip, 0), ...side(56, -1));
    wheelFace.holes.push(opening);
  }
  const rim = merge([
    ring([
      [228, -106],
      [236, -106],
      [236, -98],
      [214, -84],
      [206, -20],
      [206, 60],
      [214, 88],
      [236, 98],
      [236, 106],
      [226, 106],
      [204, 90],
      [198, 60],
      [198, -20],
      [208, -88],
      [228, -106],
    ]),
    across(extrude(wheelFace, 26, 6, 10)).translate(71, 0, 0),
    ring([
      [36, 52],
      [56, 52],
      [56, 83],
      [51, 88],
      [36, 88],
      [36, 52],
    ]),
  ]);
  corner('wheels', 820, all, (w, a) => add(w, rim, alloy, HALF[a]));
  // the cap snaps into the middle of the wheel: a domed face, a bright ring, and clips behind it
  const capFace = ring(
    [
      [0, 84],
      [31, 84],
      [34, 87],
      [33, 91],
      [24, 94],
      [0, 95.5],
    ],
    56,
  );
  const capRing = ring(
    [
      [27, 91.5],
      [30, 91.5],
      [30, 94.5],
      [27, 95],
      [27, 91.5],
    ],
    56,
  );
  const clips = merge(
    Array.from({ length: 6 }, (_, i) => new THREE.BoxGeometry(24, 4, 10).translate(74, 29, 0).rotateX((i * PI) / 3)),
  );
  const capBadge = across(badge(THREE, 27.5, 3.2));
  corner('center-caps', 1180, all, (w, a) => {
    add(w, capFace, satin, HALF[a]);
    add(w, capRing, billet, HALF[a]);
    add(w, capBadge, billet, HALF[a] + 93).userData.badge = true;
    add(w, clips, m.plastic, HALF[a]);
  });
  // a valve stem comes through the rim between two spokes, leaning toward the hub, with a knurled cap screwed on the end
  const valve = (id, spread, draw) =>
    corner(id, spread, all, (w, a) => {
      const v = new THREE.Group();
      v.userData = { id };
      v.position.set(HALF[a] + 84, Math.cos(PI / 5) * 196, Math.sin(PI / 5) * 196);
      v.rotation.set(PI / 5, 0, -PI / 2 + 0.35, 'XYZ');
      w.add(v);
      draw(v);
    });
  valve('valve-stems', 900, (v) => {
    add(v, rod(8, 10), m.rubber, 0, -2, 0);
    add(v, rod(4.2, 30), billet, 0, 14, 0);
  });
  valve('valve-caps', 980, (v) => {
    add(v, rod(5.6, 15), satin, 0, 29, 0);
    // the badge sits on the flat end of the cap
    add(v, new THREE.TorusGeometry(5, 0.4, 4, 20).rotateX(PI / 2), billet, 0, 36.6, 0);
    add(v, badge(THREE, 4.8, 0.5).rotateX(-PI / 2), billet, 0, 36.4, 0).userData.badge = true;
    const ribs = Array.from({ length: 12 }, (_, i) =>
      new THREE.BoxGeometry(1.4, 12, 1.4).translate(5.7, 28, 0).rotateY((i * PI) / 6),
    );
    add(v, merge(ribs), satin);
  });
  const five = (r, geo) =>
    merge(
      Array.from({ length: 5 }, (_, i) => {
        const a = (i * PI * 2) / 5; // in line with the spokes
        return geo.clone().translate(0, Math.cos(a) * r, Math.sin(a) * r);
      }),
    );
  const lug = merge([
    across(extrude(hex(19), 16, 1.5)).translate(92, 0, 0),
    rod(7, 50)
      .rotateZ(PI / 2)
      .translate(60, 0, 0),
  ]);
  corner('wheel-bolts', 1040, all, (w, a) => add(w, five(65, lug), m.zinc, HALF[a]));

  // brakes: the rotor bolts up against the hub, 50 mm outside the middle of the wheel
  const face = (a) => HALF[a] + 50;
  // Front code 1LF: 350 x 34 mm and six pistons. Rear code 1KF: 330 x 28 mm and four pistons. VW's workshop manual, in a copy.
  const BRAKE = {
    front: { r: 175, thick: 34, pistons: [-0.36, 0, 0.36] },
    rear: { r: 165, thick: 28, pistons: [-0.26, 0.26] },
  };
  const rotorOf = ({ r, thick }) => {
    const plate = (x) =>
      ring(
        [
          [96, x - 5],
          [r, x - 5],
          [r, x + 5],
          [96, x + 5],
          [96, x - 5],
        ],
        96,
      );
    const out = thick / 2 - 5,
      mid = (100 + r) / 2;
    return merge([
      plate(-50 - out),
      plate(-50 + out),
      ...Array.from({ length: 40 }, (_, i) =>
        new THREE.BoxGeometry(thick - 20, r - 110, 5).translate(-50, mid, 0).rotateX((i / 40) * PI * 2),
      ),
      ring([
        [96, -36],
        [96, -46],
        [88, -46],
        [88, -4],
        [36, -4],
        [36, 0],
        [92, 0],
        [96, -36],
      ]),
    ]);
  };
  const rotors = { front: rotorOf(BRAKE.front), rear: rotorOf(BRAKE.rear) };
  corner('rotors', 140, all, (w, a) => add(w, rotors[a], iron, face(a)));
  const along = (r, len, seg = 24) => rod(r, len, seg).rotateZ(PI / 2);
  const eye = new THREE.TorusGeometry(8.5, 2.5, 5, 14).rotateY(PI / 2);
  // a flat strap from one point to another
  const limbOf = (w, from, to) => {
    const a = new THREE.Vector3(...from),
      b = new THREE.Vector3(...to),
      o = add(
        w,
        new THREE.BoxGeometry(3, 18, a.distanceTo(b) + 4),
        m.steel,
        ...a.clone().add(b).multiplyScalar(0.5).toArray(),
      );
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), b.clone().sub(a).normalize());
  };
  // the calipers sit ahead of the axle, at all four wheels
  const brembo = caliperTools(k, { across, rod, caliper });
  corner('calipers', 260, all, (w, a) => brembo.body(w, face(a) - 50, BRAKE[a]));
  corner('caliper-bolts', -90, all, (w, a) => brembo.bolts(w, face(a) - 50));
  corner('pad-pins', 330, all, (w, a) => brembo.pin(w, face(a) - 50, BRAKE[a]));
  corner('pad-pin-bolts', -120, front, (w, a) => brembo.pinBolt(w, face(a) - 50, BRAKE[a]));
  corner('pad-springs', 230, all, (w, a) => brembo.spring(w, face(a) - 50, BRAKE[a]));
  corner('wear-sensors', -60, all, (w, a) => brembo.sensor(w, face(a) - 50, BRAKE[a]));
  // a small screw holds the rotor on the hub while the wheel is off, between two of the wheel bolts
  const screw = merge([along(10, 4).translate(1, 0, 0), along(6, 16, 16).translate(-8, 0, 0)]);
  const SCREW = [Math.cos(PI / 5) * 65, Math.sin(PI / 5) * 65];
  corner('rotor-screws', 420, all, (w, a) => {
    add(w, screw, m.zinc, face(a), ...SCREW);
    add(w, across(extrude(hex(8), 0.6, 0.1)), m.black, face(a) + 2.6, ...SCREW); // the recess for the bit
  });
  // a bent strap on the knuckle carries the brake line and the wires
  corner('brake-brackets', -70, front, (w, a) => {
    const x = face(a) - 164;
    limbOf(w, [x + 28, 100, 18], [x + 4, 106, 96]);
    limbOf(w, [x + 4, 106, 96], [x, 112, 188]);
    add(w, new THREE.TorusGeometry(9, 2, 5, 14, PI * 1.5).rotateY(0.5), m.steel, x, 114, 192);
    add(w, along(4, 14, 12), m.zinc, x + 31, 100, 18); // M8 x 14
    add(w, across(extrude(hex(12), 7, 1)), m.zinc, x + 16, 100, 18);
  });
  const pads = (w, a, friction) => {
    const x = face(a) - 50;
    for (const s of [-1, 1]) {
      add(w, arc(108, BRAKE[a].r - 1, PI - 0.38, PI + 0.38, 11), friction, x + s * (BRAKE[a].thick / 2 + 6));
      add(w, arc(106, BRAKE[a].r + 3, PI - 0.4, PI + 0.4, 5), m.steel, x + s * (BRAKE[a].thick / 2 + 14.5));
      add(w, eye, m.steel, x + s * (BRAKE[a].thick / 2 + 14.5), 0, BRAKE[a].r + 9); // the pin goes through here
    }
  };
  corner('pads', 200, all, (w, a) => pads(w, a, lining));
  corner('pads-ebc', 200, all, (w, a) => pads(w, a, yellow));
  const line = (w, a, material, r) => {
    const x = face(a) - 104;
    pipe(
      w,
      material,
      [
        [x, 60, 150],
        [x - 60, 110, 190],
        [x - 130, 150, 200],
        [x - 210, 215, 205],
      ],
      r,
      20,
    );
    for (const [px, py, pz] of [
      [x, 60, 150],
      [x - 210, 215, 205],
    ])
      add(w, across(extrude(hex(15), 22, 1.5)), m.zinc, px, py, pz);
  };
  corner('brake-hoses', 120, all, (w, a) => line(w, a, m.hose, 6));
  corner('brake-hoses-steel', 120, all, (w, a) => line(w, a, braid, 5));

  // hub and upright
  const hub = (w, a) => {
    const x = face(a);
    add(
      w,
      ring([
        [0, -62],
        [58, -62],
        [58, -30],
        [78, -14],
        [78, -6],
        [34, -6],
        [34, 22],
        [0, 22],
      ]),
      m.steel,
      x,
    );
    add(
      w,
      ring([
        [42, -132],
        [74, -132],
        [80, -100],
        [76, -64],
        [42, -64],
        [42, -132],
      ]),
      m.cast,
      x,
    );
  };
  const limb = (w, pts, r, material) => pipe(w, material, pts, r, 40);
  // two arms of the knuckle reach ahead to the caliper's ears
  const reach = (w, a) => {
    for (const [y, z] of brembo.mounts) {
      const x = face(a) - 120;
      limb(
        w,
        [
          [x + 20, y * 0.6, 34],
          [x + 2, y * 0.9, z * 0.7],
          [x, y, z],
        ],
        12,
        m.cast,
      );
      add(w, rod(18, 20).rotateZ(PI / 2), m.cast, x, y, z);
    }
  };
  const nut = (w, x, y, z) => add(w, flat(extrude(hex(18), 14, 1.5)), m.zinc, x, y - 50, z); // under a ball joint at the same place
  const joint = (w, x, y, z, r = 24, nutted = true) => {
    add(w, new THREE.SphereGeometry(r, 28, 18), m.black, x, y, z).scale.y = 0.72;
    add(w, rod(8, 52), m.zinc, x, y - 30, z);
    if (nutted) nut(w, x, y, z);
  };
  corner('knuckles', 170, front, (w, a) => {
    hub(w, a);
    reach(w, a);
    limb(
      w,
      [
        [748, -168, 0],
        [762, -110, 0],
        [764, -60, 0],
      ],
      25,
      m.cast,
    );
    limb(
      w,
      [
        [762, 62, 0],
        [716, 130, 0],
        [662, 200, 0],
        [650, 290, 0],
      ],
      21,
      m.cast,
    );
    limb(
      w,
      [
        [762, -40, -40],
        [742, -62, -100],
        [728, -72, -142],
      ],
      17,
      m.cast,
    );
    add(w, rod(26, 34), m.cast, 748, -172, 0);
    add(w, rod(22, 34), m.cast, 650, 296, 0);
  });
  corner('rear-knuckles', 170, rear, (w, a) => {
    hub(w, a);
    reach(w, a);
    limb(
      w,
      [
        [752, -150, 0],
        [764, -105, 0],
        [766, -60, 0],
      ],
      25,
      m.cast,
    );
    limb(
      w,
      [
        [766, 60, 0],
        [748, 128, -22],
        [716, 198, -52],
      ],
      22,
      m.cast,
    );
    limb(
      w,
      [
        [762, -20, 20],
        [748, -32, 36],
        [732, -40, 46],
      ],
      17,
      m.cast,
    );
    add(w, rod(26, 34), m.cast, 752, -152, 0);
    // the ear that the bottom of the strut bolts to
    limb(
      w,
      [
        [764, -84, -10],
        [730, -96, -70],
        [672, -96, -106],
        [604, -92, -109],
      ],
      16,
      m.cast,
    );
    add(w, rod(27, 22).rotateX(PI / 2), m.cast, 600, -92, -109);
    add(w, rod(22, 85).rotateX(PI / 2), m.cast, 712, 205, -52); // the front and rear upper arms bolt to its two faces
  });

  // a wishbone seen from above: one ball joint outside, two bushings inside, open in the middle
  const wishbone = (w, { out, inn, reach, y, rise, wide, thick, window }, metal, bolted = true) => {
    const s = S(),
      [z0, z1] = reach;
    s.moveTo(out + 26, -wide * 0.5);
    s.quadraticCurveTo(out + 40, 0, out + 26, wide * 0.5);
    s.bezierCurveTo(out - 60, wide * 0.8, inn + 90, z1 + wide * 0.45, inn, z1 + wide * 0.42);
    s.lineTo(inn, z1 - wide * 0.42);
    s.bezierCurveTo(inn + window, z1 - wide * 0.5, inn + window, z0 + wide * 0.5, inn, z0 + wide * 0.42);
    s.lineTo(inn, z0 - wide * 0.42);
    s.bezierCurveTo(inn + 90, z0 - wide * 0.45, out - 60, -wide * 0.8, out + 26, -wide * 0.5);
    const plateShape = flat(extrude(s, thick, thick * 0.24, 24));
    const tilt = Math.atan2(rise, out - inn);
    plateShape.translate(-inn, 0, 0).rotateZ(tilt).translate(inn, y, 0);
    add(w, plateShape, metal);
    for (const z of reach) {
      add(
        w,
        spin(
          [
            [17, -30],
            [33, -30],
            [33, 30],
            [17, 30],
            [17, -30],
          ],
          40,
        ),
        metal,
        inn,
        y,
        z,
      );
      add(
        w,
        spin(
          [
            [8, -34],
            [18, -34],
            [18, 34],
            [8, 34],
            [8, -34],
          ],
          40,
        ),
        m.bush,
        inn,
        y,
        z,
      );
      if (!bolted) continue;
      add(w, rod(7, 92).rotateX(PI / 2), m.zinc, inn, y, z);
      add(w, extrude(hex(21), 13, 1.5), m.zinc, inn, y, z + 45);
    }
  };
  const FRONT_LOW = { out: 748, inn: 372, reach: [-185, 165], y: -150, rise: -34, wide: 84, thick: 40, window: 190 };
  const FRONT_UP = { out: 650, inn: 455, reach: [-112, 112], y: 352, rise: -26, wide: 46, thick: 24, window: 176 };
  const REAR_LOW = { out: 752, inn: 372, reach: [-150, 200], y: -124, rise: -40, wide: 88, thick: 38, window: 150 };
  const lowArm = (metal) => (w) => {
    wishbone(w, FRONT_LOW, metal, false);
    joint(w, 748, -190, 0, 24, false);
  };
  const upArm = (metal) => (w) => {
    wishbone(w, FRONT_UP, metal, false);
    joint(w, 650, 322, 0, 19, false);
  };
  corner('lower-arms', 60, front, lowArm(m.cast), -110);
  corner('lower-arms-ew', 60, front, lowArm(satin), -110);
  corner('upper-arms', 60, front, upArm(m.cast), 110);
  corner('upper-arms-ew', 60, front, upArm(satin), 110);
  // the front bolts and nuts, each set a part of its own so it can come off before the arm it holds
  const slide = (g, z) => g.userData.off.setZ(z); // long bolts pull out along their own length
  corner('upper-ball-nuts', 60, front, (w) => nut(w, 650, 322, 0), -70);
  corner('lower-ball-nuts', 60, front, (w) => nut(w, 748, -190, 0), -230);
  const pivots =
    ({ inn, y, reach }, af, washer) =>
    (w) => {
      for (const z of reach) {
        add(w, rod(7, 98).rotateX(PI / 2), m.zinc, inn, y, z);
        for (const s of [-1, 1]) {
          add(w, extrude(hex(af), 12, 1.5), m.zinc, inn, y, z + s * 47);
          if (washer) add(w, rod(20, 4, 40).rotateX(PI / 2), m.steel, inn, y + 5, z + s * 38); // off center, so turning it moves the arm
        }
      }
    };
  slide(corner('arm-frame-bolts', 60, front, pivots(FRONT_LOW, 21, true), -110), 190);
  slide(corner('arm-mount-bolts', 60, front, pivots(FRONT_UP, 16, false), 110), 150);
  // one of the two upper arms at the back: a flat bar with a raised rim and a bushing at each end. z is where it sits at the
  // subframe and at the knuckle, and dip is how far its middle hangs down.
  const upperLink = (w, { z: [inner, outer], dip, tall }) => {
    const long = Math.hypot(712 - 440, outer - inner),
      g = new THREE.Group();
    g.userData = w.userData;
    g.position.set(440, 205, inner);
    g.rotation.y = Math.atan2(inner - outer, 712 - 440);
    w.add(g);
    const outline = (half, from, to) => {
      const s = S();
      s.moveTo(from, half);
      s.quadraticCurveTo(long / 2, half - dip * 2, to, half);
      s.lineTo(to, -half);
      s.quadraticCurveTo(long / 2, -half - dip * 2, from, -half);
      s.closePath();
      return s;
    };
    const rim = outline(tall / 2, 12, long - 12);
    rim.holes.push(outline(tall / 2 - 7, 34, long - 34));
    add(g, extrude(rim, 24, 2, 24), m.cast);
    add(g, extrude(outline(tall / 2 - 5, 30, long - 30), 8, 1, 24), m.cast);
    const sleeve = (r0, r1, half) =>
      spin(
        [
          [r0, -half],
          [r1, -half],
          [r1, half],
          [r0, half],
          [r0, -half],
        ],
        40,
      );
    for (const x of [0, long]) {
      add(g, sleeve(17, 29, 20), m.cast, x);
      add(g, sleeve(8, 18, 24), m.bush, x);
      add(g, rod(7, 92).rotateX(PI / 2), m.zinc, x);
      for (const s of [-1, 1]) add(g, extrude(hex(21), 12, 1.5), m.zinc, x, 0, s * 32);
    }
  };
  corner(
    'rear-lower-arms',
    60,
    rear,
    (w) => {
      wishbone(w, REAR_LOW, m.cast);
      joint(w, 752, -170, 0, 23);
    },
    -110,
  );
  corner(
    'rear-upper-arms',
    60,
    rear,
    (w) => {
      upperLink(w, { z: [20, 10], dip: 34, tall: 46 });
      upperLink(w, { z: [-230, -115], dip: 0, tall: 34 });
    },
    110,
  );
  corner('rear-links', 90, rear, (w) => {
    limb(
      w,
      [
        [372, -60, 75],
        [550, -52, 69],
        [730, -40, 62],
      ],
      13,
      m.cast,
    );
    for (const [x, y, z] of [
      [372, -60, 75],
      [730, -40, 62],
    ])
      add(
        w,
        spin(
          [
            [8, -20],
            [24, -20],
            [24, 20],
            [8, 20],
            [8, -20],
          ],
          32,
        ),
        m.black,
        x,
        y,
        z,
      );
  });

  // air struts: a fork around the axle shaft, a ribbed boot, then the air spring in its can
  const FRONT_STRUT = { foot: [612, -166], top: [528, 520], z: 0 };
  const leaning = (w, { foot, top, z }) => {
    const lean = new THREE.Group();
    lean.userData = w.userData;
    lean.position.set(foot[0], foot[1], z);
    lean.rotation.z = Math.atan2(foot[0] - top[0], top[1] - foot[1]);
    w.add(lean);
    return { lean, long: Math.hypot(top[0] - foot[0], top[1] - foot[1]) };
  };
  const footBolt = (lean) => {
    add(lean, rod(8, 124).rotateX(PI / 2), m.zinc);
    for (const s of [-1, 1]) add(lean, extrude(hex(18), 12, 1.5), m.zinc, 0, 0, s * 60);
  };
  // one bolt at the front and two toward the firewall
  const topBolts = (lean, long) =>
    [0, 1, 2].map((i) => {
      const t = PI / 2 + (i * PI * 2) / 3;
      add(lean, rod(5, 40), m.zinc, Math.cos(t) * 66, long + 8, Math.sin(t) * 66);
      return add(lean, flat(extrude(hex(16), 10, 1.2)), m.zinc, Math.cos(t) * 66, long + 28, Math.sin(t) * 66);
    });
  // The top of a rear strut: a cast cap with a pin at the front and back, and a clamp over each pin with a bolt on either side.
  const rearMount = (lean, long) => {
    const bolts = [];
    add(
      lean,
      new THREE.LatheGeometry(
        [
          [0, long - 24],
          [80, long - 24],
          [82, long - 8],
          [62, long + 2],
          [44, long + 16],
          [20, long + 24],
          [0, long + 25],
        ].map(([r, y]) => new THREE.Vector2(r * 0.64, y)),
        56,
      ),
      m.cast,
    );
    add(lean, rod(13, 250).rotateX(PI / 2), m.cast, 0, long, 0);
    for (let i = 0; i < 4; i++) {
      const t = PI / 4 + (i * PI) / 2;
      add(lean, flat(extrude(hex(13), 9, 1)), m.zinc, Math.cos(t) * 46, long + 5, Math.sin(t) * 46);
    }
    for (const end of [-1, 1]) {
      const z = end * 108,
        clamp = S();
      clamp.moveTo(-46, 20);
      clamp.lineTo(-46, 12);
      clamp.lineTo(-24, 12);
      clamp.absarc(0, 0, 25, PI * 0.84, PI * 2.16, false);
      clamp.lineTo(46, 12);
      clamp.lineTo(46, 20);
      clamp.lineTo(18, 20);
      clamp.absarc(0, 0, 18, PI * 2.1, PI * 0.9, true);
      clamp.lineTo(-18, 20);
      clamp.closePath();
      add(lean, extrude(clamp, 30, 1.5, 24), m.zinc, 0, long, z);
      add(lean, rod(17, 32).rotateX(PI / 2), m.rubber, 0, long, z);
      for (const x of [-36, 36]) {
        add(lean, rod(5, 46), m.zinc, x, long + 24, z);
        bolts.push(add(lean, flat(extrude(hex(16), 10, 1.2)), m.zinc, x, long + 7, z)); // the heads face down, toward you
      }
    }
    return bolts;
  };
  const strut = (w, spec, mount) => {
    const { lean, long } = leaning(w, spec);
    // the rear air spring is slimmer
    const slim = mount ? 0.72 : 1;
    const turned = (points) =>
      new THREE.LatheGeometry(
        points.map(([r, y]) => new THREE.Vector2(r * slim, y)),
        56,
      );
    if (mount) {
      // one eye at the bottom, then the body of the shock with its electric valve
      for (const [r, half, material] of [
        [25, 27, m.black],
        [17, 30, m.bush],
      ])
        add(lean, rod(r, half * 2).rotateX(PI / 2), material);
      add(
        lean,
        turned([
          [0, 12],
          [20, 12],
          [27, 34],
          [27, 104],
          [0, 104],
        ]),
        m.black,
      );
      add(lean, rod(17, 58).rotateZ(PI / 2), m.black, -34, 66, 0);
      // one long bolt: its head is against the ear on the knuckle, and its nut is on the far side of the sway bar link
      add(lean, rod(7, 146).rotateX(PI / 2), m.zinc, 0, 0, 14);
      for (const z of [-56, 80]) add(lean, extrude(hex(21), 12, 1.5), m.zinc, 0, 0, z);
    } else {
      const cheek = S();
      cheek.moveTo(-24, -26);
      cheek.lineTo(24, -26);
      cheek.lineTo(34, 120);
      cheek.lineTo(40, 235);
      cheek.lineTo(-40, 235);
      cheek.lineTo(-34, 120);
      cheek.closePath();
      hole(cheek, 0, 0, 9);
      for (const s of [-1, 1]) add(lean, extrude(cheek, 9, 1.5), m.black, 0, 0, s * 47);
    }
    const base = mount ? 120 : 225,
      can = long - 190,
      boot = [[0, base]];
    for (let i = 0; i <= 11; i++) {
      const y = base + ((can - base) * i) / 11;
      boot.push([i % 2 ? 60 : 52, y]);
    }
    add(
      lean,
      turned([
        [0, base - 20],
        [50, base - 20],
        [50, base + 4],
        [0, base + 4],
      ]),
      m.black,
    );
    add(lean, turned([...boot, [0, can]]), m.rubber);
    add(
      lean,
      turned([
        [0, can - 6],
        [66, can - 6],
        [70, can + 4],
        [70, long - 60],
        [62, long - 46],
        [0, long - 46],
      ]),
      alloy,
    );
    add(
      lean,
      turned([
        [0, long - 46],
        [58, long - 46],
        [58, long - 22],
        [0, long - 22],
      ]),
      m.rubber,
    );
    const held = mount?.(lean, long);
    if (!mount) add(lean, disc(82, 0, 18), m.cast, 0, long - 12, 0);
    pipe(
      lean,
      m.hose,
      mount
        ? [
            [0, long - 32, 34],
            [-4, long - 30, 78],
            [-8, long - 70, 112],
          ]
        : [
            [-50, long - 30, 0],
            [-90, long - 24, 10],
            [-130, long - 60, 30],
          ],
      4,
      24,
    );
    return held;
  };
  corner('struts', 130, front, (w) => strut(w, FRONT_STRUT));
  slide(
    corner('strut-bolts-lower', 60, front, (w) => footBolt(leaning(w, FRONT_STRUT).lean)),
    190,
  );
  let heads = [];
  const tops = corner(
    'strut-bolts-upper',
    130,
    front,
    (w) => {
      const { lean, long } = leaning(w, FRONT_STRUT);
      const drawn = topBolts(lean, long);
      if (!heads.length) heads = drawn;
    },
    140,
  );
  tops.userData.heads = heads;
  corner(
    'strut-mount-bolts',
    130,
    front,
    (w) => {
      const { lean, long } = leaning(w, FRONT_STRUT);
      for (let i = 0; i < 4; i++) {
        const t = PI / 4 + (i * PI) / 2;
        add(lean, rod(4, 34), m.zinc, Math.cos(t) * 42, long - 12, Math.sin(t) * 42);
        add(lean, flat(extrude(hex(13), 8, 1)), m.zinc, Math.cos(t) * 42, long + 4, Math.sin(t) * 42);
      }
    },
    80,
  );
  // it leans out at the top, into the space between the cargo wall and the tire
  const REAR_STRUT = { foot: [600, -92], top: [640, 440], z: -70 };
  let clamps;
  const back = corner('rear-struts', 130, rear, (w) => {
    const held = strut(w, REAR_STRUT, rearMount);
    clamps ??= held;
  });
  back.userData.bolts = clamps;
  back.userData.line = [REAR_STRUT.foot, REAR_STRUT.top].map(
    ([x, y]) => new THREE.Vector3(x, y, AXLE.rear + REAR_STRUT.z),
  );

  // the rear sway bar crosses behind the subframe, and a link on each side runs down to the bolt at the bottom of the strut
  const REAR = AXLE.rear;
  const rearBar = part('rear-sway-bar', 0, 90, -120);
  const half = [
    [495, 108, REAR - 62],
    [478, 112, REAR - 130],
    [452, 104, REAR - 215],
    [400, 96, REAR - 250],
    [300, 95, REAR - 252],
  ];
  pipe(rearBar, m.black, [...half.map(([x, y, z]) => [-x, y, z]), ...half.reverse()], 13, 84);
  for (const s of [-1, 1]) {
    add(rearBar, rod(22, 44).rotateZ(PI / 2), m.rubber, s * 300, 95, REAR - 252);
    add(rearBar, arc(22, 27, 0, PI * 2, 30), m.zinc, s * 300, 95, REAR - 252);
    add(rearBar, across(extrude(hex(26), 14, 1.5)), m.black, s * 492, 108, REAR - 66);
  }
  corner('rear-sway-links', 90, rear, (w) => {
    limb(
      w,
      [
        [586, -86, -20],
        [545, -50, -30],
        [522, 20, -36],
        [515, 98, -44],
      ],
      9,
      m.steel,
    );
    add(
      w,
      spin(
        [
          [9, -19],
          [25, -19],
          [25, 19],
          [9, 19],
          [9, -19],
        ],
        40,
      ),
      m.black,
      600,
      -92,
      -21,
    );
    add(w, new THREE.SphereGeometry(17, 28, 18), m.black, 515, 108, -44);
    add(w, rod(6, 34).rotateZ(PI / 2), m.zinc, 505, 108, -58);
  });

  // steering, sway bar and the shafts to the wheels
  const boot = (w, x, y, z, dir, big, small, len, tilt = 0) => {
    const pts = [[0, 0]];
    for (let i = 0; i <= 10; i++) {
      const f = i / 10,
        r = big + (small - big) * f;
      pts.push([i % 2 ? r + 5 : r - 2, len * f]);
    }
    pts.push([0, len]);
    const o = add(w, ring(pts, 40), m.rubber, x, y, z);
    o.scale.x = dir;
    o.rotation.y = tilt;
  };
  corner('tie-rods', 110, front, (w) => {
    limb(
      w,
      [
        [345, -90, -140],
        [540, -80, -141],
        [722, -62, -142],
      ],
      10,
      m.steel,
    );
    boot(w, 322, -90, -140, 1, 26, 14, 110);
    joint(w, 728, -50, -142, 19, false);
  });
  corner('tie-rod-nuts', 110, front, (w) => nut(w, 728, -50, -142), -110);
  const shaft = (w, a) => {
    const end = face(a) - 128;
    add(w, rod(15, end - 170).rotateZ(PI / 2), m.steel, (end + 170) / 2);
    add(
      w,
      ring([
        [0, 150],
        [50, 150],
        [54, 160],
        [54, 196],
        [0, 196],
      ]),
      m.steel,
    );
    boot(w, 196, 0, 0, 1, 48, 20, 84);
    boot(w, end + 4, 0, 0, -1, 44, 20, 78);
  };
  corner('axle-shafts', 40, front, shaft);
  corner('rear-axle-shafts', 40, rear, shaft);
  const F = AXLE.front;
  const bar = part('sway-bar', 0, -90, 0);
  pipe(
    bar,
    m.black,
    [
      [-470, -118, F + 70],
      [-512, -112, F + 190],
      [-516, -96, F + 330],
      [-470, -86, F + 400],
      [-300, -86, F + 402],
      [300, -86, F + 402],
      [470, -86, F + 400],
      [516, -96, F + 330],
      [512, -112, F + 190],
      [470, -118, F + 70],
    ],
    15,
    76,
  );
  corner('sway-links', 70, front, (w) => {
    limb(
      w,
      [
        [492, -118, 72],
        [500, -20, 72],
        [512, 72, 72],
      ],
      10,
      m.steel,
    );
    for (const [x, y] of [
      [492, -118],
      [512, 72],
    ]) {
      add(
        w,
        ring(
          [
            [8, -14],
            [22, -14],
            [22, 14],
            [8, 14],
            [8, -14],
          ],
          32,
        ),
        m.black,
        x,
        y,
        72,
      );
    }
  });
  corner('sway-link-bolts', 190, front, (w) => {
    for (const [x, y] of [
      [492, -118],
      [512, 72],
    ]) {
      add(w, across(rod(6, 56).rotateX(PI / 2)), m.zinc, x, y, 72);
      add(w, across(extrude(hex(18), 12, 1.5)), m.zinc, x + 20, y, 72);
    }
  });
  // The transfer case sends power forward on the passenger side, so the differential sits on that side of the oil pan.
  // A tube carries the driver's side shaft past the engine.
  const fd = part('front-diff', 0, -60, 160),
    DX = -120;
  const housing = [
    [0, F - 150],
    [40, F - 150],
    [44, F - 126],
    [62, F - 100],
    [92, F - 50],
    [100, F],
    [92, F + 50],
    [60, F + 76],
    [0, F + 82],
  ];
  add(fd, spin(housing, 48), m.cast, DX, -20, 0);
  add(fd, rod(44, 60).rotateZ(PI / 2), m.cast, -170, 0, F);
  add(fd, rod(33, 330).rotateZ(PI / 2), m.cast, 5, 0, F);
  const drive = part('front-shaft', -70, -120, 60);
  pipe(
    drive,
    m.paint,
    [
      [-128, -26, 1066],
      [-152, -26, 1230],
      [-142, -24, 1430],
      [DX, -20, F - 160],
    ],
    25,
    40,
  );
  for (const [x, y, z] of [
    [-128, -26, 1086],
    [DX, -24, F - 176],
  ])
    add(drive, new THREE.SphereGeometry(40, 28, 20), m.steel, x, y, z);

  // ride height sensors: the sensor sits on a bracket below the upper arm's rear bushing, and a short link follows the arm
  corner('sensors', 60, front, (w) => {
    add(w, across(extrude(k.round(54, 44, 8), 24, 3)), satin, 452, 262, -128);
    limb(
      w,
      [
        [470, 262, -128],
        [500, 268, -112],
        [528, 276, -98],
      ],
      5,
      m.steel,
    );
    limb(
      w,
      [
        [530, 276, -98],
        [534, 306, -84],
        [538, 334, -72],
      ],
      4,
      m.steel,
    );
    for (const [x, y, z] of [
      [530, 276, -98],
      [538, 334, -72],
    ])
      add(w, new THREE.SphereGeometry(8, 18, 12), m.plastic, x, y, z);
    pipe(
      w,
      m.hose,
      [
        [446, 246, -150],
        [430, 214, -176],
        [410, 230, -210],
      ],
      5,
      24,
    );
  });
  const bracket = (material) => (w) => {
    const s = S();
    s.moveTo(-34, -30);
    s.lineTo(34, -30);
    s.lineTo(34, 34);
    s.lineTo(18, 84);
    s.lineTo(-18, 84);
    s.lineTo(-34, 34);
    s.closePath();
    hole(s, 0, 66, 6);
    hole(s, -18, 8, 4);
    hole(s, 18, 8, 4);
    add(w, across(extrude(s, 8, 1)), material, 434, 262, -128);
    for (const z of [-146, -110]) add(w, across(extrude(hex(10), 6, 1)), m.zinc, 427, 270, z);
  };
  corner('sensor-brackets', 20, front, bracket(m.plastic));
  corner('sensor-brackets-ew', 20, front, bracket(billet));
}
