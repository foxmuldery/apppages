import * as THREE from '../vendor/three.module.min.js';

const HERO_LIGHT_SRC = {
  'zh-CN': '/flashmemo/assets/shots/hero-light.webp',
  'zh-TW': '/flashmemo/assets/shots/hero-light-tw.webp',
  'en': '/flashmemo/assets/shots/hero-light-en.webp',
};

const SHOTS = {
  heroDark: '/flashmemo/assets/shots/hero-dark.webp',
  recording: '/flashmemo/assets/shots/shot-recording.webp',
  bigbang: '/flashmemo/assets/shots/shot-bigbang.webp',
  shareWorkshop: '/flashmemo/assets/shots/shot-share-workshop.webp',
  collectionLong: '/flashmemo/assets/shots/shot-collection-long.webp',
  watchUltra: '/flashmemo/assets/shots/shot-watch-ultra.webp',
  watchGalaxy: '/flashmemo/assets/shots/shot-watch-galaxy.webp',
};

const prefersReducedMotion =
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const urlAnimMode = (() => {
  try {
    return new URLSearchParams(window.location.search).get('anim') || '';
  } catch (_) {
    return '';
  }
})();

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

function createCircleShape(radius) {
  const s = new THREE.Shape();
  s.absarc(0, 0, radius, 0, Math.PI * 2, false);
  return s;
}

/**
 * Create a Braun TG60-inspired 3-slot open-reel tape spool geometry.
 */
function createReelSpoolGeo(outerR = 0.255, hubR = 0.072, thickness = 0.022) {
  const s = new THREE.Shape();
  s.absarc(0, 0, outerR, 0, Math.PI * 2, false);

  // Center spindle hole
  const centerHole = new THREE.Path();
  centerHole.absarc(0, 0, hubR * 0.42, 0, Math.PI * 2, true);
  s.holes.push(centerHole);

  // 3 classic Braun radial trapezoid/slot cutouts
  const rIn = hubR + 0.024;
  const rOut = outerR - 0.032;
  const halfAng = 0.34;
  for (let i = 0; i < 3; i++) {
    const baseA = (i * Math.PI * 2) / 3 + Math.PI / 6;
    const hole = new THREE.Path();
    const a1 = baseA - halfAng * 0.72;
    const a2 = baseA + halfAng * 0.72;
    const a3 = baseA + halfAng;
    const a4 = baseA - halfAng;
    hole.moveTo(Math.cos(a1) * rIn, Math.sin(a1) * rIn);
    hole.absarc(0, 0, rIn, a1, a2, false);
    hole.lineTo(Math.cos(a3) * rOut, Math.sin(a3) * rOut);
    hole.absarc(0, 0, rOut, a3, a4, true);
    hole.closePath();
    s.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 36,
  });
  geo.translate(0, 0, -thickness / 2);
  return geo;
}

/**
 * Create a perforated 35mm darkroom film strip with real sprocket holes.
 */
function createFilmStripGeo(stripW = 2.55, stripH = 0.84) {
  const s = createRoundedRectShape(stripW, stripH, 0.025);
  const sprocketW = 0.072;
  const sprocketH = 0.048;
  const count = 14;
  const span = stripW - 0.22;
  for (let i = 0; i < count; i++) {
    const cx = -span / 2 + (i / (count - 1)) * span;
    for (const cy of [stripH / 2 - 0.068, -stripH / 2 + 0.068]) {
      const hole = new THREE.Path();
      const x = cx - sprocketW / 2;
      const y = cy - sprocketH / 2;
      hole.moveTo(x, y);
      hole.lineTo(x + sprocketW, y);
      hole.lineTo(x + sprocketW, y + sprocketH);
      hole.lineTo(x, y + sprocketH);
      hole.closePath();
      s.holes.push(hole);
    }
  }
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -0.006);
  return geo;
}

/**
 * Create a rounded-rect or circle front plane whose UVs map 1:1 to a normalized
 * sub-rectangle [x0, x1] x [y0, y1] (top-down image coordinates) on a 900x1837 texture.
 */
function createSliceFaceGeo(sw, sh, radius, x0, x1, y0, y1, isCircle = false) {
  const shape = isCircle
    ? createCircleShape(Math.min(sw, sh) * 0.5)
    : createRoundedRectShape(sw, sh, radius);
  const geo = new THREE.ShapeGeometry(shape, isCircle ? 36 : 20);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const u = x0 + (vx / sw + 0.5) * (x1 - x0);
    const v = (1.0 - y1) + (vy / sh + 0.5) * (y1 - y0);
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  return geo;
}

function createShadowTex() {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.filter = 'blur(22px)';
  ctx.fillStyle = 'rgba(15, 18, 24, 0.52)';
  const pad = 42;
  const r = 30;
  ctx.beginPath();
  ctx.moveTo(pad + r, pad);
  ctx.lineTo(w - pad - r, pad);
  ctx.quadraticCurveTo(w - pad, pad, w - pad, pad + r);
  ctx.lineTo(w - pad, h - pad - r);
  ctx.quadraticCurveTo(w - pad, h - pad, w - pad - r, h - pad);
  ctx.lineTo(pad + r, h - pad);
  ctx.quadraticCurveTo(pad, h - pad, pad, h - pad - r);
  ctx.lineTo(pad, pad + r);
  ctx.quadraticCurveTo(pad, pad, pad + r, pad);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x14171c);

  const panels = [
    { pos: [0, 6.5, 2.6], rot: [Math.PI / 2.3, 0, 0], size: [9.0, 4.4], color: 0xfffaf2, intensity: 2.8 },
    { pos: [-6.0, 1.5, 3.2], rot: [0, Math.PI / 2.5, 0], size: [4.2, 8.0], color: 0xf4f7ff, intensity: 2.4 },
    { pos: [6.0, 0.6, 2.5], rot: [0, -Math.PI / 2.5, 0], size: [3.4, 7.0], color: 0xffe4cb, intensity: 2.0 },
    { pos: [0, -5.4, 2.8], rot: [-Math.PI / 2.2, 0, 0], size: [7.6, 4.0], color: 0xd9d2c5, intensity: 0.95 },
    { pos: [0, 2.0, -6.2], rot: [0, 0, 0], size: [7.2, 5.2], color: 0xebe6dd, intensity: 1.5 },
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

/**
 * Zero-washout sRGB ShaderMaterial (pairs with tex.colorSpace = THREE.NoColorSpace).
 */
function createCrossfadeShaderMat(sharedUniforms, extraUniforms = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTexPrev: sharedUniforms.uTexPrev,
      uTexCurr: sharedUniforms.uTexCurr,
      uBlend: sharedUniforms.uBlend,
      uDim: extraUniforms.uDim || { value: 0.0 },
      uAlpha: extraUniforms.uAlpha || { value: 1.0 },
    },
    toneMapped: false,
    transparent: Boolean(extraUniforms.transparent),
    depthWrite: extraUniforms.depthWrite !== undefined ? extraUniforms.depthWrite : true,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uTexPrev;
      uniform sampler2D uTexCurr;
      uniform float uBlend;
      uniform float uDim;
      uniform float uAlpha;
      varying vec2 vUv;
      void main() {
        vec4 cPrev = texture2D(uTexPrev, vUv);
        vec4 cCurr = texture2D(uTexCurr, vUv);
        vec3 col = mix(cPrev.rgb, cCurr.rgb, uBlend) * (1.0 - uDim);
        gl_FragColor = vec4(col, uAlpha);
      }
    `,
  });
}

function createSingleTexShaderMat(texUniform, alphaUniform) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTex: texUniform,
      uAlpha: alphaUniform,
    },
    toneMapped: false,
    transparent: true,
    depthWrite: true,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uTex;
      uniform float uAlpha;
      varying vec2 vUv;
      void main() {
        vec4 c = texture2D(uTex, vUv);
        gl_FragColor = vec4(c.rgb, c.a * uAlpha);
      }
    `,
  });
}

function createDualThemeShaderMat(lightTex, darkTex, mixUniform, alphaUniform) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: lightTex },
      uDark: { value: darkTex },
      uMix: mixUniform,
      uAlpha: alphaUniform,
    },
    toneMapped: false,
    transparent: true,
    depthWrite: true,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uLight;
      uniform sampler2D uDark;
      uniform float uMix;
      uniform float uAlpha;
      varying vec2 vUv;
      void main() {
        vec4 a = texture2D(uLight, vUv);
        vec4 b = texture2D(uDark, vUv);
        vec3 col = mix(a.rgb, b.rgb, uMix);
        gl_FragColor = vec4(col, uAlpha);
      }
    `,
  });
}

function createConceptVuDialTexture(isDark) {
  const w = 1024;
  const h = 600;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Warm Braun dial paper or deep obsidian charcoal face
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  if (isDark) {
    grad.addColorStop(0, '#1e222b');
    grad.addColorStop(1, '#14171d');
  } else {
    grad.addColorStop(0, '#fbf8f1');
    grad.addColorStop(1, '#efeae0');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const cx = w / 2;
  const cy = h * 1.18;
  const R = h * 0.86;
  const startA = -Math.PI / 2 - 0.72;
  const zeroA = -Math.PI / 2 + 0.24;
  const endA = -Math.PI / 2 + 0.72;

  // Main scale arc
  ctx.lineWidth = 6;
  ctx.strokeStyle = isDark ? 'rgba(244,241,234,0.72)' : 'rgba(27,30,35,0.78)';
  ctx.beginPath();
  ctx.arc(cx, cy, R, startA, zeroA);
  ctx.stroke();

  // Vermilion peak zone (0 to +3 dB)
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#cd3726';
  ctx.beginPath();
  ctx.arc(cx, cy, R + 3, zeroA, endA);
  ctx.stroke();

  // Fine radial ticks
  const ticks = 28;
  for (let i = 0; i <= ticks; i++) {
    const f = i / ticks;
    const a = startA + f * (endA - startA);
    const isMajor = i % 4 === 0;
    const isRed = a >= zeroA - 0.01;
    const r0 = R - (isMajor ? 34 : 18);
    const r1 = R + (isRed ? 12 : 4);
    ctx.strokeStyle = isRed
      ? '#cd3726'
      : isDark
        ? 'rgba(244,241,234,0.68)'
        : 'rgba(27,30,35,0.74)';
    ctx.lineWidth = isMajor ? 5 : 2.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }

  // Scale labels
  const labels = [
    { txt: '-20', f: 0.0 },
    { txt: '-10', f: 0.22 },
    { txt: '-5', f: 0.44 },
    { txt: '0', f: 0.67 },
    { txt: '+3', f: 1.0 },
  ];
  ctx.font = '700 36px ui-monospace, "SF Mono", Menlo, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const lb of labels) {
    const a = startA + lb.f * (endA - startA);
    const isRed = a >= zeroA - 0.02;
    const lr = R - 68;
    ctx.fillStyle = isRed ? '#cd3726' : isDark ? '#e6e2d9' : '#1b1e23';
    ctx.fillText(lb.txt, cx + Math.cos(a) * lr, cy + Math.sin(a) * lr);
  }

  // Minimalist Swiss VU legend
  ctx.fillStyle = isDark ? 'rgba(244,241,234,0.52)' : 'rgba(27,30,35,0.46)';
  ctx.font = '700 44px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';
  ctx.fillText('VU', cx, h * 0.66);

  ctx.fillStyle = isDark ? 'rgba(244,241,234,0.28)' : 'rgba(27,30,35,0.28)';
  ctx.font = '600 22px ui-monospace, "SF Mono", Menlo, sans-serif';
  ctx.fillText('dB  ·  ANALOG LEVEL', cx, h * 0.77);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createConceptMicGlyphTexture() {
  const s = 512;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, s, s);

  ctx.strokeStyle = '#fffaf4';
  ctx.fillStyle = '#fffaf4';
  ctx.lineWidth = 22;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Minimalist rounded mic capsule
  const cx = s / 2;
  ctx.beginPath();
  ctx.roundRect(cx - 46, 118, 92, 152, 46);
  ctx.stroke();

  // U-cradle arc
  ctx.beginPath();
  ctx.arc(cx, 224, 86, 0.12 * Math.PI, 0.88 * Math.PI, false);
  ctx.stroke();

  // Stem & base
  ctx.beginPath();
  ctx.moveTo(cx, 310);
  ctx.lineTo(cx, 378);
  ctx.moveTo(cx - 56, 378);
  ctx.lineTo(cx + 56, 378);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createConceptCardTexture(isDark) {
  const w = 768;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Archival cotton paper or obsidian slate
  ctx.fillStyle = isDark ? '#1d212a' : '#f8f5ec';
  ctx.fillRect(0, 0, w, h);

  // Subtle cotton paper grain
  ctx.save();
  ctx.globalAlpha = isDark ? 0.025 : 0.022;
  for (let i = 0; i < 3600; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#000000';
    ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }
  ctx.restore();

  // Signature Braun Signal-Orange left book-spine
  ctx.fillStyle = '#d9681c';
  ctx.fillRect(0, 0, 56, h);

  // Micro architectural header
  ctx.fillStyle = isDark ? 'rgba(244,241,234,0.44)' : 'rgba(27,30,35,0.42)';
  ctx.font = '600 24px ui-monospace, "SF Mono", Menlo, sans-serif';
  ctx.fillText('NO. 01  ·  VOICE CARD', 102, 108);
  ctx.textAlign = 'right';
  ctx.fillText('00:14', w - 68, 108);
  ctx.textAlign = 'left';

  // Top hairline
  ctx.fillStyle = isDark ? 'rgba(244,241,234,0.1)' : 'rgba(27,30,35,0.1)';
  ctx.fillRect(102, 142, w - 170, 2);

  // Abstract Swiss typographic lines (pure design concept, NOT a screenshot!)
  const barColor = isDark ? 'rgba(244,241,234,0.16)' : 'rgba(27,30,35,0.12)';
  const widths = [490, 440, 520, 380, 460, 290];
  widths.forEach((bw, idx) => {
    ctx.fillStyle = idx === 0 ? (isDark ? 'rgba(244,241,234,0.26)' : 'rgba(27,30,35,0.2)') : barColor;
    ctx.beginPath();
    ctx.roundRect(102, 212 + idx * 58, bw, 18, 9);
    ctx.fill();
  });

  // Bottom acoustic waveform ruler
  const waveY = h - 148;
  ctx.fillStyle = isDark ? 'rgba(244,241,234,0.08)' : 'rgba(27,30,35,0.08)';
  ctx.fillRect(102, waveY - 36, w - 170, 2);

  const heights = [18, 34, 52, 28, 64, 42, 72, 36, 58, 24, 48, 66, 34, 44, 22, 54, 38, 26, 46, 20, 32, 18];
  heights.forEach((bh, idx) => {
    const x = 108 + idx * 26;
    ctx.fillStyle = idx < 9 ? '#d9681c' : isDark ? 'rgba(244,241,234,0.25)' : 'rgba(27,30,35,0.22)';
    ctx.beginPath();
    ctx.roundRect(x, waveY + 26 - bh / 2, 10, bh, 5);
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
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
  const g = ctx.createRadialGradient(size / 2, size / 2, 12, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(18, 21, 27, 0.25)');
  g.addColorStop(0.55, 'rgba(18, 21, 27, 0.09)');
  g.addColorStop(1, 'rgba(18, 21, 27, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function initShowcase3D() {
  const stageVisual = document.getElementById('heroStageVisual');
  const layer = document.getElementById('hero3dLayer');
  const canvas = document.getElementById('hero3dCanvas');
  const showcaseSection = document.getElementById('showcase');
  if (!stageVisual || !layer || !canvas || !showcaseSection) return null;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
  } catch (_) {
    return null;
  }

  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy() || 4, 8);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 35);
  camera.position.set(0, 0, 5.2);

  const envTexture = createStudioEnvironment(renderer);
  scene.environment = envTexture;

  scene.add(new THREE.AmbientLight(0xfffaf2, 0.65));

  const keyLight = new THREE.DirectionalLight(0xfffaf4, 1.35);
  keyLight.position.set(-2.8, 3.6, 4.6);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xffb57d, 0.85);
  rimLight.position.set(3.4, 1.0, 2.4);
  scene.add(rimLight);

  const backLight = new THREE.DirectionalLight(0xdce5ff, 0.55);
  backLight.position.set(0.4, 1.6, -4.0);
  scene.add(backLight);

  // Instrument master dimensions (strictly 900 / 1837 — NO smartphone shell!)
  const W = 1.08;
  const H = W * (1837 / 900); // 2.2044
  const R = 0.088;
  const BASE_DEPTH = 0.036;
  const BASE_BEVEL = 0.008;
  const BASE_CORE = BASE_DEPTH - BASE_BEVEL * 2;
  const Z_FRONT = BASE_DEPTH / 2;

  const stagePivot = new THREE.Group();
  scene.add(stagePivot);

  const instrumentRoot = new THREE.Group();
  stagePivot.add(instrumentRoot);

  // Shared cross-fade texture uniforms (NoColorSpace for razor-sharp sRGB!)
  const placeholderTex = new THREE.DataTexture(new Uint8Array([243, 239, 230, 255]), 1, 1);
  placeholderTex.colorSpace = THREE.NoColorSpace;
  placeholderTex.needsUpdate = true;

  const sharedTexUniforms = {
    uTexPrev: { value: placeholderTex },
    uTexCurr: { value: placeholderTex },
    uBlend: { value: 1.0 },
  };

  // 1. Layer Z0 — Ultra-slim CNC Chamfered Aluminum Software Card-Instrument Base
  const baseShape = createRoundedRectShape(W - BASE_BEVEL * 2, H - BASE_BEVEL * 2, R - BASE_BEVEL);
  const baseGeo = new THREE.ExtrudeGeometry(baseShape, {
    depth: BASE_CORE,
    bevelEnabled: true,
    bevelThickness: BASE_BEVEL,
    bevelSize: BASE_BEVEL,
    bevelSegments: 4,
    curveSegments: 24,
  });
  baseGeo.translate(0, 0, -BASE_CORE / 2);

  const lightAluColor = new THREE.Color(0xdad5cb);
  const darkAluColor = new THREE.Color(0x242832);
  const baseBodyMat = new THREE.MeshStandardMaterial({
    color: lightAluColor.clone(),
    metalness: 0.8,
    roughness: 0.3,
    envMapIntensity: 1.1,
    transparent: true,
    opacity: 1.0,
  });
  const baseChassis = new THREE.Mesh(baseGeo, baseBodyMat);
  instrumentRoot.add(baseChassis);

  const baseDimUniform = { value: 0.0 };
  const baseAlphaUniform = { value: 1.0 };
  const baseScreenGeo = createSliceFaceGeo(W - 0.006, H - 0.006, R - 0.003, 0, 1, 0, 1, false);
  const baseScreenMat = createCrossfadeShaderMat(sharedTexUniforms, {
    uDim: baseDimUniform,
    uAlpha: baseAlphaUniform,
    transparent: true,
    depthWrite: true,
  });
  const baseScreenMesh = new THREE.Mesh(baseScreenGeo, baseScreenMat);
  baseScreenMesh.position.z = Z_FRONT + 0.0012;
  instrumentRoot.add(baseScreenMesh);

  // Whisper-subtle pure additive glint on front edge (0x000000, opacity 0.018 -> 100% jet blacks!)
  const glintMat = new THREE.MeshPhysicalMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.018,
    roughness: 0.03,
    metalness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 0.35,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const glintMesh = new THREE.Mesh(baseScreenGeo, glintMat);
  glintMesh.position.z = Z_FRONT + 0.0024;
  instrumentRoot.add(glintMesh);

  const shadowTex = createShadowTex();

  const edgeColors = {
    paperLight: new THREE.Color(0xe9e4d8),
    paperDark: new THREE.Color(0x2a2f3a),
    aluLight: new THREE.Color(0xd2cdc2),
    aluDark: new THREE.Color(0x262b35),
    slate: new THREE.Color(0x181c23),
    orange: new THREE.Color(0xd9681c),
    vermilion: new THREE.Color(0xcd3726),
  };

  function createUiSlab(spec) {
    const {
      x0,
      x1,
      y0,
      y1,
      radius = 0.028,
      thickness = 0.018,
      maxZ = 0.2,
      minZ = 0.006,
      edgeKind = 'alu',
      isCircle = false,
      shadowScale = 1.16,
    } = spec;

    const sw = (x1 - x0) * W;
    const sh = (y1 - y0) * H;
    const cx = ((x0 + x1) * 0.5 - 0.5) * W;
    const cy = (0.5 - (y0 + y1) * 0.5) * H;

    const container = new THREE.Group();
    container.position.set(cx, cy, Z_FRONT + 0.003);

    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const shadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(sw * shadowScale, sh * shadowScale),
      shadowMat
    );
    shadowMesh.position.set(0, 0, 0.0005);
    container.add(shadowMesh);

    const slabGroup = new THREE.Group();
    container.add(slabGroup);

    const bevel = Math.min(0.004, thickness * 0.25);
    const coreThick = Math.max(0.003, thickness - bevel * 2);
    const slabShape = isCircle
      ? createCircleShape(Math.min(sw, sh) * 0.5 - bevel)
      : createRoundedRectShape(
          Math.max(0.01, sw - bevel * 2),
          Math.max(0.01, sh - bevel * 2),
          Math.max(0.004, radius - bevel)
        );

    const slabBodyGeo = new THREE.ExtrudeGeometry(slabShape, {
      depth: coreThick,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 3,
      curveSegments: isCircle ? 32 : 16,
    });
    slabBodyGeo.translate(0, 0, bevel);

    const initEdgeColor =
      edgeKind === 'orange'
        ? edgeColors.orange.clone()
        : edgeKind === 'vermilion'
          ? edgeColors.vermilion.clone()
          : edgeKind === 'slate'
            ? edgeColors.slate.clone()
            : edgeKind === 'paper'
              ? edgeColors.paperLight.clone()
              : edgeColors.aluLight.clone();

    const slabEdgeMat = new THREE.MeshStandardMaterial({
      color: initEdgeColor,
      metalness: edgeKind === 'paper' ? 0.06 : edgeKind === 'slate' ? 0.35 : 0.62,
      roughness: edgeKind === 'paper' ? 0.72 : 0.32,
      envMapIntensity: 1.0,
      transparent: true,
      opacity: 1.0,
    });
    const slabBodyMesh = new THREE.Mesh(slabBodyGeo, slabEdgeMat);
    slabGroup.add(slabBodyMesh);

    const alphaUniform = { value: 1.0 };
    const faceGeo = createSliceFaceGeo(sw, sh, radius, x0, x1, y0, y1, isCircle);
    const faceMat = createCrossfadeShaderMat(sharedTexUniforms, {
      uAlpha: alphaUniform,
      transparent: true,
      depthWrite: true,
    });
    const faceMesh = new THREE.Mesh(faceGeo, faceMat);
    faceMesh.position.z = thickness + 0.0009;
    slabGroup.add(faceMesh);

    return {
      container,
      slabGroup,
      shadowMesh,
      shadowMat,
      slabBodyMesh,
      slabEdgeMat,
      faceMesh,
      faceMat,
      alphaUniform,
      edgeKind,
      thickness,
      maxZ,
      minZ,
      sw,
      sh,
      cx,
      cy,
    };
  }

  /* =====================================================================
     ACT 1 (PROLOGUE): HOME CONSOLE 5-LAYER SLABS + LIVE 3D VU NEEDLE
     ===================================================================== */
  const homeGroup = new THREE.Group();
  instrumentRoot.add(homeGroup);

  const homeSlabs = [
    createUiSlab({ x0: 0.031, x1: 0.440, y0: 0.056, y1: 0.171, radius: 0.026, thickness: 0.022, minZ: 0.010, maxZ: 0.16, edgeKind: 'alu' }),
    createUiSlab({ x0: 0.468, x1: 0.967, y0: 0.056, y1: 0.171, radius: 0.026, thickness: 0.024, minZ: 0.012, maxZ: 0.20, edgeKind: 'slate' }),
    createUiSlab({ x0: 0.061, x1: 0.938, y0: 0.195, y1: 0.252, radius: 0.022, thickness: 0.012, minZ: 0.006, maxZ: 0.08, edgeKind: 'paper', shadowScale: 1.1 }),
    createUiSlab({ x0: 0.061, x1: 0.938, y0: 0.249, y1: 0.298, radius: 0.022, thickness: 0.012, minZ: 0.010, maxZ: 0.14, edgeKind: 'paper', shadowScale: 1.1 }),
    createUiSlab({ x0: 0.061, x1: 0.938, y0: 0.296, y1: 0.425, radius: 0.026, thickness: 0.014, minZ: 0.015, maxZ: 0.23, edgeKind: 'paper', shadowScale: 1.12 }),
    createUiSlab({ x0: 0.061, x1: 0.938, y0: 0.431, y1: 0.548, radius: 0.028, thickness: 0.016, minZ: 0.022, maxZ: 0.34, edgeKind: 'paper', shadowScale: 1.14 }),
    createUiSlab({ x0: 0.294, x1: 0.967, y0: 0.860, y1: 0.922, radius: 0.024, thickness: 0.018, minZ: 0.008, maxZ: 0.16, edgeKind: 'alu' }),
    createUiSlab({ x0: 0.297, x1: 0.464, y0: 0.864, y1: 0.898, radius: 0.016, thickness: 0.026, minZ: 0.022, maxZ: 0.28, edgeKind: 'orange', shadowScale: 1.24 }),
    createUiSlab({ x0: 0.038, x1: 0.250, y0: 0.869, y1: 0.980, radius: 0.11, thickness: 0.032, minZ: 0.024, maxZ: 0.30, edgeKind: 'vermilion', isCircle: true, shadowScale: 1.24 }),
    createUiSlab({ x0: 0.295, x1: 0.968, y0: 0.938, y1: 0.986, radius: 0.022, thickness: 0.020, minZ: 0.012, maxZ: 0.20, edgeKind: 'alu' }),
  ];
  homeSlabs.forEach((s) => homeGroup.add(s.container));

  function attachVuNeedle(targetSlab, lenRatio = 0.62, pivotYRatio = -0.34, width = 0.0055) {
    const pivot = new THREE.Group();
    pivot.position.set(0, targetSlab.sh * pivotYRatio, targetSlab.thickness + 0.0065);
    targetSlab.slabGroup.add(pivot);

    const nMat = new THREE.MeshStandardMaterial({
      color: 0xcd3726,
      emissive: 0x5c1108,
      emissiveIntensity: 0.38,
      metalness: 0.2,
      roughness: 0.3,
      transparent: true,
      opacity: 1.0,
    });
    const len = targetSlab.sh * lenRatio;
    const nMesh = new THREE.Mesh(new THREE.BoxGeometry(width, len, 0.0045), nMat);
    nMesh.position.y = len * 0.5;
    nMesh.renderOrder = 60;
    pivot.add(nMesh);

    const capMat = new THREE.MeshStandardMaterial({
      color: 0x1b1e23,
      metalness: 0.72,
      roughness: 0.26,
      transparent: true,
      opacity: 1.0,
    });
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(width * 2.7, width * 2.7, 0.007, 18), capMat);
    cap.rotation.x = Math.PI / 2;
    cap.renderOrder = 61;
    pivot.add(cap);

    return { pivot, nMat, capMat, targetSlab };
  }

  const homeVuNeedle = attachVuNeedle(homeSlabs[0], 0.62, -0.34, 0.0055);

  /* =====================================================================
     ACT 2 (CORE CAPTURE): RECORDING DECK SLABS + BIG VU NEEDLE + TG60 REELS
     ===================================================================== */
  const recordingGroup = new THREE.Group();
  instrumentRoot.add(recordingGroup);

  const recordingSlabs = [
    // Thermal printout paper & black roller
    createUiSlab({ x0: 0.0389, x1: 0.9600, y0: 0.5084, y1: 0.7365, radius: 0.026, thickness: 0.018, minZ: 0.010, maxZ: 0.24, edgeKind: 'paper', shadowScale: 1.12 }),
    // Large Analog VU Meter Dial
    createUiSlab({ x0: 0.3533, x1: 0.9422, y0: 0.7746, y1: 0.9015, radius: 0.024, thickness: 0.022, minZ: 0.014, maxZ: 0.28, edgeKind: 'alu', shadowScale: 1.14 }),
    // Bottom 3-Key Braun Deck (Cancel / Photo / Vermilion Stop REC)
    createUiSlab({ x0: 0.0500, x1: 0.9511, y0: 0.9080, y1: 0.9750, radius: 0.028, thickness: 0.026, minZ: 0.018, maxZ: 0.32, edgeKind: 'vermilion', shadowScale: 1.15 }),
  ];
  recordingSlabs.forEach((s) => recordingGroup.add(s.container));
  const recVuNeedle = attachVuNeedle(recordingSlabs[1], 0.64, -0.34, 0.007);

  // Act 2 Conceptual 3D Transition: Twin Braun TG60 Anodized Reels + 3 Acoustic Pulse Rings
  const recAnimGroup = new THREE.Group();
  recAnimGroup.visible = false;
  instrumentRoot.add(recAnimGroup);

  const reelGeo = createReelSpoolGeo(0.245, 0.068, 0.022);
  const reelMat = new THREE.MeshStandardMaterial({
    color: 0xded9cf,
    metalness: 0.88,
    roughness: 0.24,
    envMapIntensity: 1.35,
    transparent: true,
    opacity: 0.0,
  });
  const reelHubMat = new THREE.MeshStandardMaterial({
    color: 0x1b1e23,
    metalness: 0.6,
    roughness: 0.32,
    transparent: true,
    opacity: 0.0,
  });

  function makeReelUnit(xPos) {
    const unit = new THREE.Group();
    unit.position.set(xPos, 0.56, 0.14);
    const spool = new THREE.Mesh(reelGeo, reelMat);
    spool.renderOrder = 72;
    unit.add(spool);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.032, 24), reelHubMat);
    hub.rotation.x = Math.PI / 2;
    hub.renderOrder = 73;
    unit.add(hub);
    const dot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 0.036, 16),
      new THREE.MeshStandardMaterial({ color: 0xd9681c, roughness: 0.3, transparent: true, opacity: 1.0 })
    );
    dot.rotation.x = Math.PI / 2;
    dot.position.set(0, 0.03, 0);
    dot.renderOrder = 74;
    unit.add(dot);
    unit.userData.dotMat = dot.material;
    return unit;
  }

  const leftReel = makeReelUnit(-0.27);
  const rightReel = makeReelUnit(0.27);
  recAnimGroup.add(leftReel, rightReel);

  // 3 Vermilion -> Amber Acoustic Pulse Rings
  const recPulseRings = [];
  const recRingColors = [0xcd3726, 0xd9681c, 0xee8a38];
  for (let i = 0; i < 3; i++) {
    const rMat = new THREE.MeshBasicMaterial({
      color: recRingColors[i],
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const rMesh = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.0085, 12, 64), rMat);
    rMesh.position.set(0, -0.35, 0.22 + i * 0.03);
    rMesh.renderOrder = 70 + i;
    recAnimGroup.add(rMesh);
    recPulseRings.push({ mesh: rMesh, mat: rMat, phase: i * 0.22 });
  }

  /* =====================================================================
     ACT 3 (BIG BANG): WORD-MATRIX SLABS + 12 FLYING 3D MECHANICAL KEYCAPS
     ===================================================================== */
  const bigbangGroup = new THREE.Group();
  instrumentRoot.add(bigbangGroup);

  const bigbangSlabs = [
    // 15-Keycap Big Bang Matrix + Word Micro-Action Bar
    createUiSlab({ x0: 0.0556, x1: 0.9444, y0: 0.1949, y1: 0.3604, radius: 0.026, thickness: 0.024, minZ: 0.014, maxZ: 0.30, edgeKind: 'orange', shadowScale: 1.15 }),
    // Bottom 4 ET66 Physical Keys (Back / Play / Save / Share)
    createUiSlab({ x0: 0.0300, x1: 0.9722, y0: 0.8922, y1: 0.9483, radius: 0.022, thickness: 0.020, minZ: 0.012, maxZ: 0.22, edgeKind: 'alu', shadowScale: 1.12 }),
  ];
  bigbangSlabs.forEach((s) => bigbangGroup.add(s.container));

  // Act 3 Conceptual 3D Transition: 12 Sculpted 3D Braun Mechanical Keycaps Exploding & Magnetically Snapping Home
  const bigbangAnimGroup = new THREE.Group();
  bigbangAnimGroup.visible = false;
  instrumentRoot.add(bigbangAnimGroup);

  const keycapGeo = (() => {
    const s = createRoundedRectShape(0.165, 0.074, 0.016);
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 0.032,
      bevelEnabled: true,
      bevelThickness: 0.009,
      bevelSize: 0.008,
      bevelSegments: 3,
      curveSegments: 10,
    });
    g.center();
    return g;
  })();

  const orangeKeyIndices = new Set([1, 4, 6, 9]);
  const bigbangKeycaps = [];
  const bbOriginX = 0;
  const bbOriginY = (0.5 - (0.1949 + 0.3604) * 0.5) * H; // exact center of Big Bang matrix

  for (let i = 0; i < 12; i++) {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const isOrange = orangeKeyIndices.has(i);
    const kMat = new THREE.MeshStandardMaterial({
      color: isOrange ? 0xd9681c : 0x252932,
      metalness: isOrange ? 0.25 : 0.42,
      roughness: isOrange ? 0.32 : 0.38,
      envMapIntensity: 1.15,
      transparent: true,
      opacity: 0.0,
    });
    const kMesh = new THREE.Mesh(keycapGeo, kMat);
    kMesh.renderOrder = 75 + i;
    bigbangAnimGroup.add(kMesh);

    const homeX = bbOriginX + (col - 1.5) * 0.21;
    const homeY = bbOriginY + (1 - row) * 0.105;
    const angle = ((col - 1.5) * 0.62) + (row - 1) * 0.35;
    const burstDistX = (col - 1.5) * 0.34 + Math.sin(i * 1.9) * 0.12;
    const burstDistY = (1 - row) * 0.28 + Math.cos(i * 2.3) * 0.11;
    const burstZ = 0.44 + (i % 3) * 0.14;

    bigbangKeycaps.push({
      mesh: kMesh,
      mat: kMat,
      homeX,
      homeY,
      burstX: homeX + burstDistX,
      burstY: homeY + burstDistY,
      burstZ,
      spinX: (row - 1) * 1.15 + Math.sin(i) * 0.6,
      spinY: angle * 1.4,
      spinZ: ((i % 2 === 0 ? 1 : -1) * 0.65),
    });
  }

  /* =====================================================================
     ACT 4 (FILM WORKSHOP): KODAK FRAME / COLLECTION STRIP + 35MM FILM SWEEP
     ===================================================================== */
  const workshopGroup = new THREE.Group();
  instrumentRoot.add(workshopGroup);
  const workshopSlabs = [
    createUiSlab({ x0: 0.060, x1: 0.940, y0: 0.320, y1: 0.680, radius: 0.024, thickness: 0.020, minZ: 0.018, maxZ: 0.28, edgeKind: 'slate', shadowScale: 1.14 }),
    createUiSlab({ x0: 0.030, x1: 0.970, y0: 0.855, y1: 0.915, radius: 0.024, thickness: 0.022, minZ: 0.014, maxZ: 0.18, edgeKind: 'orange', shadowScale: 1.14 }),
  ];
  workshopSlabs.forEach((s) => workshopGroup.add(s.container));

  const collectionGroup = new THREE.Group();
  instrumentRoot.add(collectionGroup);
  const collectionSlabs = [
    createUiSlab({ x0: 0.060, x1: 0.940, y0: 0.180, y1: 0.780, radius: 0.026, thickness: 0.018, minZ: 0.016, maxZ: 0.25, edgeKind: 'paper', shadowScale: 1.12 }),
  ];
  collectionSlabs.forEach((s) => collectionGroup.add(s.container));

  // Act 4 Conceptual 3D Transition: 35mm Perforated Darkroom Film Strip Sweeping Across
  const filmAnimGroup = new THREE.Group();
  filmAnimGroup.visible = false;
  instrumentRoot.add(filmAnimGroup);

  const filmStripMat = new THREE.MeshStandardMaterial({
    color: 0x1a1410,
    emissive: 0x3a1c08,
    emissiveIntensity: 0.45,
    metalness: 0.35,
    roughness: 0.22,
    transparent: true,
    opacity: 0.0,
  });
  const filmStripMesh = new THREE.Mesh(createFilmStripGeo(2.55, 0.84), filmStripMat);
  filmStripMesh.position.set(0, 0.02, 0.36);
  filmStripMesh.renderOrder = 80;
  filmAnimGroup.add(filmStripMesh);

  // Subtle warm darkroom amber backlight strip behind film perforations
  const filmGlowMat = new THREE.MeshBasicMaterial({
    color: 0xd9681c,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const filmGlowMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.42, 0.64), filmGlowMat);
  filmGlowMesh.position.set(0, 0.02, 0.345);
  filmGlowMesh.renderOrder = 79;
  filmAnimGroup.add(filmGlowMesh);

  /* =====================================================================
     ACT 5 (WATCH & ECOSYSTEM): DUAL 3D OBSIDIAN WATCH PLAQUES + SYNC ARCS
     ===================================================================== */
  const watchStageGroup = new THREE.Group();
  watchStageGroup.visible = false;
  stagePivot.add(watchStageGroup);

  const watchUltraTexUniform = { value: placeholderTex };
  const watchGalaxyTexUniform = { value: placeholderTex };

  function createWatchPlaque(aspect, texUniform, accentColor) {
    const pw = 1.62;
    const ph = pw / aspect;
    const radius = 0.082;
    const depth = 0.044;
    const bevel = 0.01;
    const core = depth - bevel * 2;

    const group = new THREE.Group();

    const pShadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const pShadow = new THREE.Mesh(new THREE.PlaneGeometry(pw * 1.18, ph * 1.24), pShadowMat);
    pShadow.position.set(0.04, -0.06, -0.04);
    pShadow.renderOrder = 10;
    group.add(pShadow);

    const frameShape = createRoundedRectShape(pw - bevel * 2, ph - bevel * 2, radius - bevel);
    const frameGeo = new THREE.ExtrudeGeometry(frameShape, {
      depth: core,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 4,
      curveSegments: 22,
    });
    frameGeo.translate(0, 0, -core / 2);

    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x191d24,
      metalness: 0.82,
      roughness: 0.28,
      envMapIntensity: 1.25,
      transparent: true,
      opacity: 0.0,
    });
    const frameMesh = new THREE.Mesh(frameGeo, frameMat);
    frameMesh.renderOrder = 12;
    group.add(frameMesh);

    // Subtle hairline accent trim along top edge
    const trimMat = new THREE.MeshBasicMaterial({
      color: accentColor,
      transparent: true,
      opacity: 0.0,
    });
    const trimMesh = new THREE.Mesh(new THREE.PlaneGeometry(pw * 0.26, 0.008), trimMat);
    trimMesh.position.set(0, ph / 2 - 0.022, depth / 2 + 0.0025);
    trimMesh.renderOrder = 15;
    group.add(trimMesh);

    const alphaUniform = { value: 0.0 };
    const padX = 0.036;
    const padY = 0.036;
    const imgGeo = createSliceFaceGeo(pw - padX * 2, ph - padY * 2, radius - 0.022, 0, 1, 0, 1, false);
    const imgMat = createSingleTexShaderMat(texUniform, alphaUniform);
    const imgMesh = new THREE.Mesh(imgGeo, imgMat);
    imgMesh.position.z = depth / 2 + 0.0018;
    imgMesh.renderOrder = 14;
    group.add(imgMesh);

    return { group, frameMat, trimMat, pShadowMat, alphaUniform };
  }

  // Exact native aspect ratios: 1280/653 (Ultra) and 1280/515 (Galaxy) -> ZERO cropping!
  const ultraPlaque = createWatchPlaque(1280 / 653, watchUltraTexUniform, 0xd9681c);
  const galaxyPlaque = createWatchPlaque(1280 / 515, watchGalaxyTexUniform, 0xcd3726);
  watchStageGroup.add(ultraPlaque.group, galaxyPlaque.group);

  // Act 5 Conceptual 3D Transition: Braun-Orange Cross-Device Sync Pulse Arcs
  const watchSyncArcs = [];
  for (let i = 0; i < 2; i++) {
    const aMat = new THREE.MeshBasicMaterial({
      color: i === 0 ? 0xd9681c : 0xf09348,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const aMesh = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.009, 12, 72), aMat);
    aMesh.rotation.set(i === 0 ? 0.55 : -0.45, i === 0 ? -0.35 : 0.4, 0);
    aMesh.renderOrder = 68 + i;
    watchStageGroup.add(aMesh);
    watchSyncArcs.push({ mesh: aMesh, mat: aMat, phase: i * 0.2 });
  }

  /* =====================================================================
     SLAB GROUP REGISTRY & DETERMINISTIC RENDER ORDER
     ===================================================================== */
  const ALL_GROUPS = [
    { key: 'home', group: homeGroup, slabs: homeSlabs, weight: 1, targetWeight: 1 },
    { key: 'recording', group: recordingGroup, slabs: recordingSlabs, weight: 0, targetWeight: 0 },
    { key: 'bigbang', group: bigbangGroup, slabs: bigbangSlabs, weight: 0, targetWeight: 0 },
    { key: 'workshop', group: workshopGroup, slabs: workshopSlabs, weight: 0, targetWeight: 0 },
    { key: 'collection', group: collectionGroup, slabs: collectionSlabs, weight: 0, targetWeight: 0 },
  ];

  ALL_GROUPS.forEach((entry) => {
    const ordered = [...entry.slabs].sort((a, b) => a.maxZ - b.maxZ);
    ordered.forEach((slab, idx) => {
      const baseOrder = 10 + idx * 3;
      slab.shadowMesh.renderOrder = baseOrder;
      slab.slabBodyMesh.renderOrder = baseOrder + 1;
      slab.faceMesh.renderOrder = baseOrder + 2;
    });
  });

  // Soft floor contact shadow
  const floorShadowMat = new THREE.MeshBasicMaterial({
    map: createContactShadowTexture(),
    transparent: true,
    opacity: 0.66,
    depthWrite: false,
  });
  const floorShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 0.58), floorShadowMat);
  floorShadow.rotation.x = -Math.PI / 2;
  floorShadow.position.set(0, -H / 2 - 0.18, 0);
  scene.add(floorShadow);

  /* =====================================================================
     PROLOGUE MACRO CONCEPT SCULPTURE (4 BRAUN HARDWARE CONTROLS + CARD)
     ===================================================================== */
  const conceptGroup = new THREE.Group();
  stagePivot.add(conceptGroup);

  const conceptThemeUniform = { value: 0.0 };
  const conceptAlphaUniform = { value: 1.0 };

  const conceptAluMat = new THREE.MeshStandardMaterial({
    color: lightAluColor.clone(),
    metalness: 0.84,
    roughness: 0.26,
    envMapIntensity: 1.25,
    transparent: true,
    opacity: 1.0,
  });
  const conceptRecessMat = new THREE.MeshStandardMaterial({
    color: 0x14171d,
    metalness: 0.32,
    roughness: 0.45,
    envMapIntensity: 0.8,
    transparent: true,
    opacity: 1.0,
  });
  const conceptOrangeMat = new THREE.MeshStandardMaterial({
    color: 0xd9681c,
    metalness: 0.22,
    roughness: 0.3,
    envMapIntensity: 1.15,
    transparent: true,
    opacity: 1.0,
  });
  const conceptVermilionMat = new THREE.MeshStandardMaterial({
    color: 0xcd3726,
    metalness: 0.16,
    roughness: 0.34,
    envMapIntensity: 1.05,
    transparent: true,
    opacity: 1.0,
  });
  const conceptVermilionDishMat = new THREE.MeshStandardMaterial({
    color: 0xb62c1c,
    metalness: 0.14,
    roughness: 0.42,
    envMapIntensity: 0.9,
    transparent: true,
    opacity: 1.0,
  });
  const conceptPaperEdgeMat = new THREE.MeshStandardMaterial({
    color: edgeColors.paperLight.clone(),
    metalness: 0.06,
    roughness: 0.72,
    transparent: true,
    opacity: 1.0,
  });
  const conceptGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.09,
    roughness: 0.05,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.3,
    depthWrite: false,
  });
  const conceptLedMat = new THREE.MeshStandardMaterial({
    color: 0xff8c38,
    emissive: 0xd9681c,
    emissiveIntensity: 1.5,
    roughness: 0.25,
    transparent: true,
    opacity: 1.0,
  });
  const conceptTickMat = new THREE.MeshBasicMaterial({
    color: 0x6f6a60,
    transparent: true,
    opacity: 0.75,
  });

  function makeRoundedBoxGeo(bw, bh, bd, r, bevel = 0.012) {
    const core = Math.max(0.004, bd - bevel * 2);
    const sh = createRoundedRectShape(bw - bevel * 2, bh - bevel * 2, Math.max(0.006, r - bevel));
    const g = new THREE.ExtrudeGeometry(sh, {
      depth: core,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 4,
      curveSegments: 20,
    });
    g.translate(0, 0, -core / 2);
    return g;
  }

  // Piece 0 (Back Anchor): Floating Tactile Cotton-Paper Voice Card Fragment
  const conceptCard = new THREE.Group();
  const cardW = 1.08;
  const cardH = 1.44;
  const cardDepth = 0.02;
  const cardBody = new THREE.Mesh(makeRoundedBoxGeo(cardW, cardH, cardDepth, 0.055, 0.005), conceptPaperEdgeMat);
  cardBody.renderOrder = 2;
  conceptCard.add(cardBody);

  const cardFaceGeo = createSliceFaceGeo(cardW - 0.01, cardH - 0.01, 0.05, 0, 1, 0, 1, false);
  const cardFaceMat = createDualThemeShaderMat(
    createConceptCardTexture(false),
    createConceptCardTexture(true),
    conceptThemeUniform,
    conceptAlphaUniform
  );
  const cardFace = new THREE.Mesh(cardFaceGeo, cardFaceMat);
  cardFace.position.z = cardDepth / 2 + 0.0014;
  cardFace.renderOrder = 3;
  conceptCard.add(cardFace);
  conceptGroup.add(conceptCard);

  // Piece 1 (Upper-Left): Braun Analog VU Meter Pod + Live 3D Red Needle + Clearcoat Glass
  const conceptVuPod = new THREE.Group();
  const vuW = 0.94;
  const vuH = 0.56;
  const vuD = 0.11;
  const vuChassis = new THREE.Mesh(makeRoundedBoxGeo(vuW, vuH, vuD, 0.085, 0.014), conceptAluMat);
  vuChassis.renderOrder = 10;
  conceptVuPod.add(vuChassis);

  const vuBezel = new THREE.Mesh(makeRoundedBoxGeo(vuW - 0.08, vuH - 0.08, 0.022, 0.058, 0.005), conceptRecessMat);
  vuBezel.position.z = vuD / 2 - 0.004;
  vuBezel.renderOrder = 11;
  conceptVuPod.add(vuBezel);

  const vuFaceGeo = createSliceFaceGeo(vuW - 0.11, vuH - 0.11, 0.046, 0, 1, 0, 1, false);
  const vuFaceMat = createDualThemeShaderMat(
    createConceptVuDialTexture(false),
    createConceptVuDialTexture(true),
    conceptThemeUniform,
    conceptAlphaUniform
  );
  const vuFace = new THREE.Mesh(vuFaceGeo, vuFaceMat);
  vuFace.position.z = vuD / 2 + 0.008;
  vuFace.renderOrder = 12;
  conceptVuPod.add(vuFace);

  const conceptVuNeedlePivot = new THREE.Group();
  conceptVuNeedlePivot.position.set(0, -vuH * 0.28, vuD / 2 + 0.018);
  conceptVuPod.add(conceptVuNeedlePivot);

  const conceptNeedleLen = vuH * 0.58;
  const conceptNeedle = new THREE.Mesh(
    new THREE.BoxGeometry(0.011, conceptNeedleLen, 0.007),
    conceptVermilionMat
  );
  conceptNeedle.position.y = conceptNeedleLen * 0.5;
  conceptNeedle.renderOrder = 14;
  conceptVuNeedlePivot.add(conceptNeedle);

  const conceptNeedleCap = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.014, 20), conceptRecessMat);
  conceptNeedleCap.rotation.x = Math.PI / 2;
  conceptNeedleCap.renderOrder = 15;
  conceptVuNeedlePivot.add(conceptNeedleCap);

  const vuGlass = new THREE.Mesh(vuFaceGeo, conceptGlassMat);
  vuGlass.position.z = vuD / 2 + 0.029;
  vuGlass.renderOrder = 16;
  conceptVuPod.add(vuGlass);
  conceptGroup.add(conceptVuPod);

  // Piece 2 (Upper-Right): 3-Rib Braun Aluminum Capsule Toggle Switch + Glowing Orange Micro LED
  const conceptToggle = new THREE.Group();
  const togW = 0.54;
  const togH = 0.25;
  const togD = 0.085;
  const togBase = new THREE.Mesh(makeRoundedBoxGeo(togW, togH, togD, togH * 0.48, 0.012), conceptAluMat);
  togBase.renderOrder = 18;
  conceptToggle.add(togBase);

  const togTrack = new THREE.Mesh(makeRoundedBoxGeo(togW - 0.09, togH - 0.085, 0.022, (togH - 0.085) * 0.48, 0.004), conceptRecessMat);
  togTrack.position.z = togD / 2 - 0.004;
  togTrack.renderOrder = 19;
  conceptToggle.add(togTrack);

  const togLed = new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 16), conceptLedMat);
  togLed.position.set(-togW * 0.28, 0, togD / 2 + 0.008);
  togLed.renderOrder = 20;
  conceptToggle.add(togLed);

  const togKnob = new THREE.Group();
  togKnob.position.set(0.08, 0, togD / 2 + 0.028);
  const togCap = new THREE.Mesh(makeRoundedBoxGeo(0.22, 0.165, 0.064, 0.075, 0.01), conceptAluMat);
  togCap.renderOrder = 21;
  togKnob.add(togCap);
  for (let i = -1; i <= 1; i++) {
    const rib = new THREE.Mesh(makeRoundedBoxGeo(0.015, 0.092, 0.016, 0.006, 0.003), conceptAluMat);
    rib.position.set(i * 0.036, 0, 0.033);
    rib.renderOrder = 22;
    togKnob.add(rib);
  }
  conceptToggle.add(togKnob);
  conceptGroup.add(conceptToggle);

  // Piece 3 (Lower-Left Main Focal Point): Concave Matte Braun Vermilion REC Key + Aluminum Collar
  const conceptRecBtn = new THREE.Group();
  const collarShape = createCircleShape(0.355);
  const collarHole = new THREE.Path();
  collarHole.absarc(0, 0, 0.278, 0, Math.PI * 2, true);
  collarShape.holes.push(collarHole);
  const collarGeo = new THREE.ExtrudeGeometry(collarShape, {
    depth: 0.072,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.014,
    bevelSegments: 4,
    curveSegments: 44,
  });
  collarGeo.translate(0, 0, -0.036);
  const recCollar = new THREE.Mesh(collarGeo, conceptAluMat);
  recCollar.renderOrder = 24;
  conceptRecBtn.add(recCollar);

  const recWell = new THREE.Mesh(new THREE.CylinderGeometry(0.286, 0.286, 0.064, 40), conceptRecessMat);
  recWell.rotation.x = Math.PI / 2;
  recWell.position.z = 0.002;
  recWell.renderOrder = 25;
  conceptRecBtn.add(recWell);

  const recPlunger = new THREE.Group();
  const capShape = createCircleShape(0.252);
  const capGeo = new THREE.ExtrudeGeometry(capShape, {
    depth: 0.088,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.016,
    bevelSegments: 5,
    curveSegments: 44,
  });
  capGeo.translate(0, 0, -0.025);
  const recCap = new THREE.Mesh(capGeo, conceptVermilionMat);
  recCap.renderOrder = 26;
  recPlunger.add(recCap);

  // Subtle concave machined dimple dish on top of REC key
  const recDish = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.165, 0.014, 36), conceptVermilionDishMat);
  recDish.rotation.x = Math.PI / 2;
  recDish.position.z = 0.079;
  recDish.renderOrder = 27;
  recPlunger.add(recDish);

  // Crisp minimalist white mic emblem
  const micTexUniform = { value: createConceptMicGlyphTexture() };
  const micMat = createSingleTexShaderMat(micTexUniform, conceptAlphaUniform);
  micMat.depthWrite = false;
  const micPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.24), micMat);
  micPlane.position.z = 0.089;
  micPlane.renderOrder = 28;
  recPlunger.add(micPlane);

  conceptRecBtn.add(recPlunger);
  conceptGroup.add(conceptRecBtn);

  // Piece 4 (Bottom-Right): 5-Rib Braun Signal-Orange 4-Stop Category Fader
  const conceptFader = new THREE.Group();
  const fadW = 1.04;
  const fadH = 0.29;
  const fadD = 0.082;
  const fadBase = new THREE.Mesh(makeRoundedBoxGeo(fadW, fadH, fadD, 0.068, 0.012), conceptAluMat);
  fadBase.renderOrder = 30;
  conceptFader.add(fadBase);

  const fadSlot = new THREE.Mesh(makeRoundedBoxGeo(0.84, 0.096, 0.022, 0.044, 0.004), conceptRecessMat);
  fadSlot.position.z = fadD / 2 - 0.004;
  fadSlot.renderOrder = 31;
  conceptFader.add(fadSlot);

  // 4 Calibrated Category Detent Ticks
  const stopXs = [-0.30, -0.10, 0.10, 0.30];
  for (const sx of stopXs) {
    for (const sy of [0.095, -0.095]) {
      const tick = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 0.032), conceptTickMat);
      tick.position.set(sx, sy, fadD / 2 + 0.002);
      tick.renderOrder = 32;
      conceptFader.add(tick);
    }
  }

  const faderThumb = new THREE.Group();
  faderThumb.position.set(stopXs[0], 0, fadD / 2 + 0.036);
  const faderCap = new THREE.Mesh(makeRoundedBoxGeo(0.24, 0.165, 0.072, 0.042, 0.01), conceptOrangeMat);
  faderCap.renderOrder = 33;
  faderThumb.add(faderCap);

  // 5 Physical Extruded Vertical Tactile Grip Ribs on Braun Orange Thumb
  for (let i = -2; i <= 2; i++) {
    const rib = new THREE.Mesh(makeRoundedBoxGeo(0.012, 0.102, 0.016, 0.005, 0.0025), conceptOrangeMat);
    rib.position.set(i * 0.032, 0, 0.038);
    rib.renderOrder = 34;
    faderThumb.add(rib);
  }
  conceptFader.add(faderThumb);
  conceptGroup.add(conceptFader);

  // Sculptural resting poses vs convergence targets (zero XY overlap, stepped Z depth, matching full-UI coordinates!)
  const CONCEPT_PIECES = [
    { obj: conceptCard,   rest: [ 0.06,  0.02, -0.22], target: [ 0.0,   0.18, -0.06], restRot: [ 0.02,  0.06, -0.04], restScale: 1.0, floatAmp: 0.016, phase: 0.2 },
    { obj: conceptVuPod,  rest: [-0.28,  0.60,  0.12], target: [-0.28,  0.85,  0.04], restRot: [ 0.06,  0.10,  0.02], restScale: 1.0, floatAmp: 0.022, phase: 0.9 },
    { obj: conceptToggle, rest: [ 0.50,  0.44,  0.24], target: [ 0.36,  0.84,  0.05], restRot: [ 0.05, -0.14, -0.03], restScale: 1.0, floatAmp: 0.020, phase: 1.8 },
    { obj: conceptRecBtn, rest: [-0.36, -0.18,  0.32], target: [-0.38, -0.92,  0.08], restRot: [-0.04,  0.12,  0.00], restScale: 1.0, floatAmp: 0.024, phase: 2.6 },
    { obj: conceptFader,  rest: [ 0.24, -0.72,  0.20], target: [ 0.14, -0.84,  0.06], restRot: [-0.06, -0.08,  0.02], restScale: 1.0, floatAmp: 0.018, phase: 3.5 },
  ];

  const conceptAllMats = [
    conceptAluMat,
    conceptRecessMat,
    conceptOrangeMat,
    conceptVermilionMat,
    conceptVermilionDishMat,
    conceptPaperEdgeMat,
    conceptLedMat,
  ];

  /* =====================================================================
     5-ACT CHOREOGRAPHY & STATE MACHINE
     ===================================================================== */
  const CHAPTER_CONFIG = {
    0: { // Page 1 · Prologue: Core Concept (razor-sharp assembled Braun instrument + live VU needle)
      rotY: -0.18,
      rotX: 0.04,
      offsetY: 0.0,
      zoom: 1.03,
      defaultExplode: 0.0,
      animDur: 0.0,
    },
    1: { // Page 2 · Core Capture & Offline Reminders (shot-recording.webp)
      rotY: -0.32,
      rotX: 0.06,
      offsetY: 0.0,
      zoom: 1.03,
      defaultExplode: 0.90,
      animDur: 1.35,
    },
    2: { // Page 3 · Big Bang Word Explosion (shot-bigbang.webp)
      rotY: 0.30,
      rotX: 0.06,
      offsetY: 0.0,
      zoom: 1.04,
      defaultExplode: 0.92,
      animDur: 1.30,
    },
    3: { // Page 4 · Film Share Workshop / Collection Strip
      rotY: -0.32,
      rotX: 0.05,
      offsetY: 0.0,
      zoom: 1.03,
      defaultExplode: 0.92,
      animDur: 1.20,
    },
    4: { // Page 5 · Watch & Multi-Device Ecosystem (Dual 3D Obsidian Watch Plaques)
      rotY: -0.12,
      rotX: 0.05,
      offsetY: 0.0,
      zoom: 0.97,
      defaultExplode: 0.0,
      animDur: 1.15,
    },
  };

  let currentChapter =
    window.FlashMemoState && typeof window.FlashMemoState.chapter === 'number'
      ? Math.max(0, Math.min(4, Math.round(window.FlashMemoState.chapter)))
      : 0;
  let currentLang = document.documentElement.lang || 'zh-CN';
  if (!HERO_LIGHT_SRC[currentLang]) currentLang = 'zh-CN';
  let currentTheme = document.getElementById('showcase')?.classList.contains('stage-dark') ? 'dark' : 'light';
  let currentStudioMode =
    window.FlashMemoState && window.FlashMemoState.studioMode === 'collection'
      ? 'collection'
      : 'workshop';
  let currentWatchMode =
    window.FlashMemoState && ['both', 'ultra', 'galaxy'].includes(window.FlashMemoState.watchMode)
      ? window.FlashMemoState.watchMode
      : 'both';
  let conceptOverride =
    window.FlashMemoState && window.FlashMemoState.conceptMode === false
      ? false
      : true;
  let explodeOverride = null;

  let themeTarget = currentTheme === 'dark' ? 1 : 0;
  let themeCurrent = themeTarget;

  const initCfg = CHAPTER_CONFIG[currentChapter] || CHAPTER_CONFIG[0];
  let camRotY = initCfg.rotY;
  let camRotX = initCfg.rotX;
  let camOffsetY = initCfg.offsetY;
  let camZoom = initCfg.zoom;
  let explodeCurrent = initCfg.defaultExplode;
  let watchBlend = currentChapter === 4 ? 1.0 : 0.0;
  let conceptBlend = currentChapter === 0 && conceptOverride ? 1.0 : 0.0;

  // Act conceptual animation state
  let actAnimClock = urlAnimMode === 'mid' ? 0.5 : 99.0;
  let lockAnimMid = urlAnimMode === 'mid';

  function triggerActAnim() {
    lockAnimMid = false;
    actAnimClock = 0.0;
    if (isVisible && !document.hidden) startLoop();
  }

  // Texture loader & cache (NoColorSpace for razor-sharp, zero-washout sRGB!)
  const loader = new THREE.TextureLoader();
  const texCache = new Map();
  let activeTexUrl = '';
  let blendProgress = 1.0;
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
        tex.colorSpace = THREE.NoColorSpace;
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

  function resolveActiveShotUrl() {
    if (currentChapter === 0) {
      return currentTheme === 'dark' ? SHOTS.heroDark : HERO_LIGHT_SRC[currentLang];
    }
    if (currentChapter === 1) return SHOTS.recording;
    if (currentChapter === 2) return SHOTS.bigbang;
    if (currentChapter === 3) {
      return currentStudioMode === 'collection' ? SHOTS.collectionLong : SHOTS.shareWorkshop;
    }
    return HERO_LIGHT_SRC[currentLang];
  }

  function resolveActiveGroupKey() {
    if (currentChapter === 0) return 'home';
    if (currentChapter === 1) return 'recording';
    if (currentChapter === 2) return 'bigbang';
    if (currentChapter === 3) return currentStudioMode === 'collection' ? 'collection' : 'workshop';
    return 'none';
  }

  function resolveCurrentLightboxIndex() {
    if (currentChapter === 0) return currentTheme === 'dark' ? 1 : 0;
    if (currentChapter === 1) return 2;
    if (currentChapter === 2) return 3;
    if (currentChapter === 3) return currentStudioMode === 'collection' ? 5 : 4;
    if (currentChapter === 4) return currentWatchMode === 'galaxy' ? 7 : 6;
    return 0;
  }

  function ensureWatchTexturesLoaded(onBothReady) {
    let loaded = 0;
    const check = () => {
      loaded++;
      if (loaded >= 2 && onBothReady) onBothReady();
    };
    loadTexture(SHOTS.watchUltra, (tex) => {
      watchUltraTexUniform.value = tex;
      check();
    });
    loadTexture(SHOTS.watchGalaxy, (tex) => {
      watchGalaxyTexUniform.value = tex;
      check();
    });
  }

  function reveal3DStage() {
    if (revealed) return;
    revealed = true;
    renderFrame(performance.now());
    stageVisual.classList.add('is-3d-ready');
    setTimeout(() => {
      Object.values(SHOTS).forEach((u) => loadTexture(u));
      ensureWatchTexturesLoaded();
    }, 350);
  }

  function syncTextureAndGroups(immediate = false) {
    const activeKey = resolveActiveGroupKey();
    ALL_GROUPS.forEach((g) => {
      g.targetWeight = g.key === activeKey ? 1 : 0;
      if (immediate || !revealed) {
        g.weight = g.targetWeight;
      }
    });

    if (currentChapter === 4) {
      ensureWatchTexturesLoaded(() => {
        if (!revealed) reveal3DStage();
        if (isVisible && !document.hidden) startLoop();
      });
      return;
    }

    // Prologue Concept Sculpture uses instant procedural PBR materials — reveal immediately on frame 1!
    if (currentChapter === 0 && conceptOverride && !revealed) {
      reveal3DStage();
    }

    const targetUrl = resolveActiveShotUrl();
    if (targetUrl === activeTexUrl && revealed) return;
    activeTexUrl = targetUrl;

    loadTexture(targetUrl, (tex) => {
      if (activeTexUrl !== targetUrl) return;
      if (immediate || !revealed) {
        sharedTexUniforms.uTexPrev.value = tex;
        sharedTexUniforms.uTexCurr.value = tex;
        sharedTexUniforms.uBlend.value = 1.0;
        blendProgress = 1.0;
        reveal3DStage();
      } else {
        sharedTexUniforms.uTexPrev.value = sharedTexUniforms.uTexCurr.value;
        sharedTexUniforms.uTexCurr.value = tex;
        sharedTexUniforms.uBlend.value = 0.0;
        blendProgress = 0.0;
      }
      if (isVisible && !document.hidden) startLoop();
    });
  }

  // Pointer hover parallax + 3D drag rotation + click-to-lightbox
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
      hoverTargetY = ((e.clientX - rect.left) / rect.width - 0.5) * 0.22;
      hoverTargetX = ((e.clientY - rect.top) / rect.height - 0.5) * 0.13;
    }
    if (!isDragging || e.pointerId !== activePointerId) return;
    const dx = e.clientX - lastPointerX;
    const dy = e.clientY - lastPointerY;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    dragTravel += Math.hypot(dx, dy);

    dragTargetY += dx * 0.011;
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
        window.FlashMemoOpenHeroLightbox(resolveCurrentLightboxIndex());
      }
      return;
    }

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

  // Responsive camera framing (avoid redundant setSize wipes & always re-render synchronously after resize!)
  let baseCamDist = 5.15;
  let lastCanvasW = 0;
  let lastCanvasH = 0;
  function resize() {
    const w = Math.max(1, layer.clientWidth);
    const h = Math.max(1, layer.clientHeight);
    if (w === lastCanvasW && h === lastCanvasH) return;
    lastCanvasW = w;
    lastCanvasH = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const fovRad = camera.fov * (Math.PI / 180);
    const fitH = (H * 1.24) / (2 * Math.tan(fovRad / 2));
    const fitW = (W * 1.82) / (2 * Math.tan(fovRad / 2) * camera.aspect);
    baseCamDist = Math.max(4.65, fitH, fitW);
    camera.updateProjectionMatrix();
    if (revealed) renderFrame(performance.now());
  }
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(layer);

  // Smooth watch plaque animation state
  const watchState = {
    ultraX: -0.06, ultraY: 0.47, ultraZ: 0.1, ultraScale: 0.94, ultraOp: 1,
    galaxyX: 0.06, galaxyY: -0.45, galaxyZ: 0.16, galaxyScale: 0.94, galaxyOp: 1,
  };

  let isVisible = true;
  let rafId = 0;
  let lastTs = performance.now();
  const lightRimColor = new THREE.Color(0xffb57d);
  const darkRimColor = new THREE.Color(0xd9681c);

  function renderFrame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;
    const t = now * 0.001;

    // 1. Cross-fade screen texture smoothly
    if (blendProgress < 1.0) {
      blendProgress = Math.min(1.0, blendProgress + dt * 4.0);
      const ease = blendProgress * blendProgress * (3 - 2 * blendProgress);
      sharedTexUniforms.uBlend.value = ease;
    }

    // 2. Smooth theme transition
    const themeRate = 1 - Math.exp(-dt * 6.0);
    themeCurrent += (themeTarget - themeCurrent) * themeRate;
    baseBodyMat.color.copy(lightAluColor).lerp(darkAluColor, themeCurrent);
    rimLight.color.copy(lightRimColor).lerp(darkRimColor, themeCurrent);
    rimLight.intensity = 0.85 + themeCurrent * 0.42;

    // 3. Chapter camera pose, explode & Act 5 Watch Stage blend
    const cfg = CHAPTER_CONFIG[currentChapter] || CHAPTER_CONFIG[0];
    const targetExplode = explodeOverride !== null ? explodeOverride : cfg.defaultExplode;
    const extraExplodeAngle = currentChapter === 0 && targetExplode > 0.65 ? -0.34 : 0;

    const poseRate = 1 - Math.exp(-dt * 5.0);
    camRotY += (cfg.rotY + extraExplodeAngle - camRotY) * poseRate;
    camRotX += (cfg.rotX - camRotX) * poseRate;
    camOffsetY += (cfg.offsetY - camOffsetY) * poseRate;
    camZoom += (cfg.zoom - camZoom) * poseRate;
    explodeCurrent += (targetExplode - explodeCurrent) * (1 - Math.exp(-dt * 5.4));

    const watchTarget = currentChapter === 4 ? 1.0 : 0.0;
    watchBlend += (watchTarget - watchBlend) * (1 - Math.exp(-dt * 7.5));

    const conceptTarget = currentChapter === 0 && conceptOverride ? 1.0 : 0.0;
    conceptBlend += (conceptTarget - conceptBlend) * (1 - Math.exp(-dt * 6.5));
    const conceptEase = conceptBlend * conceptBlend * (3 - 2 * conceptBlend);

    const watchEase = watchBlend * watchBlend * (3 - 2 * watchBlend);
    const phoneVis = Math.max(0, (1.0 - watchEase) * (1.0 - conceptEase));

    // Update Prologue 3D Braun Macro Concept Sculpture (4 CNC controls + cotton paper card)
    conceptGroup.visible = conceptEase > 0.012;
    if (conceptGroup.visible) {
      conceptThemeUniform.value = themeCurrent;
      conceptAlphaUniform.value = conceptEase;
      conceptAluMat.color.copy(lightAluColor).lerp(darkAluColor, themeCurrent);
      conceptPaperEdgeMat.color.copy(edgeColors.paperLight).lerp(edgeColors.paperDark, themeCurrent);
      conceptTickMat.color.setHex(themeCurrent > 0.5 ? 0x8f949e : 0x6f6a60);
      conceptTickMat.opacity = 0.72 * conceptEase;
      conceptGlassMat.opacity = 0.09 * conceptEase;
      for (const m of conceptAllMats) {
        m.opacity = conceptEase;
      }

      const conv = 1 - conceptEase; // 0 = floating sculpture, 1 = converged into full instrument
      for (const item of CONCEPT_PIECES) {
        const hoverFloat = Math.sin(t * 1.25 + item.phase) * item.floatAmp * conceptEase;
        item.obj.position.set(
          item.rest[0] + (item.target[0] - item.rest[0]) * conv,
          item.rest[1] + (item.target[1] - item.rest[1]) * conv + hoverFloat,
          item.rest[2] + (item.target[2] - item.rest[2]) * conv
        );
        item.obj.rotation.set(
          item.restRot[0] * conceptEase,
          item.restRot[1] * conceptEase,
          item.restRot[2] * conceptEase
        );
        const sc = item.restScale * (1 - conv * 0.55);
        item.obj.scale.setScalar(sc);
      }

      // Live mechanical life on the 4 macro hardware controls:
      // 1. VU analog needle gently breathing
      const vuAng = -0.10 + Math.sin(t * 2.1) * 0.34 + Math.sin(t * 4.5) * 0.12 + Math.cos(t * 1.2) * 0.09;
      conceptVuNeedlePivot.rotation.z = -vuAng;

      // 2. 3-rib aluminum toggle subtle breathing glide
      const togPhase = (Math.sin(t * 0.85) + 1) * 0.5;
      const togEase = togPhase * togPhase * (3 - 2 * togPhase);
      togKnob.position.x = -0.02 + togEase * 0.13;
      conceptLedMat.emissiveIntensity = 1.0 + togEase * 1.1;

      // 3. Vermilion concave REC button calm periodic micro-press
      const pressWave = Math.max(0, Math.sin(t * 1.55) - 0.65) / 0.35;
      recPlunger.position.z = -pressWave * pressWave * 0.018;

      // 4. 5-rib Braun-orange fader smoothly stepping across 4 detents with mechanical pause
      const cycle = (t * 0.42) % 6; // 0->1->2->3->2->1->0
      const seg = Math.floor(cycle);
      const localF = cycle - seg;
      // Hold at each detent for first 55%, then spring-glide smoothly to next stop
      const moveF = localF < 0.55 ? 0 : (localF - 0.55) / 0.45;
      const smoothF = moveF * moveF * (3 - 2 * moveF);
      const stopSeq = [0, 1, 2, 3, 2, 1, 0];
      const xA = stopXs[stopSeq[seg]];
      const xB = stopXs[stopSeq[seg + 1]];
      faderThumb.position.x = xA + (xB - xA) * smoothF;
    }

    // Structured 3D encapsulation morph: unfolds smoothly from Concept Sculpture & folds cleanly into Dual Watch Stage
    instrumentRoot.visible = phoneVis > 0.015;
    instrumentRoot.position.z = -watchEase * 1.15 - conceptEase * 0.55;
    instrumentRoot.rotation.y = watchEase * Math.PI * 0.62 - conceptEase * 0.42;
    const phoneScale = (1.0 - watchEase * 0.34) * (1.0 - conceptEase * 0.24);
    instrumentRoot.scale.set(phoneScale, phoneScale * (1.0 - watchEase * 0.14), phoneScale);
    baseBodyMat.opacity = phoneVis;
    baseAlphaUniform.value = phoneVis;
    baseDimUniform.value = explodeCurrent * 0.52;

    // 4. Advance Act Conceptual Transition Animation Progress p ∈ [0, 1]
    const dur = cfg.animDur || 1.2;
    let p = 1.0;
    if (currentChapter >= 1 && dur > 0) {
      if (lockAnimMid) {
        p = 0.46;
      } else if (actAnimClock < dur) {
        actAnimClock = Math.min(dur, actAnimClock + dt);
        p = actAnimClock / dur;
      }
    }

    // 5. Update Functional UI Slabs (Zero double-ghosting when assembled!)
    const groupRate = 1 - Math.exp(-dt * 14.0);
    const rawSlabT = Math.max(0, Math.min(1, (explodeCurrent - 0.02) / 0.16));
    const slabReveal = rawSlabT * rawSlabT * (3 - 2 * rawSlabT);

    for (const entry of ALL_GROUPS) {
      entry.weight += (entry.targetWeight - entry.weight) * groupRate;
      const active = entry.weight > 0.008 && phoneVis > 0.02;
      entry.group.visible = active;
      if (!active) continue;

      const w = entry.weight * phoneVis;
      const slabOpacity = w * slabReveal;
      const liftT = explodeCurrent * entry.weight;

      for (let sIdx = 0; sIdx < entry.slabs.length; sIdx++) {
        const slab = entry.slabs[sIdx];
        const z = slab.minZ * slabReveal + (slab.maxZ - slab.minZ * slabReveal) * liftT;
        slab.slabGroup.position.z = z;

        // Structured thermal paper slide-out from the black roller during Act 2 arrival
        if (entry.key === 'recording' && sIdx === 0) {
          const slideT = Math.min(1, p / 0.78);
          const slideEase = 1 - Math.pow(1 - slideT, 3);
          slab.slabGroup.position.y = -(1 - slideEase) * 0.13;
        } else {
          slab.slabGroup.position.y = 0;
        }

        const showSlab = slabOpacity > 0.01;
        slab.slabBodyMesh.visible = showSlab;
        slab.faceMesh.visible = showSlab;
        slab.alphaUniform.value = slabOpacity;
        slab.slabEdgeMat.opacity = slabOpacity;

        if (slab.edgeKind === 'paper') {
          slab.slabEdgeMat.color.copy(edgeColors.paperLight).lerp(edgeColors.paperDark, themeCurrent);
        } else if (slab.edgeKind === 'alu') {
          slab.slabEdgeMat.color.copy(edgeColors.aluLight).lerp(edgeColors.aluDark, themeCurrent);
        }

        slab.shadowMesh.visible = showSlab;
        slab.shadowMesh.position.set(z * 0.09, -z * 0.11 + slab.slabGroup.position.y * 0.4, Math.max(0.0004, z * 0.08));
        slab.shadowMat.opacity = Math.min(0.48, z * 1.9) * slabOpacity;
      }

      if (entry.key === 'home') {
        homeVuNeedle.nMat.opacity = w;
        homeVuNeedle.capMat.opacity = w;
        homeVuNeedle.pivot.position.z = (slabReveal > 0.01 ? homeVuNeedle.targetSlab.thickness : 0.003) + 0.0045;
        const ang = -0.12 + Math.sin(t * 2.15) * 0.28 + Math.sin(t * 4.7) * 0.11 + Math.cos(t * 1.35) * 0.08;
        homeVuNeedle.pivot.rotation.z = -ang;
      } else if (entry.key === 'recording') {
        recVuNeedle.nMat.opacity = w;
        recVuNeedle.capMat.opacity = w;
        recVuNeedle.pivot.position.z = (slabReveal > 0.01 ? recVuNeedle.targetSlab.thickness : 0.003) + 0.0055;
        // Livelier voice-capture VU oscillation on the large recording meter
        const ang = 0.06 + Math.sin(t * 4.2) * 0.34 + Math.sin(t * 9.3) * 0.14 + Math.cos(t * 2.4) * 0.12;
        recVuNeedle.pivot.rotation.z = -ang;
      }
    }

    // 6. Act 2 Conceptual Animation: Twin TG60 Anodized Reels + 3 Acoustic Pulse Rings
    const recAnimActive = currentChapter === 1 && p < 0.995 && phoneVis > 0.1;
    recAnimGroup.visible = recAnimActive;
    if (recAnimActive) {
      const env = Math.sin(p * Math.PI); // 0 -> 1 (at 0.5) -> 0
      const spoolScale = 0.72 + env * 0.32;
      const spoolSpin = lockAnimMid ? 0.85 + t * 2.4 : p * 5.2 + t * 1.2;
      leftReel.rotation.z = -spoolSpin;
      rightReel.rotation.z = -spoolSpin * 1.05 + 0.4;
      leftReel.scale.setScalar(spoolScale);
      rightReel.scale.setScalar(spoolScale);
      leftReel.position.z = 0.06 + env * 0.16;
      rightReel.position.z = 0.06 + env * 0.16;
      reelMat.opacity = Math.min(1, env * 1.35);
      reelHubMat.opacity = Math.min(1, env * 1.35);
      leftReel.userData.dotMat.opacity = Math.min(1, env * 1.35);
      rightReel.userData.dotMat.opacity = Math.min(1, env * 1.35);

      for (const ring of recPulseRings) {
        const rp = Math.max(0, Math.min(1, (p - ring.phase) / 0.65));
        const rScale = 0.55 + rp * 2.35;
        ring.mesh.scale.setScalar(rScale);
        ring.mat.opacity = Math.sin(rp * Math.PI) * 0.72 * env;
      }
    }

    // 7. Act 3 Conceptual Animation: 12 3D Mechanical Keycaps Exploding & Magnetically Snapping Home
    const bbAnimActive = currentChapter === 2 && p < 0.995 && phoneVis > 0.1;
    bigbangAnimGroup.visible = bbAnimActive;
    if (bbAnimActive) {
      // Burst out fast (0 -> 0.42), magnetic spring return home (0.42 -> 0.95)
      let burstAmt;
      if (p < 0.42) {
        const u = p / 0.42;
        burstAmt = 1 - Math.pow(1 - u, 3);
      } else {
        const u = Math.min(1, (p - 0.42) / 0.52);
        burstAmt = 1 - (u * u * (3 - 2 * u));
      }
      const alphaEnv = p < 0.1 ? p / 0.1 : p > 0.84 ? Math.max(0, (1 - p) / 0.16) : 1.0;

      for (const kc of bigbangKeycaps) {
        kc.mesh.position.set(
          kc.homeX + (kc.burstX - kc.homeX) * burstAmt,
          kc.homeY + (kc.burstY - kc.homeY) * burstAmt,
          0.18 + kc.burstZ * burstAmt
        );
        kc.mesh.rotation.set(
          kc.spinX * burstAmt,
          kc.spinY * burstAmt,
          kc.spinZ * burstAmt
        );
        kc.mat.opacity = alphaEnv;
      }
    }

    // 8. Act 4 Conceptual Animation: 35mm Perforated Darkroom Film Strip Sweeping Across
    const filmAnimActive = currentChapter === 3 && p < 0.995 && phoneVis > 0.1;
    filmAnimGroup.visible = filmAnimActive;
    if (filmAnimActive) {
      // S-curve sweep from left (-1.55) pause at center (0.0) to right (+1.55)
      const centered = p - 0.5;
      const sweepX = (centered * 2.2 + Math.pow(centered * 2.0, 3) * 0.95) * 1.15;
      const env = Math.sin(p * Math.PI);
      filmStripMesh.position.x = sweepX;
      filmStripMesh.rotation.z = -0.06 + centered * 0.08;
      filmGlowMesh.position.x = sweepX;
      filmGlowMesh.rotation.z = filmStripMesh.rotation.z;
      filmStripMat.opacity = Math.min(0.92, env * 1.35);
      filmGlowMat.opacity = env * 0.24;
    }

    // 9. Act 5: Dual 3D Obsidian Watch Stage + Braun-Orange Sync Pulse Arcs
    watchStageGroup.visible = watchBlend > 0.015;
    if (watchStageGroup.visible) {
      const rateW = 1 - Math.exp(-dt * 6.5);
      const uTarget =
        currentWatchMode === 'ultra'
          ? { x: 0, y: 0.03, z: 0.26, s: 1.14, op: 1.0 }
          : currentWatchMode === 'galaxy'
            ? { x: -0.35, y: 0.56, z: -0.45, s: 0.72, op: 0.0 }
            : { x: -0.05, y: 0.48, z: 0.10, s: 0.94, op: 1.0 };

      const gTarget =
        currentWatchMode === 'galaxy'
          ? { x: 0, y: 0.03, z: 0.26, s: 1.16, op: 1.0 }
          : currentWatchMode === 'ultra'
            ? { x: 0.35, y: -0.56, z: -0.45, s: 0.72, op: 0.0 }
            : { x: 0.05, y: -0.44, z: 0.16, s: 0.94, op: 1.0 };

      watchState.ultraX += (uTarget.x - watchState.ultraX) * rateW;
      watchState.ultraY += (uTarget.y - watchState.ultraY) * rateW;
      watchState.ultraZ += (uTarget.z - watchState.ultraZ) * rateW;
      watchState.ultraScale += (uTarget.s - watchState.ultraScale) * rateW;
      watchState.ultraOp += (uTarget.op - watchState.ultraOp) * rateW;

      watchState.galaxyX += (gTarget.x - watchState.galaxyX) * rateW;
      watchState.galaxyY += (gTarget.y - watchState.galaxyY) * rateW;
      watchState.galaxyZ += (gTarget.z - watchState.galaxyZ) * rateW;
      watchState.galaxyScale += (gTarget.s - watchState.galaxyScale) * rateW;
      watchState.galaxyOp += (gTarget.op - watchState.galaxyOp) * rateW;

      const uOp = watchState.ultraOp * watchEase;
      const gOp = watchState.galaxyOp * watchEase;
      const unfoldInv = 1 - watchEase;

      ultraPlaque.group.visible = uOp > 0.015;
      ultraPlaque.group.position.set(
        watchState.ultraX * watchEase,
        watchState.ultraY * watchEase + unfoldInv * 0.08 + Math.sin(t * 1.15) * 0.018,
        watchState.ultraZ - unfoldInv * 0.45
      );
      ultraPlaque.group.scale.setScalar(watchState.ultraScale * (0.72 + watchEase * 0.28));
      ultraPlaque.group.rotation.y = (currentWatchMode === 'both' ? -0.09 : 0) + unfoldInv * 0.58;
      ultraPlaque.frameMat.opacity = uOp;
      ultraPlaque.trimMat.opacity = uOp * 0.85;
      ultraPlaque.pShadowMat.opacity = uOp * 0.45;
      ultraPlaque.alphaUniform.value = uOp;

      galaxyPlaque.group.visible = gOp > 0.015;
      galaxyPlaque.group.position.set(
        watchState.galaxyX * watchEase,
        watchState.galaxyY * watchEase - unfoldInv * 0.08 + Math.cos(t * 1.05) * 0.018,
        watchState.galaxyZ - unfoldInv * 0.45
      );
      galaxyPlaque.group.scale.setScalar(watchState.galaxyScale * (0.72 + watchEase * 0.28));
      galaxyPlaque.group.rotation.y = (currentWatchMode === 'both' ? 0.08 : 0) - unfoldInv * 0.58;
      galaxyPlaque.frameMat.opacity = gOp;
      galaxyPlaque.trimMat.opacity = gOp * 0.85;
      galaxyPlaque.pShadowMat.opacity = gOp * 0.45;
      galaxyPlaque.alphaUniform.value = gOp;

      // Braun-orange sync pulse arcs during Act 5 arrival
      const syncEnv = currentChapter === 4 && p < 0.995 ? Math.sin(p * Math.PI) : 0;
      for (const arc of watchSyncArcs) {
        const ap = Math.max(0, Math.min(1, (p - arc.phase) / 0.78));
        arc.mesh.visible = syncEnv > 0.01;
        arc.mesh.scale.setScalar(0.65 + ap * 1.85);
        arc.mesh.rotation.z = t * 0.7 + ap * 1.4;
        arc.mat.opacity = Math.sin(ap * Math.PI) * 0.75 * watchBlend;
      }
    }

    // 10. Hover parallax + 3D drag spring damping
    const hoverRate = 1 - Math.exp(-dt * 7.2);
    hoverX += (hoverTargetX - hoverX) * hoverRate;
    hoverY += (hoverTargetY - hoverY) * hoverRate;

    const dragRate = 1 - Math.exp(-dt * (isDragging ? 18 : 4.2));
    dragX += (dragTargetX - dragX) * dragRate;
    dragY += (dragTargetY - dragY) * dragRate;

    const floatY = Math.sin(t * 1.1) * 0.028;
    const idleBreathY = Math.sin(t * 0.58) * 0.04;
    const idleBreathX = Math.cos(t * 0.52) * 0.016;

    stagePivot.position.y = floatY + camOffsetY;
    stagePivot.rotation.y = camRotY + idleBreathY + hoverY + dragY;
    stagePivot.rotation.x = camRotX + idleBreathX + hoverX + dragX;

    camera.position.z = baseCamDist / camZoom;

    const shadowScale = 1 - floatY * 1.1;
    floorShadow.scale.set(shadowScale, shadowScale, 1);
    floorShadow.position.y = -H / 2 - 0.17 + camOffsetY * 0.3;
    floorShadowMat.opacity = 0.64 * (1 - watchBlend * 0.35);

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
      { threshold: 0.01 }
    );
    io.observe(showcaseSection);
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && isVisible) startLoop();
  });

  // First-frame priority load AFTER all state variables and resize() are initialized!
  syncTextureAndGroups(true);
  startLoop();

  return {
    setChapter(idx) {
      const clamped = Math.max(0, Math.min(4, Number(idx) || 0));
      const changed = clamped !== currentChapter;
      currentChapter = clamped;
      explodeOverride = null;
      if (changed && clamped >= 1 && !lockAnimMid) {
        actAnimClock = 0.0;
      }
      syncTextureAndGroups(false);
      if (isVisible && !document.hidden) startLoop();
    },
    setTheme(mode) {
      currentTheme = mode === 'dark' ? 'dark' : 'light';
      themeTarget = currentTheme === 'dark' ? 1 : 0;
      syncTextureAndGroups(false);
      if (isVisible && !document.hidden) startLoop();
    },
    setLang(lang) {
      const normalized = HERO_LIGHT_SRC[lang] ? lang : 'zh-CN';
      currentLang = normalized;
      syncTextureAndGroups(false);
      if (isVisible && !document.hidden) startLoop();
    },
    setExplode(flag) {
      explodeOverride = flag ? 1.0 : 0.0;
      if (isVisible && !document.hidden) startLoop();
    },
    setConceptMode(flag) {
      conceptOverride = Boolean(flag);
      if (!conceptOverride) {
        explodeOverride = 0.0;
      }
      syncTextureAndGroups(false);
      if (isVisible && !document.hidden) startLoop();
    },
    setStudioMode(mode) {
      currentStudioMode = mode === 'collection' ? 'collection' : 'workshop';
      syncTextureAndGroups(false);
      if (isVisible && !document.hidden) startLoop();
    },
    setWatchMode(mode) {
      currentWatchMode = ['both', 'ultra', 'galaxy'].includes(mode) ? mode : 'both';
      if (isVisible && !document.hidden) startLoop();
    },
    replayActAnim() {
      triggerActAnim();
    },
    getCurrentLightboxIndex() {
      return resolveCurrentLightboxIndex();
    },
  };
}

function initAcousticBackdrop() {
  const section = document.getElementById('acousticRibbon');
  const canvas = document.getElementById('acoustic3dCanvas');
  if (!section || !canvas) return;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: 'low-power',
    });
  } catch (_) {
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40);
  camera.position.set(0, 0.65, 7.6);
  camera.lookAt(0, 0, 0);

  const COUNT = 44;
  const barGeo = new THREE.BoxGeometry(0.052, 1.0, 0.052);
  const barMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.85,
  });
  const mesh = new THREE.InstancedMesh(barGeo, barMat, COUNT);
  scene.add(mesh);

  const dummy = new THREE.Object3D();
  const baseColor = new THREE.Color(0x3a404c);
  const midColor = new THREE.Color(0x707786);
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

    const span = 12.6;
    for (let i = 0; i < COUNT; i++) {
      const frac = i / (COUNT - 1);
      const x = (frac - 0.5) * span;
      const z = -Math.pow((frac - 0.5) * 2, 2) * 1.1;

      const distFocus = Math.abs(i - focusIdx);
      const focusBoost = Math.exp(-(distFocus * distFocus) / 18);

      const waveA = Math.sin(i * 0.34 + t * 1.1 + scrollPhase);
      const waveB = Math.cos(i * 0.19 - t * 0.72);
      const envelope = 0.35 + 0.65 * Math.sin(frac * Math.PI);
      const h = (0.3 + Math.abs(waveA * 0.55 + waveB * 0.45) * 1.15 + focusBoost * 0.65) * envelope;

      dummy.position.set(x, -0.15 + h * 0.14, z);
      dummy.scale.set(1, h, 1);
      dummy.rotation.y = (frac - 0.5) * 0.22;
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      const crest = Math.min(1, Math.max(0, (h - 0.52) * 0.85 + focusBoost * 0.55));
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
  const showcaseController = initShowcase3D();
  if (showcaseController) {
    window.FlashMemo3D = showcaseController;
    if (window.FlashMemoState) {
      if (window.FlashMemoState.lang) showcaseController.setLang(window.FlashMemoState.lang);
      if (window.FlashMemoState.theme) showcaseController.setTheme(window.FlashMemoState.theme);
      if (typeof window.FlashMemoState.chapter === 'number') {
        showcaseController.setChapter(window.FlashMemoState.chapter);
      }
      if (window.FlashMemoState.studioMode) {
        showcaseController.setStudioMode(window.FlashMemoState.studioMode);
      }
      if (window.FlashMemoState.watchMode) {
        showcaseController.setWatchMode(window.FlashMemoState.watchMode);
      }
      if (typeof window.FlashMemoState.conceptMode === 'boolean') {
        showcaseController.setConceptMode(window.FlashMemoState.conceptMode);
      }
    }
  }
  initAcousticBackdrop();
}
