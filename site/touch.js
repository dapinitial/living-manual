// touch.js: what a click on the truck does. Doors open, covers come off, and a seat is somewhere to sit.
// Pure functions, so the rules are tested without a browser.
const OPEN = ['Open it', 'Close it'],
  OFF = ['Take it off', 'Put it back'],
  ALL_OFF = ['Take them off', 'Put them back'];

// by hinge: its name, where you can get in once it is open, and what else has to move first
export const TOUCH = {
  hood: { name: 'Hood', says: OPEN },
  'door-front-left': { name: "Driver's door", says: OPEN, seat: 'driver' },
  'door-front-right': { name: "Front passenger's door", says: OPEN, seat: 'passenger' },
  'door-rear-left': { name: 'Back door, driver side', says: OPEN, seat: 'back' },
  'door-rear-right': { name: 'Back door, passenger side', says: OPEN, seat: 'back' },
  glass: { name: 'Hatch glass', says: OPEN },
  liftgate: { name: 'Rear hatch', says: OPEN, seat: 'cargo' },
  sunroof: { name: 'Sunroof', says: OPEN },
  'glove-box': { name: 'Glove box', says: OPEN },
  'seat-drawer': { name: 'Drawer under the seat', says: OPEN },
  'cargo-floor': { name: 'Spare tire cover', says: OPEN, opens: ['liftgate', 'mats-cargo', 'cargo-floor'] },
  covers: { name: 'Engine covers', says: ALL_OFF },
  'covers-timing': { name: 'Timing belt covers', says: ALL_OFF },
  emblem: { name: 'Grille emblem', says: OFF },
  panels: { name: 'Underbody panels', says: ALL_OFF },
};
// names is every hinge the clicked spot hangs on, nearest first
export const touched = (names) => names.find((n) => TOUCH[n]) ?? null;
export const words = (name, on) => TOUCH[name].says[+on];

// x is how far to the driver's side the click landed, in meters
export function seatAt(part, x) {
  if (['seats-front', 'seat-beads'].includes(part)) return x > 0 ? 'driver' : 'passenger';
  return part === 'seats-rear' ? 'back' : null;
}
