// The outside door handles: a bowed bar over a scooped recess, with a separate cap at the back end.
// The proportions are measured from photos of T1 doors, scaled to the door. They are estimates.
const LONG = 240, // the whole handle, cap included
  CAP = 38,
  SPLIT = -LONG / 2 + CAP,
  TALL = 18; // half of its height
const WIDE = 71, // half of the recess
  HIGH = 60,
  DEEP = 30;
export const HANDLE_Y = 602;

const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
const squash = (c, power) => Math.sign(c) * Math.abs(c) ** power;
// the outline of the recess as [z, y] around its middle: an oval with full corners
const RIM = steps(0, Math.PI * 2, 44)
  .slice(0, -1)
  .map((a) => [WIDE * squash(Math.cos(a), 0.8), HIGH * squash(Math.sin(a), 0.8)]);

// The opening to cut in the door, one test for each straight edge of the outline
export const handleHole = (z) =>
  RIM.map(([az, ay], i) => {
    const [bz, by] = RIM[(i + 1) % RIM.length];
    return (v) => (bz - az) * (v[1] - HANDLE_Y - ay) - (by - ay) * (v[2] - z - az);
  });

// how far the front of the handle stands off the paint, and how far its back does, t mm ahead of its middle
const round = (t) => Math.sqrt(Math.max(0, 1 - Math.max(0, (Math.abs(t) - LONG / 2 + 20) / 20) ** 2));
const face = (t) => 6 + (15 + 20 * Math.cos((Math.PI * t) / LONG)) * (0.25 + 0.75 * round(t));
const back = (t) => {
  const over = Math.min(1, Math.max(0, (WIDE + 4 - Math.abs(t)) / 26));
  return -1 + (face(t) - 15) * over * over * (3 - 2 * over);
};

export function buildHandles(THREE, { doors, flank, place, mesh, add, sides, hang }, { paint, trim, chrome }) {
  const bars = sides('door-handles'),
    buttons = sides('keyless-buttons'),
    locks = sides('door-lock');
  for (const d of doors) {
    const on = flank(d.side),
      at = d.handle,
      pick = (pair) => hang(pair[d.side > 0 ? 0 : 1], d.name);
    mesh(
      d.g,
      [1, 0.97, 0.9, 0.76, 0.5, 0.02].map((r) =>
        [...RIM, RIM[0]].map(([z, y]) => on(at + r * z, HANDLE_Y + r * y, -DEEP * (1 - r ** 3)).p.toArray()),
      ),
      paint,
    );
    // one length of the handle; r shrinks the end rows to a point, which closes the ends
    const length = (g, stops, piece) => {
      const rows = [[stops[0], 0.01], ...stops.map((t) => [t, 1]), [stops.at(-1), 0.01]];
      mesh(
        g,
        rows.map(([t, r]) => {
          const middle = (face(t) + back(t)) / 2,
            thick = (face(t) - back(t)) / 2,
            tall = TALL * (0.3 + 0.7 * round(t));
          return steps(-Math.PI, Math.PI, 14).map((a) =>
            on(
              at + t,
              HANDLE_Y + r * tall * squash(Math.sin(a), 0.75),
              middle + r * thick * squash(Math.cos(a), 0.75),
            ).p.toArray(),
          );
        }),
        paint,
      ).userData.piece = piece;
    };
    const bar = pick(bars);
    length(bar, [SPLIT + 1, -66, -50, -30, 0, 30, 50, 66, 84, 100, 110, 117, 120], 'handle');
    length(bar, [-120, -117, -110, -100, SPLIT - 1], 'cap');
    const disc = (g, r, deep, material, t, out) =>
      place(
        add(g, new THREE.CylinderGeometry(r, r, deep, 24).rotateX(Math.PI / 2), material),
        on,
        at + t,
        HANDLE_Y,
        out,
      );
    const press = SPLIT + 13;
    disc(pick(buttons), 7.5, 5, trim, press, face(press) - 1).userData.piece = 'button';
    if (d.side > 0 && d.name.includes('front')) {
      const g = pick(locks),
        t = SPLIT - 17,
        proud = face(SPLIT - 4) + 1; // level with the highest part of the cap it sits in
      disc(g, 11.5, 10, chrome, t, proud - 5).userData.piece = 'keyhole';
      place(add(g, new THREE.BoxGeometry(2.5, 11, 1), trim), on, at + t, HANDLE_Y, proud + 0.3);
    }
  }
}
