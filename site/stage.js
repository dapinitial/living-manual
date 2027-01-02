// stage.js: the machine and the camera, seen from below. Metres here; the parts are built in millimetres.

import { AWAY, AXLES, arrival, departure, END, flare, SHOW, shine, wink } from './arrive.js';
import { fits, swapsOf } from './builds.js';
import {
  clashes,
  coversOf,
  hiddenCorner,
  kneelOf,
  liftOf,
  needs,
  openNow,
  RIDE,
  rideOn,
  stance,
  swingTo,
  toShut,
  tuckedAway,
  zonesBehind,
} from './corners.js';
import { drive, lensFor, parked, VIEWS as RIDES, scrape, rest as still } from './drive.js';
import { buildDriveline } from './driveline.js';
import { buildDust } from './dust.js';
import { frameOf } from './frame.js';
import { tintFog } from './front.js';
import { emits, shineOf } from './glow.js';
import { buildGround, floorSeen, GROUND } from './ground.js';
import { room } from './homepage.js';
import { buildLights, lampsOf } from './lights.js';
import { drawn } from './looks.js';
import { gaze, pan, SEATS, step } from './move.js';
import { buildParty, TURN } from './party.js';
import { fresh, pose, setup } from './pose.js';
import { buildStands, DROOP, jackedUp, LIFT, LOCK, rodSlide, steered } from './stands.js';
import { KAF, kafAt } from './stickers.js';
import { faded, moved as movedTo, tierOf } from './tiers.js';
import { touched } from './touch.js';
import { buildTrail, groundAt, road, START, settle, spotOf, surfaceAt, WHEELS } from './trail.js';
import * as THREE from './vendor/three/three.module.min.js';
import { buildSpray, LASTS as WASHED, washing } from './washers.js';
import { buildWine, DONE } from './wine.js';
import { buildYard, hookUp } from './yard.js';

const NOWHERE = { x: 0, y: 0, z: 0 };
const FOV = 26; // the usual lens
const EYES = 66; // what you see from a seat
// a photo studio: one big soft light overhead, a long strip each side, dark below so the paint has something to turn into
function studio() {
  const s = new THREE.Scene(),
    lamp = (w, h, x, y, z, power) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power * 1.03), side: THREE.DoubleSide }),
      );
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      s.add(m);
    };
  s.background = new THREE.Color(0.2, 0.21, 0.23);
  lamp(9, 14, 0, 7, 0, 3.2);
  lamp(14, 1.6, 9, 2.6, 0, 2.4);
  lamp(14, 1.6, -9, 2.6, 0, 1.6);
  lamp(5, 2, 0, 2.4, 10, 1.5);
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(20, 40),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.1, 0.1, 0.12) }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -2;
  s.add(ground);
  return s;
}
const SEEN = [
  'front',
  'rear',
  'brake',
  'wheel',
  'bay',
  'bay-low',
  'bay-top',
  'bay-front',
  'under',
  'back',
  'tank',
  'locker',
  'outside',
  'outside-back',
  'outside-hatch',
  'cabin',
  'winch',
  'manifold',
  'apart',
  'well',
  'cargo',
]; // views that look at the corners or the engine
const TURNING = [
  'tires',
  'tires-at',
  'wheels',
  'center-caps',
  'valve-stems',
  'valve-caps',
  'wheel-bolts',
  'rotors',
  'rotor-screws',
];
// what turns with the front wheels
const STEERS = [
  ...TURNING,
  'knuckles',
  'calipers',
  'caliper-bolts',
  'pads',
  'pads-ebc',
  'pad-pins',
  'pad-pin-bolts',
  'pad-springs',
  'wear-sensors',
  'brake-brackets',
];
const HOT = new THREE.Color(0xff4a12);
export async function stage(
  canvas,
  manual,
  { name, pick, onView = () => {}, onDrive = () => {}, tag, calm, builds = [], style = 'line' },
) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const bare = true,
    scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 60);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(studio(), 0.02).texture;
  scene.environmentIntensity = 1;
  const key = new THREE.DirectionalLight(0xffffff, 1.1);
  key.position.set(3, 6, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffffff, 0.5);
  rim.position.set(-5, 3, -4);
  scene.add(rim);
  const lamps = [key, rim];

  if (bare) {
    scene.environmentRotation.x = Math.PI;
    key.position.set(-1.2, -4, 2.4);
    key.intensity = 1.5;
    rim.position.set(3, -1, -3);
    const top = new THREE.DirectionalLight(0xffffff, 1.6);
    top.position.set(1.5, 4, 2);
    scene.add(top);
    lamps.push(top);
  } // the lamps lie on the shop floor

  // the car, set to its real length, on its wheels, nose to +z
  const car = new THREE.Group();
  scene.add(car);
  const ghost = { value: 0 },
    skins = [];
  const length = [0, 0, 0];
  const shade = document.createElement('canvas');
  shade.width = shade.height = 256;
  const c2 = shade.getContext('2d'),
    gr = c2.createRadialGradient(128, 128, 20, 128, 128, 126);
  gr.addColorStop(0, 'rgba(20,20,20,.62)');
  gr.addColorStop(0.55, 'rgba(20,20,20,.34)');
  gr.addColorStop(1, 'rgba(20,20,20,0)');
  c2.fillStyle = gr;
  c2.fillRect(0, 0, 256, 256);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(2.7, 5.5),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shade), transparent: true, depthWrite: false }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.002;
  floor.visible = !bare;
  scene.add(floor);

  const { root, parts, hinges, lifts } = buildDriveline(THREE),
    engine = new THREE.Group();
  engine.add(root);
  root.scale.setScalar(0.001);
  if (!bare) engine.position.set(0, 0.36, 1.42);
  // the truck, and the stands and chocks around it
  const shop = new THREE.Group(),
    stands = buildStands(THREE);
  const yard = buildYard(THREE);
  shop.add(engine, stands.group, yard.group);
  scene.add(shop);
  const live = new Map();
  // What glows in the dark also lights the things beside it. Its lamp is always in the scene, off by day: adding one later
  // would stop the picture while every material is prepared again.
  const glows = [];
  for (const [id, g] of parts)
    g.traverse((o) => {
      const { spill } = o.userData;
      if (!spill) return;
      const lamp = new THREE.PointLight(spill.color, 0, spill.reach);
      scene.add(lamp);
      glows.push({ id, o, lamp, spill });
    });
  // parts a job handles on one side or one axle alone: each side fades and glows by itself
  const sided = new Set(
    manual.jobs.flatMap((j) => j.steps.flatMap((s) => (s.side ? [...(s.takes || []), ...(s.shows || [])] : []))),
  );
  for (const [id, g] of parts) {
    // each part owns its materials, so one can glow or fade alone
    const own = new Map();
    const keep = (from, side, mine) =>
      from.traverse((o) => {
        if (!o.isMesh || mine.has(o.material)) return;
        const key = side ? `${side} ${o.material.uuid}` : o.material;
        if (!own.has(key)) {
          own.set(key, o.material.clone());
          own.get(key).userData.side = side;
          mine.add(own.get(key));
        }
        o.material = own.get(key);
      });
    const done = new Set();
    if (sided.has(id)) for (const wing of g.userData.wings) keep(wing.g, wing.side, done);
    keep(g, 0, done);
    for (const material of own.values()) {
      material.userData.own = material.color.clone();
      material.userData.shine = shineOf(material);
      material.userData.solid = material.opacity; // less than 1 for glass
    }
    // which axle each side of a suspension part belongs to
    if (RIDE[id])
      for (const wing of g.userData.wings || []) {
        const { x, z } = new THREE.Box3().setFromObject(wing.g).getCenter(new THREE.Vector3());
        wing.ahead = z > 0;
        wing.wheel = (wing.ahead ? 0 : 2) + (x > 0 ? 0 : 1); // in the order of WHEELS
      }
    live.set(id, {
      g,
      mats: [...own.values()],
      out: 0,
      gone: 0,
      hot: 0,
      away: 0, // how far it has moved to its place in a parts diagram
      ride: RIDE[id],
      to: { out: 0, gone: 0, hot: 0, away: 0 },
    });
  }

  const added = fresh(manual.jobs),
    removed = new Set(
      manual.jobs.flatMap((j) => (j.steps.some((x) => x.brings) ? j.steps.flatMap((x) => x.takes || []) : [])),
    );
  const swaps = swapsOf(builds),
    zoned = manual.parts.filter((p) => p.zone),
    lifted = new Map(manual.parts.filter((p) => p.lift).map((p) => [p.id, liftOf(p)])), // hidden in place, so asking about them slides them out
    corners = new Set(zoned.map((p) => p.id)),
    extras = new Set([...swaps.keys()].filter((id) => !added.has(id))); // aftermarket parts that no job installs yet
  for (const id of [...added, ...extras]) {
    const p = live.get(id);
    p.gone = p.to.gone = 1;
  }
  // where each part sits when the truck is together, in meters
  engine.updateMatrixWorld(true);
  const rest = new Map([...parts].map(([id, g]) => [id, new THREE.Box3().setFromObject(g)]));
  let wearing = { fitted: new Set(), replaced: new Set() }; // the build on screen; empty is stock
  // a mat that was taken out still shows when you ask for it, or when the page is not about the whole truck
  const wanted = (id) => !(mode.startsWith('outside') || mode === 'cabin') || live.get(id).to.hot;
  // gear that comes and goes always shows away from the whole truck. The heating wires stay inside the leather in the cabin too,
  // until you ask for them
  const shownAnyway = (s, id) =>
    s.indoors
      ? !(mode.startsWith('outside') || ['cabin', 'cargo'].includes(mode)) || live.get(id).to.hot
      : !mode.startsWith('outside');
  // what the open panels let you see
  const zonesOpen = () => zonesBehind([...swings].filter(([, s]) => s.to).map(([id]) => id));
  const near = { at: [0, -0.1, 0], r: 1.3, a: 0.5, e: -0.52, ghost: 1 };
  const VIEWS = bare
    ? {
        home: { at: [0, -0.05, 0.5], r: 7.2, a: 0.95, e: -0.3, ghost: 1 },
        truck: { at: [0, 0, 0.44], r: 10.5, a: 0.8, e: -0.3, ghost: 1 },
        front: { at: [0.55, 0.1, 1.86], r: 2.6, a: -0.5, e: -0.12, ghost: 1 },
        rear: { at: [0.55, 0.06, -0.99], r: 2.5, a: 3.64, e: -0.12, ghost: 1 },
        brake: { at: [0.8, 0.04, 1.86], r: 2, a: 1.05, e: 0.06, ghost: 1 },
        bay: { at: [0, 0.3, 1.75], r: 3.1, a: 0.55, e: 0.38, ghost: 1 },
        'bay-top': { at: [0, 0.32, 1.78], r: 2.2, a: 0.55, e: 0.5, ghost: 1 },
        'bay-front': { at: [0, 0.22, 2], r: 2, a: 0.32, e: 0.16, ghost: 1 },
        'bay-low': { at: [0, 0.1, 1.72], r: 2.5, a: 0.7, e: -0.24, ghost: 1 },
        under: { at: [0, 0, 1.3], r: 2.9, a: 0.9, e: -0.42, ghost: 1 },
        back: { at: [0, 0.06, -1.3], r: 4, a: 3.75, e: -0.2, ghost: 1 },
        tank: { at: [0, 0.12, -0.45], r: 2.9, a: 0.85, e: 0.32, ghost: 1 },
        // rest is where the home page stands once the truck has stopped: closer and lower, from a picture the owner sent
        outside: { at: [0, 0.3, 0.4], r: 10.2, a: 0.72, e: 0.2, ghost: 1, rest: { r: 7.8, a: 0.83, e: 0.145 } },
        'outside-back': { at: [0, 0.3, 0.4], r: 10.2, a: 2.6, e: 0.2, ghost: 1 },
        'outside-hatch': { at: [0, 0.62, -1.3], r: 3.6, a: 3.02, e: 0.24, ghost: 1 }, // from behind, into the cargo area
        winch: { at: [0, 0.3, 2.55], r: 2.5, a: 0.5, e: 0.22, ghost: 1 },
        well: { at: [0, 0.12, -1.5], r: 3, a: 2.85, e: 0.75, ghost: 1 },
        apart: { at: [0, 0, 0], r: 4, a: 0.7, e: 0.25, ghost: 1 }, // a diagram moves the camera to fit its own parts
        manifold: { at: [0, 0.4, 2.0], r: 3.2, a: 0.98, e: 0.3, ghost: 1 },
        cabin: { at: [0, 0.4, 0.1], r: 6, a: 2.5, e: 0.42, ghost: 1 },
        cargo: { at: [0.4, 0.38, -0.8], r: 4.6, a: 3.95, e: 0.5, ghost: 1 }, // from the passenger side, at the driver's side wall
        locker: { at: [0.1, 0.06, -0.96], r: 1.35, a: 0.75, e: 0.12, ghost: 1 },
        valve: { at: [0.92, 0.12, 1.96], r: 0.75, a: 1.25, e: 0.1, ghost: 1 },
        wheel: { at: [0.8, 0, 1.86], r: 3.2, a: 0.95, e: 0.04, ghost: 1 },
        find: { ...near, r: 1.5 },
        engine: near,
        car: near,
        inside: near,
        motor: { at: [-0.15, -0.04, 0.73], r: 1.2, a: -2.62, e: -0.3, ghost: 1 },
      }
    : {
        home: { at: [0, 0.62, 0], r: 8.4, a: 0.72, e: 0.13, ghost: 0 },
        car: { at: [0, 0.6, 0], r: 7.6, a: 0.95, e: 0.12, ghost: 0 },
        inside: { at: [0, 0.62, 0.25], r: 6.4, a: 0.72, e: 0.32, ghost: 1 },
        find: { at: [0, 0.72, 1.36], r: 3.5, a: 0.66, e: 0.5, ghost: 1 },
        engine: { at: [0, 0.76, 1.38], r: 2.9, a: 0.62, e: 0.52, ghost: 1 },
      };
  const now = bare
      ? { x: 0, y: 0, z: 0, r: 4, a: 0.6, e: -0.4, ghost: 1 }
      : { x: 0, y: 0.62, z: 0, r: 9.4, a: 0.3, e: 0.13, ghost: 0 },
    to = { ...now, r: 8.4, a: 0.72 },
    lens = { fov: FOV, to: FOV, in: 0 }, // the chase camera's view is far wider than the usual one
    NEAR = bare ? 0.25 : 1.3,
    FAR = bare ? 13 : 12;
  // the hood, doors and liftgate: 0 is shut, 1 is open. higher is how far the body is above its usual height, in millimeters
  const swings = new Map([...hinges].map(([id, h]) => [id, { ...h, open: 0, to: 0 }]));
  // the truck's own lights: night is 0 by day and 1 with the lights on
  const lights = buildLights(THREE, lampsOf(THREE, parts, root)),
    day = lamps.map((l) => l.intensity),
    // dark is how dark the page is, on is how bright the truck's lights are, and flare is how strong they flare in the lens
    night = { on: 0, dark: 0, flare: 0, to: 0 };
  // A truck on the move, in or out: how long it has been moving, and what to do when it gets there. null when it stands still.
  let trip = null,
    leaving = null; // what to do once everything that was open has shut
  engine.rotation.order = 'YXZ';
  const turning = TURNING.flatMap((id) => parts.get(id).userData.wings.map((w) => w.g));
  for (const g of turning) g.rotation.order = 'YXZ';
  const put = (at) => {
    const { pitch, roll: over } = at.tilt ?? { pitch: 0, roll: 0 };
    engine.position.set(at.x, at.heave + (at.y ?? 0), at.z);
    engine.rotation.set(at.pitch + pitch, at.yaw, at.roll + over);
    for (const g of turning) {
      const wheel = (g.position.z > 0 ? 0 : 2) + (g.scale.x > 0 ? 0 : 1);
      g.rotation.set(ride ? at.turns[wheel] : at.turn, g.position.z > 0 ? at.steer : 0, 0);
      // the body leans and crouches, and the wheels stay on the floor
      g.userData.drop = g.position.z * Math.sin(at.pitch) - 820 * g.scale.x * Math.sin(at.roll) - at.heave * 1000;
    }
  };
  // Driving: where the truck is, what the driver does, and where you watch from. null when nobody drives.
  let ride = null;
  const wheelsInside = [];
  root.traverse((o) => {
    if (o.userData.steers) wheelsInside.push(o);
  });
  const turnInside = (by) => {
    for (const o of wheelsInside) o.rotation.z = -by * 12; // a steering wheel turns much farther than the wheels do
  };
  const dust = buildDust(THREE);
  // the party in the back: how far it has come up, and how long it has been going
  const ball = buildParty(THREE, parts, root),
    wine = buildWine(THREE, parts),
    party = { on: 0, to: 0, time: 0, poured: null }, // poured is how long ago the bottle came out, and null without wine
    spray = buildSpray(THREE, parts, root);
  let wash = null, // seconds since the headlight washers started
    dim = 0; // the room goes dark to show a small light
  let mirrors = null;
  parts.get('party-lights').traverse((o) => {
    if (o.userData.piece === 'ball') mirrors = o;
  });
  const ground = buildGround(THREE),
    solid = new THREE.MeshBasicMaterial({ colorWrite: false });
  const dirt = buildTrail(THREE, ground.uniforms);
  ground.scene.add(dirt.mesh, yard.shadows);
  shop.add(dirt.hole);
  const height = {
      higher: 0,
      to: 0,
      tires: 0,
      tiresTo: 0,
      kneel: 0,
      kneelTo: 0,
      jack: false,
      up: 0,
      upTo: 0,
      steer: 0,
      steerTo: 0,
    },
    // tires is how much taller the tires are than stock, and kneel how far the front has dropped
    LOW = Math.min(...manual.levels.map((l) => l.mm)) - manual.levels.find((l) => l.usual).mm,
    row = new THREE.Matrix4();
  // a parts diagram moves each piece to its own place, and tells follow() where to put the numbers
  let laid = [],
    follow = null,
    shown = [];
  const anchor = new THREE.Vector3();
  // the whole truck comes apart in stops: held is the part that stays put while the rest moves away from it
  const tiers = tierOf(manual.diagrams || []);
  // what was opened by hand since the page last pointed at a part: taking off the very part you asked about has to work
  const asked = new Set();
  const taken = new Set(); // parts taken off one at a time
  let edges = null; // how much of each side of the screen the words cover, when the page says
  let staged = false,
    held = null;
  // the point on a shape nearest its middle, so a number's line ends on the part and not in the gap of a curved one
  const centerOf = (geo) => {
    geo.computeBoundingBox();
    const middle = geo.boundingBox.getCenter(new THREE.Vector3()),
      best = new THREE.Vector3(),
      p = new THREE.Vector3(),
      { position } = geo.attributes;
    let near = Infinity;
    for (let i = 0; i < position.count; i++) {
      const d = p.fromBufferAttribute(position, i).distanceToSquared(middle);
      if (d < near) {
        near = d;
        best.copy(p);
      }
    }
    return best;
  };
  const pen = drawn(THREE, renderer);
  let mode = '',
    whole = true,
    open = 0,
    openTo = 0,
    slow = 0,
    w = 0,
    hgt = 0,
    side = Number.NaN,
    drop = Number.NaN;
  const wake = () => {
    slow = 0;
    if (!running) {
      running = true;
      last = performance.now();
      requestAnimationFrame(frame);
    }
  };
  let running = false,
    last = 0;

  function fit() {
    w = canvas.clientWidth;
    hgt = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, hgt, false);
    camera.aspect = w / hgt;
    wake();
  }
  function draw(away) {
    drawTruck(away);
    if (trip || ride) {
      renderer.autoClear = false;
      renderer.render(dust.scene, camera);
    }
    if (wash !== null) {
      renderer.autoClear = false;
      renderer.render(spray.scene, camera);
    }
    if (night.on < 0.01 && party.on < 0.01) return;
    renderer.autoClear = false;
    // the drawn looks leave no depth behind, so lay it down again to keep the light behind the truck behind it
    if (style !== 'real') {
      renderer.clearDepth();
      scene.overrideMaterial = solid;
      renderer.render(scene, camera);
      scene.overrideMaterial = null;
    }
    if (night.on >= 0.01) renderer.render(lights.scene, camera);
    if (party.on >= 0.01) renderer.render(ball.scene, camera);
  }
  function drawTruck(away) {
    if (style === 'real') {
      renderer.autoClear = false;
      renderer.clear();
      renderer.render(ground.scene, camera);
      renderer.render(scene, camera);
      return;
    }
    const simple = style === 'simple' ? 1 : 0,
      inside = engine.visible;
    renderer.autoClear = false;
    renderer.clear();
    renderer.render(ground.scene, camera);
    if (simple && !bare) {
      car.visible = engine.visible = false;
      renderer.render(scene, camera);
      car.visible = true;
      engine.visible = inside;
    }
    if (!bare)
      pen.draw(scene, camera, car, [engine, floor], {
        simple,
        soft: 1,
        fill: Math.max(0, 1 - now.ghost * 1.4),
        line: 1 - now.ghost * 0.8,
        away,
      });
    if (inside)
      pen.draw(scene, camera, shop, [car, floor], {
        simple,
        soft: 0,
        fill: Math.min(1, now.ghost * 1.6),
        line: Math.min(1, now.ghost * 1.6),
        fine: bare ? 0.16 : 1,
        away,
      });
  }
  // the chameleon on the side window plays once when you come round to it, and again the next time you move the truck. It stops
  // by itself in under five seconds, and holds still for anyone who asked for less motion.
  let kaf = null;
  parts.get('window-stickers').traverse((o) => {
    if (o.userData.play) kaf = { ...o.userData.play, began: Number.NEGATIVE_INFINITY };
  });
  const LASTS = (KAF.frames / KAF.rate) * 1000;
  function playKaf(t) {
    if (!kaf || calm || trip || ride || live.get('window-stickers').gone > 0.5) return 0;
    const beside = mode.startsWith('outside') && Math.sin(now.a) > 0.3;
    if (beside && t - kaf.began > LASTS + 3000) kaf.began = t;
    const since = t - kaf.began;
    kaf.show(kafAt(since / 1000));
    return since < LASTS ? 1 : 0;
  }
  function frame(t) {
    // the browser can stamp a frame earlier than the moment it was asked for, and time must not run backward
    const dt = Math.min(0.05, Math.max(0, (t - last) / 1000));
    last = t;
    const e1 = calm ? 1 : 1 - Math.exp(-dt * 4.2);
    let far = 0;
    const ease = (o, k2, v, by = e1) => {
      const g = v - o[k2];
      o[k2] = Math.abs(g) >= 1e-4 ? o[k2] + g * by : v; // what has no value yet starts where it should be
      far = Math.max(far, Math.abs(v - o[k2]));
    };
    // the view follows a hand closely, and drifts when the page moves it
    const quick = calm ? 1 : 1 - Math.exp(-dt * (given ? 15 : 4.2));
    for (const k2 of Object.keys(now)) ease(now, k2, to[k2], quick);
    ease(sits, 'in', +!!sitting);
    ease(lens, 'fov', lens.to);
    ease(lens, 'in', +(lens.to !== FOV));
    far = Math.max(far, playKaf(t));
    if (trip) {
      far = 1;
      trip.time += dt;
      move();
    }
    if (ride && roll(dt)) far = 1;
    const box = { open };
    ease(box, 'open', openTo);
    open = box.open;
    ghost.value = now.ghost;
    for (const s of skins) s.depthWrite = now.ghost < 0.02;
    floor.material.opacity = 1 - now.ghost * 0.8;
    for (const s of swings.values()) ease(s, 'open', s.to);
    if (leaving) {
      far = 1;
      if (open < 0.02 && [...swings.values()].every((x) => Math.abs(x.open - x.to) < 0.02)) {
        const leave = leaving;
        leaving = null;
        leave(true);
      }
    }
    // a parts diagram shows the gear too, whether or not it is on the truck
    for (const [id, s] of swings)
      for (const g of s.groups)
        swingTo(
          g,
          s,
          s.comes && shownAnyway(s, g.userData.id)
            ? 1
            : s.goes && wanted(g.userData.id) && !asked.has(id)
              ? 0
              : openNow(id, swings),
          height.higher + height.tires + height.kneel * 0.23, // the boards stand by the rear door
        );
    for (const lift of lifts) lift.follow();
    ease(height, 'higher', height.to);
    ease(height, 'tires', height.tiresTo);
    height.kneelTo = kneelOf({
      hood: swings.get('hood').to === 1 && (whole || mode.startsWith('outside')),
      higher: height.to,
      low: LOW,
      jack: height.jack,
      was: height.kneelTo,
    });
    // air leaves slowly
    const sink = height.kneelTo - height.kneel;
    height.kneel = calm || Math.abs(sink) < 0.05 ? height.kneelTo : height.kneel + sink * (1 - Math.exp(-dt * 1.7));
    far = Math.max(far, Math.abs(height.kneelTo - height.kneel));
    const climb = height.upTo - height.up;
    height.up = calm || Math.abs(climb) < 1e-3 ? height.upTo : height.up + climb * (1 - Math.exp(-dt * 2.2));
    far = Math.max(far, Math.abs(height.upTo - height.up));
    ease(height, 'steer', height.steerTo);
    // it is lowered all the way before it is jacked up, and then the front wheels hang
    const mixed = (a, b) => a + (b - a) * height.up,
      stand = stance(mixed(height.higher, LOW), mixed(height.kneel, DROOP - LOW));
    if (!trip && !ride) {
      const at = jackedUp(height.up, height.tires);
      engine.position.set(0, at.y * 0.001, at.z * 0.001);
      engine.rotation.set(at.pitch, 0, 0);
    }
    root.position.y = (stand.y + height.tires) * 0.001;
    root.rotation.x = stand.pitch;
    root.updateWorldMatrix(true, false);
    stands.set({
      // close up on the engine, with the body out of sight, a stand would seem to hold up the engine
      up: mode.startsWith('outside') || mode === 'front' ? height.up : 0,
      tops: [-1, 1].map((s) => root.localToWorld(anchor.set(s * LIFT.x, LIFT.y, LIFT.z)).y),
      tires: height.tires,
    });
    ease(night, 'on', night.to);
    ease(night, 'dark', Math.max(night.to, party.to, dim));
    if (wash !== null) {
      far = 1;
      wash += dt;
      const water = washing(wash);
      swings.get('washers').to = +(wash < WASHED - 0.7);
      // with less motion the water shows, but it holds still
      spray.set(calm ? 1 : wash, water.spray, renderer.domElement.height);
      if (wash >= WASHED) wash = null;
    }
    ease(party, 'on', party.to);
    if (party.on > 0.01) {
      if (!calm) {
        party.time += dt;
        far = 1; // it keeps turning
      }
      mirrors.rotation.y = party.time * TURN;
    }
    scene.environmentIntensity = 1 - 0.7 * night.dark;
    for (const [i, l] of lamps.entries()) l.intensity = day[i] * (1 - 0.8 * night.dark);
    if (party.poured !== null) {
      party.poured = calm ? DONE : Math.min(DONE, party.poured + dt);
      if (!party.to && party.on < 0.01) party.poured = null; // the bottle goes back once the lights are out
      wine.set(party.poured);
    }
    ball.set(party.on, party.time, root.position.y, renderer.domElement.height, party.poured !== null);
    lights.set(night.on, root.position.y, engine, { dark: night.dark, flare: night.flare });
    ground.set(ride ? 1 : floorSeen({ mode, up: now.e, open }), night.dark);
    dirt.show(!!ride, style);
    if (ride) yard.light(ride.at, night.on, night.dark);
    engine.visible = now.ghost > 0.02;
    // from above, this piece of floor would hide the work, and the whole truck has a floor of its own
    if (bare && !laid.length) {
      const piece = live.get('body').to;
      piece.gone = +(to.e > 0.08 || (mode.startsWith('outside') && !piece.hot));
    }
    for (const p of live.values()) {
      for (const k2 of ['out', 'gone', 'hot', 'away']) ease(p, k2, p.to[k2]);
      ease(p, 'taken', +taken.has(p.g.userData.id));
      const o = p.g.userData.off,
        tier = staged ? tiers.get(p.g.userData.id) : null,
        far2 = Math.max(p.out, tier ? 0 : open) + (p.taken || 0) + (mode.startsWith('outside') ? 0 : p.gone * 0.5), // around the whole truck a part fades where it is, so nothing seems to move inside
        gone = Math.max(p.gone, p.taken ** 2 || 0, faded(tier, open, held));
      // one side at a time: the other side stays where it is
      if (p.to.side || p.to.gone || p.to.out || p.to.hot || p.gone + p.out < 0.01) p.side = p.to.side || 0;
      const alone = p.side ? p.out + (mode.startsWith('outside') ? 0 : p.gone * 0.5) : 0,
        both = far2 - alone;
      p.g.position.set(o.x * both, o.y * both, o.z * both);
      const went = tier && movedTo(tier, o, open);
      if (went) p.g.position.add(anchor.set(went.x, went.y, went.z));
      if (staged && held) {
        const stay = movedTo(held, NOWHERE, open);
        p.g.position.sub(anchor.set(stay.x, stay.y, stay.z));
      }
      if (p.place) p.g.position.addScaledVector(p.place, p.away);
      const wide = far2 + p.away * (p.spread || 0) + (went?.wide ?? 0);
      for (const wing of p.g.userData.wings || []) {
        const mine = p.side && p.side === wing.side ? alone : 0,
          across = wide - alone + mine;
        wing.g.position.x = wing.x * across + o.x * mine;
        wing.g.position.y = (wing.y || 0) * across + o.y * mine + (wing.g.userData.drop || 0);
        if (wing.side) {
          wing.g.position.z = (wing.z || 0) + o.z * mine;
          wing.g.visible = p.side !== wing.side || p.gone < 0.98;
        }
        const higher = (wing.ahead ? stand.front : stand.rear) - (ride?.at.bumps?.[wing.wheel] ?? 0) * 1000,
          angle = wing.ahead ? height.steer * LOCK : 0;
        if (!p.ride || (!higher && !angle && !wing.was)) {
          wing.g.matrixAutoUpdate = true; // straight ahead, it is where its position and its turning put it
          continue;
        }
        wing.was = higher || angle;
        wing.g.matrixAutoUpdate = false;
        wing.g.updateMatrix();
        rideOn(wing.g.matrix, row, p.ride, higher);
        if (angle && STEERS.includes(p.g.userData.id))
          wing.g.matrix.premultiply(steered(THREE, row, Math.sign(wing.g.scale.x), wing.g.position.z, angle));
        else if (angle && p.g.userData.id.startsWith('tie-rod'))
          wing.g.matrix.premultiply(row.makeTranslation(rodSlide(angle), 0, 0));
        wing.g.matrixWorldNeedsUpdate = true;
      }
      const all = p.side ? Math.max(p.taken ** 2 || 0, faded(tier, open, held)) : gone;
      p.g.visible =
        all <
        (style !== 'real' &&
        p.to.gone &&
        (corners.has(p.g.userData.id) || ['exhaust', 'tank'].includes(p.g.userData.id))
          ? 0.05
          : 0.98); // a fading shape would blank out the drawing behind it
      for (const s of p.mats) {
        const mine = !p.side || s.userData.side === p.side,
          hot = mine ? p.hot : 0,
          less = mine ? gone : all;
        s.userData.hot = hot;
        s.color.copy(s.userData.own).lerp(HOT, hot * 0.82);
        const own = s.userData.shine,
          { mix, strength, keep } = emits(own, hot, night.dark);
        s.emissive.copy(own?.color ?? HOT).lerp(HOT, mix);
        s.emissiveIntensity = strength;
        if (keep < 1) s.color.multiplyScalar(keep);
        const clear = less > 0.01 || s.userData.solid < 1;
        if (s.transparent !== clear) {
          s.transparent = clear;
          s.needsUpdate = true;
        }
        // from the seat you look through the windows, and a drawing would show them solid
        s.opacity =
          ride?.view.inside && ['glass', 'liftgate-glass'].includes(p.g.userData.id) && s.userData.solid < 1
            ? 0
            : s.userData.solid * (1 - less);
      }
    }
    for (const { id, o, lamp, spill } of glows) {
      const p = live.get(id);
      lamp.intensity =
        p.g.visible && (!spill.soft || party.poured !== null)
          ? spill.strength * night.dark * (1 - p.gone) * (1 - p.hot)
          : 0;
      if (lamp.intensity) o.localToWorld(lamp.position.set(0, spill.up, 0));
    }
    // the model sits in the part of the screen the words leave free
    const phone = w <= 760,
      home = whole || mode === 'inside',
      alone = noWords || !!sitting || !!ride; // no words beside it
    const open2 = edges && home && !alone ? room(edges, w, hgt) : null;
    const box2 = { side, drop };
    ease(box2, 'side', open2 ? open2.side : home || phone || alone ? 0 : 0.2);
    ease(
      box2,
      'drop',
      open2 ? open2.drop : alone ? 0 : home ? (!phone ? 0.1 : hgt > 700 ? 0.05 : -0.01) : phone ? 0.25 : 0,
    );
    side = box2.side;
    drop = box2.drop;
    camera.setViewOffset(w, hgt, -w * side, hgt * drop, w, hgt);
    const wide =
        open2?.far ??
        Math.max(
          1,
          (bare && home ? 1.5 : home ? (phone ? 1.06 : 1.55) : mode === 'car' ? 1.3 : 1.05) /
            (camera.aspect * (home || phone || alone ? 1 : 0.62)),
        ),
      close = whole || !SEEN.includes(mode) ? 1 : phone ? 1.45 : mode.startsWith('outside') && !alone ? 1.25 : 1, // a phone gives the model half the screen, and the panel covers the nose of the whole truck
      spread =
        staged && home
          ? (open2 && phone ? 0.85 : phone ? 0.9 : 1.05) * Math.min(1, open * 3)
          : open * (phone && home ? 0.5 : home ? 0.7 : 0.55),
      fitted = now.r * wide * close * (1 + spread),
      r = fitted + (now.r - fitted) * lens.in, // through the chase camera you stand where it is, whatever the screen
      lift = staged ? (home ? (phone && !open2 ? -0.8 : -0.35) * Math.min(1, open * 3) : 0) : open * 0.14,
      // a seat goes up and down with the body, and on stands the view goes up with the part of the truck it looks at
      risen =
        engine.position.y - now.z * Math.sin(engine.rotation.x) + root.position.y - now.z * Math.sin(root.rotation.x),
      carried = Math.max(sits.in * root.position.y, trip || ride ? 0 : height.up * risen);
    pixel = (2 * Math.max(r, 0.5) * Math.tan((lens.fov * Math.PI) / 360)) / hgt;
    // a narrow screen stands the camera a long way off, and nothing past its range is drawn
    const reach = Math.max(60, r + 20);
    if (camera.far !== reach || camera.fov !== lens.fov) {
      camera.far = reach;
      camera.fov = lens.fov;
      camera.updateProjectionMatrix();
    }
    camera.position.set(
      now.x + Math.sin(now.a) * Math.cos(now.e) * r,
      now.y + carried + Math.sin(now.e) * r,
      now.z + Math.cos(now.a) * Math.cos(now.e) * r,
    );
    // the view never goes down into a hill
    if (ride)
      camera.position.y = Math.max(camera.position.y, GROUND + groundAt(camera.position.x, camera.position.z) + 0.45);
    camera.lookAt(now.x, now.y + lift + carried, now.z);
    if (ride && !ride.view.r) onBoard();
    draw(r);
    if (follow && laid.length)
      follow(
        laid.map(({ mesh, at }) => {
          mesh.localToWorld(anchor.copy(at)).project(camera);
          return { x: ((anchor.x + 1) / 2) * w, y: ((1 - anchor.y) / 2) * hgt };
        }),
      );
    slow = far < 4e-4 ? slow + 1 : 0;
    if (slow > 3) running = false;
    else requestAnimationFrame(frame);
  }
  // One moment of driving. Returns whether anything still moves, so the picture can rest when the truck does.
  const roll = (dt) => {
    const { at, input, look: eyes, view } = ride,
      busy = input.gas || input.steer || input.brake;
    const way = road(at, {
      clear: (manual.levels.find((l) => l.usual).mm + height.higher + height.tires) / 1000,
      locked: ride.locked,
    });
    drive(at, input, dt, way);
    const hit = yard.step(at, dt, ride.strap, way);
    settle(at, dt);
    put({ ...at, steer: 0 }); // the front wheels are steered the way a job steers them, with everything joined to them
    height.steer = height.steerTo = at.steer / LOCK;
    turnInside(at.steer);
    ground.follow(at, night.on);
    lens.to = lensFor(view, camera.aspect);
    const much = scrape(at, input),
      [s, c] = [Math.sin(at.yaw), Math.cos(at.yaw)],
      spots = [AXLES[1], AXLES[0]].flatMap((z) =>
        [-0.82, 0.82].map((x) => [at.x + x * c + z * s, at.z - x * s + z * c]),
      ),
      under = spots.map(([x, z]) => surfaceAt(x, z)),
      rut = under.includes('mud') ? 0.9 : under.includes('dirt') ? 0.4 : 0;
    // a hard start spins the back wheels alone in the picture
    ground.mark(spots.slice(0, at.slide || rut ? 4 : 2), Math.max(much, rut));
    // a wheel that spins throws the dirt behind it, and so does driving fast over it
    for (const [i, [x, z]] of WHEELS.entries()) {
      const spot = spotOf(at, x, z),
        spin = at.air[i] ? 0 : Math.abs(way.slip[i] * input.gas) / 16,
        fast = surfaceAt(...spot) === 'dirt' && i > 1 ? Math.min(0.5, Math.abs(at.speed) / 16) : 0,
        fling = Math.max(spin, fast);
      if (fling) dust.kick([spot], fling * Math.min(1, dt * 40), at.yaw + ((input.gas || at.speed) < 0 ? 0 : Math.PI));
    }
    if (much) dust.kick(spots, much * Math.min(1, dt * 40), at.yaw + (at.speed > 0 ? Math.PI : 0));
    const airborne = dust.drift(dt, night.dark, renderer.domElement.height);
    // looking around is for as long as you hold it: driving on, the view comes back to the front
    ride.idle += dt;
    if (!fingers.size && ride.idle > 1.2 && Math.abs(at.speed) > 1) {
      const back = Math.exp(-dt * 2.5);
      eyes.a *= back;
      eyes.e *= back;
    }
    // the view behind swings round a moment after the truck
    const turn = (at.yaw - ride.yaw) * (calm ? 1 : 1 - Math.exp(-dt * 4));
    ride.yaw += turn;
    if (view.r) {
      const a = ride.yaw + Math.PI + eyes.a,
        load = +(ride.strap?.end === 'back');
      // with something on the strap behind, the view backs up to take it in
      ride.load += (load - ride.load) * (calm ? 1 : 1 - Math.exp(-dt * 2.5));
      if (Math.abs(load - ride.load) < 1e-3) ride.load = load;
      const e = Math.min(1.45, Math.max(0.03, view.e + eyes.e + ride.load * 0.3));
      Object.assign(now, {
        x: at.x,
        y: view.up + at.heave + at.y,
        z: at.z,
        a,
        e,
        r: view.r * ride.near * (1 + ride.load * 0.95),
        ghost: 1,
      });
      // back a little more the faster it goes
      const ahead = 0.5 - ride.load * 3.2;
      now.x += Math.sin(at.yaw) * ahead;
      now.z += Math.cos(at.yaw) * ahead;
      if (!calm) now.r *= 1 + Math.abs(at.speed) * 0.008;
    } else Object.assign(now, { x: at.x, y: 0, z: at.z, a: at.yaw + Math.PI, e: 0.1, r: 1 });
    Object.assign(to, now);
    onDrive({
      speed: at.speed,
      down: yard.down(),
      hit,
      wants: way.wants,
      mud: way.mud > 1,
      wheels: at.air.map((a, i) => (way.slip[i] && input.gas ? 'spins' : a ? 'air' : '')),
      locked: ride.locked,
      hooked: !!ride.strap,
      onTrail: at.z > START.z - 6,
    });
    return (
      busy ||
      airborne ||
      ride.load % 1 ||
      !at.calm ||
      !still(at) ||
      !yard.still() ||
      Math.abs(turn) > 1e-5 ||
      !!at.steer
    );
  };
  // from a place on the truck, which moves and leans with it
  const onBoard = () => {
    const { at, view, look: eyes } = ride,
      a = at.yaw + Math.PI + view.a + eyes.a,
      e = Math.min(1.3, Math.max(-1.2, view.e + eyes.e)) + at.pitch + at.tilt.pitch * Math.cos(eyes.a);
    camera.position.copy(root.localToWorld(anchor.set(view.x * 1000, view.y * 1000, view.z * 1000)));
    camera.lookAt(
      anchor.set(-Math.sin(a) * Math.cos(e), -Math.sin(e), -Math.cos(a) * Math.cos(e)).add(camera.position),
    );
    camera.rotateZ(-at.tilt.roll * Math.cos(view.a + eyes.a)); // you lean with the truck
  };
  // the truck goes back to its place and everything in the yard is put away
  const park = () => {
    if (!ride) return;
    ride = null;
    yard.show(false);
    ground.follow(null);
    dust.set('', 0, 0, 1);
    put(parked());
    turnInside(0);
    height.steer = height.steerTo = 0;
    const { at, r, a, e } = seat();
    Object.assign(now, { x: at[0], y: at[1], z: at[2], r: r * 1.15, a, e, ghost: 1 });
    Object.assign(to, now, { r });
    lens.fov = lens.to = FOV;
    lens.in = 0;
    placed();
    wake();
  };
  // one moment of a trip
  const move = () => {
    const { way, time, show } = trip,
      out = way === 'out',
      at = out ? departure(time) : arrival(time);
    put(at);
    // driving off, the marks it left are still there, and fade
    ground.at(at, out ? END : time, out ? Math.max(0, 1 - time / 0.9) : 1);
    if (show) {
      night.on = shine(time);
      night.flare = flare(time);
      lights.wink(...wink(time));
    }
    dust.set(way, time, night.dark, renderer.domElement.height);
    if (time >= trip.end) land(true);
  };
  // the end of a trip, or the moment someone wants to get on with it: the truck stands in its place
  const land = (there = false) => {
    if (leaving) {
      const leave = leaving;
      leaving = null;
      leave(false);
    }
    if (!trip) return;
    const { way, show, done, settle } = trip;
    trip = null;
    dust.set('', 0, 0, 1);
    const at = arrival(END);
    put({ ...at, turn: 0 });
    ground.at(at, END);
    if (show) night.on = night.flare = 0;
    lights.wink(1, 1);
    if (settle) {
      const { r, a, e } = seat();
      Object.assign(to, { r, a, e });
    }
    wake();
    done?.(there && way === 'out');
  };
  let given = null,
    panned = false,
    sitting = null;
  const sits = { in: 0 };
  const go = (way, more) => {
    trip = { way, time: 0, end: way === 'out' ? AWAY : more.show ? SHOW : END, ...more };
    move();
    wake();
  };
  // the truck's own parts are on it before it moves, not fading in on the way
  const assemble = () => {
    for (const p of live.values()) Object.assign(p, p.to);
    for (const s of swings.values()) s.open = s.to;
    height.higher = height.to;
    height.tires = height.tiresTo;
    height.kneel = height.kneelTo;
    height.up = height.upTo;
    height.steer = height.steerTo;
  };
  // nothing stays open on the move, and the gear it carries stays on
  const shutAll = () => {
    const gear = manual.parts.filter((p) => wearing.carried?.includes(p.id)).flatMap((p) => p.opens || []);
    for (const id of toShut(swings, gear)) swings.get(id).to = 0;
  };
  // full: the home page has no panel beside the 3D, so the truck sits in the middle
  // a phone is too narrow to come closer
  const seat = () => ({ ...VIEWS[mode], ...(whole && innerWidth > 760 && VIEWS[mode].rest) });
  const look = (v, full = v === 'home') => {
    if (mode === v && whole === full) return;
    if (mode !== v) {
      land();
      park();
    }
    placed();
    mode = v;
    whole = full;
    closeUp = false;
    lens.to = FOV;
    scene.environmentRotation.x = v.startsWith('outside') ? 0 : Math.PI; // the lamps hang overhead for the body, and lie on the floor for the work below
    const s = seat();
    [to.x, to.y, to.z] = s.at;
    Object.assign(to, { r: s.r, e: s.e, ghost: s.ghost });
    to.a = s.a + Math.round((now.a - s.a) / (Math.PI * 2)) * Math.PI * 2;
    wake();
  };
  // Moving the view by hand. given is where the page had put it, for Reset; it is empty until someone moves the view.
  let pixel = 0.001, // meters for each pixel
    noWords = false,
    sliding = false; // what a plain drag does
  // called before the view moves, so that Reset has the place it moved from
  const byHand = (slid = false) => {
    given ??= { ...to, fov: lens.to };
    panned ||= slid;
    onView();
    wake();
  };
  const placed = () => {
    given = sitting = null;
    panned = false;
    onView();
  };
  const zoom = (by) => {
    if (ride) {
      ride.near = Math.min(2.4, Math.max(0.55, ride.near * by));
      return wake();
    }
    byHand(!!sitting);
    if (sitting) step(to, -Math.log(by) * 0.9, 0);
    else to.r = Math.min(FAR, Math.max(NEAR, to.r * by));
  };
  const drag = (dx, dy, slide) => {
    if (ride) {
      const way = ride.view.r ? -1.4 : 1;
      ride.look.a += dx * 0.004 * way;
      ride.look.e -= dy * 0.004 * way;
      ride.idle = 0;
      return wake();
    }
    byHand(slide);
    if (slide) pan(to, dx, dy, pixel, !!sitting);
    else if (sitting) gaze(to, dx, dy);
    else {
      to.a -= dx * 0.006;
      to.e = Math.min(1.5, Math.max(-1.5, to.e + dy * 0.005));
    }
  };
  // a step can ask for its own side of the machine; the next one goes back to the usual view
  let aimed = false,
    closeUp = false;
  const aim = (v) => {
    const s = VIEWS[mode];
    if (!v && !aimed && !panned) return;
    if (panned) Object.assign(to, { x: given.x, y: given.y, z: given.z });
    placed();
    aimed = !!v;
    const [a, e, r] = v || [s.a, s.e, s.r];
    to.a = a + Math.round((now.a - a) / (Math.PI * 2)) * Math.PI * 2;
    to.e = e;
    to.r = r;
    wake();
  };
  const each = (f) => {
    laid = [];
    height.upTo = height.steerTo = 0; // only a job puts it on stands
    for (const [id, p] of live) {
      p.to.away = p.to.side = 0;
      f(id, p.to);
    }
    wake();
  };

  // drag to turn, wheel or pinch to come closer, tap a part to ask about it
  const hingeOf = new Map([...swings].flatMap(([name, s]) => s.groups.map((g) => [g, name])));
  const ray = new THREE.Raycaster(),
    pt = new THREE.Vector2(),
    fingers = new Map();
  let moved = 0,
    gap = 0,
    mid = null;
  const hit = (e) => {
    if (now.ghost < 0.5 || ride) return null;
    pt.set((e.clientX / w) * 2 - 1, 1 - (e.clientY / hgt) * 2);
    ray.setFromCamera(pt, camera);
    // a ray also hits what is put away, like the roof box, so look at whether anything around it is hidden
    const shown = (o) => !o || (o.visible && shown(o.parent));
    const at = ray.intersectObject(root, true).find((x) => {
      const p = live.get(x.object.userData.part);
      return p && p.to.gone < 0.5 && !taken.has(x.object.userData.part) && shown(x.object);
    });
    if (!at) return undefined;
    const names = [];
    for (let o = at.object; o; o = o.parent) if (hingeOf.has(o)) names.push(hingeOf.get(o));
    // in pieces, or close up on one job, nothing swings
    const whole = mode.startsWith('outside') && openTo === 0;
    return {
      id: at.object.userData.part,
      hinge: whole ? touched(names) : null,
      x: root.worldToLocal(at.point).x * 0.001,
    };
  };
  canvas.addEventListener('pointerdown', (e) => {
    land();
    fingers.set(e.pointerId, e);
    tag.classList.remove('on');
    if (fingers.size === 1) moved = 0;
    const [p, q] = [...fingers.values()];
    gap = q ? Math.hypot(p.clientX - q.clientX, p.clientY - q.clientY) : 0;
    mid = q && { x: (p.clientX + q.clientX) / 2, y: (p.clientY + q.clientY) / 2 };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    const was = fingers.get(e.pointerId);
    if (!was) {
      const on = e.pointerType === 'mouse' ? hit(e) : null;
      tag.classList.toggle('on', !!on);
      canvas.style.cursor = on ? 'pointer' : '';
      if (on) {
        tag.textContent = name(on);
        tag.style.transform = `translate(${Math.min(e.clientX + 14, w - 190)}px, ${e.clientY + 16}px)`;
      }
      return;
    }
    const dx = e.clientX - was.clientX,
      dy = e.clientY - was.clientY;
    moved += Math.abs(dx) + Math.abs(dy);
    fingers.set(e.pointerId, e);
    if (fingers.size === 2) {
      const [p, q] = [...fingers.values()],
        g = Math.hypot(p.clientX - q.clientX, p.clientY - q.clientY);
      const at = { x: (p.clientX + q.clientX) / 2, y: (p.clientY + q.clientY) / 2 };
      if (gap) {
        zoom(gap / g);
        drag(at.x - mid.x, at.y - mid.y, true);
      }
      gap = g;
      mid = at;
    } else if (dx || dy) drag(dx, dy, sliding !== (e.shiftKey || (e.buttons & 6) > 0));
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault()); // the right button slides the view
  const up = (e) => {
    const tap = fingers.has(e.pointerId) && moved < 6 && e.type === 'pointerup' && e.button === 0 && fingers.size === 1;
    fingers.delete(e.pointerId);
    gap = 0;
    if (tap) {
      const on = hit(e);
      if (on !== null && !ride) pick(on, !!live.get(on?.id)?.to.hot, e);
    }
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', () => tag.classList.remove('on'));
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      zoom(Math.exp(e.deltaY * (e.ctrlKey ? 0.01 : 0.0012))); // a pinch on a trackpad comes as a small wheel turn with ctrl
    },
    { passive: false },
  );
  new ResizeObserver(fit).observe(canvas);
  fit();

  return {
    look,
    aim,
    // Roll the truck in, with its lights. It is drawn once where it will stop, so the graphics card has everything ready and no
    // frame is late. done() is the end.
    async arrive({ show, done }) {
      if (calm || !mode.startsWith('outside')) return done();
      const { r, a, e } = VIEWS[mode]; // it drives into a wide view, and the camera comes closer once it stops
      Object.assign(to, { r, a, e });
      Object.assign(now, to);
      assemble();
      if (show) night.on = night.flare = 0.02;
      dust.set('in', 1, 0, renderer.domElement.height);
      wake();
      await new Promise((ready) => requestAnimationFrame(() => requestAnimationFrame(ready)));
      Object.assign(now, to, { e: to.e * 0.55, r: to.r * 0.94 }); // the camera starts low and rises as it stops
      go('in', { show, done, settle: true });
      // the page shows the 3D when this is over, so wait until the picture of the parked truck has been drawn over
      await new Promise((ready) => requestAnimationFrame(() => requestAnimationFrame(ready)));
    },
    // Another truck: this one drives off, dress() changes what is on it out of sight, and it rolls back in.
    swap(dress) {
      land();
      park();
      const change = (away) => {
        dress();
        this.show();
        assemble(); // the new parts are on it at once: a wheel must never be seen flying to its place
        if (away) go('in', {});
        else wake();
      };
      if (calm || !mode.startsWith('outside')) return change(false);
      shutAll();
      openTo = 0;
      leaving = (ready) => (ready ? go('out', { done: change }) : change(false));
      wake();
    },
    land: () => land(),
    // Drive the truck around the yard, from one of the views in drive.js. input is what the driver does.
    drive(id) {
      const view = RIDES.find((v) => v.id === id);
      if (!ride) {
        if (!mode.startsWith('outside')) look('outside', true);
        land();
        placed();
        openTo = 0;
        taken.clear();
        shutAll();
        this.show([]);
        yard.setUp();
        yard.show(true);
        ride = {
          at: parked(),
          yaw: 0,
          near: 1,
          input: { gas: 0, steer: 0, brake: false },
          locked: false,
          strap: null,
          load: 0,
        };
        settle(ride.at, 0);
      }
      Object.assign(ride, { view, look: { a: 0, e: 0 }, idle: 0 });
      lens.to = lensFor(view, camera.aspect);
      onView();
      wake();
    },
    driving: () => ride?.view.id ?? '',
    steer(input) {
      if (!ride) return;
      Object.assign(ride.input, input);
      wake();
    },
    lock(on) {
      if (ride) ride.locked = on;
      wake();
    },
    // hook the strap to the nearest thing, or take it off. Returns whether it is on.
    hook() {
      if (!ride) return false;
      ride.strap = ride.strap ? null : hookUp(ride.at, yard.things);
      wake();
      return !!ride.strap;
    },
    // straight to the start of the trail, or back to the yard
    goTo(trail) {
      if (!ride) return;
      Object.assign(ride.at, parked(), { y: 0, tilt: { pitch: 0, roll: 0 } }, trail ? START : {});
      settle(ride.at, 0);
      Object.assign(ride, { yaw: ride.at.yaw, strap: null, look: { a: 0, e: 0 } });
      wake();
    },
    setUpYard() {
      if (ride) ride.strap = null;
      yard.setUp();
      wake();
    },
    park,
    settle() {
      assemble();
      wake();
    },
    view: () => mode,
    arriving: () => !!(trip || leaving),
    // face a side of the truck; near moves the camera in on one spot, and the next turn moves it back out
    turn(a, e, near = null, fov = FOV) {
      const away = closeUp || panned || sitting;
      placed();
      lens.to = fov;
      if (near || away) {
        const [x, y, z] = VIEWS[mode].at;
        Object.assign(to, near || { x, y, z, r: seat().r });
      }
      closeUp = !!near;
      to.a = a + Math.round((now.a - a) / (Math.PI * 2)) * Math.PI * 2;
      to.e = e;
      wake();
    },
    drag,
    zoom,
    // walk from a seat, or slide the view
    step(ahead, right) {
      byHand(true);
      if (sitting) step(to, ahead * 0.06, right * 0.06);
      else pan(to, -right * 40, ahead * 40, pixel);
    },
    slides(on) {
      sliding = on;
    },
    // the words beside the 3D are put away, so the truck takes the whole screen
    alone(on) {
      noWords = on;
      wake();
    },
    sit(id) {
      if (!mode.startsWith('outside')) look('outside', true);
      land();
      placed();
      const { name: _, ...at } = SEATS[id];
      Object.assign(to, at, { a: at.a + Math.round((now.a - at.a) / (Math.PI * 2)) * Math.PI * 2 });
      lens.to = EYES;
      sitting = id;
      closeUp = true;
      onView();
      wake();
    },
    seat: () => sitting,
    strayed: () => !!given,
    // back to where the page had put the view
    reset() {
      if (!given) return;
      const { fov, ...at } = given,
        where = sitting;
      Object.assign(to, at);
      lens.to = fov;
      placed();
      sitting = where;
      onView();
      wake();
    },
    // out of the seat, to the usual view of the truck
    getOut() {
      if (sitting) this.turn(seat().a, seat().e);
    },
    style(v) {
      style = v;
      wake();
    },
    // stops: in modules, then assemblies, then parts; without it, every part moves a little way out. hold is the part to stay with.
    apart(v, { stops = false, hold = null } = {}) {
      if (v > 0) {
        staged = stops && tiers.size > 0;
        held = tiers.get(hold) ?? null;
      }
      openTo = v;
      wake();
    },
    // a new part takes the place of the old ones it replaces
    wear(worn) {
      wearing = worn;
      parts.get('liftgate').traverse((o) => o.userData.say?.(worn.tag));
      if (worn.fitted.has('window-stickers')) kaf?.load(wake);
      for (const [id, p] of live)
        for (const s of p.mats)
          if (s.userData.finish) {
            s.userData.plain ??= s.userData.own.getHex();
            s.userData.own.set(worn.finish?.[id] ?? s.userData.plain);
          }
      wake();
    },
    // open or shut any of the hinges; the 3D then shows what is behind them
    open(ids, on) {
      const up = [...swings].filter(([, s]) => s.to).map(([id]) => id);
      for (const id of clashes(ids, on, up)) swings.get(id).to = 0;
      for (const id of needs(ids, on)) swings.get(id).to = 1;
      for (const id of ids) {
        swings.get(id).to = +on;
        asked.add(id);
      }
      if (mode.startsWith('outside')) this.show();
      wake();
    },
    // one part by itself, off the truck or back on it
    take(id, off) {
      if (off) taken.add(id);
      else taken.delete(id);
      wake();
    },
    // the sides of the screen the words cover, in pixels, or null for the usual place
    leave(sides) {
      edges = sides;
      wake();
    },
    isTaken: (id) => taken.has(id),
    takenOff: () => [...taken],
    putBack() {
      taken.clear();
      wake();
    },
    isOpen: (ids) => ids.every((id) => swings.get(id).to === 1),
    // the headlights, fog lights and tail lights, with the room dark around them
    light(on) {
      night.to = +on;
      wake();
    },
    isLit: () => night.to === 1,
    // run the headlight washers once
    wash() {
      wash = 0;
      wake();
    },
    // darken the room so a small lamp shows
    dim(on) {
      dim = 0.8 * on;
      wake();
    },
    isDim: () => dim > 0,
    // the mirror ball and the string lights, in a dark room
    party(on, withWine = false) {
      party.to = +on;
      if (on && withWine !== (party.poured !== null)) {
        party.poured = withWine ? 0 : null;
        wine.set(party.poured);
      }
      wake();
    },
    isParty: () => party.to === 1,
    isWine: () => party.to === 1 && party.poured !== null,
    fogs: (color) => {
      lights.fogs(color);
      parts.get('grille').traverse((o) => o.userData.piece === 'fog light' && tintFog(o.material, color));
      wake();
    },
    // jack mode: the air suspension is off, so the truck stays at the height it has
    jack(on) {
      height.jack = on;
      wake();
    },
    // how much higher the body stands than usual, in millimeters
    raise(mm) {
      height.to = mm;
      wake();
    },
    stand(mm) {
      height.tiresTo = mm;
      wake();
    },
    // Lay out the parts of a diagram. at says where each one is: on, out, or gone. camera is set when it should move: aim is the side to look from, and close is a spot to look at instead of the whole assembly.
    diagram(items, at, camera) {
      each((_, p) => {
        Object.assign(p, { gone: 1, out: 0, hot: 0 });
      });
      const all = new THREE.Box3(),
        some = at.includes('on') || at.includes('gone');
      for (const [i, { part, away, spread = 1 }] of items.entries()) {
        const p = live.get(part),
          { off, wings = [] } = p.g.userData;
        Object.assign(p.to, { gone: +(at[i] === 'gone'), away: +(at[i] === 'out'), hot: +(some && at[i] === 'out') });
        p.place = away ? new THREE.Vector3(...away) : off.clone();
        p.spread = spread;
        const moved = rest.get(part).clone().translate(p.place.clone().multiplyScalar(0.001));
        for (const wing of wings)
          all.union(moved.clone().translate(anchor.set(wing.x, wing.y || 0, 0).multiplyScalar(0.001 * spread)));
        all.union(moved);
        let first = null;
        p.g.traverse((o) => {
          if (!first && o.isMesh) first = o;
        });
        if (!some) laid.push({ mesh: first, at: centerOf(first.geometry) });
      }
      if (!camera) return;
      placed();
      const {
        aim: [a, e],
        close,
      } = camera;
      Object.assign(to, close || frameOf(all), { a: a + Math.round((now.a - a) / (Math.PI * 2)) * Math.PI * 2, e });
      if (some) to.r *= 0.85; // only one piece is out at a time, so it can come closer
    },
    spreadOut(v) {
      for (const p of live.values()) if (p.place && p.to.gone < 1) p.to.away = v;
      wake();
    },
    point(id) {
      for (const [x, p] of live) p.to.hot = +(x === id);
      wake();
    },
    follow(f) {
      follow = f;
    },
    // the owner's color, or the plain silver of the stock truck
    paint(color) {
      for (const p of live.values())
        for (const s of p.mats) if (s.userData.paint) s.userData.own.set(color || s.userData.paint);
      wake();
    },
    show(ids = shown) {
      if (ids.join() !== shown.join()) asked.clear();
      shown = ids;
      const isNew = ids.some((id) => added.has(id) && !wearing.fitted.has(id));
      const isOld = ids.some((id) => wearing.replaced.has(id)); // asking about a stock part shows the stock truck
      const off = (id) => (added.has(id) ? isOld || !wearing.fitted.has(id) : !isOld && wearing.replaced.has(id));
      each((id, p) => {
        p.out = 0;
        p.gone = isNew ? +(removed.has(id) && id !== 'brace-bolts') : +off(id);
        p.hot = ids.includes(id) ? 1 : 0;
        if (p.hot && lifted.has(id)) p.out = lifted.get(id);
        // the pieces drawn for the jobs beside the driveshaft; the whole truck has its own floor and fuel tank
        if (mode.startsWith('outside') && ['body', 'tank'].includes(id) && !p.hot) p.gone = 1;
        if (['motor', 'locker'].includes(mode) && ['exhaust', 'tank'].includes(id) && !p.hot) p.gone = 1;
      });
      const covers = coversOf(manual.parts, ids);
      // the cabin shows only what is inside the doors
      const indoors = ['cabin', 'cargo'].includes(mode);
      if (indoors)
        each((id, p) => {
          if (!corners.has(id) && !p.hot) p.gone = 1;
        });
      const seen = mode.startsWith('outside') ? zonesOpen() : new Set();
      for (const part of zoned)
        live.get(part.id).to.gone = +(
          !fits(part.id, ids, wearing, swaps) ||
          tuckedAway(part, ids, indoors) ||
          (hiddenCorner(part, mode, ids, covers) &&
            !((seen.has(part.zone) || seen.has(part.id)) && !covers.has(part.id)))
        );
      if (isNew && ids.includes('hoses'))
        for (const [id, p] of live)
          if (added.has(id)) p.to.gone = +(id !== 'hoses');
          else p.to.gone = +(id === 'rubber');
      else if (isNew) live.get('hoses').to.gone = 1;
    },
    // what only surrounds the job stays out of the way until a step points at it; keeps are parts that always stay in view
    pose(steps, i, keeps = []) {
      const at = pose(steps, i);
      each((id, p) => Object.assign(p, at.get(id) ?? { gone: added.has(id) ? 1 : 0, out: 0, hot: 0 }));
      const { raised, steer } = setup(steps, i);
      height.upTo = +raised;
      height.steerTo = steer;
      if (i >= 0) for (const id of steps[i].shows || []) if (live.has(id)) live.get(id).to.hot = 1;
      for (const id of ['exhaust', 'tank']) live.get(id).to.gone = +!live.get(id).to.hot;
      // a corner part shows when the job handles it, or when the job's own view shows that corner
      const handled = [...new Set(steps.flatMap((x) => [...(x.takes || []), ...(x.shows || [])]))];
      const covers = coversOf(manual.parts, handled),
        now = steps[i]?.shows || [],
        seen = mode.startsWith('outside') ? zonesOpen() : new Set();
      for (const part of zoned) {
        const p = live.get(part.id).to;
        if (at.has(part.id) || keeps.includes(part.id)) continue;
        // on a bench job, whatever has not come off yet is still there to see
        if (keeps.length && steps.some((x) => x.takes?.includes(part.id))) continue;
        p.gone = +(
          !fits(part.id, handled, wearing, swaps) ||
          tuckedAway(part, handled, false) ||
          (hiddenCorner(part, mode, handled, covers, now) &&
            !((seen.has(part.zone) || seen.has(part.id)) && !covers.has(part.id)))
        );
        if (!steps.some((x) => (x.takes || []).includes(part.id)) && !SEEN.includes(mode) && !p.hot) p.gone = 1;
      }
      if (mode === 'manifold') for (const [id, p] of live) if (!corners.has(id)) p.to.gone = 1; // the driveline is far from this job
      wake();
    },
    job(gone, taking, back, shows = []) {
      each((id, p) => {
        p.gone = gone.includes(id) ? 1 : 0;
        p.out = !back && taking.includes(id) ? 1 : 0;
        p.hot = (!back && taking.includes(id)) || shows.includes(id) ? 1 : 0;
      });
    },
    still: () => !running,
    info: () => ({
      open,
      camera: camera.position.distanceTo(anchor.set(now.x, now.y, now.z)),
      calls: renderer.info.render.calls,
      tris: renderer.info.render.triangles,
      car: length,
    }),
  };
}
