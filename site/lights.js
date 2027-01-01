// The lights: a glow on each lamp, a beam through the air and a pool of light on the ground. They are drawn over the truck in
// their own scene and only ever add light, so they work on the dark page behind the 3D too.

// where each lamp is, in the truck's own millimeters, and which way it faces
export function lampsOf(THREE, parts, root) {
  const middles = (id, piece) => {
    const found = [];
    parts.get(id).traverse((o) => {
      if (o.userData.piece !== piece) return;
      found.push(root.worldToLocal(new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3())).toArray());
    });
    return found;
  };
  const outer = middles('headlights', 'projector').filter(([x]) => Math.abs(x) > 660);
  return [
    ...outer.map((at) => ({ kind: 'low', at })),
    ...[...middles('headlights', 'turn signal'), ...middles('headlights', 'small lamp')].map((at) => ({
      kind: 'corner',
      at,
    })),
    ...middles('grille', 'fog light').map((at) => ({ kind: 'fog', at })),
    ...middles('taillights', 'round lamp').map((at) => ({ kind: 'tail', at })),
  ];
}

// Colors by eye, from the owner's photos at night. size is the glow in mm, out is how far to the side the lamp faces.
const KINDS = {
  low: { color: '#dce8ff', size: 620, power: 1, out: 0.1, beam: { long: 3600, wide: 520, drop: 0.09, power: 0.1 } },
  corner: { color: '#ff8a1c', size: 210, power: 0.75, out: 0.6 },
  fog: { color: '#fff1dc', size: 480, power: 1, out: 0.1, beam: { long: 1700, wide: 620, drop: 0.2, power: 0.13 } },
  tail: { color: '#ff1a10', size: 420, power: 0.7, out: 0.3, back: true },
};
const POOLS = [
  { kind: 'fog', x: 420, z: 3900, wide: 2900, long: 3300, power: 0.13 },
  { kind: 'low', x: 420, z: 5200, wide: 2500, long: 5200, power: 0.03 },
  { kind: 'tail', x: 480, z: -2650, wide: 1500, long: 1300, power: 0.07 },
];
const FLOOR = -368; // where the tires meet the ground

export function buildLights(THREE, lamps) {
  const scene = new THREE.Scene(),
    body = new THREE.Group(),
    ground = new THREE.Group(),
    colors = Object.fromEntries(
      Object.entries(KINDS).map(([kind, { color }]) => [kind, { value: new THREE.Color(color) }]),
    ),
    on = { value: 0 };
  const paint = (kind, css) => colors[kind].value.set(css);
  const light = (kind, power, vertex, fragment, more = {}) =>
    new THREE.ShaderMaterial({
      uniforms: { color: colors[kind], on, power: { value: power } },
      vertexShader: `varying vec2 at; varying float facing;
        void main() { at = uv; vec4 seen = modelViewMatrix * vec4(position, 1.0);
          facing = abs(dot(normalize(normalMatrix * normal), normalize(seen.xyz)));
          gl_Position = projectionMatrix * seen; ${vertex} }`,
      fragmentShader: `varying vec2 at; varying float facing; uniform vec3 color; uniform float on; uniform float power;
        void main() { float bright = 0.0; vec3 shade = color; ${fragment}
          gl_FragColor = vec4(shade * bright * on * power, 1.0);
          #include <colorspace_fragment>
        }`,
      // light is added to the picture, and how see-through the canvas is stays the same
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
      ...more,
    });
  const eye = new THREE.Vector3(),
    spot = new THREE.Vector3();
  for (const { kind, at } of lamps) {
    const { size, power, out, back, beam } = KINDS[kind],
      side = Math.sign(at[0]),
      faces = new THREE.Vector3(side * out, 0, back ? -1 : 1).normalize();
    // the glow always turns toward you, and fades as you walk around behind the lamp
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      light(
        kind,
        power,
        '',
        `float far = length(at - 0.5) * 2.0;
         float core = smoothstep(0.17, 0.05, far);
         bright = core * 1.4 + 0.5 * pow(max(0.0, 1.0 - far), 3.0);
         shade = mix(color, vec3(1.0), core * 0.55);`,
        { depthTest: false },
      ),
    );
    glow.position.set(...at);
    glow.onBeforeRender = (_, __, camera) => {
      glow.quaternion.copy(camera.quaternion);
      glow.updateMatrixWorld();
      camera.getWorldPosition(eye).sub(glow.getWorldPosition(spot)).normalize();
      const toward = Math.min(1, Math.max(0, (eye.dot(faces) + 0.02) / 0.4));
      glow.material.uniforms.power.value = power * toward;
      glow.material.uniformsNeedUpdate = true;
    };
    body.add(glow);
    if (!beam) continue;
    const cone = new THREE.CylinderGeometry(beam.wide, 42, beam.long, 48, 1, true).translate(0, beam.long / 2, 0);
    const ray = new THREE.Mesh(
      cone,
      light(kind, beam.power, '', 'bright = pow(1.0 - at.y, 2.0) * smoothstep(0.0, 0.03, at.y) * pow(facing, 1.6);'),
    );
    ray.position.set(...at);
    ray.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(side * out * 0.5, -beam.drop, 1).normalize(),
    );
    body.add(ray);
  }
  for (const { kind, x, z, wide, long, power } of POOLS)
    for (const side of [1, -1]) {
      const pool = new THREE.Mesh(
        new THREE.PlaneGeometry(wide, long).rotateX(-Math.PI / 2),
        light(kind, power, '', 'bright = pow(max(0.0, 1.0 - length(at - 0.5) * 2.0), 1.7);'),
      );
      pool.position.set(side * x, FLOOR, z);
      ground.add(pool);
    }
  body.scale.setScalar(0.001);
  ground.scale.setScalar(0.001);
  scene.add(ground, body);
  return {
    scene,
    colorOf: (kind) => colors[kind].value,
    fogs: (css) => paint('fog', css || KINDS.fog.color),
    // how bright, from 0 to 1, how high the body stands in meters, and where the truck is if it is on the move
    set(bright, height, truck) {
      if (truck) {
        scene.position.copy(truck.position);
        scene.rotation.copy(truck.rotation);
      }
      on.value = bright;
      body.position.y = height;
    },
  };
}
