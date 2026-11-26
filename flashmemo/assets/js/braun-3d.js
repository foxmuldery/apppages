import * as THREE from '../vendor/three.module.min.js';

const HERO_LIGHT_SRC = {
  'zh-CN': '/flashmemo/assets/shots/hero-light.webp',
  'zh-TW': '/flashmemo/assets/shots/hero-light-tw.webp',
  'en': '/flashmemo/assets/shots/hero-light-en.webp',
};
const HERO_DARK_SRC = '/flashmemo/assets/shots/hero-dark.webp';

const prefersReducedMotion =
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function createRoundedRectShape(width, height, radius) {
  const s = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  const r = Math.min(radius, width / 2, height / 2);
  s.moveTo(x + r, y);
  s.lineTo(x + width - r, y);
  s.quadraticCurveTo(x + width, y, x + width, y + r);
  s.lineTo(x + width, y + height - r);
  s.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  s.lineTo(x + r, y + height);
  s.quadraticCurveTo(x, y + height, x, y + height - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function createNormalizedRoundedPlane(width, height, radius, segments = 28) {
  const shape = createRoundedRectShape(width, height, radius);
  const geo = new THREE.ShapeGeometry(shape, segments);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const u = (pos.getX(i) + width / 2) / width;
    const v = (pos.getY(i) + height / 2) / height;
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  return geo;
}

function createStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x16181d);

  const panels = [
    // Overhead warm-white main softbox
    { pos: [0, 6.2, 2.2], rot: [Math.PI / 2.3, 0, 0], size: [8.5, 4.2], color: 0xfffaf2, intensity: 3.1 },
    // Crisp left key rim strip (Apple studio reflection)
    { pos: [-5.8, 1.4, 3.0], rot: [0, Math.PI / 2.6, 0], size: [4.2, 7.6], color: 0xf4f7ff, intensity: 2.6 },
    // Subtle warm right Braun accent strip
    { pos: [5.8, 0.8, 2.4], rot: [0, -Math.PI / 2.5, 0], size: [3.2, 6.8], color: 0xffe4cc, intensity: 2.1 },
    // Soft low bounce card
    { pos: [0, -5.2, 2.8], rot: [-Math.PI / 2.2, 0, 0], size: [7.5, 4.0], color: 0xd9d2c5, intensity: 1.05 },
    // Rear subtle specular bar (illuminates backplate when user drags 180°)
    { pos: [0, 2.2, -6.0], rot: [0, 0, 0], size: [7.2, 5.2], color: 0xf3eee6, intensity: 1.75 },
  ];

  for (const p of panels) {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(p.color).multiplyScalar(p.intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(p.size[0], p.size[1]), mat);
    mesh.position.set(p.pos[0], p.pos[1], p.pos[2]);
    mesh.rotation.set(p.rot[0], p.rot[1], p.rot[2]);
    envScene.add(mesh);
  }

  const envRT = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  envScene.traverse((obj) => {
    if (obj.isMesh) {
      obj.geometry.dispose();
      obj.material.dispose();
    }
  });
  return envRT.texture;
}

function createBackplateTexture(isDark) {
  const w = 1024;
  const h = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Anodized aluminum base gradient
  const grad = ctx.createLinearGradient(0, 0, w, h);
  if (isDark) {
    grad.addColorStop(0, '#2a2e37');
    grad.addColorStop(0.48, '#20242c');
    grad.addColorStop(1, '#171a20');
  } else {
    grad.addColorStop(0, '#e3dfd6');
    grad.addColorStop(0.5, '#d7d2c8');
    grad.addColorStop(1, '#c8c2b7');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Fine matte bead-blasted aluminum micro-grain
  ctx.save();
  ctx.globalAlpha = isDark ? 0.032 : 0.028;
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#000000';
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.restore();

  // Dieter Rams Braun iconic dot-matrix speaker grille (upper center)
  const cols = 13;
  const rows = 9;
  const spacing = 36;
  const startX = w / 2 - ((cols - 1) * spacing) / 2;
  const startY = 390;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      // Softly omit extreme 4 corner dots for a classic Braun rounded grille contour
      const isCorner =
        (r === 0 || r === rows - 1) && (c === 0 || c === cols - 1);
      if (isCorner) continue;
      const cx = startX + c * spacing;
      const cy = startY + r * spacing;
      const dotR = 7.4;

      // Subtle bevel highlight beneath dot
      ctx.beginPath();
      ctx.arc(cx, cy + 1.6, dotR, 0, Math.PI * 2);
      ctx.fillStyle = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.55)';
      ctx.fill();

      // Recessed acoustic perforation
      ctx.beginPath();
      ctx.arc(cx, cy, dotR, 0, Math.PI * 2);
      ctx.fillStyle = isDark ? 'rgba(9,11,15,0.72)' : 'rgba(62,58,51,0.34)';
      ctx.fill();
    }
  }

  // Signature Braun orange micro-dot indicator below speaker grille
  ctx.beginPath();
  ctx.arc(w / 2, startY + rows * spacing + 54, 11, 0, Math.PI * 2);
  ctx.fillStyle = '#d9681c';
  ctx.fill();

  // Minimalist Swiss technical hairline divider
  ctx.fillStyle = isDark ? 'rgba(244,241,234,0.12)' : 'rgba(27,30,35,0.12)';
  ctx.fillRect(w * 0.28, 1510, w * 0.44, 2);

  // Subtle silkscreen typography (lower third)
  ctx.textAlign = 'center';
  ctx.fillStyle = isDark ? 'rgba(244,241,234,0.52)' : 'rgba(27,30,35,0.44)';
  ctx.font = '600 34px -apple-system, BlinkMacSystemFont, "SF Pro Display", Helvetica, Arial, sans-serif';
  ctx.fillText('FLASH MEMO  ·  BRAUN STUDIO', w / 2, 1586);

  ctx.fillStyle = isDark ? 'rgba(244,241,234,0.28)' : 'rgba(27,30,35,0.28)';
  ctx.font = '500 22px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
  ctx.fillText('MODEL 01   ·   LOCAL-FIRST VOICE CARD', w / 2, 1638);
  ctx.fillText('DESIGNED BY FOXLAOY   ·   OFFLINE ASR', w / 2, 1682);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(20, 22, 26, 0.28)');
  g.addColorStop(0.5, 'rgba(20, 22, 26, 0.11)');
  g.addColorStop(1, 'rgba(20, 22, 26, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function initHero3D() {
  const stageVisual = document.getElementById('heroStageVisual');
  const layer = document.getElementById('hero3dLayer');
  const canvas = document.getElementById('hero3dCanvas');
  const heroSection = document.getElementById('heroSection');
  if (!stageVisual || !layer || !canvas || !heroSection) return null;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch (_) {
    return null;
  }

  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy() || 4, 8);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(31, 1, 0.1, 30);
  camera.position.set(0, 0.01, 4.35);

  const envTexture = createStudioEnvironment(renderer);
  scene.environment = envTexture;

  // Lighting rig
  const ambient = new THREE.AmbientLight(0xfff9f0, 0.55);
  scene.add(ambient);

  const keyLight = new THREE.DirectionalLight(0xfffaf2, 1.35);
  keyLight.position.set(-2.6, 3.8, 4.4);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xffb178, 0.82);
  rimLight.position.set(3.4, 1.2, 2.2);
  scene.add(rimLight);

  const backLight = new THREE.DirectionalLight(0xdde6ff, 0.65);
  backLight.position.set(0.6, 1.5, -3.8);
  scene.add(backLight);

  // Device proportions strictly matching 900 / 1837 screenshots
  const SH = 2.0;
  const SW = SH * (900 / 1837);
  const BEZEL = 0.048;
  const BW = SW + BEZEL * 2;
  const BH = SH + BEZEL * 2;
  const SR = 0.125;
  const BR = SR + BEZEL;
  const DEPTH = 0.094;
  const BEVEL = 0.016;
  const CORE_DEPTH = DEPTH - BEVEL * 2;

  const phoneRoot = new THREE.Group();
  scene.add(phoneRoot);

  // 1. CNC Chamfered Aluminum Chassis
  const bodyShape = createRoundedRectShape(BW - BEVEL * 2, BH - BEVEL * 2, BR - BEVEL);
  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: CORE_DEPTH,
    bevelEnabled: true,
    bevelThickness: BEVEL,
    bevelSize: BEVEL,
    bevelSegments: 5,
    curveSegments: 28,
  });
  bodyGeo.translate(0, 0, -CORE_DEPTH / 2);

  const lightBodyColor = new THREE.Color(0xdad5ca);
  const darkBodyColor = new THREE.Color(0x232730);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: lightBodyColor.clone(),
    metalness: 0.84,
    roughness: 0.27,
    envMapIntensity: 1.15,
  });
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  phoneRoot.add(bodyMesh);

  // 2. Precision dark screen gasket rim
  const gasketGeo = createNormalizedRoundedPlane(SW + 0.022, SH + 0.022, SR + 0.011, 28);
  const gasketMat = new THREE.MeshStandardMaterial({
    color: 0x0e1015,
    metalness: 0.2,
    roughness: 0.45,
  });
  const gasketMesh = new THREE.Mesh(gasketGeo, gasketMat);
  gasketMesh.position.z = DEPTH / 2 + 0.0008;
  phoneRoot.add(gasketMesh);

  // 3. True-color sRGB Screenshot Screen (ShaderMaterial, toneMapped: false -> zero grey washout)
  const screenGeo = createNormalizedRoundedPlane(SW, SH, SR, 28);
  const placeholderTex = new THREE.DataTexture(new Uint8Array([243, 239, 230, 255]), 1, 1);
  placeholderTex.colorSpace = THREE.SRGBColorSpace;
  placeholderTex.needsUpdate = true;

  const screenUniforms = {
    uTexLight: { value: placeholderTex },
    uTexDark: { value: placeholderTex },
    uMix: { value: 0.0 },
  };
  const screenMat = new THREE.ShaderMaterial({
    uniforms: screenUniforms,
    toneMapped: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uTexLight;
      uniform sampler2D uTexDark;
      uniform float uMix;
      varying vec2 vUv;
      void main() {
        vec4 cLight = texture2D(uTexLight, vUv);
        vec4 cDark = texture2D(uTexDark, vUv);
        gl_FragColor = mix(cLight, cDark, uMix);
        #include <colorspace_fragment>
      }
    `,
  });
  const screenMesh = new THREE.Mesh(screenGeo, screenMat);
  screenMesh.position.z = DEPTH / 2 + 0.0022;
  phoneRoot.add(screenMesh);

  // 4. Front Clearcoat Studio Glass Layer (whisper-subtle additive specular so blacks stay deep obsidian)
  const glassGeo = createNormalizedRoundedPlane(SW + 0.016, SH + 0.016, SR + 0.008, 28);
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.055,
    blending: THREE.AdditiveBlending,
    roughness: 0.03,
    metalness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    reflectivity: 0.9,
    envMapIntensity: 0.5,
    depthWrite: false,
  });
  const glassMesh = new THREE.Mesh(glassGeo, glassMat);
  glassMesh.position.z = DEPTH / 2 + 0.0062;
  phoneRoot.add(glassMesh);

  // 5. Dieter Rams Braun Matte Anodized Backplate Easter Egg (visible when dragged 180°)
  const backGeo = createNormalizedRoundedPlane(BW - BEVEL * 2.2, BH - BEVEL * 2.2, BR - BEVEL * 1.1, 28);
  const backTexLight = createBackplateTexture(false);
  const backTexDark = createBackplateTexture(true);
  const backMatLight = new THREE.MeshStandardMaterial({
    map: backTexLight,
    metalness: 0.42,
    roughness: 0.46,
    envMapIntensity: 0.9,
  });
  const backMatDark = new THREE.MeshStandardMaterial({
    map: backTexDark,
    metalness: 0.48,
    roughness: 0.44,
    envMapIntensity: 0.95,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const backMeshLight = new THREE.Mesh(backGeo, backMatLight);
  backMeshLight.rotation.y = Math.PI;
  backMeshLight.position.z = -DEPTH / 2 - 0.0012;
  phoneRoot.add(backMeshLight);

  const backMeshDark = new THREE.Mesh(backGeo, backMatDark);
  backMeshDark.rotation.y = Math.PI;
  backMeshDark.position.z = -DEPTH / 2 - 0.0018;
  backMeshDark.visible = false;
  phoneRoot.add(backMeshDark);

  // 6. Tactile Hardware Buttons
  function makeSideButton(h, d, mat) {
    const btnShape = createRoundedRectShape(d, h, d * 0.45);
    const g = new THREE.ExtrudeGeometry(btnShape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 3,
      curveSegments: 12,
    });
    g.rotateY(Math.PI / 2);
    g.center();
    return new THREE.Mesh(g, mat);
  }

  // Right side: Iconic Braun Signal Orange quick-record button + slim companion power key
  const orangeKeyMat = new THREE.MeshStandardMaterial({
    color: 0xd9681c,
    metalness: 0.26,
    roughness: 0.3,
    envMapIntensity: 1.1,
  });
  const actionKey = makeSideButton(0.22, 0.036, orangeKeyMat);
  actionKey.position.set(BW / 2 + 0.008, 0.34, 0);
  phoneRoot.add(actionKey);

  const alumKeyMat = new THREE.MeshStandardMaterial({
    color: lightBodyColor.clone(),
    metalness: 0.88,
    roughness: 0.24,
    envMapIntensity: 1.2,
  });
  const powerKey = makeSideButton(0.14, 0.032, alumKeyMat);
  powerKey.position.set(BW / 2 + 0.006, 0.06, 0);
  phoneRoot.add(powerKey);

  // Left side: Machined aluminum volume keys
  const volUpKey = makeSideButton(0.16, 0.032, alumKeyMat);
  volUpKey.position.set(-BW / 2 - 0.006, 0.36, 0);
  phoneRoot.add(volUpKey);

  const volDownKey = makeSideButton(0.16, 0.032, alumKeyMat);
  volDownKey.position.set(-BW / 2 - 0.006, 0.14, 0);
  phoneRoot.add(volDownKey);

  // Bottom USB-C slot detail
  const portGeo = createRoundedRectShape(0.13, 0.024, 0.011);
  const portMesh = new THREE.Mesh(
    new THREE.ShapeGeometry(portGeo, 10),
    new THREE.MeshBasicMaterial({ color: 0x101216 })
  );
  portMesh.rotation.x = Math.PI / 2;
  portMesh.position.set(0, -BH / 2 - 0.0008, 0);
  phoneRoot.add(portMesh);

  // Soft studio contact shadow underneath phone
  const shadowMat = new THREE.MeshBasicMaterial({
    map: createContactShadowTexture(),
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 0.56), shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(0, -BH / 2 - 0.18, 0);
  scene.add(shadowPlane);

  // Texture loader & cache
  const loader = new THREE.TextureLoader();
  const texCache = new Map();
  let currentLang = document.documentElement.lang || 'zh-CN';
  if (!HERO_LIGHT_SRC[currentLang]) currentLang = 'zh-CN';

  let themeTarget = heroSection.classList.contains('stage-dark') ? 1 : 0;
  let themeCurrent = themeTarget;
  let revealed = false;

  function loadTexture(url, onReady) {
    if (texCache.has(url)) {
      const cached = texCache.get(url);
      if (cached && onReady) onReady(cached);
      return;
    }
    loader.load(
      url,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = maxAniso;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.needsUpdate = true;
        texCache.set(url, tex);
        if (onReady) onReady(tex);
      },
      undefined,
      () => {}
    );
  }

  function reveal3DStage() {
    if (revealed) return;
    revealed = true;
    renderFrame(performance.now());
    stageVisual.classList.add('is-3d-ready');
  }

  function applyLangTexture(lang) {
    const normalized = HERO_LIGHT_SRC[lang] ? lang : 'zh-CN';
    currentLang = normalized;
    const url = HERO_LIGHT_SRC[normalized];
    loadTexture(url, (tex) => {
      if (currentLang === normalized) {
        screenUniforms.uTexLight.value = tex;
        reveal3DStage();
      }
    });
  }

  // Preload active daylight + dark texture
  applyLangTexture(currentLang);
  loadTexture(HERO_DARK_SRC, (tex) => {
    screenUniforms.uTexDark.value = tex;
    if (themeTarget > 0.5) reveal3DStage();
  });

  // Interaction state (spring damped hover + 360° drag + click-to-lightbox)
  let hoverTargetX = 0;
  let hoverTargetY = 0;
  let hoverX = 0;
  let hoverY = 0;

  let isDragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let dragTravel = 0;
  let dragTargetX = 0;
  let dragTargetY = 0;
  let dragX = 0;
  let dragY = 0;
  let activePointerId = null;

  layer.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    isDragging = true;
    activePointerId = e.pointerId;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    dragTravel = 0;
    layer.classList.add('is-dragging');
    try { layer.setPointerCapture(e.pointerId); } catch (_) {}
  });

  layer.addEventListener('pointermove', (e) => {
    const rect = layer.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      hoverTargetY = ((e.clientX - rect.left) / rect.width - 0.5) * 0.24;
      hoverTargetX = ((e.clientY - rect.top) / rect.height - 0.5) * 0.14;
    }
    if (!isDragging || e.pointerId !== activePointerId) return;
    const dx = e.clientX - lastPointerX;
    const dy = e.clientY - lastPointerY;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    dragTravel += Math.hypot(dx, dy);

    dragTargetY += dx * 0.0115;
    dragTargetX = Math.max(-0.72, Math.min(0.72, dragTargetX + dy * 0.008));
  });

  function endDrag(e) {
    if (!isDragging || (e && e.pointerId !== activePointerId)) return;
    isDragging = false;
    layer.classList.remove('is-dragging');
    try {
      if (activePointerId !== null) layer.releasePointerCapture(activePointerId);
    } catch (_) {}
    activePointerId = null;

    const totalDist = e
      ? Math.max(dragTravel, Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY))
      : dragTravel;

    if (totalDist < 6) {
      if (typeof window.FlashMemoOpenHeroLightbox === 'function') {
        window.FlashMemoOpenHeroLightbox();
      }
      return;
    }

    // Wrap dragTargetY to shortest path [-PI, PI] before springing gently home
    const twoPi = Math.PI * 2;
    dragY = ((dragY + Math.PI) % twoPi + twoPi) % twoPi - Math.PI;
    dragTargetY = 0;
    dragTargetX = 0;
  }

  layer.addEventListener('pointerup', endDrag);
  layer.addEventListener('pointercancel', endDrag);
  layer.addEventListener('pointerleave', () => {
    hoverTargetX = 0;
    hoverTargetY = 0;
  });

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    stageVisual.classList.remove('is-3d-ready');
  });

  // Resize handling
  function resize() {
    const w = Math.max(1, layer.clientWidth);
    const h = Math.max(1, layer.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Adapt camera distance gently so the phone never clips on narrow viewports
    const targetFovV = camera.fov * (Math.PI / 180);
    const fitH = (BH * 1.24) / (2 * Math.tan(targetFovV / 2));
    const fitW = (BW * 1.48) / (2 * Math.tan(targetFovV / 2) * camera.aspect);
    camera.position.z = Math.max(4.55, fitH, fitW);
    camera.updateProjectionMatrix();
  }
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(layer);

  // Render loop with viewport & tab visibility pause
  let isVisible = true;
  let rafId = 0;
  let lastTs = performance.now();
  const lightRimColor = new THREE.Color(0xffb57e);
  const darkRimColor = new THREE.Color(0xd9681c);

  function renderFrame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;
    const t = now * 0.001;

    // Theme smooth lerp
    const themeRate = 1 - Math.exp(-dt * 6.5);
    themeCurrent += (themeTarget - themeCurrent) * themeRate;
    screenUniforms.uMix.value = themeCurrent;

    bodyMat.color.copy(lightBodyColor).lerp(darkBodyColor, themeCurrent);
    bodyMat.roughness = 0.27 + themeCurrent * 0.04;
    alumKeyMat.color.copy(bodyMat.color);
    rimLight.color.copy(lightRimColor).lerp(darkRimColor, themeCurrent);
    rimLight.intensity = 0.82 + themeCurrent * 0.45;
    backMatDark.opacity = themeCurrent;
    backMeshDark.visible = themeCurrent > 0.005;
    shadowMat.opacity = 0.68 + themeCurrent * 0.18;

    // Hover & drag spring damping
    const hoverRate = 1 - Math.exp(-dt * 7.5);
    hoverX += (hoverTargetX - hoverX) * hoverRate;
    hoverY += (hoverTargetY - hoverY) * hoverRate;

    const dragRate = 1 - Math.exp(-dt * (isDragging ? 18 : 4.2));
    dragX += (dragTargetX - dragX) * dragRate;
    dragY += (dragTargetY - dragY) * dragRate;

    // Idle Apple Keynote float + subtle display angle showcasing orange side button
    const floatY = Math.sin(t * 1.15) * 0.036;
    const idleRotY = -0.17 + Math.sin(t * 0.62) * 0.075;
    const idleRotX = 0.04 + Math.cos(t * 0.54) * 0.025;

    phoneRoot.position.y = floatY;
    phoneRoot.rotation.y = idleRotY + hoverY + dragY;
    phoneRoot.rotation.x = idleRotX + hoverX + dragX;

    const shadowScale = 1 - floatY * 1.3;
    shadowPlane.scale.set(shadowScale, shadowScale, 1);

    renderer.render(scene, camera);
  }

  function loop(now) {
    if (!isVisible || document.hidden) {
      rafId = 0;
      return;
    }
    renderFrame(now);
    rafId = requestAnimationFrame(loop);
  }

  function startLoop() {
    if (rafId || !isVisible || document.hidden) return;
    lastTs = performance.now();
    rafId = requestAnimationFrame(loop);
  }

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries.some((entry) => entry.isIntersecting);
        if (isVisible) startLoop();
      },
      { threshold: 0.02 }
    );
    io.observe(heroSection);
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && isVisible) startLoop();
  });

  startLoop();

  return {
    setTheme(mode) {
      themeTarget = mode === 'dark' ? 1 : 0;
      if (isVisible && !document.hidden) startLoop();
    },
    setLang(lang) {
      applyLangTexture(lang);
      if (isVisible && !document.hidden) startLoop();
    },
  };
}

function initAcousticBackdrop() {
  const section = document.getElementById('horology');
  const canvas = document.getElementById('acoustic3dCanvas');
  if (!section || !canvas) return;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'low-power',
    });
  } catch (_) {
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 40);
  camera.position.set(0, 1.25, 8.6);
  camera.lookAt(0, 0, 0);

  const COUNT = 44;
  const barGeo = new THREE.BoxGeometry(0.056, 1.0, 0.056);
  const barMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.78,
  });
  const mesh = new THREE.InstancedMesh(barGeo, barMat, COUNT);
  scene.add(mesh);

  const dummy = new THREE.Object3D();
  const baseColor = new THREE.Color(0x3a404c);
  const midColor = new THREE.Color(0x6d7482);
  const accentColor = new THREE.Color(0xd9681c);
  const tmpColor = new THREE.Color();

  let pointerNormX = 0.5;
  let smoothPointerX = 0.5;
  let isVisible = false;
  let rafId = 0;

  window.addEventListener(
    'pointermove',
    (e) => {
      if (window.innerWidth > 0) {
        pointerNormX = e.clientX / window.innerWidth;
      }
    },
    { passive: true }
  );

  function resize() {
    const w = Math.max(1, section.clientWidth);
    const h = Math.max(1, section.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(section);

  function render(now) {
    const t = now * 0.001;
    smoothPointerX += (pointerNormX - smoothPointerX) * 0.04;
    const scrollPhase = (window.scrollY || 0) * 0.0022;
    const focusIdx = smoothPointerX * (COUNT - 1);

    const span = 12.2;
    for (let i = 0; i < COUNT; i++) {
      const frac = i / (COUNT - 1);
      const x = (frac - 0.5) * span;
      const z = -Math.pow((frac - 0.5) * 2, 2) * 1.35;

      const distFocus = Math.abs(i - focusIdx);
      const focusBoost = Math.exp(-(distFocus * distFocus) / 18);

      const waveA = Math.sin(i * 0.34 + t * 1.1 + scrollPhase);
      const waveB = Math.cos(i * 0.19 - t * 0.72);
      const envelope = 0.35 + 0.65 * Math.sin(frac * Math.PI);
      const h = (0.36 + Math.abs(waveA * 0.55 + waveB * 0.45) * 1.55 + focusBoost * 0.85) * envelope;

      dummy.position.set(x, -0.35 + h * 0.22, z);
      dummy.scale.set(1, h, 1);
      dummy.rotation.y = (frac - 0.5) * 0.25;
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      const crest = Math.min(1, Math.max(0, (h - 0.65) * 0.75 + focusBoost * 0.55));
      if (crest > 0.55) {
        tmpColor.copy(midColor).lerp(accentColor, (crest - 0.55) / 0.45);
      } else {
        tmpColor.copy(baseColor).lerp(midColor, crest / 0.55);
      }
      mesh.setColorAt(i, tmpColor);
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    renderer.render(scene, camera);
  }

  function loop(now) {
    if (!isVisible || document.hidden) {
      rafId = 0;
      return;
    }
    render(now);
    rafId = requestAnimationFrame(loop);
  }

  function startLoop() {
    if (rafId || !isVisible || document.hidden) return;
    rafId = requestAnimationFrame(loop);
  }

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries.some((entry) => entry.isIntersecting);
        if (isVisible) startLoop();
      },
      { threshold: 0.01 }
    );
    io.observe(section);
  } else {
    isVisible = true;
    startLoop();
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && isVisible) startLoop();
  });
}

if (!prefersReducedMotion) {
  const heroController = initHero3D();
  if (heroController) {
    window.FlashMemo3D = heroController;
    // Sync immediately with any state already established before module loaded
    if (window.FlashMemoState) {
      if (window.FlashMemoState.lang) heroController.setLang(window.FlashMemoState.lang);
      if (window.FlashMemoState.theme) heroController.setTheme(window.FlashMemoState.theme);
    }
  }
  initAcousticBackdrop();
}
