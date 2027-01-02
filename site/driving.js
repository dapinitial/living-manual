// driving.js: what the driver holds down. Keys on a computer and buttons on a phone end up as the same three things: gas, steering
// and the hand brake. app.js makes the buttons.
export const KEYS = {
  ArrowUp: 'go',
  KeyW: 'go',
  ArrowDown: 'back',
  KeyS: 'back',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'brake',
};
// the buttons to hold on a phone: steering under the left thumb and the pedals under the right
export const HOLDS = [
  { what: 'left', name: 'Steer left', sign: '\u2190', hand: 'left' },
  { what: 'right', name: 'Steer right', sign: '\u2192', hand: 'left' },
  { what: 'brake', name: 'Hand brake', sign: 'Slide', hand: 'right' },
  { what: 'back', name: 'Brake and reverse', sign: 'Back', hand: 'right' },
  { what: 'go', name: 'Go', sign: 'Go', hand: 'right' },
];
export function holds() {
  const by = new Map(); // which key or finger holds what
  const held = (what) => +[...by.values()].includes(what);
  return {
    down: (what, who) => by.set(who, what),
    up: (who) => by.delete(who),
    clear: () => by.clear(),
    input: () => ({ gas: held('go') - held('back'), steer: held('left') - held('right'), brake: !!held('brake') }),
  };
}
// one line for when the truck is hung up, naming the button that helps
export const helpFor = ({ wants, mud }) =>
  ({
    raise: 'The bottom is scraping. Raise it.',
    lock: mud ? 'The wheels are spinning in the mud. Lock the diffs.' : 'A wheel is up in the air. Lock the diffs.',
  })[wants] ?? '';
