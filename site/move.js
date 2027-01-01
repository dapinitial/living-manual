// move.js: moving the view by hand. A view looks at the spot x, y, z from r meters away: a is the way around the truck and e is how
// far above level. From a seat r is almost nothing, so turning the view turns your head. Meters, same axes as driveline.js.
const held = (v, low, high) => Math.min(high, Math.max(low, v));
const AHEAD = Math.PI, // looking at the windshield
  CLOSE = 0.02;
const seat = (name, x, y, z, e = 0.12) => ({ name, x, y, z, r: CLOSE, a: AHEAD, e });
// where your eyes are. The heights and places are estimates, set from the seats in the drawing.
export const SEATS = {
  driver: seat('Driver', 0.37, 1.04, 0.17),
  passenger: seat('Passenger', -0.37, 1.04, 0.17),
  back: seat('Back seat', 0, 1.04, -0.5),
  cargo: seat('Cargo area', 0, 0.95, -1.45),
};
const ROOM = { x: [-0.62, 0.62], y: [0.5, 1.12], z: [-1.75, 0.62] }, // inside the cabin
  YARD = { x: [-3, 3], y: [-1, 3], z: [-4, 4] }; // around the truck
const keepIn = (to, box) => {
  for (const [k, [low, high]] of Object.entries(box)) to[k] = held(to[k], low, high);
};
// slide the view: the truck follows the hand. size is how many meters one pixel covers
export function pan(to, dx, dy, size, seated = false) {
  const { a, e } = to,
    across = -dx * size,
    up = dy * size;
  to.x += Math.cos(a) * across - Math.sin(a) * Math.sin(e) * up;
  to.y += Math.cos(e) * up;
  to.z += -Math.sin(a) * across - Math.cos(a) * Math.sin(e) * up;
  keepIn(to, seated ? ROOM : YARD);
}
// turn your head
export function gaze(to, dx, dy) {
  to.a += dx * 0.004;
  to.e = held(to.e - dy * 0.004, -1.4, 1.4);
}
// move the way you look, without going up or down
export function step(to, ahead, right) {
  to.x += -Math.sin(to.a) * ahead + Math.cos(to.a) * right;
  to.z += -Math.cos(to.a) * ahead - Math.sin(to.a) * right;
  keepIn(to, ROOM);
}
