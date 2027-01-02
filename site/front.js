// The front of the truck: the grille, the lower openings, the lamps and the small things in the bumper. Drawn from photos, and
// the sizes are estimates. Places on the front are [s, y]: s runs around the corner from the middle, and y is the height in mm.

// the corners of a headlight, measured from two front photos and a side photo: bottom inner, bottom outer, top outer, top inner
const LAMP = [
  [1.87, 450],
  [5.7, 462],
  [5.98, 585],
  [2.03, 581],
];
// how round each corner is, in mm, in the same order
const ROUND = [9, 24, 46, 9];
const LONG = 420,
  HIGH = 127;
// the lowest and highest place inside the lamp, u of the way from its inner end to its outer end
const lampEdges = (u) => {
  const inset = (r, far) => (far < r ? r - Math.sqrt(r * r - (r - far) ** 2) : 0) / HIGH,
    [inner, outer] = [u * LONG, (1 - u) * LONG];
  return [inset(ROUND[0], inner) + inset(ROUND[1], outer), 1 - inset(ROUND[3], inner) - inset(ROUND[2], outer)];
};
// how far inside the lamp a place on the front is, in mm. Less than 0 is outside
export function lampDepth(s, y) {
  let u = 0.5,
    v = 0.5;
  const line = (a, b, t, k) => LAMP[a][k] + (LAMP[b][k] - LAMP[a][k]) * t;
  for (let i = 0; i < 4; i++) {
    const [low, high] = [line(0, 1, u, 1), line(3, 2, u, 1)];
    v = (y - low) / (high - low);
    const [a, b] = [line(0, 3, v, 0), line(1, 2, v, 0)];
    u = (s - a) / (b - a);
  }
  const [low, high] = lampEdges(Math.min(1, Math.max(0, u)));
  return Math.min(u * LONG, (1 - u) * LONG, (v - low) * HIGH, (high - v) * HIGH);
}

const mix = (a, b, t) => a + (b - a) * t;
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n));

// nose turns a place into a point and the way it faces; the other tools come from the body
export function buildFront(THREE, { nose, spot, place, mesh, add, carve, find }, looks, { HAND, inHand }) {
  const { paint, trim, chrome, bulb, amber } = looks;
  const name = (o, piece) => {
    o.userData.piece = piece;
    return o;
  };
  const point = ([s, y], out) => nose(s, y, out).p;
  const long = (a, b) => point(a, 0).distanceTo(point(b, 0));
  // A raised band along a line: wide across, with a flat top and sloped sides. sizes can give each point its own width.
  const band = (g, path, wide, out, material, piece, loop = false) => {
    const rows = path.map((at, i) => {
      const last = path.length - 1,
        before = path[i ? i - 1 : loop ? last - 1 : 0],
        after = path[i < last ? i + 1 : loop ? 1 : last];
      const { p, n } = nose(...at, 0),
        along = point(after, 0).sub(point(before, 0)),
        across = along.cross(n).normalize(),
        w = (typeof wide === 'function' ? wide(at) : wide) / 2;
      return [
        [-1, -3],
        [-0.8, out],
        [0.8, out],
        [1, -3],
      ].map(([a, up]) =>
        p
          .clone()
          .addScaledVector(across, a * w)
          .addScaledVector(n, up)
          .toArray(),
      );
    });
    return name(mesh(g, rows, material), piece);
  };
  // four sides joined by round corners of r mm
  const loopOf = (corners, r, n = 5) => {
    const out = corners.flatMap((c, i) => {
      const a = corners[(i + 3) % 4],
        b = corners[(i + 1) % 4],
        toward = (q, d) => c.map((v, k) => mix(v, q[k], Math.min(0.48, d / long(c, q))));
      const [p, q] = [toward(a, r), toward(b, r)],
        bend = steps(0, 1, 5).map((t) => c.map((v, k) => mix(mix(p[k], v, t), mix(v, q[k], t), t))),
        next = corners[(i + 2) % 4],
        end = b.map((v, k) => mix(v, c[k], Math.min(0.48, r / long(b, c))));
      return (
        next && [
          ...bend,
          ...steps(0, 1, n)
            .slice(1, -1)
            .map((t) => q.map((v, k) => mix(v, end[k], t))),
        ]
      );
    });
    return [...out, out[0]];
  };
  // whether a point is inside a closed line
  const inside = (loop, [s, y]) => {
    let odd = false;
    for (let i = 1; i < loop.length; i++) {
      const [[a, b], [c, d]] = [loop[i - 1], loop[i]];
      if (b > y !== d > y && s < a + ((y - b) / (d - b)) * (c - a)) odd = !odd;
    }
    return odd;
  };
  // the part of a line from lo to hi that is inside the loop, or nothing
  const within = (loop, at, lo, hi) => {
    const hits = steps(lo, hi, 40).filter((t) => inside(loop, at(t)));
    if (!hits.length) return null;
    const edge = (good, bad) => {
      for (let i = 0; i < 12; i++) {
        const t = (good + bad) / 2;
        if (inside(loop, at(t))) good = t;
        else bad = t;
      }
      return good;
    };
    const step = (hi - lo) / 40;
    return [edge(hits[0], Math.max(lo, hits[0] - step)), edge(hits.at(-1), Math.min(hi, hits.at(-1) + step))];
  };
  // Black mesh: two sets of thin slanted strips over a dark backing. Both stop at the middle of the edge around the opening,
  // and the strips are lower than that edge, so it covers their ends.
  const grid = (g, corners, loop, pitch, across = 24) => {
    const backing = [0.001, 0.004, 0.01, 0.02, 0.035, ...steps(0.05, 0.95, across), 0.965, 0.98, 0.99, 0.996, 0.999]
      .map((u) => [u, within(loop, (v) => spot(corners, u, v), 0, 1)])
      .filter(([, part]) => part)
      .map(([u, part]) => steps(...part, 2).map((v) => nose(...spot(corners, u, v), 1).p.toArray()));
    name(mesh(g, backing, trim), 'mesh backing');
    const wide = long(spot(corners, 0, 0.5), spot(corners, 1, 0.5)),
      high = long(spot(corners, 0.5, 0), spot(corners, 0.5, 1)),
      lean = (high * 1.7) / wide,
      p = [];
    const count = Math.ceil(wide / pitch);
    for (let i = -Math.ceil((lean * wide) / pitch); i <= count; i++)
      for (const way of [1, -1]) {
        const u = (v) => (i * pitch) / wide + lean * (way > 0 ? v : 1 - v);
        // the part of the strip that is inside the opening
        const at = [0, 1].map((edge) =>
            way > 0 ? (edge - (i * pitch) / wide) / lean : 1 - (edge - (i * pitch) / wide) / lean,
          ),
          [from, to] = [Math.max(0, Math.min(...at)), Math.min(1, Math.max(...at))];
        if (to - from < 0.02) continue;
        const part = within(loop, (v) => spot(corners, u(v), v), from, to);
        if (!part || part[1] - part[0] < 0.02) continue;
        const cuts = steps(...part, 2).map((v) => nose(...spot(corners, u(v), v), way > 0 ? 4 : 3));
        for (let j = 0; j < 2; j++) {
          const [a, b] = [cuts[j], cuts[j + 1]],
            side = b.p.clone().sub(a.p).cross(a.n).normalize().multiplyScalar(1.5);
          const [q, r, t, w] = [
            a.p.clone().add(side),
            b.p.clone().add(side),
            b.p.clone().sub(side),
            a.p.clone().sub(side),
          ];
          for (const c of [q, r, t, q, t, w]) p.push(...c.toArray());
        }
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    geo.computeVertexNormals();
    return name(add(g, geo, looks.wire), 'mesh');
  };
  const disc = (g, [s, y], r, deep, out, material, piece, flat = 1) => {
    const o = place(add(g, new THREE.CylinderGeometry(r, r, deep, 32).rotateX(Math.PI / 2), material), nose, s, y, out);
    o.scale.y = flat;
    return piece ? name(o, piece) : o;
  };
  const ring = (g, [s, y], r, thick, out, material, flat = 1) => {
    const o = place(add(g, new THREE.TorusGeometry(r, thick, 8, 40), material), nose, s, y, out);
    o.scale.y = flat;
    return o;
  };

  // the small painted door the headlight washer comes out of. It leans, with its bottom edge nearer the middle
  const washerDoor = (side) =>
    loopOf(
      [
        [2.2, 388],
        [2.64, 388],
        [2.78, 434],
        [2.34, 434],
      ].map(([s, y]) => [s * side, y]),
      18,
      3,
    );

  return {
    washerDoor,
    grille(g) {
      const mouth = [
        [-1.23, 408],
        [1.23, 408],
        [1.61, 574],
        [-1.61, 574],
      ];
      const back = steps(0, 1, 48).map((u) => steps(0, 1, 12).map((v) => nose(...spot(mouth, u, v), 2).p.toArray()));
      carve(
        back,
        back.map((row) => row.map(() => [0, 0])),
        [{ where: [inHand] }],
        [[g, trim]],
      );
      band(g, loopOf(mouth, 26, 7), 20, 15, chrome, 'grille frame', true);
      // two wide bars, which stop at the opening behind the badge
      for (const v of [0.36, 0.67]) {
        const y = spot(mouth, 0.5, v)[1],
          half = Math.sqrt((HAND.r + 9) ** 2 - ((y - HAND.y) / HAND.lean) ** 2),
          end = find((u) => -nose(...spot(mouth, u, v)).p.x, 0.5, 1, -half);
        for (const way of [1, -1])
          band(
            g,
            steps(end, 0.985, 12).map((u) => spot(mouth, way > 0 ? u : 1 - u, v)),
            19,
            13,
            chrome,
            'chrome bar',
          );
      }
      // the chrome collar around the badge
      ring(g, [0, HAND.y], HAND.r + 17, 7, 6, chrome);

      const middle = [
        [-1.16, 142],
        [1.16, 142],
        [1.28, 258],
        [-1.28, 258],
      ];
      grid(g, middle, loopOf(middle, 34, 9), 30, 30);
      // thick along the bottom and thin along the top
      band(
        g,
        loopOf(middle, 34, 9),
        ([, y]) => mix(26, 9, Math.min(1, Math.max(0, (y - 146) / 90))),
        13,
        chrome,
        'chrome surround',
        true,
      );

      for (const side of [1, -1]) {
        const at = (corners) => corners.map(([s, y]) => [s * side, y]);
        // one of two slots low in the black trim
        const slot = at([
          [0.26, 46],
          [1.0, 46],
          [1.03, 76],
          [0.24, 76],
        ]);
        grid(g, slot, loopOf(slot, 10, 5), 24, 12);
        band(g, loopOf(slot, 10, 5), 6, 5, trim, 'edge', true);
        const upper = at([
            [1.72, 252],
            [4.3, 256],
            [4.25, 312],
            [1.74, 310],
          ]),
          low = at([
            [1.8, 168],
            [4, 176],
            [4.25, 228],
            [1.72, 226],
          ]);
        for (const opening of [upper, low]) {
          grid(g, opening, loopOf(opening, 16, 6), 28, 20);
          band(g, loopOf(opening, 16, 6), 9, 6, paint, 'edge', true);
        }
        band(
          g,
          steps(1.56, 4.6, 18).map((s) => [s * side, mix(238, 242, (s - 1.56) / 3)]),
          17,
          20,
          paint,
          'painted bar',
        );

        // in the black trim: the marker at the corner, the fog light in its pocket, and the parking sensors
        const marker = at([
          [4.78, 148],
          [5.72, 160],
          [5.76, 196],
          [4.8, 188],
        ]);
        // rounded at both ends
        const ends = steps(0, 1, 16).map((u) => {
          const t = Math.min(1, Math.min(u, 1 - u) / 0.16),
            open = 0.28 + 0.72 * Math.sqrt(1 - (1 - t) ** 2);
          return steps(0.5 - open / 2, 0.5 + open / 2, 3).map((v) => nose(...spot(marker, u, v), 7).p.toArray());
        });
        name(mesh(g, ends, amber), 'side marker');
        const pocket = at([
          [1.6, 34],
          [2.95, 40],
          [3, 92],
          [1.45, 78],
        ]);
        grid(g, pocket, loopOf(pocket, 22, 5), 24, 14);
        band(g, loopOf(pocket, 22, 5), 8, 8, trim, 'edge', true);
        // the fog light: a shallow bowl, the bulb in the middle of it, a clear lens and a chrome ring. It stands in front of the
        // mesh, which is 4 mm out, and a wall around the bowl goes back to it
        const fog = [2.52 * side, 64],
          turned = (points, out, material, piece) => {
            const geo = new THREE.LatheGeometry(
              points.map(([r, z]) => new THREE.Vector2(r, z)),
              32,
            ).rotateX(Math.PI / 2);
            const o = name(place(add(g, geo, material), nose, ...fog, out + 5), piece);
            o.scale.y = 0.72;
          };
        turned(
          [
            [38, -6],
            [37, 15],
            [33, 9],
            [26, 5],
            [15, 2.5],
            [0, 2],
          ],
          0,
          looks.bright,
          'fog bowl',
        );
        turned(
          [
            [0, 13],
            [5, 12],
            [8, 8],
            [8.5, 2],
          ],
          0,
          looks.fogBulb,
          'fog bulb',
        );
        turned(
          [
            [0, 20],
            [18, 19],
            [30, 17],
            [37, 14],
          ],
          0,
          looks.cover,
          'fog light',
        );
        ring(g, fog, 38, 3.2, 18, chrome, 0.72);
        for (const s of [0.72, 2.15]) {
          disc(g, [s * side, 108], 12, 5, 4, trim, 'sensor');
          ring(g, [s * side, 108], 12, 1.4, 6, looks.wire);
        }
        band(g, washerDoor(side), 2, 0.8, trim, 'washer', true);
      }
    },
    headlight(g, side) {
      const at = (corners) => corners.map(([s, y]) => [s * side, y]);
      // u runs from the inner end to the outer end, and v from the bottom edge to the top one
      const lamp = at(LAMP),
        across = [...steps(0, 0.03, 3), ...steps(0.07, 0.87, 16), ...steps(0.89, 1, 8)],
        on = (u, v, out) => {
          const [low, high] = lampEdges(u);
          return nose(...spot(lamp, u, mix(low, high, v)), out).p.toArray();
        },
        sheet = (out, material) =>
          mesh(
            g,
            across.map((u) => steps(0, 1, 4).map((v) => on(u, v, out))),
            material,
          );
      // a chrome bowl set into the body: the back, and the walls around it out to the edge
      const DEEP = -52;
      sheet(DEEP, looks.bright);
      const rim = [
        ...across.map((u) => [u, 0]),
        ...steps(0, 1, 4).map((v) => [1, v]),
        ...[...across].reverse().map((u) => [u, 1]),
        ...steps(1, 0, 4).map((v) => [0, v]),
      ];
      mesh(
        g,
        rim.map(([u, v]) => [2, DEEP].map((out) => on(u, v, out))),
        looks.bright,
      );
      const around = rim
        .map(([u, v]) => {
          const [low, high] = lampEdges(u);
          return spot(lamp, u, mix(low, high, v));
        })
        .filter((a, i, all) => !i || long(a, all[i - 1]) > 0.5);
      band(g, around, 6, 4, trim, 'edge', true);
      // a round lamp: stepped chrome rings around a clear ball
      const turned = (points, c, out, material, piece) => {
        const geo = new THREE.LatheGeometry(
          points.map(([r, z]) => new THREE.Vector2(r, z)),
          40,
        ).rotateX(Math.PI / 2);
        const o = place(add(g, geo, material), nose, ...c, out);
        return piece ? name(o, piece) : o;
      };
      for (const [s, y, r] of [
        [2.35, 522, 50],
        [3.34, 528, 56],
      ]) {
        const c = [s * side, y];
        turned(
          [
            [r, DEEP],
            [r, -14],
            [r - 2, -11],
            [r - 6, -12],
            [r - 8, -18],
            [r - 11, -18],
            [r - 13, -14],
            [r - 16, -15],
            [r - 18, -30],
          ],
          c,
          0,
          chrome,
          'projector',
        );
        turned(
          [
            [0, -14],
            [(r - 18) * 0.5, -17],
            [(r - 18) * 0.85, -24],
            [r - 18, -31],
          ],
          c,
          0,
          looks.ball,
        );
        disc(g, c, r - 18, 2, -36, bulb);
      }
      // two bulbs in their own round cups at the outer end: the turn signal below, and a small one above
      for (const [s, y, r, piece] of [
        [4.72, 508, 30, 'turn signal'],
        [4.74, 557, 17, 'small lamp'],
      ]) {
        const c = [s * side, y];
        turned(
          [
            [r, DEEP],
            [r, -14],
            [r - 2, -11],
            [r - 4, -14],
            [r * 0.45, -40],
          ],
          c,
          0,
          chrome,
          piece,
        );
        turned(
          [
            [0, -14],
            [r * 0.4, -16],
            [r * 0.62, -24],
            [r * 0.62, -40],
          ],
          c,
          0,
          looks.coral,
        );
      }
      // the clear lens over all of it
      sheet(2, looks.cover);
    },
  };
}
