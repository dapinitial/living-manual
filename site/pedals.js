// pedals.js: the gas and brake pedals, the parking brake pedal and its cable. Millimeters, same axes as driveline.js. The layout
// follows photos of first-generation trucks, and the sizes and positions are estimates. VW Self-Study Program 302 describes how
// the parking brake works.
export function buildPedals(THREE, { part, add, extrude, round, pipe, mat, m }) {
  const aluminum = mat(0xc6cacc, 0.8, 0.36),
    rubber = mat(0x17181a, 0, 0.85),
    arm = mat(0x1c1e20, 0.2, 0.6);
  // a pad with rubber strips across it, tipped toward your foot
  const pad = (g, name, material, { w, h, at, tilt, rows, columns = 1, strip }) => {
    const face = new THREE.Group();
    face.userData = { id: g.userData.id };
    face.position.set(...at);
    face.rotation.x = tilt;
    face.rotation.y = Math.PI; // the face of the pad looks back at the driver
    face.rotation.order = 'YXZ';
    g.add(face);
    add(face, extrude(round(w, h, Math.min(w, h) * 0.2), 9, 2.5, 6), material).userData.piece = name;
    const wide = (w - 14) / columns;
    for (let c = 0; c < columns; c++)
      for (let r = 0; r < rows; r++) {
        const y = ((r + 0.5) / rows - 0.5) * (h - 14),
          x = (c - (columns - 1) / 2) * wide;
        add(face, extrude(round(wide - 8, strip, strip * 0.45), 5, 1.2, 4), rubber, x, y, 5);
      }
    return face;
  };

  const pedals = part('pedals', 200, 160, 0);
  pad(pedals, 'brake', aluminum, { w: 128, h: 82, at: [412, 322, 1034], tilt: -0.5, rows: 5, columns: 2, strip: 8 });
  pipe(
    pedals,
    arm,
    [
      [412, 560, 1150],
      [412, 470, 1138],
      [412, 390, 1096],
      [412, 332, 1046],
    ],
    11,
    24,
    10,
  );
  pad(pedals, 'gas', aluminum, { w: 56, h: 168, at: [304, 318, 1062], tilt: -0.42, rows: 11, strip: 7 });
  pipe(
    pedals,
    arm,
    [
      [304, 540, 1168],
      [304, 460, 1150],
      [304, 388, 1106],
      [304, 340, 1076],
    ],
    9,
    24,
    10,
  );

  // the parking brake: a small rubber pad high on the left, on a curved arm
  const park = part('parking-brake', 200, 120, 0);
  pad(park, 'pad', m.rubber, { w: 76, h: 58, at: [606, 362, 1022], tilt: -0.35, rows: 5, strip: 5 });
  pipe(
    park,
    arm,
    [
      [618, 590, 1140],
      [618, 520, 1146],
      [614, 440, 1108],
      [608, 372, 1036],
    ],
    13,
    28,
    10,
  );
  add(park, extrude(round(120, 96, 16), 26, 4, 6), m.steel, 626, 568, 1150).rotation.y = Math.PI / 2;

  // its cable goes through the bulkhead and back under the floor, to the small drums inside the rear brakes
  const cable = part('parking-brake-cable', 0, -120, 0);
  pipe(
    cable,
    m.black,
    [
      [626, 560, 1390],
      [600, 400, 1400],
      [580, 180, 1330],
      [572, 50, 1180],
      [560, 24, 900],
      [420, 20, 300],
      [300, 20, -400],
      [420, -20, -860],
      [700, -20, -960],
    ],
    5,
    110,
  );
}
