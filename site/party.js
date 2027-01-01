// party.js: the light the mirror ball throws and the glow on the string lights. They are drawn over the truck in their own scene
// and only ever add light, like the lamps in lights.js. Millimeters inside, meters outside.
import { BALL, COLORS, WARM } from './camp.js';

const PI = Math.PI,
  ROWS = [-66, -54, -43, -33, -24, -16, -8, 3], // how far down each ring of spots points, in degrees
  ROUND = 72, // places worked out around each ring
  EACH = 14, // spots in a ring
  FAR = 3600,
  FLOOR = -368; // where the tires meet the ground
const INSIDE = ['cargo-floor', 'cargo-liner', 'cargo-sides', 'cargo-trim', 'cargo-shade', 'seats-rear'];
export const TURN = 0.32; // radians a second
// how bright a string light is: each one breathes in its own time, about once in four seconds
export const twinkle = (t, phase) => 0.7 + 0.28 * Math.sin(t * 1.6 + phase * 2.4);

export function buildParty(THREE, parts, root) {
  const scene = new THREE.Scene(),
    body = new THREE.Group(),
    on = { value: 0 };
  body.scale.setScalar(0.001);
  scene.add(body);
  const light = (vertex, fragment, more = {}) =>
    new THREE.ShaderMaterial({
      uniforms: { on, ...more },
      vertexShader: vertex,
      fragmentShader: fragment,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
      transparent: true,
    });
  const tints = COLORS.map((c) => new THREE.Color(c)),
    count = ROWS.length * EACH;

  // the spots
  const discs = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(2, 2),
    light(
      `varying vec2 at; varying vec3 tint; void main() { at = uv * 2.0 - 1.0; tint = instanceColor;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
      `varying vec2 at; varying vec3 tint; uniform float on;
        void main() { float soft = smoothstep(1.0, 0.45, length(at)); gl_FragColor = vec4(tint * soft * on * 0.62, 0.0);
        #include <colorspace_fragment>
        }`,
    ),
    count,
  );
  for (let i = 0; i < count; i++) discs.setColorAt(i, tints[(i * 7 + Math.floor(i / EACH)) % tints.length]);
  discs.name = 'spots';
  discs.frustumCulled = false;
  body.add(discs);

  let hung = null;
  const bulbs = new Map(); // each bulb's material, and the color it has at the party
  parts.get('party-lights').traverse((o) => {
    if (o.userData.piece === 'mirror ball') hung = o;
    if (o.userData.piece === 'bulb') bulbs.set(o.material, new THREE.Color(o.userData.color));
  });
  const warm = new THREE.Color(WARM),
    soft = { value: 0 };
  // a quiet evening: no ball, and every bulb the same warm color
  function quiet(on2) {
    soft.value = +on2;
    hung.visible = discs.visible = !on2;
    for (const [material, color] of bulbs) {
      const { own, shine } = material.userData;
      own?.copy(on2 ? warm : color);
      shine?.color.copy(on2 ? warm : color);
    }
  }

  // the glow on each bulb, and a few glints on the ball
  const spots = [],
    color = [],
    phase = [],
    size = [];
  parts.get('party-lights').traverse((o) => {
    if (o.userData.piece !== 'bulb') return;
    spots.push(...o.position.toArray());
    color.push(...new THREE.Color(o.userData.color).toArray());
    phase.push(phase.length);
    size.push(0.17);
  });
  for (const [x, y] of [
    [-34, 38],
    [22, 58],
    [46, 4],
    [-8, -22],
    [-52, -18],
    [30, -46],
  ]) {
    spots.push(BALL[0] + x, BALL[1] + y, BALL[2] - Math.sqrt(85 ** 2 - x * x - y * y) - 2);
    color.push(1, 1, 1);
    phase.push(phase.length * 1.7);
    size.push(0.09);
  }
  const dots = new THREE.BufferGeometry();
  dots.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  dots.setAttribute('tint', new THREE.Float32BufferAttribute(color, 3));
  dots.setAttribute('power', new THREE.Float32BufferAttribute(phase, 1));
  dots.setAttribute('wide', new THREE.Float32BufferAttribute(size, 1));
  const tall = { value: 800 },
    glow = new THREE.Points(
      dots,
      light(
        `attribute vec3 tint; attribute float power; attribute float wide; uniform float tall; uniform float soft; uniform vec3 warm; varying vec3 shade;
          void main() { shade = mix(tint, warm * step(0.1, wide), soft) * power; vec4 seen = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * seen;
          gl_Position.z -= 0.0008 * gl_Position.w; gl_PointSize = wide * tall * projectionMatrix[1][1] / (2.0 * gl_Position.w); }`,
        `varying vec3 shade; uniform float on;
          void main() { float far = length(gl_PointCoord - 0.5) * 2.0; float halo = pow(max(0.0, 1.0 - far), 2.6) + smoothstep(0.16, 0.0, far);
          gl_FragColor = vec4(mix(shade, vec3(1.0), 0.5 * smoothstep(0.2, 0.0, far)) * halo * on * min(1.0, dot(shade, vec3(9.0))), 0.0);
          #include <colorspace_fragment>
          }`,
        { tall, soft, warm: { value: warm } },
      ),
    );
  glow.frustumCulled = false;
  body.add(glow);

  // Where the light from the ball lands. Worked out once, all the way around, and then looked up as the ball turns.
  let rings = null,
    ground = FLOOR;
  function trace() {
    root.updateWorldMatrix(true, true);
    const meshes = [],
      ray = new THREE.Raycaster(),
      toTruck = root.matrixWorld.clone().invert(),
      from = new THREE.Vector3(...BALL),
      way = new THREE.Vector3(),
      start = from.clone().applyMatrix4(root.matrixWorld);
    for (const id of INSIDE) parts.get(id).traverse((o) => o.isMesh && meshes.push(o));
    ground = FLOOR - root.position.y * 1000;
    rings = ROWS.map((down) =>
      Array.from({ length: ROUND }, (_, i) => {
        const a = (i / ROUND) * PI * 2,
          e = (down * PI) / 180;
        way.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
        ray.set(start, way.clone().transformDirection(root.matrixWorld));
        const hit = ray.intersectObjects(meshes, false)[0];
        if (hit) {
          const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld).transformDirection(toTruck);
          if (n.dot(way) > 0) n.negate();
          const at = hit.point.applyMatrix4(toTruck);
          return { at: at.addScaledVector(n, 5), n, far: at.distanceTo(from), on: 'truck' };
        }
        // out of the open hatch, onto the ground
        if (way.z > -0.55 || way.y >= 0) return null;
        const far = (ground - from.y) / way.y;
        return far > FAR
          ? null
          : {
              at: from
                .clone()
                .addScaledVector(way, far)
                .setY(ground + 6),
              n: new THREE.Vector3(0, 1, 0),
              far,
              on: 'ground',
            };
      }),
    );
  }
  // every spot, for this turn of the ball
  const lit = (turn) =>
    rings.flatMap((ring, r) =>
      Array.from({ length: EACH }, (_, i) => {
        const k = ((((i / EACH) * PI * 2 + turn * (1 + r * 0.04) + r * 0.37) / (PI * 2)) % 1) * ROUND,
          a = ring[Math.floor(k) % ROUND],
          b = ring[(Math.floor(k) + 1) % ROUND];
        if (!a || !b || a.on !== b.on || a.n.dot(b.n) < 0.9 || a.at.distanceTo(b.at) > 420) return null;
        return { at: a.at.clone().lerp(b.at, k % 1), n: a.n, far: a.far, on: a.on };
      }),
    );
  const place = new THREE.Object3D(),
    front = new THREE.Vector3(0, 0, 1);
  return {
    scene,
    trace,
    spots: (turn) => lit(turn).filter(Boolean),
    // how bright, how long it has been on, how high the body stands in meters, and how tall the picture is
    // and whether it is the quiet evening
    set(bright, time, height, pixels, low = false) {
      if (+low !== soft.value) quiet(low);
      on.value = bright;
      if (bright < 0.01) return;
      tall.value = pixels;
      body.position.y = height;
      if (!rings || Math.abs(ground - FLOOR + height * 1000) > 3) trace();
      for (const [i, s] of lit(time * TURN).entries()) {
        place.scale.setScalar(s ? 9 + s.far * 0.022 : 0);
        if (s) {
          place.position.copy(s.at);
          place.quaternion.setFromUnitVectors(front, s.n);
        }
        place.updateMatrix();
        discs.setMatrixAt(i, place.matrix);
      }
      discs.instanceMatrix.needsUpdate = true;
      const { power } = dots.attributes;
      for (let i = 0; i < power.count; i++) power.setX(i, twinkle(time, phase[i]));
      power.needsUpdate = true;
    },
  };
}
