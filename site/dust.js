// Gravel and dust off the tires. The look comes from the owner's chess room: matte brown grit with some dark chips, and a soft
// haze that spreads and thins. Every piece is set up once with the moment it starts, and the graphics card works out where it is.
import { AWAY, AXLES, BRAKE, departing, SHOW, STOP, sliding } from './arrive.js';
import { GROUND } from './ground.js';
import { groundAt } from './trail.js';

// the same numbers every time, so the same moment always looks the same
function dice(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

// Where each piece starts (from), how fast it is thrown (fling), when (born), how long it lasts (life) and how big it is, in
// meters and seconds.
function throwOff(at, { from, to, count, last, seed, haze, rate }) {
  const roll = dice(seed),
    list = [];
  for (let i = 0; i < count; i++) {
    const born = from + (to - from) * roll(),
      p = at(born),
      much = rate(born);
    if (roll() > much) continue;
    const back = roll() < 0.62,
      side = roll() < 0.5 ? -0.82 : 0.82,
      z = AXLES[back ? 1 : 0],
      [c, s] = [Math.cos(p.yaw), Math.sin(p.yaw)],
      // thrown the way the tire pushes the ground, and out to the sides
      way = p.push + (roll() - 0.5) * 1.5,
      speed = (haze ? 0.5 + 1.1 * roll() : 1 + 3.4 * roll()) * (0.4 + 0.6 * much),
      up = haze ? 0.12 + 0.3 * roll() : 0.4 + 2.1 * roll() ** 2;
    const life = haze ? 0.7 + 0.9 * roll() : 0.45 + 0.9 * roll();
    list.push({
      from: [p.x + side * c + z * s, GROUND + 0.03, p.z - side * s + z * c],
      fling: [Math.sin(way) * speed, up, Math.cos(way) * speed],
      born,
      life: Math.min(life, last - born),
      size: haze ? 0.34 + 0.5 * roll() : 0.014 + 0.03 * roll() ** 3,
      seed: roll(),
    });
  }
  return list;
}
const coming = {
    from: 0.25,
    to: STOP,
    last: SHOW,
    rate: (t) => (t < BRAKE ? 0.14 : 1 - 0.7 * ((t - BRAKE) / (STOP - BRAKE)) ** 2),
  },
  going = { from: 0, to: 0.95, last: AWAY + 1, rate: (t) => 1 - t / 1.05 };
export const thrown = {
  in: {
    grit: throwOff(sliding, { ...coming, count: 1500, seed: 7 }),
    haze: throwOff(sliding, { ...coming, count: 210, seed: 11, haze: true }),
  },
  out: {
    grit: throwOff(departing, { ...going, count: 900, seed: 13 }),
    haze: throwOff(departing, { ...going, count: 130, seed: 17, haze: true }),
  },
};

export function buildDust(THREE) {
  const scene = new THREE.Scene(),
    tall = { value: 800 },
    night = { value: 0 };
  const cloud = (list, haze) => {
    const time = { value: -1 },
      geo = new THREE.BufferGeometry(),
      put = (name, size, pick) => geo.setAttribute(name, new THREE.Float32BufferAttribute(list.flatMap(pick), size));
    put('position', 3, (p) => p.from);
    put('fling', 3, (p) => p.fling);
    put('times', 4, (p) => [p.born, p.life, p.size, p.seed]);
    const points = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        uniforms: { time, tall, night },
        vertexShader: `attribute vec3 fling; attribute vec4 times; uniform float time; uniform float tall;
          varying float alpha; varying float seed;
          void main() {
            float age = time - times.x, part = age / times.y;
            seed = times.w;
            vec3 p = position;
            ${
              haze
                ? `p += fling * (1.0 - exp(-2.2 * max(age, 0.0))) / 2.2;
            alpha = smoothstep(0.0, 0.12, part) * pow(max(0.0, 1.0 - part), 1.4) * 0.34;
            float size = times.z * (0.6 + 1.9 * sqrt(clamp(part, 0.0, 1.0)));`
                : `p.xz += fling.xz * (1.0 - exp(-2.6 * max(age, 0.0))) / 2.6;
            p.y = max(position.y - 0.025, position.y + fling.y * age - 4.9 * age * age);
            alpha = smoothstep(0.0, 0.3, 1.0 - part);
            float size = times.z;`
            }
            vec4 seen = modelViewMatrix * vec4(p, 1.0);
            bool live = age > 0.0 && part < 1.0;
            gl_PointSize = live ? size * tall * projectionMatrix[1][1] * 0.5 / -seen.z : 0.0;
            gl_Position = live ? projectionMatrix * seen : vec4(2.0, 2.0, 2.0, 1.0);
          }`,
        fragmentShader: `uniform float night; varying float alpha; varying float seed;
          float dot2(vec2 i) { return fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453); }
          float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(dot2(i), dot2(i + vec2(1, 0)), f.x), mix(dot2(i + vec2(0, 1)), dot2(i + vec2(1, 1)), f.x), f.y); }
          void main() {
            vec2 d = gl_PointCoord - 0.5;
            float far = length(d) * 2.0;
            ${
              haze
                ? `float billow = noise(d * 4.0 + seed * 90.0) * 0.65 + noise(d * 9.0 + seed * 40.0) * 0.35;
            float a = alpha * smoothstep(1.0, 0.1, far) * smoothstep(0.15, 0.85, billow + 0.25);
            vec3 color = mix(vec3(0.66, 0.6, 0.52), vec3(0.3, 0.28, 0.26), night);`
                : `if (far > 0.85 + 0.15 * sin(atan(d.y, d.x) * 3.0 + seed * 20.0)) discard;
            float a = alpha;
            vec3 color = mix(vec3(0.42, 0.37, 0.3), vec3(0.16, 0.14, 0.12), step(0.6, seed)) * mix(1.0, 0.7, night);`
            }
            gl_FragColor = vec4(color, a);
          }`,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    points.frustumCulled = false;
    points.visible = false;
    scene.add(points);
    return { points, time, geo };
  };
  const clouds = Object.fromEntries(
    Object.entries(thrown).map(([way, { grit, haze }]) => [way, [cloud(haze, true), cloud(grit, false)]]),
  );
  // The dust of a truck you drive yourself. There is room for so many pieces, and the newest take the place of the oldest.
  const blank = (count) =>
      Array.from({ length: count }, () => ({
        from: [0, 0, 0],
        fling: [0, 0, 0],
        born: -99,
        life: 1,
        size: 0,
        seed: 0,
      })),
    roll = dice(23),
    loose = [
      { ...cloud(blank(260), true), haze: true, room: 260, next: 0 },
      { ...cloud(blank(420), false), haze: false, room: 420, next: 0 },
    ];
  let clock = 0,
    over = 0; // when the last piece has settled
  return {
    scene,
    // dust off the tires at these spots, [x, z]: much is how hard they scrape, and way is where they throw it
    kick(spots, much, way) {
      for (const c of loose) {
        const { position, fling, times } = c.geo.attributes;
        for (const [x, z] of spots)
          for (let i = 0; i < (c.haze ? 1 : 2); i++) {
            if (roll() > much * (c.haze ? 0.55 : 0.8)) continue;
            const to = way + (roll() - 0.5) * 1.5,
              fast = (c.haze ? 0.5 + 1.1 * roll() : 1 + 3.4 * roll()) * (0.4 + 0.6 * much),
              life = c.haze ? 0.8 + 0.9 * roll() : 0.45 + 0.9 * roll();
            position.setXYZ(c.next, x + (roll() - 0.5) * 0.2, GROUND + groundAt(x, z) + 0.03, z + (roll() - 0.5) * 0.2);
            fling.setXYZ(
              c.next,
              Math.sin(to) * fast,
              c.haze ? 0.12 + 0.3 * roll() : 0.4 + 2.1 * roll() ** 2,
              Math.cos(to) * fast,
            );
            times.setXYZW(c.next, clock, life, c.haze ? 0.34 + 0.5 * roll() : 0.014 + 0.03 * roll() ** 3, roll());
            c.next = (c.next + 1) % c.room;
            over = Math.max(over, clock + life);
          }
        for (const a of [position, fling, times]) a.needsUpdate = true;
      }
    },
    // time goes by; true while any of it is in the air
    drift(dt, dark, pixels) {
      clock += dt;
      tall.value = pixels;
      night.value = dark;
      for (const c of loose) {
        c.time.value = clock;
        c.points.visible = clock < over;
      }
      return clock < over;
    },
    // way is in or out; anything else clears the air
    set(way, time, dark, pixels) {
      tall.value = pixels;
      night.value = dark;
      for (const c of loose) c.points.visible = false;
      for (const [name, list] of Object.entries(clouds))
        for (const c of list) {
          c.points.visible = name === way;
          c.time.value = time;
        }
    },
  };
}
