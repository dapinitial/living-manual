// wine.js: the quiet evening in the back. The bottle from the glove box stands by the mug, and one glass is poured.
// Millimeters, same axes as driveline.js; time is in seconds. Where the bottle stands and how it pours are up to us.
const FLOOR = 294,
  MUG = [-95, -1795],
  REST = [45, -1792], // where the bottle stands
  TALL = 300,
  TILT = 1.9, // radians: past level, so a full bottle pours
  MOUTH = [MUG[0] + 23, 430], // where the mouth is while it pours
  LIP = [MOUTH[0] + 10 * Math.cos(Math.PI - TILT), MOUTH[1] - 10 * Math.sin(TILT)];
const LOW = 8,
  HIGH = 62; // how deep the wine gets in the mug
const DROP = 100;
const DRIFT = 25; // how far sideways the wine goes as it falls
const rise = (from, to, t) => {
  const k = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return k * k * (3 - 2 * k);
};
const line = (from, to, t) => Math.min(1, Math.max(0, (t - from) / (to - from)));
export const DONE = 11;
// tip: 0 standing, 1 pouring. head and tail are how far the two ends of the stream have fallen. level is how full the mug gets
export const pouring = (t) => ({
  tip: rise(2, 4.4, t) - rise(8.2, 10.4, t),
  head: line(4.3, 4.5, t),
  tail: line(8.3, 8.5, t),
  level: line(4.5, 8.5, t),
});

export function buildWine(THREE, parts) {
  const piece = (id, name) => {
    let found;
    parts.get(id).traverse((o) => {
      if (o.userData.piece === name) found = o;
    });
    return found;
  };
  const bottle = piece('wine-bottle', 'bottle of wine'),
    [inside, standing] = ['cork', 'cork on the floor'].map((n, i) => piece(i ? 'camp-drinks' : 'wine-bottle', n)),
    [coffee, wine, stream] = ['coffee', 'wine', 'stream'].map((n) => piece('camp-drinks', n)),
    home = { at: bottle.position.clone(), turn: bottle.rotation.z },
    mouth = new THREE.Vector2(),
    steps = stream.geometry.parameters.tubularSegments,
    each = stream.geometry.parameters.radialSegments * 6;
  const away = [];
  for (const id of ['camp-stove', 'camp-drinks'])
    parts.get(id).traverse((o) => o.userData.piece === 'put away' && away.push(o));
  // t is how long ago the evening began, and null puts everything back
  return {
    set(t) {
      const on = t !== null;
      inside.visible = coffee.visible = !on;
      for (const o of away) o.visible = !on;
      standing.visible = on;
      wine.visible = stream.visible = false;
      if (!on) {
        bottle.position.copy(home.at);
        bottle.rotation.z = home.turn;
        return;
      }
      const { tip, head, tail, level } = pouring(t),
        turn = TILT * tip;
      mouth.set(REST[0], FLOOR + TALL).lerp(new THREE.Vector2(...MOUTH), tip);
      mouth.y += 90 * Math.sin(Math.PI * tip); // up and over, not through the floor
      bottle.rotation.z = turn;
      bottle.position.set(
        mouth.x + TALL * Math.sin(turn),
        mouth.y - TALL * Math.cos(turn) - bottle.parent.position.y,
        REST[1] + (MUG[1] - REST[1]) * tip,
      );
      // these two are drawn from the bottom of the mug, in the middle
      const depth = LOW + (HIGH - LOW) * level;
      wine.visible = level > 0;
      wine.position.y = depth;
      stream.visible = head > 0 && tail < 1;
      const first = Math.floor(tail * steps);
      stream.geometry.setDrawRange(first * each, Math.max(1, Math.ceil(head * steps) - first) * each);
      stream.position.set(LIP[0] - MUG[0], LIP[1] - FLOOR, 0);
      stream.scale.y = (LIP[1] - FLOOR - depth) / DROP;
    },
  };
}
// the line the wine falls along, starting at the mouth of the bottle; it is stretched a little to reach the wine in the mug
export const fall = Array.from({ length: 11 }, (_, i) => [-DRIFT * Math.sqrt(i / 10), (-DROP * i) / 10, 0]);
