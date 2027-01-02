// The shop floor under the truck: a grid with lines every half meter, and a soft shadow where the truck stands.
import { marks } from './arrive.js';
import { groundAt } from './trail.js';

export const CELL = 0.5; // meters
export const GROUND = -0.369; // the bottom of the tires, in meters

const REACH = 10;

export function buildGround(THREE) {
  const scene = new THREE.Scene();
  const uniforms = {
    seen: { value: 0 },
    night: { value: 0 },
    cell: { value: CELL },
    middle: { value: new THREE.Vector2(0, 0.44) }, // the spot the floor fades out around
    lamp: { value: 0 }, // the headlights on the floor ahead, while you drive
    reach: { value: 1 }, // and how far it goes, which is much farther while you drive
    truck: { value: new THREE.Vector3() }, // where the truck stands: x, z and which way it faces
    faint: { value: 1 }, // the marks fade as the truck drives off
    time: { value: 0 }, // since the truck began to roll in
  };
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: `varying vec2 at;
        void main() { vec4 here = modelMatrix * vec4(position, 1.0); at = here.xz; gl_Position = projectionMatrix * viewMatrix * here; }`,
      fragmentShader: `varying vec2 at; uniform float seen; uniform float night; uniform float cell; uniform vec3 truck; uniform vec2 middle; uniform float reach; uniform float lamp;
        float box(vec2 p, vec2 size, float corner) { vec2 q = abs(p) - size + corner; return length(max(q, 0.0)) - corner; }
        void main() {
          vec2 p = (at - middle) / reach, width = fwidth(at / cell), line = abs(fract(at / cell - 0.5) - 0.5) / width;
          float fade = smoothstep(4.6, 1.2, length(p * vec2(1.0, 0.82)));
          // far away the lines are closer together than the dots on the screen, so they blend out
          float grid = (1.0 - min(min(line.x, line.y), 1.0)) * (1.0 - smoothstep(0.25, 0.7, max(width.x, width.y)));
          // while you drive, a heavier line every five meters shows how fast you go
          vec2 wider = width / 10.0, far = abs(fract(at / cell / 10.0 - 0.5) - 0.5) / wider;
          grid = max(grid, (1.0 - min(min(far.x, far.y), 1.0)) * (1.0 - smoothstep(0.3, 0.8, max(wider.x, wider.y))) * 1.5 * step(1.5, reach));
          // the same spot, seen from the truck
          vec2 off = at - truck.xy;
          float c = cos(truck.z), s = sin(truck.z);
          vec2 here = vec2(off.x * c - off.y * s, off.x * s + off.y * c);
          float under = smoothstep(0.55, -0.5, box(here - vec2(0.0, 0.44), vec2(0.98, 2.4), 0.5)) * 0.5;
          float tires = 0.0;
          for (int i = 0; i < 4; i++) {
            vec2 tire = vec2(i < 2 ? -0.83 : 0.83, i == 0 || i == 2 ? 1.865 : -0.99);
            tires = max(tires, smoothstep(0.2, -0.05, box(here - tire, vec2(0.15, 0.2), 0.08)));
          }
          float dark = max(under, tires * 0.62), lines = grid * fade * mix(0.2, 0.16, night);
          vec3 ink = mix(vec3(0.08), vec3(0.72, 0.78, 0.84), night);
          float shade = dark * (1.0 - night * 0.55);
          // the shadow is over the lines
          float alpha = shade + lines * (1.0 - shade);
          gl_FragColor = vec4(mix(vec3(0.05), ink, lines * (1.0 - shade) / max(alpha, 0.001)), alpha * seen);
          float ahead = here.y - 2.6, spread = abs(here.x) / (1.1 + max(ahead, 0.0) * 0.42);
          float glow = lamp * smoothstep(0.0, 2.5, ahead) * smoothstep(1.25, 0.2, spread) * exp(-max(ahead, 0.0) / 20.0) * 0.75 * (1.0 - dark);
          gl_FragColor = mix(gl_FragColor, vec4(0.8, 0.86, 0.96, 1.0), glow * seen);
        }`,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
    }),
  );
  floor.position.y = GROUND;
  scene.add(floor);
  scene.add(skids(THREE, uniforms));
  const trail = buildTrail(THREE, uniforms);
  scene.add(trail.strip);
  return {
    scene,
    uniforms,
    mark: trail.mark,
    // the floor goes along with the truck while you drive; null puts it back
    follow(at, lamp = 0) {
      const { x, z, yaw } = at ?? { x: 0, z: 0, yaw: 0 };
      uniforms.truck.value.set(x, z, yaw);
      uniforms.reach.value = at ? REACH : 1;
      uniforms.lamp.value = at ? lamp : 0;
      uniforms.middle.value.set(x, at ? z : 0.44);
      floor.position.set(x, GROUND, z);
      floor.scale.setScalar(uniforms.reach.value);
      if (!at) trail.clear();
    },
    // where the truck is, and how long ago it started to roll in. The marks are drawn up to that moment.
    at({ x, z, yaw }, time, faint = 1) {
      uniforms.faint.value = faint;
      uniforms.truck.value.set(x, z, yaw);
      uniforms.time.value = time;
    },
    set(seen, night) {
      uniforms.seen.value = seen;
      uniforms.night.value = night;
    },
  };
}

// The marks of a truck you drive yourself: short strips, the newest in place of the oldest.
function buildTrail(THREE, { seen, night }) {
  const ROOM = 900,
    geo = new THREE.BufferGeometry(),
    place = new THREE.BufferAttribute(new Float32Array(ROOM * 12), 3),
    dark = new THREE.BufferAttribute(new Float32Array(ROOM * 4), 1),
    across = new Float32Array(ROOM * 4).map((_, i) => (i % 2 ? 1 : -1)),
    index = Array.from({ length: ROOM }, (_, i) => [0, 2, 1, 2, 3, 1].map((k) => i * 4 + k)).flat();
  geo.setAttribute('position', place);
  geo.setAttribute('dark', dark);
  geo.setAttribute('across', new THREE.BufferAttribute(across, 1));
  geo.setIndex(index);
  const strip = new THREE.Mesh(
    geo,
    new THREE.ShaderMaterial({
      uniforms: { seen, night },
      vertexShader: `attribute float dark; attribute float across; varying float d; varying float a;
        void main() { d = dark; a = across; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying float d; varying float a; uniform float seen; uniform float night;
        void main() { float tread = 0.72 + 0.28 * smoothstep(0.1, 0.5, abs(fract(a * 2.5) - 0.5) * 2.0);
          gl_FragColor = vec4(vec3(0.045), d * smoothstep(1.0, 0.72, abs(a)) * tread * mix(0.42, 0.7, night) * seen); }`,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    }),
  );
  strip.name = 'trail';
  strip.frustumCulled = false;
  strip.renderOrder = 1;
  let next = 0,
    last = []; // where each tire was, and the edges of its strip there
  return {
    strip,
    // spots are [x, z] under each tire, and much is how hard they scrape, from 0 to 1
    mark(spots, much) {
      if (!much) {
        last = [];
        return;
      }
      for (const [i, [x, z]] of spots.entries()) {
        const was = last[i];
        if (!was) {
          last[i] = { x, z, much };
          continue;
        }
        const long = Math.hypot(x - was.x, z - was.z);
        if (long < 0.12) continue;
        const side = [((z - was.z) / long) * 0.12, (-(x - was.x) / long) * 0.12],
          from = was.edge ?? [was.x - side[0], was.z - side[1], was.x + side[0], was.z + side[1]],
          edge = [x - side[0], z - side[1], x + side[0], z + side[1]];
        for (const [k, [px, pz]] of [from.slice(0, 2), from.slice(2), edge.slice(0, 2), edge.slice(2)].entries()) {
          place.setXYZ(next * 4 + k, px, GROUND + groundAt(px, pz) + 0.02, pz);
          dark.setX(next * 4 + k, k < 2 ? was.much : much);
        }
        next = (next + 1) % ROOM;
        last[i] = { x, z, much, edge };
        place.needsUpdate = dark.needsUpdate = true;
      }
    },
    clear() {
      dark.array.fill(0);
      dark.needsUpdate = true;
      last = [];
    },
  };
}

// the marks the tires leave: a strip for each one, a little wider where the tire goes sideways
function skids(THREE, uniforms) {
  const place = [],
    across = [],
    index = [];
  for (const { points } of marks())
    for (const [i, p] of points.entries()) {
      const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]],
        long = Math.hypot(b.x - a.x, b.z - a.z) || 1,
        half = 0.1 + 0.05 * Math.sin(p.slip),
        [x, z] = [((b.z - a.z) / long) * half, (-(b.x - a.x) / long) * half],
        n = place.length / 3;
      place.push(p.x + x, GROUND, p.z + z, p.x - x, GROUND, p.z - z);
      across.push(-1, p.when, i / (points.length - 1), 1, p.when, i / (points.length - 1));
      if (i) index.push(n - 2, n, n - 1, n, n + 1, n - 1);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(place, 3));
  geo.setAttribute('mark', new THREE.Float32BufferAttribute(across, 3));
  geo.setIndex(index);
  const strips = new THREE.Mesh(
    geo,
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: `attribute vec3 mark; varying vec3 m; varying vec2 at;
        void main() { m = mark; at = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying vec3 m; varying vec2 at; uniform float seen; uniform float night; uniform float time; uniform float faint;
        float noise(vec2 p) { return fract(sin(dot(floor(p), vec2(12.9898, 78.233))) * 43758.5453); }
        void main() {
          float edge = smoothstep(1.0, 0.72, abs(m.x)), start = smoothstep(0.0, 0.3, m.z);
          float tread = 0.72 + 0.28 * smoothstep(0.1, 0.5, abs(fract(m.x * 2.5) - 0.5) * 2.0);
          float worn = 0.82 + 0.18 * noise(vec2(m.x * 9.0, m.z * 60.0));
          float alpha = edge * start * tread * worn * step(m.y, time) * mix(0.5, 0.75, night) * seen * faint;
          gl_FragColor = vec4(vec3(0.045), alpha);
        }`,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    }),
  );
  strips.frustumCulled = false;
  strips.renderOrder = 1;
  return strips;
}

// The floor shows when you look at the whole truck from above it, and goes away when the truck comes apart or you look from below.
export const floorSeen = ({ mode, up, open }) =>
  mode.startsWith('outside') ? Math.min(1, Math.max(0, up / 0.08)) * Math.min(1, Math.max(0, 1 - open * 8)) : 0;
