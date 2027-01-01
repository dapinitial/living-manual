// How the truck comes in when the home page opens: it rolls in from the side, the brakes go on, the back swings round, and it
// stops where it always stands. Everything here is worked out from the time alone, in meters, seconds and radians.
import { AXLE } from './corners.js';

const SPEED = 10; // about 22 mph
const GRIP = 9; // how hard it slows down, in meters per second, per second
const ROLL = 0.36; // seconds of rolling before the brakes
const HEADING = -0.85; // the way it travels: across the screen, seen from the usual side
const SETTLE = 1; // seconds for the body to stop moving on its springs
export const BRAKE = ROLL;
export const STOP = ROLL + SPEED / GRIP;
export const END = STOP + SETTLE;
export const TIRE = 0.38;
export const AXLES = [AXLE.front / 1000, AXLE.rear / 1000];
const HALF_TRACK = 0.82;
const WAY = [Math.sin(HEADING), Math.cos(HEADING)];
const LONG = SPEED * ROLL + SPEED ** 2 / (2 * GRIP);

const clamp = (v) => Math.min(1, Math.max(0, v));
const smooth = (v) => clamp(v) ** 2 * (3 - 2 * clamp(v));

export function arrival(time) {
  const t = Math.min(END, Math.max(0, time)),
    braking = Math.min(t, STOP) - ROLL,
    gone = t < ROLL ? SPEED * t : SPEED * (ROLL + braking) - (GRIP * braking ** 2) / 2,
    left = Math.max(0, LONG - gone);
  // the back steps out just as the brakes go on
  const swing = smooth((t - ROLL + 0.1) / (STOP - ROLL + 0.1)),
    yaw = swing === 1 ? 0 : HEADING * (1 - swing);
  // the body leans while it slows, then rocks back on its springs
  const after = clamp((t - STOP) / SETTLE),
    lean = smooth(braking / 0.3) * Math.exp(-4.5 * after) * Math.cos(8 * after) * (1 - after),
    held = smooth(braking / 0.12);
  const rolled = Math.min(t, ROLL) * SPEED,
    slid = gone - rolled;
  return {
    x: -WAY[0] * left,
    z: -WAY[1] * left,
    yaw,
    pitch: 0.02 * lean,
    roll: 0.03 * lean,
    // the front wheels point where the truck is going, then straighten
    steer: (HEADING - yaw) * 0.6 * (1 - swing),
    turn: (rolled + slid * 0.2) / TIRE,
    held: after ? 0 : held,
  };
}

// the line each tire draws on the floor while it slides
export function marks(n = 40) {
  return AXLES.flatMap((z) =>
    [-HALF_TRACK, HALF_TRACK].map((x) => ({
      x,
      z,
      points: Array.from({ length: n + 1 }, (_, i) => {
        const when = BRAKE + ((STOP - BRAKE) * i) / n,
          at = arrival(when),
          [c, s] = [Math.cos(at.yaw), Math.sin(at.yaw)];
        return { when, x: at.x + x * c + z * s, z: at.z - x * s + z * c, slip: Math.abs(HEADING - at.yaw) };
      }),
    })),
  );
}
