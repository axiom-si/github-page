/* AXIOM — a Möbius strip of particles as the fixed background of index.html.
 *
 * The strip turns counter-clockwise once every three minutes; individual
 * particles occasionally flare with a four-point diamond glint.
 * Particle colour follows the site theme: white on dark, ink on light.
 * Uses the local assets/three.min.js (UMD build, r147) so the page also works
 * when opened directly from disk (file://) — no CDN at runtime.
 */
(function () {
  if (!window.THREE) { return; }
  const canvas = document.getElementById('mobius');
  if (!canvas) { return; }

  const COUNT = 14000;
  const R = 2.2;              // strip radius
  const W = 0.72;             // half width of the band
  const PERIOD = 180;         // seconds per revolution
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);
  camera.position.set(0, 1.1, 5.3);
  camera.lookAt(0, -0.35, 0);

  // Geometry: Möbius strip  x = (R + v cos(u/2)) cos u, y = (R + v cos(u/2)) sin u, z = v sin(u/2)
  const positions = new Float32Array(COUNT * 3);
  const sizes = new Float32Array(COUNT);
  const seeds = new Float32Array(COUNT * 3);   // rate, phase, brightness
  const normals = new Float32Array(COUNT * 3);
  for (let i = 0; i < COUNT; i++) {
    const u = Math.random() * Math.PI * 2;
    const v = (Math.random() * 2 - 1) * W;
    const r = R + v * Math.cos(u / 2);
    let x = r * Math.cos(u);
    let y = r * Math.sin(u);
    let z = v * Math.sin(u / 2);
    // approximate surface normal for a little thickness jitter
    const nx = Math.cos(u / 2) * Math.cos(u), ny = Math.cos(u / 2) * Math.sin(u), nz = Math.sin(u / 2);
    const thick = (Math.random() - 0.5) * 0.045;
    x += nx * thick; y += ny * thick; z += nz * thick;
    positions[i * 3] = x; positions[i * 3 + 1] = y; positions[i * 3 + 2] = z;
    normals[i * 3] = nx; normals[i * 3 + 1] = ny; normals[i * 3 + 2] = nz;
    sizes[i] = 1.4 + Math.random() * 1.6;
    seeds[i * 3] = 1 / (90 + Math.random() * 150);         // flash period 90–240 s per particle
    seeds[i * 3 + 1] = Math.random();                      // phase offset
    seeds[i * 3 + 2] = Math.random();                      // brightness
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aNormal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uPx: { value: renderer.getPixelRatio() },
      uColor: { value: new THREE.Color(0xffffff) },   // particle body, set per theme
      uGlint: { value: new THREE.Color(0xd6ecff) },   // diamond glint, set per theme
      uAlpha: { value: 0.5 },
    },
    vertexShader: `
      attribute vec3 aNormal;
      attribute float aSize;
      attribute vec3 aSeed;
      uniform float uTime;
      uniform float uPx;
      varying float vGlint;
      varying float vAlpha;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        // a flash at one point of every cycle, ramping up and down symmetrically
        float q = fract(uTime * aSeed.x + aSeed.y);
        float tri = 1.0 - abs(q * 2.0 - 1.0);
        float glint = smoothstep(0.9985, 1.0, tri);
        vGlint = glint;
        // fade particles on the far side of the strip a little
        vec3 nView = normalize(normalMatrix * aNormal);
        vAlpha = (0.5 + 0.5 * aSeed.z) * (0.55 + 0.45 * abs(nView.z));
        gl_PointSize = aSize * (1.0 + 4.0 * glint) * uPx * (8.4 / -mv.z);
      }`,
    fragmentShader: `
      uniform vec3 uColor;
      uniform vec3 uGlint;
      uniform float uAlpha;
      varying float vGlint;
      varying float vAlpha;
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float d = length(p);
        if (d > 1.0) discard;
        float core = smoothstep(0.55, 0.05, d);
        // four-point diamond star: thin cross plus faint diagonals
        float sx = max(0.0, 1.0 - abs(p.y) * 16.0) * max(0.0, 1.0 - abs(p.x));
        float sy = max(0.0, 1.0 - abs(p.x) * 16.0) * max(0.0, 1.0 - abs(p.y));
        float d1 = max(0.0, 1.0 - abs(p.x - p.y) * 22.0) * max(0.0, 1.0 - abs(p.x + p.y));
        float d2 = max(0.0, 1.0 - abs(p.x + p.y) * 22.0) * max(0.0, 1.0 - abs(p.x - p.y));
        float star = (sx + sy + 0.35 * (d1 + d2)) * vGlint;
        float a = core * vAlpha * uAlpha + star * 1.2;
        vec3 col = mix(uColor, uGlint, vGlint * 0.85);
        gl_FragColor = vec4(col, a);
      }`,
  });

  const strip = new THREE.Points(geo, material);
  strip.frustumCulled = false;

  const inner = new THREE.Group();
  inner.add(strip);
  inner.rotation.set(-1.05, 0, 0.35);          // tilt so the twist is visible
  const outer = new THREE.Group();
  outer.add(inner);
  scene.add(outer);

  // Theme: white particles on the dark navy page, ink particles on the paper page.
  function applyTheme() {
    const dark = root.getAttribute('data-theme') !== 'light';   // dark is the site default
    if (dark) {
      material.uniforms.uColor.value.set(0xffffff);
      material.uniforms.uGlint.value.set(0xcfe9ff);
      material.uniforms.uAlpha.value = 0.55;
    } else {
      material.uniforms.uColor.value.set(0x1d2b3d);
      material.uniforms.uGlint.value.set(0x0b7a93);
      material.uniforms.uAlpha.value = 0.34;
    }
  }
  applyTheme();
  new MutationObserver(applyTheme).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  function resize() {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(dpr);
    material.uniforms.uPx.value = dpr;
    renderer.setSize(w, h, false);
    const aspect = w / h;
    camera.aspect = aspect;
    // keep the strip inside the frame on narrow / tall viewports
    const dist = aspect < 1 ? 5.3 / Math.max(aspect, 0.5) * 0.9 : 5.3;
    camera.position.set(0, 1.1, dist);
    camera.lookAt(0, -0.35, 0);
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  const clock = new THREE.Clock();
  let elapsed = 0;
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.1);
    elapsed += dt;
    // counter-clockwise seen from above: one revolution every three minutes
    outer.rotation.y = (elapsed / PERIOD) * Math.PI * 2;
    material.uniforms.uTime.value = elapsed;
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  if (reduceMotion) {
    material.uniforms.uTime.value = 0;
    outer.rotation.y = 0.6;
    renderer.render(scene, camera);        // a single still frame
  } else {
    requestAnimationFrame(frame);
  }
})();
// 注：部分内容可能由AI生成
