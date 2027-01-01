// The shop floor under the truck: a grid with lines every half meter, and a soft shadow where the truck stands.
export const CELL = 0.5; // meters
export const GROUND = -0.369; // the bottom of the tires, in meters

export function buildGround(THREE) {
  const scene = new THREE.Scene();
  const uniforms = { seen: { value: 0 }, night: { value: 0 }, cell: { value: CELL } };
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: `varying vec2 at;
        void main() { vec4 here = modelMatrix * vec4(position, 1.0); at = here.xz; gl_Position = projectionMatrix * viewMatrix * here; }`,
      fragmentShader: `varying vec2 at; uniform float seen; uniform float night; uniform float cell;
        float box(vec2 p, vec2 size, float corner) { vec2 q = abs(p) - size + corner; return length(max(q, 0.0)) - corner; }
        void main() {
          vec2 p = vec2(at.x, at.y - 0.44), width = fwidth(at / cell), line = abs(fract(at / cell - 0.5) - 0.5) / width;
          float fade = smoothstep(4.6, 1.2, length(p * vec2(1.0, 0.82)));
          // far away the lines are closer together than the dots on the screen, so they blend out
          float grid = (1.0 - min(min(line.x, line.y), 1.0)) * (1.0 - smoothstep(0.25, 0.7, max(width.x, width.y)));
          float under = smoothstep(0.55, -0.5, box(p, vec2(0.98, 2.4), 0.5)) * 0.5;
          float tires = 0.0;
          for (int i = 0; i < 4; i++) {
            vec2 tire = vec2(i < 2 ? -0.83 : 0.83, i == 0 || i == 2 ? 1.865 : -0.99);
            tires = max(tires, smoothstep(0.2, -0.05, box(at - tire, vec2(0.15, 0.2), 0.08)));
          }
          float dark = max(under, tires * 0.62), lines = grid * fade * mix(0.2, 0.16, night);
          vec3 ink = mix(vec3(0.08), vec3(0.72, 0.78, 0.84), night);
          float shade = dark * (1.0 - night * 0.55);
          // the shadow is over the lines
          float alpha = shade + lines * (1.0 - shade);
          gl_FragColor = vec4(mix(vec3(0.05), ink, lines * (1.0 - shade) / max(alpha, 0.001)), alpha * seen);
        }`,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
    }),
  );
  floor.position.y = GROUND;
  scene.add(floor);
  return {
    scene,
    set(seen, night) {
      uniforms.seen.value = seen;
      uniforms.night.value = night;
    },
  };
}

// The floor shows when you look at the whole truck from above it, and goes away when the truck comes apart or you look from below.
export const floorSeen = ({ mode, up, open }) =>
  mode.startsWith('outside') ? Math.min(1, Math.max(0, up / 0.08)) * Math.min(1, Math.max(0, 1 - open * 8)) : 0;
