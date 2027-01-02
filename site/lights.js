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
  flare: { color: '#ffffff' },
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
// the pieces of a lens flare: [shape, how far along the line, size, color, strength]. 0 star, 1 rainbow ring, 2 disc, 3 thin ring
const GHOSTS = [
  [0, 0, 0.85, '#4f8dff', 1],
  [1, 0, 0.42, '#ffffff', 0.34],
  [2, 0.34, 0.05, '#ffb35c', 0.4],
  [2, 0.62, 0.1, '#9fc2ff', 0.26],
  [3, 0.9, 0.17, '#b08cff', 0.5],
  [2, 1.2, 0.035, '#8dffc4', 0.5],
  [3, 1.5, 0.27, '#ffb27a', 0.4],
];
const FLARE = `uniform float burst; uniform float shape;
  vec3 rainbow(float t) { return clamp(abs(fract(t + vec3(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }
  float spike(vec2 p, float turn, float thin, float far) { float c = cos(turn), s = sin(turn); vec2 q = vec2(c * p.x + s * p.y, c * p.y - s * p.x);
    float along = clamp(1.0 - abs(q.x) / far, 0.0, 1.0); return along * along * smoothstep(1.0, 0.0, abs(q.y) / (thin * along + 0.002)); }
  float flare(vec2 p, float kind, inout vec3 shade) {
    float r = length(p);
    if (kind < 0.5) {
      float core = smoothstep(0.1, 0.0, r), rays = spike(p, 0.42, 0.03, 1.0) + 0.8 * spike(p, 1.15, 0.018, 0.6) + 0.8 * spike(p, 2.0, 0.018, 0.62)
        + 0.6 * spike(p, 2.75, 0.016, 0.5) + 0.4 * spike(p, 1.6, 0.01, 0.42);
      shade = mix(shade, vec3(1.0), clamp(core * 1.3 + 0.35 * smoothstep(0.35, 0.0, r), 0.0, 1.0));
      return clamp(core + rays + 0.5 * pow(max(0.0, 1.0 - r * 1.9), 2.5), 0.0, 1.0);
    }
    if (kind < 1.5) {
      float t = (r - 0.62) / 0.36; shade = rainbow(0.82 - clamp(t, 0.0, 1.0) * 0.8);
      float broken = 0.12 + 0.88 * pow(abs(cos(atan(p.y, p.x) - 0.42)), 2.5);
      return smoothstep(0.0, 0.45, t) * smoothstep(1.0, 0.5, t) * broken;
    }
    if (kind < 2.5) return smoothstep(1.0, 0.9, r) * (0.55 + 0.45 * r);
    return smoothstep(1.0, 0.95, r) * (0.12 + 0.88 * smoothstep(0.8, 0.96, r));
  }`;
const FLOOR = -368; // where the tires meet the ground

export function buildLights(THREE, lamps) {
  const scene = new THREE.Scene(),
    body = new THREE.Group(),
    ground = new THREE.Group(),
    colors = Object.fromEntries(
      Object.entries(KINDS).map(([kind, { color }]) => [kind, { value: new THREE.Color(color) }]),
    ),
    on = { value: 0 },
    dark = { value: 1 }, // 1 on the dark page, 0 by day
    burst = { value: 0 },
    steady = { value: 1 },
    fogs = { left: { value: 1 }, right: { value: 1 } }; // +x is the driver side, the left
  const mine = (kind, side) => (kind === 'fog' ? (side > 0 ? fogs.left : fogs.right) : steady);
  const paint = (kind, css) => colors[kind].value.set(css);
  const light = (kind, power, vertex, fragment, { uniforms, ...more } = {}) =>
    new THREE.ShaderMaterial({
      uniforms: { color: colors[kind], on, dark, mine: steady, power: { value: power }, ...uniforms },
      vertexShader: `varying vec2 at; varying float facing;
        void main() { at = uv; vec4 seen = modelViewMatrix * vec4(position, 1.0);
          facing = abs(dot(normalize(normalMatrix * normal), normalize(seen.xyz)));
          gl_Position = projectionMatrix * seen; ${vertex} }`,
      fragmentShader: `varying vec2 at; varying float facing; uniform vec3 color; uniform float on; uniform float power; uniform float dark; uniform float mine; ${Object.keys(uniforms || {}).includes('burst') ? FLARE : ''}
        void main() { float bright = 0.0; vec3 shade = color; ${fragment}
          // in the dark, light only ever adds. By day there is no room above a pale page, so it is laid over it in its own color
          ${kind === 'low' ? 'shade = mix(shade, vec3(0.3, 0.52, 1.0), (1.0 - dark) * (1.0 - clamp(bright, 0.0, 1.0)) * 0.7);' : ''}
          float much = bright * on * power * mine, cover = min(0.92, much * ${kind === 'flare' ? '1.0' : KINDS[kind].beam ? '4.5' : '2.6'}) * (1.0 - dark);
          // each is worked out by itself, so where there is no light nothing shows while the room goes dark
          vec3 laid = linearToOutputTexel(vec4(shade, 1.0)).rgb * cover, added = linearToOutputTexel(vec4(shade * much, 1.0)).rgb;
          gl_FragColor = vec4(mix(laid, added, dark), cover);
        }`,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor,
      blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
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
        { depthTest: false, uniforms: { mine: mine(kind, side) } },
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
      light(kind, beam.power, '', 'bright = pow(1.0 - at.y, 2.0) * smoothstep(0.0, 0.03, at.y) * pow(facing, 1.6);', {
        uniforms: { mine: mine(kind, side) },
      }),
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
        light(kind, power, '', 'bright = pow(max(0.0, 1.0 - length(at - 0.5) * 2.0), 1.7);', {
          uniforms: { mine: mine(kind, side) },
        }),
      );
      pool.position.set(side * x, FLOOR, z);
      ground.add(pool);
    }
  // The flare an old camera lens makes: a star and a rainbow ring on each headlight, and a row of pale circles on the line from
  // the lamp through the middle of the picture. Sizes are parts of the picture's height.
  const flat = new THREE.PlaneGeometry(2, 2);
  for (const { at } of lamps.filter((l) => l.kind === 'low'))
    for (const [shape, along, size, css, power] of GHOSTS) {
      if (shape && at[0] < 0) continue; // both lamps have the star, and one has the rest, or the rings pile up
      const ghost = new THREE.Mesh(
        flat,
        light('flare', power, '', 'bright = flare(at * 2.0 - 1.0, shape, shade) * burst;', {
          depthTest: false,
          uniforms: { burst, shape: { value: shape }, color: { value: new THREE.Color(css) } },
        }),
      );
      ghost.material.vertexShader = `uniform vec3 lamp; uniform float along; uniform float size; varying vec2 at; varying float facing;
        void main() { at = uv; facing = 1.0; vec4 c = projectionMatrix * modelViewMatrix * vec4(lamp, 1.0); vec2 p = c.xy / c.w;
          float wide = projectionMatrix[1][1] / projectionMatrix[0][0];
          gl_Position = c.w > 0.0 ? vec4(p * (1.0 - along) + position.xy * size * vec2(1.0 / wide, 1.0), 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`;
      Object.assign(ghost.material.uniforms, {
        lamp: { value: new THREE.Vector3(...at) },
        along: { value: along },
        size: { value: size },
      });
      ghost.frustumCulled = false;
      ghost.renderOrder = 2;
      ghost.onBeforeRender = (_, __, camera) => {
        // seen only from in front of the lamp
        camera
          .getWorldPosition(eye)
          .sub(body.localToWorld(spot.set(...at)))
          .normalize();
        const faces = new THREE.Vector3(0, 0, 1).transformDirection(body.matrixWorld);
        ghost.material.uniforms.power.value = power * Math.min(1, Math.max(0, eye.dot(faces) / 0.4));
        ghost.material.uniformsNeedUpdate = true;
      };
      body.add(ghost);
    }
  body.scale.setScalar(0.001);
  ground.scale.setScalar(0.001);
  scene.add(ground, body);
  return {
    scene,
    colorOf: (kind) => colors[kind].value,
    fogs: (css) => paint('fog', css || KINDS.fog.color),
    // how bright the left and the right fog lamps are
    wink(left, right) {
      fogs.left.value = left;
      fogs.right.value = right;
    },
    // how bright, from 0 to 1, how high the body stands in meters, and where the truck is if it is on the move
    set(bright, height, truck, { dark: night = 1, flare = 0 } = {}) {
      dark.value = night;
      burst.value = flare;
      if (truck) {
        scene.position.copy(truck.position);
        scene.rotation.copy(truck.rotation);
      }
      on.value = bright;
      body.position.y = height;
    },
  };
}
