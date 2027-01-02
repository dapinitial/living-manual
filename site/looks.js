// looks.js: the same model drawn three ways. 'real' is the lit render; 'line' is ink on paper; 'simple' is flat tones with ink edges.
// The two drawn looks work from what is on screen: each group is rendered once to colour, normal, id and depth, then its edges are inked.
export const LOOKS = ['line', 'simple', 'real'];

export function drawn(THREE, renderer) {
  const target = new THREE.WebGLRenderTarget(4, 4, {
    count: 2,
    type: THREE.HalfFloatType,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
  });
  const vertexShader =
    'out vec3 n; out float d; out vec2 u; void main() { u = uv; n = normalMatrix * normal; vec4 p = modelViewMatrix * vec4(position, 1.0); d = -p.z; gl_Position = projectionMatrix * p; }';
  const fragmentShader = `precision highp float; layout(location = 0) out vec4 a; layout(location = 1) out vec4 b; in vec3 n; in float d; in vec2 u;
    uniform vec3 color; uniform float alpha, id, mapped, hot, mid, blur, hole; uniform sampler2D skin;
    void main() { if (hole > 0.5) { a = vec4(0.0); b = vec4(0.0); return; } if (alpha < 0.02) discard; vec3 m = normalize(n); if (!gl_FrontFacing) m = -m;
      vec4 print = mapped > 0.5 ? texture(skin, u, blur) : vec4(color, 1.0); if (print.a < 0.5) discard;
      vec3 c = print.rgb; a = vec4(pow(c, vec3(1.0 / 2.2)), alpha); b = vec4(m.xy, id + hot * 0.4, d - mid); }`;
  // depth is kept from the middle of the model, not from the camera: half floats are fine there and coarse far away, which drew bands on curves
  const mid = { value: 0 };
  let count = 0;
  // the id channel also carries how lit a part is, as its fraction
  const plate = (o) => {
    const s = o.material,
      map = s.map ?? null;
    return new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader,
      fragmentShader,
      side: THREE.DoubleSide,
      blending: THREE.NoBlending,
      uniforms: {
        mid,
        hole: { value: o.userData.hole ? 1 : 0 }, // ground, which hides what is behind it and draws nothing
        color: { value: s.color },
        alpha: { value: 1 },
        hot: { value: 0 },
        id: { value: map ? 0 : 1 + (count++ % 240) },
        mapped: { value: map ? 1 : 0 },
        skin: { value: map },
        blur: { value: map?.userData.sharp ? 0 : 2.6 },
      },
    });
  };
  const ink = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: {
      ta: { value: target.textures[0] },
      tb: { value: target.textures[1] },
      px: { value: new THREE.Vector2() },
      taps: { value: 1 },
      simple: { value: 0 },
      fill: { value: 1 },
      line: { value: 1 },
      soft: { value: 0 },
      fine: { value: 1 },
    },
    vertexShader: 'out vec2 u; void main() { u = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `precision highp float; in vec2 u; out vec4 o; uniform sampler2D ta, tb; uniform vec2 px; uniform float taps, simple, fill, line, soft, fine;
      float luma(vec3 c) { return dot(c, vec3(0.3, 0.6, 0.1)); }
      vec4 one(vec2 p) {
        vec4 A = texture(ta, p), B = texture(tb, p); float e = 0.0, far = A.a; vec2 k[4] = vec2[4](vec2(1, 0), vec2(-1, 0), vec2(0, 1), vec2(0, -1)); float bend[4]; vec4 As[4];
        for (int i = 0; i < 4; i++) {
          vec4 C = texture(ta, p + k[i] * px), D = texture(tb, p + k[i] * px); As[i] = C; far = max(far, C.a); bend[i] = D.w - B.w;
          e = max(e, step(0.02, abs(C.a - A.a)) * step(min(C.a, A.a), 0.02));
          if (C.a > 0.02 && A.a > 0.02) { e = max(e, step(0.5, abs(D.z - B.z))); e = max(e, smoothstep(mix(0.28, 0.5, soft), mix(0.6, 1.1, soft), length(D.xy - B.xy))); }
        }
        if (A.a > 0.02) { float z = max(abs(bend[0] + bend[1]), abs(bend[2] + bend[3])); e = max(e, smoothstep(0.03 * fine, 0.07 * fine, z) * step(z, 20.0));
          float g = length(vec2(luma(As[0].rgb) - luma(As[1].rgb), luma(As[2].rgb) - luma(As[3].rgb))); e = max(e, soft * 0.8 * smoothstep(0.13, 0.32, g)); }
        vec3 n = vec3(B.xy, sqrt(max(0.0, 1.0 - dot(B.xy, B.xy)))); float t = dot(n, normalize(vec3(-0.35, 0.8, 0.55)));
        float tone = t > 0.62 ? 1.12 : t > 0.12 ? 0.92 : 0.70, hot = clamp(fract(B.z + 0.001) / 0.4, 0.0, 1.0);
        vec3 flatc = clamp((soft > 0.5 ? floor(A.rgb * 3.0 + 0.5) / 3.0 : A.rgb) * 0.86 + 0.12, 0.0, 1.0) * tone, paper = mix(vec3(0.957, 0.957, 0.937), vec3(0.98, 0.42, 0.20), hot);
        vec3 body = mix(paper, min(flatc, vec3(0.97)), simple); float fa = (A.a > 0.02 ? A.a : 0.0) * fill, la = e * far * line;
        return vec4(body * fa * (1.0 - la) + vec3(0.075, 0.08, 0.085) * la, fa + la * (1.0 - fa));
      }
      void main() { if (taps < 1.5) { o = one(u); return; } o = (one(u + px * vec2(0.25, 0.25)) + one(u + px * vec2(-0.25, 0.25)) + one(u + px * vec2(0.25, -0.25)) + one(u + px * vec2(-0.25, -0.25))) * 0.25; }`,
  });
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), ink),
    page = new THREE.Scene(),
    flat = new THREE.Camera();
  sheet.frustumCulled = false;
  page.add(sheet);
  const plates = new Map(),
    was = new THREE.Vector2();

  return {
    // draw one group over what is already on the canvas
    draw(scene, camera, group, others, { simple, fill, line, soft, fine = 1, away = 0 }) {
      mid.value = away;
      renderer.getDrawingBufferSize(was);
      const more = renderer.getPixelRatio() < 1.5 ? 2 : 1,
        w = was.x * more,
        h = was.y * more;
      if (target.width !== w || target.height !== h) target.setSize(w, h);
      const shown = others.map((o) => o.visible);
      others.forEach((o) => {
        o.visible = false;
      });
      const real = [];
      group.traverse((o) => {
        if (!o.isMesh) return;
        if (!plates.has(o)) plates.set(o, plate(o));
        const p = plates.get(o);
        p.uniforms.alpha.value = soft ? 1 : o.material.opacity / (o.material.userData.solid ?? 1); // a drawing shows glass solid
        p.uniforms.hot.value = soft ? 0 : (o.material.userData.hot ?? 0);
        real.push([o, o.material]);
        o.material = p;
      });
      const env = scene.environment;
      scene.environment = null;
      renderer.setRenderTarget(target);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      scene.environment = env;
      for (const [o, m] of real) o.material = m;
      others.forEach((o, i) => {
        o.visible = shown[i];
      });
      const v = ink.uniforms;
      v.px.value.set(more / w, more / h);
      v.taps.value = more;
      v.simple.value = simple;
      v.fill.value = fill;
      v.line.value = line;
      v.soft.value = soft;
      v.fine.value = fine;
      renderer.render(page, flat);
    },
  };
}
