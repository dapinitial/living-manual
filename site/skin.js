// A smooth surface through rows of points. Every row has the same number of points.
export function skin(THREE, rows) {
  const cols = rows[0].length,
    index = [];
  for (let i = 0; i + 1 < rows.length; i++)
    for (let j = 0; j + 1 < cols; j++) {
      const a = i * cols + j,
        b = a + cols;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(rows.flat(2), 3));
  // where each point is from the front, in millimeters, for a material with a grain
  geo.setAttribute(
    'uv',
    new THREE.Float32BufferAttribute(
      rows.flat().flatMap((p) => p.slice(0, 2)),
      2,
    ),
  );
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}
