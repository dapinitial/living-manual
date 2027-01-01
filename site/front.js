// The front of the truck: the grille, the lower openings, the lamps and the small things in the bumper. Drawn from photos, and
// the sizes are estimates. Places on the front are [s, y]: s runs around the corner from the middle, and y is the height in mm.

const mix = (a, b, t) => a + (b - a) * t;
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n));

// nose turns a place into a point and the way it faces; the other tools come from the body
export function buildFront(THREE, { nose, spot, place, panel, mesh, add, carve, find }, looks, { HAND, inHand }) {
  const { paint, trim, chrome, lens, bulb, amber } = looks;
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
  // black mesh: two sets of thin slanted strips over a dark backing
  const grid = (g, corners, pitch, across = 24) => {
    panel(g, nose, corners, trim, 1, across, 2);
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
          [lo, hi] = [Math.max(0, Math.min(...at)), Math.min(1, Math.max(...at))];
        if (hi - lo < 0.02) continue;
        const cuts = steps(lo, hi, 2).map((v) => nose(...spot(corners, u(v), v), way > 0 ? 7 : 5));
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

  return {
    grille(g) {
      const mouth = [
        [-1.02, 408],
        [1.02, 408],
        [1.46, 574],
        [-1.46, 574],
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
      grid(g, middle, 30, 30);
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
        const upper = at([
            [1.72, 252],
            [3.98, 256],
            [3.94, 312],
            [1.74, 310],
          ]),
          low = at([
            [1.8, 168],
            [3.7, 176],
            [3.94, 228],
            [1.72, 226],
          ]);
        for (const opening of [upper, low]) {
          grid(g, opening, 28, 20);
          band(g, loopOf(opening, 16, 6), 9, 6, paint, 'edge', true);
        }
        band(
          g,
          steps(1.58, 4.1, 18).map((s) => [s * side, mix(238, 242, (s - 1.58) / 2.5)]),
          17,
          20,
          paint,
          'painted bar',
        );

        // in the black trim: the marker at the corner, the fog light in its pocket, and the parking sensors
        const marker = at([
          [4.28, 148],
          [5.22, 160],
          [5.26, 196],
          [4.3, 188],
        ]);
        // rounded at both ends
        const ends = steps(0, 1, 16).map((u) => {
          const t = Math.min(1, Math.min(u, 1 - u) / 0.16),
            open = 0.28 + 0.72 * Math.sqrt(1 - (1 - t) ** 2);
          return steps(0.5 - open / 2, 0.5 + open / 2, 3).map((v) => nose(...spot(marker, u, v), 7).p.toArray());
        });
        name(mesh(g, ends, amber), 'side marker');
        disc(g, [4.5 * side, 169], 8, 3, 9, looks.red);
        const pocket = at([
          [1.95, 34],
          [3.25, 40],
          [3.3, 92],
          [1.75, 78],
        ]);
        grid(g, pocket, 24, 14);
        band(g, loopOf(pocket, 22, 5), 8, 8, trim, 'edge', true);
        disc(g, [2.86 * side, 64], 37, 12, 8, lens, 'fog light', 0.66);
        ring(g, [2.86 * side, 64], 38, 3, 13, chrome, 0.66);
        for (const s of [0.72, 2.15]) {
          disc(g, [s * side, 108], 12, 5, 4, trim, 'sensor');
          ring(g, [s * side, 108], 12, 1.4, 6, looks.wire);
        }
        // the small square door the headlight washer comes out of
        band(
          g,
          loopOf(
            at([
              [2.55, 378],
              [3.1, 378],
              [3.1, 424],
              [2.55, 424],
            ]),
            9,
            3,
          ),
          2.4,
          0.8,
          trim,
          'washer',
          true,
        );
      }
    },
    headlight(g, side) {
      const at = (corners) => corners.map(([s, y]) => [s * side, y]);
      // one clear lens around the corner; its inner end leans in toward the bottom of the grille
      const lamp = at([
        [1.56, 450],
        [4.72, 462],
        [5.12, 584],
        [2.12, 578],
      ]);
      panel(g, nose, lamp, looks.silver, 4, 36, 8);
      band(g, loopOf(lamp, 20, 9), 7, 6, trim, 'edge', true);
      for (const s of [2.72, 3.66]) {
        const c = [s * side, 520];
        name(ring(g, c, 50, 5, 9, chrome), 'projector');
        ring(g, c, 41, 2.6, 12, chrome);
        disc(g, c, 47, 6, 4, trim);
        place(add(g, new THREE.SphereGeometry(32, 28, 16), bulb), nose, ...c, 4).scale.z = 0.6;
      }
      for (const [s, y, r] of [
        [3.2, 538, 19],
        [4.13, 540, 15],
      ]) {
        name(ring(g, [s * side, y], r, 3, 8, chrome), 'small lamp');
        disc(g, [s * side, y], r - 1, 5, 6, lens);
      }
      const turn = [4.42 * side, 502];
      name(ring(g, turn, 27, 3, 8, chrome), 'turn signal');
      disc(g, turn, 25, 5, 6, lens);
      ring(g, [4.62 * side, 552], 15, 2.6, 8, chrome);
      disc(g, [4.62 * side, 552], 14, 5, 6, amber);
    },
  };
}
