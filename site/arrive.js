// How a truck comes and goes on the home page. It rolls in from the side, brakes, swings its back round, and rocks on its
// springs as it stops. When another truck is picked, it drives off the other way. Everything here is worked out from the time
// alone, in meters, seconds and radians.
import { AXLE } from './corners.js';

const SPEED = 8.5; // about 19 mph
const GRIP = 9; // how hard it slows down, in meters per second, per second
const ROLL = 0.7; // seconds of rolling before the brakes
const HEADING = -0.85; // the way it travels: across the screen, seen from the usual side
const PULL = 8; // how hard it drives off
export const BRAKE = ROLL;
export const STOP = ROLL + SPEED / GRIP;
export const END = STOP + 1.3; // the body is still again
export const LIT = [STOP - 0.35, STOP + 2]; // its lights come on once all of it is in view
export const SHOW = LIT[1] + 0.4;
export const AWAY = 1.7; // it is out of sight
export const TIRE = 0.38;
export const AXLES = [AXLE.front / 1000, AXLE.rear / 1000];
const HALF_TRACK = 0.82;
const WAY = [Math.sin(HEADING), Math.cos(HEADING)];
const LONG = SPEED * ROLL + SPEED ** 2 / (2 * GRIP);

const clamp = (v) => Math.min(1, Math.max(0, v));
const smooth = (v) => clamp(v) ** 2 * (3 - 2 * clamp(v));
const STEP = 1 / 240;

// Where it is, which way it faces, how fast it goes, and how hard that pushes the body: dive is forward over the front wheels,
// lean is over to its right side.
function slide(t) {
  const braking = Math.min(t, STOP) - ROLL,
    gone = t < ROLL ? SPEED * t : SPEED * (ROLL + braking) - (GRIP * braking ** 2) / 2,
    left = Math.max(0, LONG - gone),
    // the back steps out just as the brakes go on
    swing = smooth((t - ROLL + 0.1) / (STOP - ROLL + 0.1)),
    yaw = swing === 1 ? 0 : HEADING * (1 - swing),
    slip = HEADING - yaw, // the angle between where it points and where it is going
    // the brakes go on over a moment, and are let off just before it stops, the way a good driver does
    push = t < STOP ? smooth(braking / 0.3) * (1 - 0.6 * smooth((t - STOP + 0.25) / 0.25)) : 0;
  return {
    x: -WAY[0] * left,
    z: -WAY[1] * left,
    yaw,
    // the front wheels point where the truck is going, then straighten
    steer: slip * 0.6 * (1 - swing),
    speed: t < ROLL ? SPEED : Math.max(0, SPEED - GRIP * braking),
    slip,
    hold: 1 - 0.45 * push, // the brakes slow the wheels more than the truck
    dive: push * Math.cos(slip),
    lean: -push * Math.sin(slip),
  };
}
function launch(t, was) {
  const yaw = HEADING * smooth(t / 1),
    speed = PULL * t,
    turning = was ? (yaw - was.yaw) / STEP : 0;
  return {
    x: (was?.x ?? 0) + speed * Math.sin(yaw) * STEP,
    z: (was?.z ?? 0) + speed * Math.cos(yaw) * STEP,
    yaw,
    steer: -0.3 * Math.sin(Math.PI * clamp(t / 1)),
    speed: speed + 2.5 * Math.exp(-4 * t) * clamp(t / 0.1), // the tires spin a little first
    slip: 0,
    hold: 1,
    dive: -0.75 * smooth(t / 0.15),
    lean: turning * speed * 0.09,
  };
}

// The body sits on springs. Each way it can move is a weight on a spring with a shock absorber: it goes past where the push puts
// it, comes back, and dies down. Worked out once, in small steps, so that the same moment always looks the same.
function ride(move, until, still) {
  const springs = {
    pitch: { most: 0.024, pace: 7.5, shock: 0.38, by: (at) => at.dive },
    roll: { most: 0.038, pace: 7, shock: 0.38, by: (at) => at.lean },
    heave: { most: -0.018, pace: 7.5, shock: 0.45, by: (at) => Math.hypot(at.dive, at.lean) },
  };
  const v = { pitch: 0, roll: 0, heave: 0 },
    now = { pitch: 0, roll: 0, heave: 0 },
    film = [];
  let turn = 0,
    was = null;
  for (let i = 0; i <= Math.ceil(until / STEP); i++) {
    const t = i * STEP,
      at = move(t, was);
    was = at;
    for (const [k, s] of Object.entries(springs)) {
      v[k] += (s.pace ** 2 * (s.most * s.by(at) - now[k]) - 2 * s.shock * s.pace * v[k]) * STEP;
      now[k] += v[k] * STEP;
    }
    turn += (at.speed * Math.cos(at.slip) * at.hold * STEP) / TIRE;
    const calm = still ? 1 - smooth((t - until + 0.5) / 0.5) : 1; // the last of the rocking dies out
    film.push({
      x: at.x,
      z: at.z,
      yaw: at.yaw,
      steer: at.steer,
      turn,
      pitch: now.pitch * calm,
      roll: now.roll * calm,
      heave: now.heave * calm,
    });
  }
  // the wheels come to rest the way they are drawn, so nothing moves when the trip is over
  if (still) for (const f of film) f.turn -= turn;
  // between two steps, part of each
  return (time) => {
    if (time >= until) return film.at(-1);
    const at = Math.min(film.length - 1, Math.max(0, time / STEP)),
      i = Math.min(film.length - 2, Math.floor(at)),
      [a, b] = [film[i], film[i + 1]];
    return Object.fromEntries(Object.keys(a).map((k) => [k, a[k] + (b[k] - a[k]) * (at - i)]));
  };
}
export const arrival = ride(slide, END, true);
export const departure = ride(launch, AWAY, false);

// how bright its lights are as it comes in
export const shine = (t) => smooth((t - LIT[0]) / 0.16) * (1 - smooth((t - LIT[1]) / 0.35));
// The fog lamps, left and right, take turns while the headlights hold steady. Each goes off less than twice a second, and fades
// as it does: anything over three flashes a second can set off a seizure.
const TURN = 0.7;
export const wink = (t) => {
  const since = t - LIT[0] - 0.35;
  if (since <= 0) return [1, 1];
  const swing = Math.sin((2 * Math.PI * since) / TURN),
    left = smooth(0.5 + 1.6 * swing);
  return [left, 1 - left];
};
// and how strong the lens flare is: one swell as they come on, then about half
export const flare = (t) => shine(t) * (1 - 0.5 * smooth((t - LIT[0] - 0.2) / 0.6));

// for the dust: where the truck is, and which way its tires push what they throw
export const sliding = (t) => ({ ...slide(t), push: HEADING });
export const departing = (t) => {
  const at = departure(t);
  return { ...at, push: at.yaw + Math.PI };
};

// the line each tire draws on the floor while it slides
export function marks(n = 40) {
  return AXLES.flatMap((z) =>
    [-HALF_TRACK, HALF_TRACK].map((x) => ({
      x,
      z,
      points: Array.from({ length: n + 1 }, (_, i) => {
        const when = BRAKE + ((STOP - BRAKE) * i) / n,
          at = slide(when),
          [c, s] = [Math.cos(at.yaw), Math.sin(at.yaw)];
        return { when, x: at.x + x * c + z * s, z: at.z - x * s + z * c, slip: Math.abs(at.slip) };
      }),
    })),
  );
}
