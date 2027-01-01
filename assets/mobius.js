/* AXIOM — a Möbius strip drawn along a lemniscate (∞) as the fixed background of
 * index.html. The band makes one half twist along the figure-eight, so it is a
 * true Möbius surface; the two strands cross at the centre of the ∞. At that
 * crossing a single, very large diamond star flares up at random intervals
 * of up to thirty seconds, aligned with the two strands; individual
 * particles elsewhere still twinkle occasionally.
 *
 * The whole ∞ turns counter-clockwise once every three minutes.
 * Particle colour follows the site theme: white on dark, ink on light.
 * Uses the local assets/three.min.js (UMD build, r147) so the page also works
 * when opened directly from disk (file://) — no CDN at runtime.
 */
(function () {
  if (!window.THREE) { return; }
  const canvas = document.getElementById('mobius');
  if (!canvas) { return; }

  const COUNT = 14000;
  const A = 2.3;              // lemniscate scale (x spans ±A)
  const W = 0.62;             // half width of the band
  const H = 0.34;             // height difference of the two strands at the crossing
  const PERIOD = 180;         // seconds per revolution
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);
  const CAM_BASE = { x: 0, y: 1.1, z: 5.3 };             // camera position without mouse offset
  camera.position.set(CAM_BASE.x, CAM_BASE.y, CAM_BASE.z);
  camera.lookAt(0, -0.35, 0);
  // Mouse parallax: the camera drifts a little toward the pointer (like a head turning),
  // eased so that it never snaps. Ignored for reduced motion and on touch devices.
  const mouse = { x: 0, y: 0 };                           // pointer target, normalised -1..1
  const cam = { x: 0, y: 0 };                             // smoothed offset actually applied
  if (!reduceMotion && window.matchMedia('(pointer: fine)').matches) {
    window.addEventListener('pointermove', (e) => {
      mouse.x = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      mouse.y = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
    }, { passive: true });
    document.documentElement.addEventListener('mouseleave', () => { mouse.x = 0; mouse.y = 0; });
  }
  function placeCamera() {
    camera.position.set(
      CAM_BASE.x + cam.x * 0.75,
      CAM_BASE.y - cam.y * 0.5,
      CAM_BASE.z);
    // the gaze point drifts the same way, so the ∞ slides a little against the pointer
    camera.lookAt(cam.x * 0.45, -0.35 + cam.y * 0.3, 0);
  }

  // Curve: lemniscate of Bernoulli, x = A cos t / (1 + sin² t), y = A sin t cos t / (1 + sin² t).
  // It passes through the origin at t = π/2 and t = 3π/2 with tangents (-1,-1) and (1,-1):
  // that is the crossing in the middle of the ∞. The band's width vector turns by t/2
  // around the tangent (a half twist over the loop → Möbius surface), and the two strands
  // are separated in z by H·sin³t so they pass over each other at the crossing.
  const lemn = (t) => {
    const d = 1 + Math.sin(t) * Math.sin(t);
    return [A * Math.cos(t) / d, A * Math.sin(t) * Math.cos(t) / d, 0];
  };
  const positions = new Float32Array(COUNT * 3);
  const sizes = new Float32Array(COUNT);
  const seeds = new Float32Array(COUNT * 3);   // long-period rate, phase, brightness
  const normals = new Float32Array(COUNT * 3);
  const EPS = 1e-3;
  // Sample t by arc length (speed-weighted CDF over 128 bins) so the particle density is
  // uniform along the curve instead of uniform in the parameter.
  const BINS = 128, cdf = new Float64Array(BINS + 1);
  let total = 0;
  for (let b = 0; b < BINS; b++) {
    const tb = (b + 0.5) / BINS * Math.PI * 2;
    const [xa, ya] = lemn(tb + EPS), [xb, yb] = lemn(tb - EPS);
    total += Math.hypot(xa - xb, ya - yb);
    cdf[b + 1] = total;
  }
  for (let b = 0; b <= BINS; b++) { cdf[b] /= total; }
  const pickT = () => {
    const u = Math.random();
    let lo = 0, hi = BINS;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cdf[mid] <= u) { lo = mid; } else { hi = mid; } }
    return (lo + Math.random()) / BINS * Math.PI * 2;
  };
  for (let i = 0; i < COUNT; i++) {
    const t = pickT();
    const v = (Math.random() * 2 - 1) * W;
    const [cx, cy] = lemn(t);
    // tangent, in-plane normal, binormal
    const [x1, y1] = lemn(t + EPS), [x0, y0] = lemn(t - EPS);
    let tx = x1 - x0, ty = y1 - y0, tz = 0;
    const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
    let nx = -ty, ny = tx, nz = 0;                       // in-plane normal (up × T)
    const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;   // T × N
    // Twist angle around the tangent: 0 → π on the first lobe, π → 3π on the second
    // (total 3π = odd multiple of π, so the band is a Möbius surface), chosen so the
    // band lies in the plane of the ∞ at both lobe tips and is steep near the crossing.
    const half = t < Math.PI ? t : 2 * t - Math.PI;
    const cw = Math.cos(half), sw = Math.sin(half);
    // squashed twist: the band stays closer to the plane of the ∞ so both lobes read wide
    const sq = 0.6;
    const wx = cw * nx + sq * sw * bx, wy = cw * ny + sq * sw * by, wz = cw * nz + sq * sw * bz;
    const zoff = H * Math.sin(t) * Math.sin(t) * Math.sin(t);
    const thick = (Math.random() - 0.5) * 0.04;
    const off = v + thick;
    positions[i * 3] = cx + off * wx;
    positions[i * 3 + 1] = cy + off * wy;
    positions[i * 3 + 2] = zoff + off * wz;
    normals[i * 3] = wx; normals[i * 3 + 1] = wy; normals[i * 3 + 2] = wz;
    // wide spread of grain sizes: mostly fine dust, a quarter of medium grains, a few big ones
    const su = Math.random();
    sizes[i] = su < 0.68 ? 0.7 + Math.random() * 1.0 : (su < 0.94 ? 1.9 + Math.random() * 2.2 : 4.2 + Math.random() * 3.6);
    seeds[i * 3] = 1 / (90 + Math.random() * 150);         // far from the crossing: one flash every 90–240 s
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
      varying float vCross;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        // a flash at one point of every cycle, ramping up and down symmetrically;
        // each particle flashes once every 90–240 s
        float q = fract(uTime * aSeed.x + aSeed.y);
        float tri = 1.0 - abs(q * 2.0 - 1.0);
        float glint = smoothstep(0.9985, 1.0, tri);
        vGlint = glint;
        vCross = 0.0;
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
      varying float vCross;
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
        float a = core * vAlpha * uAlpha + star * (1.2 + 1.6 * vCross) * vGlint;
        vec3 col = mix(uColor, uGlint, clamp(vGlint * (0.85 + vCross), 0.0, 1.0));
        gl_FragColor = vec4(col, a);
      }`,
  });

  const strip = new THREE.Points(geo, material);
  strip.frustumCulled = false;

  // One large diamond star at the crossing of the ∞. It is a camera-facing quad so the
  // rays stay long whatever the orientation of the ∞; a uniform rotates the four main
  // rays onto the two strand directions.
  const flareMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uEnv: { value: 0 },                                  // 0..1 envelope of the current flare
      uAngle: { value: 0 },                                // screen angle of the strands (radians)
      uRays: { value: new THREE.Vector3(0.6, 2.1, 4.2) }, // secondary ray angles (random per flare)
      uCore: { value: new THREE.Color(0xffffff) },
      uGlow: { value: new THREE.Color(0xb9a6ff) },        // faint violet halo
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uEnv;
      uniform float uAngle;
      uniform vec3 uRays;
      uniform vec3 uCore;
      uniform vec3 uGlow;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        // rotate so the main rays lie on the two strand directions of the crossing
        float c = cos(-uAngle), s = sin(-uAngle);
        p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
        float d = length(p);
        if (d > 1.0) discard;
        float phi = atan(p.y, p.x);
        // hot core, inner glow and a wide soft violet halo
        float core = smoothstep(0.07, 0.0, d) * 1.6 + exp(-d * d * 40.0) * 0.6;
        float glow = exp(-d * d * 5.0) * 0.5 * (1.0 - smoothstep(0.75, 1.0, d));
        // four long rays along the two strands (cos 4φ peaks at 0, π/2, π, 3π/2), tapering to the tip
        float taper = (0.1 + 1.9 * pow(1.0 - d, 0.6)) * (1.0 - smoothstep(0.6, 0.92, d));
        float main = pow(max(0.0, cos(4.0 * phi)), 36.0) * taper;
        // four shorter diagonal rays
        float diag = pow(max(0.0, cos(4.0 * (phi - 0.7853981634))), 60.0) * (1.0 - smoothstep(0.3, 0.5, d)) * 0.7;
        // three random medium rays (new directions for every flare)
        float r1 = pow(max(0.0, cos(phi - uRays.x)), 80.0) * (1.0 - smoothstep(0.45, 0.7, d)) * 0.7;
        float r2 = pow(max(0.0, cos(phi - uRays.y)), 80.0) * (1.0 - smoothstep(0.5, 0.75, d)) * 0.6;
        float r3 = pow(max(0.0, cos(phi - uRays.z)), 80.0) * (1.0 - smoothstep(0.4, 0.65, d)) * 0.55;
        // subtle flicker of the rays while the star is up
        float fl = 0.93 + 0.07 * sin(uEnv * 30.0 + d * 20.0);
        float a = core + glow + (main + diag + r1 + r2 + r3) * fl;
        vec3 col = mix(uGlow, uCore, clamp(core * 0.8 + main * 0.5, 0.0, 1.0));
        gl_FragColor = vec4(col, a * uEnv);
      }`,
  });
  const flare = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), flareMat);
  flare.position.set(0, 0, 0);
  flare.renderOrder = 10;
  flare.frustumCulled = false;
  scene.add(flare);

  // Flare schedule: the next flare comes after a random interval of 15–30 s, a short
  // attack, a pulsing hold and a slow decay. Ray directions change with every flare.
  const FLARE = { start: -100, next: 2.0, dur: 2.9 };
  const rayAngles = new Float32Array(3);
  const tmpV = new THREE.Vector3();
  function scheduleFlare(now) {
    FLARE.start = now;
    FLARE.next = now + 15 + Math.random() * 15;              // random 15–30 s (≤ 30 s), never a fixed interval
    for (let k = 0; k < 3; k++) { rayAngles[k] = Math.random() * Math.PI * 2; }
    flareMat.uniforms.uRays.value.set(rayAngles[0], rayAngles[1], rayAngles[2]);
  }
  function flareEnvelope(t) {
    if (t < 0) { return 0; }
    if (t < 0.35) { const x = t / 0.35; return x * x * (3 - 2 * x); }          // attack 0.35 s
    if (t < 1.15) { return 1 - 0.12 * Math.sin((t - 0.35) * 46); }             // hold with a flicker
    if (t < FLARE.dur) { return Math.exp(-(t - 1.15) * 2.6); }                // decay ~1.75 s
    return 0;
  }
  function updateFlare(now) {
    if (now >= FLARE.next) { scheduleFlare(now); }
    const env = flareEnvelope(now - FLARE.start);
    flareMat.uniforms.uEnv.value = env;
    flare.visible = env > 0.002;
    // billboard + size follows the envelope
    flare.quaternion.copy(camera.quaternion);
    const sc = 0.9 + 0.1 * env;
    flare.scale.set(sc, sc, sc);
    // screen angle of the first strand direction (-1,-1,0) after the group rotations
    tmpV.set(-1, -1, 0).transformDirection(outer.matrixWorld);
    flareMat.uniforms.uAngle.value = Math.atan2(tmpV.y, tmpV.x);
  }

  const inner = new THREE.Group();
  inner.add(strip);
  inner.rotation.set(-0.42, 0, 0.0);          // tilt the ∞ back a little so the twist reads in 3D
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
      flareMat.uniforms.uCore.value.set(0xffffff);
      flareMat.uniforms.uGlow.value.set(0xb9a6ff);
      flareMat.blending = THREE.AdditiveBlending; flareMat.needsUpdate = true;
    } else {
      material.uniforms.uColor.value.set(0x1d2b3d);
      material.uniforms.uGlint.value.set(0x0b7a93);
      material.uniforms.uAlpha.value = 0.34;
      flareMat.uniforms.uCore.value.set(0x0b7a93);
      flareMat.uniforms.uGlow.value.set(0x2f63c9);
      flareMat.blending = THREE.NormalBlending; flareMat.needsUpdate = true;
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
    CAM_BASE.z = dist;
    placeCamera();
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
    // ease the camera toward the pointer; ~0.4 s to catch up
    const k = 1 - Math.exp(-dt * 4.5);
    cam.x += (mouse.x - cam.x) * k;
    cam.y += (mouse.y - cam.y) * k;
    placeCamera();
    outer.updateMatrixWorld();
    updateFlare(elapsed);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  if (reduceMotion) {
    material.uniforms.uTime.value = 0;
    outer.rotation.y = 0.0;
    outer.updateMatrixWorld();
    scheduleFlare(0);                      // show the star in its full-light phase
    updateFlare(0.8);
    renderer.render(scene, camera);        // a single still frame
  } else {
    requestAnimationFrame(frame);
  }
})();
// 注：部分内容可能由AI生成
