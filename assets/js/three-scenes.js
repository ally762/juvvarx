/* =========================================================
   JUVVA Rx — Three.js scenes
   1) Hero: floating gold "light dust" particles over the video
   2) Science: rotating particle DNA helix
   ========================================================= */
(function () {
  'use strict';
  if (typeof THREE === 'undefined') return;

  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isSmall = window.innerWidth < 768;

  /* Shared soft-point shaders */
  const pointVert = `
    attribute float aSize;
    attribute float aSeed;
    uniform float uTime;
    uniform float uPixelRatio;
    uniform float uRise;
    uniform vec2  uMouse;
    varying float vAlpha;
    varying float vSeed;
    void main() {
      vec3 p = position;
      // slow upward drift with wrap-around
      p.y = mod(p.y + uTime * uRise * (0.35 + aSeed * 0.65) + 10.0, 20.0) - 10.0;
      p.x += sin(uTime * 0.35 + aSeed * 12.0) * 0.35;
      p.z += cos(uTime * 0.28 + aSeed * 9.0) * 0.25;
      // gentle push away from mouse
      vec2 d = p.xy - uMouse * vec2(9.0, 5.5);
      float dist = length(d);
      p.xy += normalize(d + 0.0001) * smoothstep(3.0, 0.0, dist) * 0.9;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = aSize * uPixelRatio * (12.0 / -mv.z);
      float twinkle = 0.55 + 0.45 * sin(uTime * (0.8 + aSeed * 2.0) + aSeed * 40.0);
      // fade near top/bottom of the volume
      float edge = smoothstep(10.0, 6.5, abs(p.y));
      vAlpha = twinkle * edge;
      vSeed = aSeed;
    }`;

  const pointFrag = `
    uniform vec3 uColorA;
    uniform vec3 uColorB;
    uniform float uOpacity;
    varying float vAlpha;
    varying float vSeed;
    void main() {
      vec2 c = gl_PointCoord - 0.5;
      float d = length(c);
      float core = smoothstep(0.5, 0.0, d);
      float glow = pow(core, 2.2);
      vec3 col = mix(uColorA, uColorB, vSeed);
      gl_FragColor = vec4(col, glow * vAlpha * uOpacity);
    }`;

  function visibleLoop(el, renderFn) {
    let running = false, raf = 0, last = performance.now();
    const tick = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      renderFn(dt);
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !running) { running = true; last = performance.now(); raf = requestAnimationFrame(tick); }
      else if (!e.isIntersecting && running) { running = false; cancelAnimationFrame(raf); }
    }, { rootMargin: '100px' });
    io.observe(el);
  }

  /* ---------------------------------------------------------
     HERO PARTICLES
     --------------------------------------------------------- */
  function initHero(canvas) {
    if (!canvas) return;
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(DPR);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 100);
    camera.position.set(0, 0, 12);

    const COUNT = isSmall ? 650 : 1500;
    const pos = new Float32Array(COUNT * 3);
    const size = new Float32Array(COUNT);
    const seed = new Float32Array(COUNT);
    for (let i = 0; i < COUNT; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 30;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 20;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 14 - 2;
      const big = Math.random() < 0.06;
      size[i] = big ? 18 + Math.random() * 26 : 2.5 + Math.random() * 6;
      seed[i] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));

    const uniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: DPR },
      uRise: { value: 0.22 },
      uMouse: { value: new THREE.Vector2(10, 10) },
      uColorA: { value: new THREE.Color('#e9dcb3') },
      uColorB: { value: new THREE.Color('#af9c6b') },
      uOpacity: { value: 0 }
    };
    const mat = new THREE.ShaderMaterial({
      vertexShader: pointVert, fragmentShader: pointFrag, uniforms,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    });
    const points = new THREE.Points(geo, mat);
    scene.add(points);

    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    window.addEventListener('pointermove', (e) => {
      mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.ty = -((e.clientY / window.innerHeight) * 2 - 1);
    }, { passive: true });

    function resize() {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    resize();
    window.addEventListener('resize', resize);

    let t = 0;
    visibleLoop(canvas, (dt) => {
      t += reduceMotion ? dt * 0.15 : dt;
      uniforms.uTime.value = t;
      mouse.x += (mouse.tx - mouse.x) * 0.05;
      mouse.y += (mouse.ty - mouse.y) * 0.05;
      uniforms.uMouse.value.set(mouse.x, mouse.y);
      uniforms.uOpacity.value += (1 - uniforms.uOpacity.value) * 0.02;
      camera.position.x = mouse.x * 0.8;
      camera.position.y = mouse.y * 0.5;
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
    });
  }

  /* ---------------------------------------------------------
     DNA HELIX
     --------------------------------------------------------- */
  function initHelix(canvas) {
    if (!canvas) return;
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setPixelRatio(DPR);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    camera.position.set(0, 0, 17);

    const group = new THREE.Group();
    group.rotation.z = -0.42;
    scene.add(group);

    const TURNS = 4.2, HEIGHT = 22, R = 2.3, STEPS = isSmall ? 160 : 260;
    const strandPos = [], strandCol = [], strandSize = [];
    const rungPos = [];
    const gold = new THREE.Color('#d8c89b');
    const goldDeep = new THREE.Color('#af9c6b');
    const pale = new THREE.Color('#9fb3e0');

    for (let i = 0; i < STEPS; i++) {
      const k = i / (STEPS - 1);
      const a = k * Math.PI * 2 * TURNS;
      const y = (k - 0.5) * HEIGHT;
      const p1 = [Math.cos(a) * R, y, Math.sin(a) * R];
      const p2 = [Math.cos(a + Math.PI) * R, y, Math.sin(a + Math.PI) * R];
      strandPos.push(...p1, ...p2);
      strandCol.push(gold.r, gold.g, gold.b, goldDeep.r, goldDeep.g, goldDeep.b);
      strandSize.push(8.5, 8.5);

      if (i % 4 === 0) {
        rungPos.push(...p1, ...p2);
        // particles along the rung
        for (let j = 1; j < 6; j++) {
          const f = j / 6;
          strandPos.push(p1[0] + (p2[0] - p1[0]) * f, y, p1[2] + (p2[2] - p1[2]) * f);
          strandCol.push(pale.r, pale.g, pale.b);
          strandSize.push(3.2);
        }
      }
    }
    // ambient dust around the helix
    const DUST = isSmall ? 220 : 480;
    for (let i = 0; i < DUST; i++) {
      const r = 3 + Math.random() * 6;
      const a = Math.random() * Math.PI * 2;
      strandPos.push(Math.cos(a) * r, (Math.random() - 0.5) * HEIGHT * 1.1, Math.sin(a) * r);
      const c = Math.random() < 0.5 ? gold : pale;
      strandCol.push(c.r, c.g, c.b);
      strandSize.push(1 + Math.random() * 2.2);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(strandPos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(strandCol, 3));
    geo.setAttribute('aSize', new THREE.Float32BufferAttribute(strandSize, 1));

    const uniforms = { uTime: { value: 0 }, uPixelRatio: { value: DPR } };
    const mat = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: `
        attribute float aSize;
        attribute vec3 color;
        uniform float uTime;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vDepth;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          float pulse = 1.0 + 0.25 * sin(uTime * 2.0 + position.y * 0.8);
          gl_PointSize = aSize * pulse * uPixelRatio * (16.0 / -mv.z);
          vColor = color;
          vDepth = smoothstep(26.0, 12.0, -mv.z);
        }`,
      fragmentShader: `
        varying vec3 vColor;
        varying float vDepth;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.05, d);
          gl_FragColor = vec4(vColor, a * (0.25 + vDepth * 0.85));
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    });
    group.add(new THREE.Points(geo, mat));

    const rungGeo = new THREE.BufferGeometry();
    rungGeo.setAttribute('position', new THREE.Float32BufferAttribute(rungPos, 3));
    const rungs = new THREE.LineSegments(rungGeo, new THREE.LineBasicMaterial({ color: 0xd8c89b, transparent: true, opacity: 0.26, blending: THREE.AdditiveBlending, depthWrite: false }));
    group.add(rungs);

    // soft strand curves
    const curveMat = new THREE.LineBasicMaterial({ color: 0xaf9c6b, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
    [0, Math.PI].forEach((off) => {
      const pts = [];
      for (let i = 0; i <= 400; i++) {
        const k = i / 400, a = k * Math.PI * 2 * TURNS + off;
        pts.push(new THREE.Vector3(Math.cos(a) * R, (k - 0.5) * HEIGHT, Math.sin(a) * R));
      }
      group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), curveMat));
    });

    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    canvas.parentElement.addEventListener('pointermove', (e) => {
      const r = canvas.parentElement.getBoundingClientRect();
      mouse.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
      mouse.ty = ((e.clientY - r.top) / r.height) * 2 - 1;
    }, { passive: true });

    let scrollBoost = 0;
    window.addEventListener('juvva:scroll', (e) => { scrollBoost = Math.min(Math.abs(e.detail || 0) * 0.002, 0.08); });

    function resize() {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.position.z = w / h < 1 ? 22 : 17;
      camera.updateProjectionMatrix();
    }
    resize();
    window.addEventListener('resize', resize);

    let t = 0;
    visibleLoop(canvas, (dt) => {
      t += reduceMotion ? dt * 0.1 : dt;
      uniforms.uTime.value = t;
      mouse.x += (mouse.tx - mouse.x) * 0.04;
      mouse.y += (mouse.ty - mouse.y) * 0.04;
      group.rotation.y += (0.25 * dt) + scrollBoost;
      scrollBoost *= 0.92;
      group.rotation.x = mouse.y * 0.25;
      group.rotation.z = -0.42 + mouse.x * 0.15;
      group.position.y = Math.sin(t * 0.5) * 0.3;
      renderer.render(scene, camera);
    });
  }

  window.JUVVA3D = { initHero, initHelix };
})();
