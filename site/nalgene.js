// nalgene.js: a 32 ounce Nalgene, narrow or wide mouth, drawn from the makers' sizes and two pictures the owner sent.
// Half widths and heights in millimeters, from the bottom of the bottle.
const SHAPE = {
  narrow: {
    body: [
      [0, 3],
      [38, 0],
      [44.5, 7],
      [44.5, 164],
      [42, 171],
      [20, 184],
      [18.5, 200],
    ],
    cap: [20, 199, 228],
    collar: [22.5, 194],
    top: 235,
    reach: 59,
    marks: [32, 15, 8],
  },
  wide: {
    body: [
      [0, 3],
      [36, 0],
      [44.5, 9],
      [44.5, 160],
      [41, 170],
      [33, 174],
      [32, 191],
    ],
    cap: [33.5, 189, 206],
    collar: [35, 179],
    top: 210,
    reach: 64,
    marks: [26, 15, 8],
  },
};

// it stands on y; the strap points to +x of g, turned by spin. Pieces are named name, name + ' cap' and name + ' strap'
export function buildNalgene(THREE, { add, pipe }, g, { mouth, name, body, cap, mark, art, at = [0, 0, 0], spin = 0 }) {
  const s = SHAPE[mouth],
    own = new THREE.Group();
  own.userData = { id: g.userData.id };
  own.position.set(...at);
  own.rotation.y = spin;
  g.add(own);
  const named = (o, piece) => {
    o.userData.piece = piece;
    return o;
  };
  const shell = s.body.map(([r, h]) => new THREE.Vector2(r, h));
  named(add(own, new THREE.LatheGeometry(shell, 32), body), name);
  // the cap is ribbed for grip: every other corner of it stands in a little
  const [wide, low, high] = s.cap,
    ribbed = new THREE.CylinderGeometry(wide, wide, high - low, 64, 1).toNonIndexed(),
    p = ribbed.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const r = Math.hypot(p.getX(i), p.getZ(i)),
      corner = Math.round((Math.atan2(p.getX(i), p.getZ(i)) / Math.PI) * 32);
    if (r > 1 && corner % 2) p.setXYZ(i, p.getX(i) * 0.955, p.getY(i), p.getZ(i) * 0.955);
  }
  ribbed.computeVertexNormals();
  named(add(own, ribbed, cap, 0, (low + high) / 2, 0), `${name} cap`);
  // the strap turns on a post on top of the cap, loops out to the side, and comes back to a collar around the neck
  const [ring, neck] = s.collar,
    rise = s.top - 3;
  add(own, new THREE.CylinderGeometry(9, 11, s.top - high, 16), cap, 0, (s.top + high) / 2, 0);
  add(own, new THREE.CylinderGeometry(ring, ring, 3, 24), cap, 0, neck, 0);
  const loop = [
    [6, rise, 0],
    [s.reach * 0.6, rise - 1, 0],
    [s.reach - 4, rise - 9, 0],
    [s.reach - 1.5, (rise + neck) / 2, 0],
    [s.reach - 7, neck + 7, 0],
    [s.reach * 0.62, neck, 0],
    [ring - 2, neck, 0],
  ];
  named(pipe(own, cap, loop, 1.6, 20, 5), `${name} strap`).scale.z = 2.6; // flat, like a ribbon
  // a picture printed on the side that faces +z; it is as wide as it is tall, and the lines go on the far side
  if (art) {
    const turn = art.size / 44.9,
      wrap = new THREE.CylinderGeometry(44.9, 44.9, art.size, 20, 1, true, -turn / 2, turn);
    named(add(own, wrap, art.material, 0, art.low + art.size / 2, 0), `${name} art`);
  }
  // the lines that say how full it is
  const [first, step, count] = s.marks;
  for (let i = 0; i < count; i++)
    add(
      own,
      new THREE.BoxGeometry(i % 2 ? 9 : 15, 0.9, 0.6),
      mark,
      i % 2 ? 3 : 0,
      first + i * step,
      art ? -44.5 : 44.5,
    );
  return own;
}
