// doors.js: the panels on the inside of the four doors. Millimeters, same axes as driveline.js. The layout follows photos of
// first-generation trucks: a band of brushed aluminum with a walnut strip and the release lever, a padded insert with a slanted
// pull, an armrest with the window switches, and storage and a speaker at the bottom. Every size and position is an estimate.
import { LEATHER } from './seats.js';
import { walnut } from './wood.js';

const PI = Math.PI;
const mix = (a, b, t) => a + (b - a) * t;
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n));
const INSIDE = 50; // from the paint to the inner face of the metal

// doors come from body.js: each has a name, a side and front and back edges. hung(door) is the group that swings with it
export function buildDoorPanels(THREE, { add, extrude, round, poly, mat, m, flank, mesh, hung }, doors) {
  const plastic = mat(0x242628, 0, 0.82),
    leather = mat(LEATHER, 0, 0.66),
    dark = mat(0x0e0f10, 0, 0.8),
    seam = mat(0x45484a, 0, 0.9),
    aluminum = mat(0xb9bdbf, 0.75, 0.42),
    chrome = mat(0xdde0e2, 0.9, 0.16),
    wood = walnut(THREE, mat);

  for (const door of doors) {
    const { side, name } = door,
      g = hung(door),
      front = name.includes('front'),
      on = flank(side);
    // z and y on the door, and how far it stands off the metal into the cabin
    const at = (z, y, off) => on(z, y, -INSIDE - off).p;
    const named = (o, piece) => Object.assign(o, { userData: { ...o.userData, piece } });
    // a shape drawn in z and y and given thickness, bent to follow the door
    const plate = (shape, thick, off, material, bevel = 2) => {
      const geo = extrude(shape, thick, Math.min(bevel, thick * 0.45), 6),
        { position, normal } = geo.attributes;
      for (let i = 0; i < position.count; i++) {
        const [z, y, d] = [position.getX(i), position.getY(i), position.getZ(i)];
        position.setXYZ(i, ...at(z, y, off + d + thick / 2).toArray());
        normal.setXYZ(i, -side * normal.getZ(i), normal.getY(i), normal.getX(i));
      }
      // the passenger's side is a mirror image, so its triangles turn the other way
      if (side < 0)
        for (const { array, itemSize: n } of Object.values(geo.attributes))
          for (let i = 0; i < array.length; i += 3 * n)
            for (let j = 0; j < n; j++) [array[i + j], array[i + n + j]] = [array[i + n + j], array[i + j]];
      return add(g, geo, material);
    };
    const bar = (z0, z1, y0, y1, thick, off, material, r = 6, bevel = 2) =>
      plate(round(z1 - z0, y1 - y0, r, undefined, (z0 + z1) / 2, (y0 + y1) / 2), thick, off, material, bevel);
    const tube = (points, r, material, seg = 20, sides = 10) =>
      add(
        g,
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(points.map(([z, y, off]) => at(z, y, off).clone())),
          seg,
          r,
          sides,
        ),
        material,
      );

    // the panel itself, thin at its edges. Its edges follow the door
    const ahead = (y) => door.front(y) - 26,
      behind = (y) => door.back(y) + 24;
    const across = [0, 0.012, ...steps(0.03, 0.97, 10), 0.988, 1],
      up = [0, 0.015, ...steps(0.05, 0.95, 12), 0.985, 1];
    named(
      mesh(
        g,
        across.map((u) =>
          up.map((v) => {
            const y = mix(166, 756, v),
              edge = Math.min(1, Math.min(u, 1 - u) / 0.012, Math.min(v, 1 - v) / 0.015);
            return at(mix(behind(y), ahead(y), u), y, 16 * edge).toArray();
          }),
        ),
        plastic,
      ),
      'card',
    );

    // the band: brushed aluminum with walnut at the back of it and the lever at the front
    const [z0, z1] = front ? [250, 1085] : [-770, 165],
      woodEnd = front ? 742 : -72,
      lever = front ? 880 : 40;
    named(
      plate(
        poly([
          [z0, 652],
          [z1 - 24, 652],
          [z1, 676],
          [z1 - 14, 716],
          [z0 - (front ? 0 : 26), 716],
        ]),
        6,
        15,
        aluminum,
      ),
      'aluminum',
    );
    named(
      plate(
        poly([
          [z0 + 8, 660],
          [woodEnd, 660],
          [woodEnd + 10, 684],
          [woodEnd, 708],
          [z0 + (front ? 8 : -14), 708],
        ]),
        8,
        19,
        wood,
      ),
      'wood',
    );
    bar(lever - 62, lever + 62, 663, 706, 3, 20, chrome, 12, 1);
    bar(lever - 56, lever + 56, 668, 701, 3, 21.5, dark, 10, 1);
    named(bar(lever - 50, lever + 34, 676, 692, 9, 25, chrome, 7, 3), 'lever');
    bar(lever + 78, lever + 104, 672, 698, 4, 20, dark, 10, 1); // the lock button

    // the padded insert and its seam
    const [a, b] = front ? [262, 1120] : [-742, 150];
    const outline = (inset) =>
      poly([
        [a + inset + (front ? 0 : 90), 424 + inset],
        [b - inset - (front ? 90 : 20), 424 + inset],
        [b - inset - 6, 520],
        [b - inset - (front ? 30 : 0), 638 - inset],
        [a + inset - (front ? 0 : 40), 638 - inset],
      ]);
    named(plate(outline(0), 12, 14, leather, 5), 'insert');
    const line = outline(16).getPoints();
    tube(
      line.flatMap((p, i) => {
        const q = line[(i + 1) % line.length];
        return [0, 0.33, 0.67].map((t) => [mix(p.x, q.x, t), mix(p.y, q.y, t), 27]);
      }),
      1.2,
      seam,
      60,
      4,
    );
    // the pull leans back toward the top
    const grip = front ? 800 : 18;
    named(
      tube(
        [
          [grip + 44, 462, 20],
          [grip + 40, 476, 52],
          [grip + 20, 540, 62],
          [grip, 604, 52],
          [grip - 4, 618, 20],
        ],
        13,
        leather,
      ),
      'pull',
    );
    tube(
      [
        [grip + 36, 490, 69],
        [grip + 20, 540, 76.5],
        [grip + 4, 590, 69],
      ],
      3.5,
      aluminum,
      12,
      8,
    );

    // the armrest, with the window switches on top
    const [r0, r1] = front ? [310, 940] : [-610, 112];
    bar(r0, r1, 418, 458, 56, 14, leather, 16, 10);
    const four = name === 'door-front-left',
      place = front ? 878 : 62,
      rows = four ? [0, 1] : [0],
      columns = four ? [-1, 1] : [0];
    bar(place - (four ? 62 : 30), place + 32, 455, 461, 44, 20, dark, 2, 1);
    for (const r of rows)
      for (const c of columns) {
        const z = place - r * 42,
          off = 36 + c * 10;
        named(bar(z - 15, z + 15, 460, 467, 15, off, m.black, 2, 1), 'window switch');
        bar(z - 15, z - 11, 466, 469, 15, off, chrome, 1, 0.5); // the bright edge your finger finds
      }

    // below it: a pocket in front, a bin with a lid in back, and the speaker
    if (front) {
      named(bar(330, 880, 196, 318, 34, 14, plastic, 22, 8), 'pocket');
      bar(350, 860, 312, 320, 20, 18, dark, 3, 1);
    } else {
      named(bar(-300, 96, 296, 392, 12, 14, plastic, 12, 4), 'bin');
      bar(-292, 88, 304, 384, 2, 26, plastic, 9, 0.8);
      bar(-132, -72, 372, 384, 4, 26, dark, 5, 1);
    }
    const sound = front ? { z: 1050, y: 282, r: 86 } : { z: -70, y: 232, r: 48 };
    const circle = (r) => new THREE.Shape().absarc(sound.z, sound.y, r, 0, PI * 2);
    named(plate(circle(sound.r), 8, 14, dark, 2), 'speaker');
    for (const r of steps(0.2, 0.98, front ? 6 : 4)) {
      const ring = new THREE.Shape().absarc(sound.z, sound.y, sound.r * r, 0, PI * 2);
      ring.holes.push(new THREE.Path().absarc(sound.z, sound.y, sound.r * r - 4, 0, PI * 2, true));
      plate(ring, 2, 21.5, plastic, 0.5);
    }

    if (front) {
      // the round air vent by the windshield post
      const ring = new THREE.Shape().absarc(1196, 692, 44, 0, PI * 2);
      ring.holes.push(new THREE.Path().absarc(1196, 692, 36, 0, PI * 2, true));
      plate(ring, 12, 14, aluminum, 2);
      plate(new THREE.Shape().absarc(1196, 692, 37, 0, PI * 2), 3, 14, dark, 1);
      for (const v of [-20, -7, 7, 20]) bar(1196 - 30, 1196 + 30, 690 + v, 694 + v, 6, 17, plastic, 1.5, 0.8);
    } else {
      // the slot the sun shade comes out of, along the bottom of the window
      named(bar(-760, 110, 741, 753, 10, 15, dark, 4, 1), 'shade slot');
      bar(-360, -290, 743, 751, 8, 24, aluminum, 3, 1);
    }
  }
}
