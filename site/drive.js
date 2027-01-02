// drive.js: driving the truck around the yard. Made for fun and not measured: the speeds, the grip and the weight here are not
// facts about the truck. Meters, seconds, radians; yaw 0 faces +z, and left is +x, the driver side.
import { AXLES, TIRE } from './arrive.js';
import { SEATS } from './move.js';
import { LOCK } from './stands.js';

export const TOP = 18; // about 40 mph
const BACK = 6, // the most it backs up
  PULL = 6.5,
  BRAKES = 9, // all in meters per second, per second
  HAND = 7,
  DRAG = 1.1,
  GRIP = 7.5, // the hardest it corners
  LONG = AXLES[0] - AXLES[1],
  WEIGHT = 2400,
  STEP = 1 / 240;
// the body on its springs, the same way it rocks when it rolls in
const SPRINGS = {
  pitch: { most: 0.024, pace: 7.5, shock: 0.38 },
  roll: { most: 0.038, pace: 7, shock: 0.38 },
  heave: { most: -0.018, pace: 7.5, shock: 0.45 },
};
// How fast a wheel is drawn turning, in radians a second. It is true up to EVEN. Past that it is drawn slower than it goes, and
// never over MOST, because five spokes that turn too far between two pictures seem to stutter and then run backward.
const EVEN = 12,
  MOST = 20;
const seen = (v) => {
  const over = Math.abs(v) - EVEN;
  return over <= 0 ? v : Math.sign(v) * (EVEN + (MOST - EVEN) * (1 - Math.exp(-over / (MOST - EVEN))));
};
const held = (v, low, high) => Math.min(high, Math.max(low, v)),
  toward = (v, to, by) => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));

// where you watch from. An inside view sits in the truck at x, y, z; an outside one follows r meters behind.
export const VIEWS = [
  { id: 'behind', name: 'Behind', r: 9, e: 0.2, up: 0.7, fov: 48 },
  { id: 'driver', name: 'Driver', inside: true, ...pick(SEATS.driver), a: 0, e: 0.07, fov: 66 },
  { id: 'hood', name: 'Hood', x: 0, y: 0.98, z: 1.2, a: 0, e: 0.1, fov: 62 },
  { id: 'wheel', name: 'Wheel', x: 1.5, y: 0.12, z: 0.35, a: -0.12, e: 0.06, fov: 58 },
];
function pick({ x, y, z }) {
  return { x, y, z };
}

// how wide the lens is, in degrees from top to bottom: a tall, narrow screen needs a wider one to see the road
export const lensFor = ({ fov }, aspect) =>
  aspect >= 1 ? fov : Math.min(95, (Math.atan(Math.tan((fov * Math.PI) / 360) / aspect ** 0.75) * 360) / Math.PI);

// the truck in its place, standing still. speed is ahead and slide is to its left.
export const parked = () => ({
  x: 0,
  z: 0,
  yaw: 0,
  speed: 0,
  slide: 0,
  spin: 0,
  steer: 0,
  turn: 0,
  pitch: 0,
  roll: 0,
  heave: 0,
  rock: { pitch: 0, roll: 0, heave: 0 },
  turns: [0, 0, 0, 0], // how far each wheel is drawn to have turned
});
const EASY = { pull: 1, top: Number.POSITIVE_INFINITY, slope: 0, slip: [0, 0, 0, 0] }; // firm, flat ground
export const rest = (at) =>
  !at.speed && !at.slide && Object.keys(SPRINGS).every((k) => at[k] === 0 && at.rock[k] === 0);

// gas from -1 to 1, steer from -1 (right) to 1 (left), and the hand brake. road is what the ground does, from trail.js.
export function drive(at, input, dt, road = EASY) {
  if (!(dt > 0)) return; // the first picture after a rest can come at the very moment it was asked for
  const n = Math.max(1, Math.ceil(dt / STEP - 1e-6));
  for (let i = 0; i < n; i++) step(at, input, dt / n, road);
}
function step(at, { gas, steer, brake }, dt, road) {
  const fast = Math.abs(at.speed),
    was = at.speed;
  // at speed the wheels turn only as far as the tires can hold
  const most = Math.min(LOCK, Math.atan((LONG * GRIP * 1.3) / Math.max(0.1, fast * fast)));
  at.steer = toward(at.steer, steer * most, 1.7 * dt);
  if (gas && !(gas * at.speed < 0)) {
    const limit = gas > 0 ? TOP : BACK;
    at.speed += gas * PULL * Math.max(0, 1 - fast / limit) * dt;
  } else at.speed = toward(at.speed, 0, (gas ? BRAKES * Math.abs(gas) : DRAG + fast * 0.05) * dt);
  if (brake) at.speed = toward(at.speed, 0, HAND * dt);
  // a climb takes some of it back, but the truck never rolls away by itself
  if (road.slope && at.speed) {
    const by = -9.8 * road.slope * 0.45 * dt;
    at.speed = gas || Math.sign(at.speed + by) === Math.sign(at.speed) ? at.speed + by : 0;
  }
  if (Math.abs(at.speed) > road.top)
    at.speed = toward(at.speed, Math.sign(at.speed) * road.top, (road.bite ?? 14) * dt);
  const push = (at.speed - was) / dt;

  const hold = (brake ? 1.7 : 1) * GRIP,
    rate = held((at.speed * Math.tan(at.steer)) / LONG, -hold / Math.max(0.1, fast), hold / Math.max(0.1, fast)),
    by = rate * dt,
    [c, s] = [Math.cos(by), Math.sin(by)];
  // the truck turns under its own motion, and the tires pull it back in line; with the hand brake on they hardly do
  [at.speed, at.slide] = [at.speed * c + at.slide * s, at.slide * c - at.speed * s];
  at.slide *= Math.exp(-(brake ? 1.1 : 10) * dt);
  if (Math.abs(at.slide) < 0.004) at.slide = 0;
  if (brake && !gas && Math.abs(at.speed) < 0.3) at.slide = toward(at.slide, 0, HAND * dt);
  // it turns around its back wheels
  const back = -AXLES[1];
  at.x -= back * Math.sin(at.yaw);
  at.z -= back * Math.cos(at.yaw);
  at.yaw += by;
  at.spin = rate;
  const [sin, cos] = [Math.sin(at.yaw), Math.cos(at.yaw)];
  at.x += back * sin + (at.speed * sin + at.slide * cos) * dt;
  at.z += back * cos + (at.speed * cos - at.slide * sin) * dt;
  at.turn += (at.speed * dt) / TIRE;
  // a wheel with nothing to hold on to spins while you are on the gas
  for (let i = 0; i < 4; i++) at.turns[i] += seen(at.speed / TIRE + gas * road.slip[i]) * dt;

  const dive = held(-push / 9, -1, 1),
    lean = held(rate * at.speed * 0.11, -1, 1),
    by2 = { pitch: dive, roll: lean, heave: Math.hypot(dive, lean) };
  for (const [k, { most: far, pace, shock }] of Object.entries(SPRINGS)) {
    at.rock[k] += (pace ** 2 * (far * by2[k] - at[k]) - 2 * shock * pace * at.rock[k]) * dt;
    at[k] += at.rock[k] * dt;
    if (!at.speed && Math.abs(at[k]) < 1e-4 && Math.abs(at.rock[k]) < 1e-3) at[k] = at.rock[k] = 0;
  }
}

// how fast a spot on the truck moves over the ground. side and ahead are measured from the middle of the truck.
export function speedAt(at, side, ahead) {
  const left = at.slide + at.spin * (ahead - AXLES[1]),
    on = at.speed - at.spin * side,
    [s, c] = [Math.sin(at.yaw), Math.cos(at.yaw)];
  return { x: on * s + left * c, z: on * c - left * s };
}

// Something pushed back on the truck. push is in kilogram meters per second over the ground.
export function bump(at, push) {
  const [s, c] = [Math.sin(at.yaw), Math.cos(at.yaw)],
    ahead = (push.x * s + push.z * c) / WEIGHT,
    left = (push.x * c - push.z * s) / WEIGHT,
    kick = (v) => held(v * 0.16, -0.3, 0.3);
  // it can be stopped, but not thrown back the way it came
  at.speed = at.speed * ahead < 0 ? toward(at.speed, 0, Math.abs(ahead)) : at.speed + ahead;
  at.slide += left;
  at.rock.pitch = held(at.rock.pitch - kick(ahead), -0.5, 0.5);
  at.rock.roll = held(at.rock.roll - kick(left), -0.5, 0.5);
}

// how hard the tires scrape the ground, from 0 to 1: sliding, a locked brake, or a hard start
export const scrape = (at, { gas = 0, brake = false }) =>
  held(
    Math.max(
      (Math.abs(at.slide) - 0.9) / 2,
      brake && Math.abs(at.speed) > 1 ? 0.8 : 0,
      gas > 0.9 && at.speed >= 0 && at.speed < 2.5 && at.speed > 0.05 ? 0.6 : 0,
    ),
    0,
    1,
  );
