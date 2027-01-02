// trail.js: the rough ground past the yard, and how the truck sits on it. The shapes are made up so that each thing the truck can
// do gets its turn: bumps that lift a wheel, mud, a hill and a ridge of rock. Meters; every height is over the flat yard.
import { AXLES, TIRE } from './arrive.js';
import { GROUND } from './ground.js';

export const TRAIL = { from: 66, to: 176, half: 13, bumps: 78, mud: 104, hill: 122, ridge: 158 };
export const START = { x: 0, z: TRAIL.from + 2, yaw: 0 };
const SIDE = 0.82,
  LONG = AXLES[0] - AXLES[1],
  TRAVEL = 0.12; // how far a wheel moves up or down from where it usually sits. Set by eye.
// the wheels in order: front left, front right, back left, back right. Left is +x.
export const WHEELS = [
  [SIDE, AXLES[0]],
  [-SIDE, AXLES[0]],
  [SIDE, AXLES[1]],
  [-SIDE, AXLES[1]],
];
const held = (v, low, high) => Math.min(high, Math.max(low, v)),
  smooth = (v) => held(v, 0, 1) ** 2 * (3 - 2 * held(v, 0, 1)),
  hump = (v, wide) => Math.exp(-((v / wide) ** 2));

export function groundAt(x, z) {
  const along = z - TRAIL.from,
    side = Math.abs(x);
  if (along <= 0 || z >= TRAIL.to || side >= TRAIL.half) return 0;
  const edge = smooth((TRAIL.half - side) / 4.5) * smooth(along / 5) * smooth((TRAIL.to - z) / 5);
  let y = 0;
  // left and right take turns, half a truck apart, so the wheels on one corner go up while the next ones go down
  for (let i = 0; i < 6; i++)
    y += 0.34 * hump(z - TRAIL.bumps - i * LONG, 0.85) * hump(x - (i % 2 ? -1.15 : 1.15), 0.95);
  y -= 0.3 * smooth((z - TRAIL.mud + 7) / 4) * smooth((TRAIL.mud + 7 - z) / 4) * smooth((8 - side) / 3);
  y += 3.2 * smooth((z - TRAIL.hill) / 13) * smooth((TRAIL.hill + 30 - z) / 12);
  y += 0.27 * hump(z - TRAIL.ridge, 0.42) * smooth((7.5 - side) / 1.5) * (1 + 0.05 * Math.sin(x * 2.3));
  // never quite smooth, except around the ridge, so that Xtra level always clears it
  y += 0.02 * (Math.sin(x * 1.7 + z * 0.9) + Math.sin(z * 2.1 - x * 1.1)) * (1 - hump(z - TRAIL.ridge, 5));
  return y * edge;
}
export function surfaceAt(x, z) {
  const side = Math.abs(x);
  if (z < TRAIL.from + 1 || z > TRAIL.to - 1 || side > TRAIL.half - 1) return 'floor';
  if (Math.abs(z - TRAIL.mud) < 5.5 && side < 6.5) return 'mud';
  if (Math.abs(z - TRAIL.ridge) < 0.9 && side < 7.5) return 'rock';
  return 'dirt';
}
// a tire is round, so it rides over an edge before its middle gets there
const underTire = (x, z, s, c) => {
  let y = Number.NEGATIVE_INFINITY;
  for (const d of [-0.28, -0.14, 0, 0.14, 0.28])
    y = Math.max(y, groundAt(x + d * s, z + d * c) - (TIRE - Math.sqrt(TIRE * TIRE - d * d)));
  return y;
};
// a spot on the truck, over the ground
export const spotOf = (at, side, ahead) => {
  const [s, c] = [Math.sin(at.yaw), Math.cos(at.yaw)];
  return [at.x + side * c + ahead * s, at.z - side * s + ahead * c];
};

// Put the truck on the ground it stands on: y and tilt are how the body lies, bumps how far each wheel is pushed up into it, and
// air is which wheels hang.
export function settle(at, dt) {
  const [s, c] = [Math.sin(at.yaw), Math.cos(at.yaw)],
    under = WHEELS.map(([x, z]) => underTire(...spotOf(at, x, z), s, c));
  at.y ??= 0;
  at.tilt ??= { pitch: 0, roll: 0 };
  at.flat = under.every((y) => y === 0) && Math.abs(at.y) < 1e-4;
  if (at.flat) {
    at.y = at.tilt.pitch = at.tilt.roll = 0;
    at.bumps = [0, 0, 0, 0];
    at.air = [false, false, false, false];
    at.calm = true;
    return;
  }
  // the flat plane closest to the four wheels. What is left over is the twist: two corners high, and the other two low
  const [fl, fr, bl, br] = under,
    twist = (fl - fr - bl + br) / 4,
    past = Math.max(0, Math.abs(twist) - TRAVEL) * Math.sign(twist);
  // with no travel left the body rocks over on the two high corners, and a low one comes off the ground
  let front = (fl + fr) / 2,
    back = (bl + br) / 2,
    left = (fl + bl) / 2,
    right = (fr + br) / 2;
  const up = Math.abs(past);
  front += up - past;
  back += up + past;
  left += up + past;
  right += up - past;
  const want = {
      pitch: -Math.atan((front - back) / LONG),
      roll: Math.atan((left - right) / (2 * SIDE)),
      y: back - ((front - back) / LONG) * AXLES[1],
    },
    near = 1 - Math.exp(-dt * 11);
  const before = [at.y, at.tilt.pitch, at.tilt.roll];
  at.y += (want.y - at.y) * near;
  for (const k of ['pitch', 'roll']) at.tilt[k] += (want[k] - at.tilt[k]) * near;
  const bodyAt = ([x, z]) => at.y + x * Math.sin(at.tilt.roll) - z * Math.sin(at.tilt.pitch);
  // the body never goes down onto its own wheels
  const low = Math.max(...WHEELS.map((w, i) => under[i] - bodyAt(w))) - TRAVEL;
  if (low > 0) at.y += low;
  at.calm = [at.y, at.tilt.pitch, at.tilt.roll].every((v, i) => Math.abs(v - before[i]) < 1e-5);
  at.bumps = WHEELS.map((w, i) => held(under[i] - bodyAt(w), -TRAVEL, TRAVEL));
  at.air = WHEELS.map((w, i) => under[i] - bodyAt(w) < -TRAVEL - 0.02);
}

// clear is how high the middle of the truck stands over the ground, in meters. The lock is on the back axle and between front and
// back, so a front wheel can still spin. What the ground does to the truck, and which choice would help: pull is how much of the gas gets through, top is as fast as it
// can go here, slope is the climb ahead, and slip is which wheels spin. Nobody ever gets stuck for good; it is only slow.
export function road(at, { clear = 0.215, locked = false } = {}) {
  const [s, c] = [Math.sin(at.yaw), Math.cos(at.yaw)],
    mud = WHEELS.map(([x, z]) => surfaceAt(...spotOf(at, x, z)) === 'mud'),
    deep = mud.filter(Boolean).length,
    air = at.air ?? [false, false, false, false],
    hung = air.some(Boolean),
    slope = -Math.sin(at.tilt?.pitch ?? 0); // more than 0 is uphill
  const r = {
    pull: 1,
    top: Number.POSITIVE_INFINITY,
    slope,
    slip: [0, 0, 0, 0],
    locked,
    scrape: 0,
    mud: deep,
    wants: '',
  };
  const on = WHEELS.map(([x, z]) => surfaceAt(...spotOf(at, x, z)));
  if (on.some((kind) => kind !== 'floor')) r.top = 9; // rough ground is slow, and climbing over rock is slower
  if (on.includes('rock')) Object.assign(r, { top: 2.6, bite: 45 });
  if (deep >= 2) {
    r.top = locked ? 4.5 : 1.1;
    r.slip = locked ? [5, 5, 5, 5] : [16, 0, 0, 16];
  }
  if (hung && !locked) {
    r.top = Math.min(r.top, 0.9);
    r.slip = air.map((a, i) => (a ? 18 : r.slip[i]));
  } else if (hung) r.slip = air.map((a, i) => (a && i < 2 ? 6 : r.slip[i]));
  if (!locked && (deep >= 2 || hung)) r.wants = 'lock';
  // the ground under the middle of the truck, against the lowest part of it
  if (!at.flat) {
    for (const z of [-0.4, -0.1, 0.2, 0.5, 0.8, 1.1])
      for (const x of [-0.4, 0, 0.4]) {
        const body = (at.y ?? 0) + x * Math.sin(at.tilt?.roll ?? 0) - z * Math.sin(at.tilt?.pitch ?? 0),
          spot = [at.x + x * c + z * s, at.z - x * s + z * c],
          over = groundAt(...spot) - body - clear;
        if (over > 0 && surfaceAt(...spot) === 'rock' && over > r.scrape) {
          r.scrape = over;
          r.spot = spot;
        }
      }
    if (r.scrape) {
      r.top = Math.min(r.top, 0.7);
      r.bite = 90; // rock stops a truck at once
      r.wants = 'raise';
    }
  }
  return r;
}

// The ground itself, drawn with the floor: dirt, mud and rock in the lit look, flat tones in Simple, and paper with height lines
// in Outline. hole is the same shape for the drawn looks, which hides what is behind a hill without drawing anything.
export function buildTrail(THREE, { truck, night, lamp, seen }) {
  const long = TRAIL.to - TRAIL.from,
    nx = 52,
    nz = 440,
    geo = new THREE.PlaneGeometry(TRAIL.half * 2, long, nx, nz)
      .rotateX(-Math.PI / 2)
      .translate(0, 0, TRAIL.from + long / 2),
    { position } = geo.attributes;
  for (let i = 0; i < position.count; i++) position.setY(i, groundAt(position.getX(i), position.getZ(i)));
  geo.computeVertexNormals();
  const look = { value: 2 };
  const mesh = new THREE.Mesh(
    geo,
    new THREE.ShaderMaterial({
      uniforms: { truck, night, lamp, seen, look },
      vertexShader: `varying vec3 at; varying vec3 n; void main() { at = position; n = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying vec3 at; varying vec3 n; uniform vec3 truck; uniform float night; uniform float lamp; uniform float seen; uniform float look;
        float dots(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(dots(i), dots(i + vec2(1, 0)), f.x), mix(dots(i + vec2(0, 1)), dots(i + vec2(1, 1)), f.x), f.y); }
        float box(vec2 p, vec2 size, float corner) { vec2 q = abs(p) - size + corner; return length(max(q, 0.0)) - corner; }
        void main() {
          vec3 up = normalize(n);
          float side = abs(at.x), edge = smoothstep(0.0, 2.6, ${TRAIL.half.toFixed(1)} - side + noise(at.xz * 0.8) * 1.2 - 0.6)
            * smoothstep(0.0, 3.0, at.z - ${TRAIL.from.toFixed(1)} + noise(at.xz * 0.9) - 0.5) * smoothstep(0.0, 3.0, ${TRAIL.to.toFixed(1)} - at.z);
          float grain = noise(at.xz * 2.2) * 0.5 + noise(at.xz * 9.0) * 0.3 + noise(at.xz * 34.0) * 0.2;
          float mud = smoothstep(6.2, 5.0, abs(at.z - ${TRAIL.mud.toFixed(1)}) + grain) * smoothstep(7.4, 6.0, side + grain);
          float rock = smoothstep(1.15, 0.75, abs(at.z - ${TRAIL.ridge.toFixed(1)}) + grain * 0.35) * smoothstep(8.2, 7.2, side + grain * 0.5);
          vec3 dirt = mix(vec3(0.53, 0.36, 0.23), vec3(0.72, 0.53, 0.36), grain);
          vec3 color = mix(dirt, mix(vec3(0.2, 0.13, 0.08), vec3(0.3, 0.2, 0.13), grain), mud);
          color = mix(color, mix(vec3(0.42, 0.4, 0.38), vec3(0.64, 0.61, 0.57), grain), rock);
          float sun = clamp(dot(up, normalize(vec3(0.62, 0.5, -0.55))), 0.0, 1.0);
          float shine = mud * pow(noise(at.xz * 3.1 + 7.0), 5.0) * 0.5;
          if (look > 0.5) { color = mix(vec3(0.68, 0.5, 0.34), vec3(0.3, 0.2, 0.13), step(0.5, mud)); color = mix(color, vec3(0.58, 0.56, 0.53), step(0.5, rock));
            sun = sun > 0.62 ? 0.78 : sun > 0.44 ? 0.62 : 0.42; shine = 0.0; }
          color = color * (0.34 + 1.05 * sun) + shine;
          if (look > 1.5) {
            vec2 w = fwidth(at.xz * 2.0), line = abs(fract(at.xz * 2.0 - 0.5) - 0.5) / w;
            float grid = (1.0 - min(min(line.x, line.y), 1.0)) * (1.0 - smoothstep(0.25, 0.7, max(w.x, w.y)));
            float high = at.y * 8.0, step1 = (1.0 - min(abs(fract(high - 0.5) - 0.5) / max(fwidth(high), 0.0001), 1.0)) * step(0.03, abs(at.y)) * (1.0 - smoothstep(0.3, 0.9, fwidth(high)));
            float wet = mud * step(0.5, fract((at.x + at.z) * 2.5)) * 0.25;
            vec3 paper = vec3(0.945, 0.945, 0.925) * mix(1.0, 0.72, smoothstep(0.55, 0.1, sun));
            color = mix(paper, vec3(0.1), clamp(max(grid * 0.16, step1 * 0.5) + wet + rock * 0.18, 0.0, 1.0));
          }
          vec2 off = at.xz - truck.xy; float c = cos(truck.z), s = sin(truck.z);
          vec2 here = vec2(off.x * c - off.y * s, off.x * s + off.y * c);
          float dark = smoothstep(0.55, -0.5, box(here - vec2(0.0, 0.44), vec2(0.98, 2.4), 0.5)) * 0.55;
          float ahead = here.y - 2.6, wide = abs(here.x) / (1.1 + max(ahead, 0.0) * 0.42);
          float light = lamp * smoothstep(0.0, 2.5, ahead) * smoothstep(1.25, 0.2, wide) * exp(-max(ahead, 0.0) / 20.0);
          color *= (1.0 - dark) * mix(1.0, 0.1 + 1.1 * light, night);
          float there = edge * seen * smoothstep(118.0, 60.0, length(off)); // far off it is lost in the haze
          if (there < 0.02) discard;
          gl_FragColor = vec4(color, there);
        }`,
      transparent: true,
      toneMapped: false,
    }),
  );
  mesh.position.y = GROUND;
  mesh.visible = false;
  mesh.renderOrder = 0.5; // over the floor, and under the marks the tires leave
  const hole = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ colorWrite: false }));
  hole.userData.hole = true;
  hole.position.y = GROUND;
  hole.visible = false;
  return {
    mesh,
    hole,
    show(on, style) {
      mesh.visible = on;
      hole.visible = on && style !== 'real';
      look.value = { real: 0, simple: 1, line: 2 }[style];
    },
  };
}
