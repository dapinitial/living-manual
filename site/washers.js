// washers.js: the headlight washers. A nozzle slides out of the bumper under each lamp, sprays both round lamps, and goes back in.
// Millimeters, same axes as driveline.js. Drawn from photos of the closed covers. The nozzle and the timing are estimates.
const PI = Math.PI;
export const LASTS = 3.4; // seconds from the first move to the last
const [OUT, START, STOP, BACK] = [0.5, 0.65, 2.5, 2.7];
const clamp = (v) => Math.min(1, Math.max(0, v));
// how far out the nozzles are and how hard they spray, t seconds after the lever is pulled
export const washing = (t) => ({
  out: t < BACK ? clamp(t / OUT) : clamp(1 - (t - BACK) / (LASTS - BACK)),
  spray: t <= START || t >= STOP ? 0 : Math.min(1, (t - START) / 0.15, (STOP - t) / 0.25),
});
const FAR = 74; // how far a nozzle slides out
export const WASHER_HINGE = {
  at: [0, 0, 0],
  slide: [0, 0, FAR],
  comes: true,
  // the nozzle and its cover slide out, and the opening they leave stays where it is
  moves(pivot, open) {
    pivot.visible = open > 0.02;
    pivot.position.z = FAR * open;
    for (const o of pivot.children[0].children) if (o.userData.piece === 'opening') o.position.z = -FAR * open;
  },
};
const PLACE = [2.49, 411], // where the small painted cover is, on the front of the truck
  LAMPS = [
    [2.35, 522],
    [3.34, 528],
  ];

export function buildWashers(THREE, { part, add, hang, mesh, mat, m }, { nose, place, paint, door }) {
  const g = hang(part('headlight-washers', 0, -60, 520), 'washers'),
    dark = mat(0x0b0c0d, 0, 1);
  dark.side = THREE.DoubleSide;
  for (const side of [1, -1]) {
    const { p } = nose(PLACE[0] * side, PLACE[1], 0),
      on = (geo, material) => {
        const o = add(g, geo, material);
        Object.assign(o.userData, { piece: 'nozzle', side });
        return o;
      },
      // turned to face the way the lid does, and behind it. The bumper curves here, so a straight block would come through the lid
      behind = (geo, material) => place(on(geo, material), nose, PLACE[0] * side, PLACE[1], 0);
    on(new THREE.CylinderGeometry(8, 8, 84, 20).rotateX(PI / 2), m.steel).position.set(p.x, p.y, p.z - 66);
    behind(new THREE.BoxGeometry(36, 14, 18).translate(0, 0, -17), mat(0x17191a, 0.1, 0.5));
    for (const x of [-10, 10]) behind(new THREE.SphereGeometry(4, 10, 8).translate(x, 8, -16), m.steel);
    // the cover rides on the front of it: the piece of the bumper inside the outline, with a rim behind its edge
    const line = door(side),
      middle = [0, 1].map((k) => line.slice(1).reduce((n, at) => n + at[k], 0) / (line.length - 1)),
      ring = (size, out) =>
        line.map((at) => nose(...at.map((v, k) => middle[k] + (v - middle[k]) * size), out).p.toArray()),
      turned = (rows) => (side > 0 ? rows : rows.map((row) => [...row].reverse()));
    const cover = mesh(g, turned([ring(0, 1), ring(0.5, 1), ring(0.96, 1), ring(1, 0), ring(1, -9)]), paint);
    cover.userData.piece = 'cover';
    mesh(g, [ring(0, 0.6), ring(0.5, 0.6), ring(1, 0.6)], dark).userData.piece = 'opening';
  }
  // where the water leaves and where it lands
  g.userData.aims = [1, -1].flatMap((side) => {
    const { p } = nose(PLACE[0] * side, PLACE[1], 0);
    return LAMPS.map(([s, y], i) => ({
      from: p.clone().add(new THREE.Vector3(i ? 12 * side : -12 * side, 10, WASHER_HINGE.slide[2] - 10)),
      to: nose(s * side, y, 4).p,
    }));
  });
}

const DROPS = 420;
export function buildSpray(THREE, parts, root) {
  let aims = [];
  parts.get('headlight-washers').traverse((o) => {
    if (o.userData.aims) aims = o.userData.aims;
  });
  const scene = new THREE.Scene(),
    body = new THREE.Group(),
    time = { value: 0 },
    hard = { value: 0 },
    tall = { value: 800 };
  body.scale.setScalar(0.001);
  scene.add(body);
  let seed = 41;
  const roll = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const from = [],
    to = [],
    own = [];
  for (const aim of aims)
    for (let i = 0; i < DROPS; i++) {
      const [a, r] = [roll() * PI * 2, 62 * Math.sqrt(roll())];
      from.push(...aim.from.toArray());
      to.push(aim.to.x + Math.cos(a) * r, aim.to.y + Math.sin(a) * r, aim.to.z + 3);
      own.push(roll(), roll(), roll());
    }
  const geo = new THREE.BufferGeometry();
  for (const [name, list] of Object.entries({ position: from, land: to, own }))
    geo.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
  const drops = new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      uniforms: { time, hard, tall },
      // each drop flies to the lamp in a sixth of a second, then bounces off and falls
      vertexShader: `attribute vec3 land; attribute vec3 own; uniform float time, hard, tall; varying float alpha;
        void main() {
          float t = fract(time * 1.9 + own.x), fly = min(t / 0.3, 1.0), fall = max(t - 0.3, 0.0) / 0.7;
          vec3 p = mix(position, land, fly);
          p += fall * vec3((own.y - 0.5) * 130.0, 60.0 * own.z - 330.0 * fall, 70.0 + 110.0 * own.z);
          alpha = hard * step(own.z, hard) * (fall > 0.0 ? 0.55 * (1.0 - fall) : 0.5 + 0.3 * own.y);
          vec4 seen = modelViewMatrix * vec4(p, 1.0);
          float size = fall > 0.0 ? 0.004 + 0.007 * own.y : 0.005 + 0.012 * fly;
          gl_PointSize = clamp(size * tall * projectionMatrix[1][1] * 0.5 / -seen.z, 1.0, 40.0);
          gl_Position = projectionMatrix * seen;
        }`,
      fragmentShader: `varying float alpha;
        void main() {
          float far = length(gl_PointCoord - 0.5) * 2.0;
          gl_FragColor = vec4(0.86, 0.93, 0.98, alpha * smoothstep(1.0, 0.2, far));
        }`,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  drops.frustumCulled = false;
  body.add(drops);
  return {
    scene,
    aims,
    set(t, much, pixels) {
      body.position.copy(root.position);
      body.rotation.copy(root.rotation);
      time.value = t;
      hard.value = much;
      tall.value = pixels;
    },
  };
}
