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

const urlFilmParam = (() => {
  try {
    const f = new URLSearchParams(window.location.search).get('film');
    return f !== null && /^[0-3]$/.test(f) ? Number(f) : null;
  } catch (_) {
    return null;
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

function createConceptCardTexture(isDark, spineHex = '#d9681c', cardCode = 'NO. 01  ·  VOICE CARD', durationLabel = '00:14') {
  const w = 768;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Archival cotton paper or obsidian slate
  ctx.fillStyle = isDark ? '#1d212a' : '#f8f5ec';
  ctx.fillRect(0, 0, w, h);

  // Subtle cotton paper grain (deterministic micro-texture)
  ctx.save();
  ctx.globalAlpha = isDark ? 0.025 : 0.024;
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 3600; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#000000';
    ctx.fillRect(rand() * w, rand() * h, 2, 2);
  }
  ctx.restore();

  // Signature Braun colored left book-spine
  ctx.fillStyle = spineHex;
  ctx.fillRect(0, 0, 58, h);

  // Delicate top thermal-receipt perforation micro-notches
  ctx.fillStyle = isDark ? 'rgba(0,0,0,0.38)' : 'rgba(27,30,35,0.12)';
  for (let px = 78; px < w - 26; px += 22) {
    ctx.beginPath();
    ctx.arc(px, 14, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Micro architectural header
  ctx.fillStyle = isDark ? 'rgba(244,241,234,0.48)' : 'rgba(27,30,35,0.46)';
  ctx.font = '600 23px ui-monospace, "SF Mono", Menlo, sans-serif';
  ctx.fillText(cardCode, 102, 108);
  ctx.textAlign = 'right';
  ctx.fillText(durationLabel, w - 68, 108);
  ctx.textAlign = 'left';

  // Top hairline
  ctx.fillStyle = isDark ? 'rgba(244,241,234,0.1)' : 'rgba(27,30,35,0.1)';
  ctx.fillRect(102, 142, w - 170, 2);

  // Abstract Swiss typographic lines (pure design concept, NOT a screenshot!)
  const barColor = isDark ? 'rgba(244,241,234,0.16)' : 'rgba(27,30,35,0.12)';
  const widths = [490, 440, 520, 380, 460, 290];
  widths.forEach((bw, idx) => {
    ctx.fillStyle = idx === 0 ? (isDark ? 'rgba(244,241,234,0.28)' : 'rgba(27,30,35,0.22)') : barColor;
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
    ctx.fillStyle = idx < 9 ? spineHex : isDark ? 'rgba(244,241,234,0.25)' : 'rgba(27,30,35,0.22)';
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
  // Dedicated per-act texture uniforms so Act 2 (Recording) & Act 4 (Film Workshop) NEVER inherit dark crossfade frames from Act 3 (Big Bang)!
  const recTexUniform = { value: placeholderTex };
  const workshopTexUniform = { value: placeholderTex };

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
      tilt = [0, 0, 0],
      shiftXY = [0, 0],
      explodeScale = 1.0,
      hideWhenExploded = false,
      dedicatedTexUniform = null,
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
    const faceMat = dedicatedTexUniform
      ? createSingleTexShaderMat(dedicatedTexUniform, alphaUniform)
      : createCrossfadeShaderMat(sharedTexUniforms, {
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
      tilt,
      shiftXY,
      explodeScale,
      hideWhenExploded,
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
    // Tier 2 (Upper-Mid Plane z = -0.35): Thermal Printout Paper (clean air corridor BELOW twin TG60 tape reels!)
    createUiSlab({ x0: 0.0389, x1: 0.9600, y0: 0.5084, y1: 0.7365, radius: 0.026, thickness: 0.028, minZ: 0.010, maxZ: -0.35, edgeKind: 'paper', shadowScale: 1.14, tilt: [0, 0, 0], shiftXY: [0.0, 0.59], explodeScale: 1.14, dedicatedTexUniform: recTexUniform }),
    // Tier 3 (Lower-Mid Plane z = +0.22): Independent Pure Single-Needle CNC Analog VU Meter (0 static screenshot needle!)
    createUiSlab({ x0: 0.3533, x1: 0.9422, y0: 0.7746, y1: 0.9015, radius: 0.024, thickness: 0.034, minZ: 0.014, maxZ: 0.22, edgeKind: 'alu', shadowScale: 1.15, tilt: [0, 0, 0], shiftXY: [-0.14, 0.50], explodeScale: 1.32, dedicatedTexUniform: recTexUniform }),
    // Hidden when exploded (replaced by 3 truly independent floating 3D ET66 keycaps — ZERO connecting tray!)
    createUiSlab({ x0: 0.0500, x1: 0.9511, y0: 0.9080, y1: 0.9750, radius: 0.028, thickness: 0.032, minZ: 0.018, maxZ: 0.25, edgeKind: 'vermilion', shadowScale: 1.16, tilt: [0, 0, 0], shiftXY: [0, 0], hideWhenExploded: true, dedicatedTexUniform: recTexUniform }),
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
    // Fades out cleanly when exploded so pure 3D word keycaps float in open air with zero flat screenshot behind!
    createUiSlab({ x0: 0.0556, x1: 0.9444, y0: 0.1949, y1: 0.3604, radius: 0.026, thickness: 0.024, minZ: 0.014, maxZ: 0.12, edgeKind: 'orange', shadowScale: 1.14, tilt: [0, 0, 0], shiftXY: [0, 0], hideWhenExploded: true }),
    // Hidden when exploded (replaced by 4 truly independent floating 3D ET66 function keycaps — ZERO connecting panel!)
    createUiSlab({ x0: 0.0300, x1: 0.9722, y0: 0.8922, y1: 0.9483, radius: 0.022, thickness: 0.028, minZ: 0.012, maxZ: 0.22, edgeKind: 'alu', shadowScale: 1.14, tilt: [0, 0, 0], shiftXY: [0, 0], hideWhenExploded: true }),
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

  function createKeycapFaceTexture(word, isOrange) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 120;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = isOrange ? '#fffaf4' : '#ebe7df';
    ctx.font = '600 44px -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans CJK SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(word, c.width / 2, c.height / 2 + 2);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }

  const BIGBANG_WORDS_BY_LANG = {
    'zh-CN': ['周五', '下午', '三点', '去', '美术馆', '看博朗', '设计', '展', '记得', '带上', '胶片', '机'],
    'zh-TW': ['週五', '下午', '三點', '去', '美術館', '看百靈', '設計', '展', '記得', '帶上', '底片', '機'],
    'en': ['Fri', '3 PM', 'Visit', 'The', 'Braun', 'Design', 'Show', 'At', 'Museum', 'Bring', 'Film', 'Cam'],
  };
  const orangeKeyIndices = new Set([4, 5, 6, 7]);
  const bigbangKeycaps = [];
  const bbOriginX = 0;
  const bbOriginY = (0.5 - (0.1949 + 0.3604) * 0.5) * H; // exact center of Big Bang matrix

  for (let i = 0; i < 12; i++) {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const isOrange = orangeKeyIndices.has(i);
    const kGroup = new THREE.Group();
    const kMat = new THREE.MeshStandardMaterial({
      color: isOrange ? 0xd9681c : 0x22262e,
      metalness: isOrange ? 0.22 : 0.42,
      roughness: isOrange ? 0.34 : 0.38,
      envMapIntensity: 1.15,
      transparent: true,
      opacity: 0.0,
    });
    const kMesh = new THREE.Mesh(keycapGeo, kMat);
    kMesh.renderOrder = 75 + i * 2;
    kGroup.add(kMesh);

    const labelAlpha = { value: 0.0 };
    const labelTex = { value: createKeycapFaceTexture(BIGBANG_WORDS_BY_LANG['zh-CN'][i], isOrange) };
    const labelMat = createSingleTexShaderMat(labelTex, labelAlpha);
    labelMat.depthWrite = false;
    const labelPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.155, 0.072), labelMat);
    labelPlane.position.z = 0.0258;
    labelPlane.renderOrder = 76 + i * 2;
    kGroup.add(labelPlane);

    bigbangAnimGroup.add(kGroup);

    const homeX = bbOriginX + (col - 1.5) * 0.205;
    const homeY = bbOriginY + (1 - row) * 0.102;
    // Wide-open architectural exploded grid: generous breathing corridors + 1.0-unit dual-plane Z separation!
    const openX = (col - 1.5) * 0.35;
    const openY = 0.48 - row * 0.26;
    const targetZ = isOrange ? 0.55 : -0.45;

    bigbangKeycaps.push({
      mesh: kGroup,
      mat: kMat,
      labelAlpha,
      labelTex,
      idx: i,
      col,
      row,
      isOrange,
      homeX,
      homeY,
      openX,
      openY,
      targetZ,
      wavePhase: col * 0.52 + row * 0.44,
    });
  }

  /* =====================================================================
     ACT 4 (FILM WORKSHOP): ZERO PHONE SHELL — 3 WIDE PARALLEL DARKROOM PLANES
     Back (z = -0.75): 35mm Film Strip | Mid (z = +0.05): Kodak Card | Front (z = +0.85): 01-08 Orange Fader
     ===================================================================== */
  const workshopGroup = new THREE.Group();
  instrumentRoot.add(workshopGroup);
  const workshopSlabs = [
    // Hidden in exploded workshop mode (replaced by 4-Style Live Dynamic Film Card Gallery synced 1:1 with the 01-08 Braun-Orange Fader!)
    createUiSlab({ x0: 0.062, x1: 0.938, y0: 0.318, y1: 0.678, radius: 0.024, thickness: 0.032, minZ: 0.018, maxZ: 0.05, edgeKind: 'slate', shadowScale: 1.15, tilt: [0, 0, 0], shiftXY: [0.0, 0.18], explodeScale: 1.32, hideWhenExploded: true, dedicatedTexUniform: workshopTexUniform }),
    // Hidden in exploded mode (replaced by dedicated 3D CNC 01-08 Braun-Orange Darkroom Fader on Front Plane z = +0.85!)
    createUiSlab({ x0: 0.030, x1: 0.970, y0: 0.855, y1: 0.915, radius: 0.024, thickness: 0.026, minZ: 0.014, maxZ: 0.25, edgeKind: 'orange', shadowScale: 1.15, tilt: [0, 0, 0], shiftXY: [0, 0], hideWhenExploded: true, dedicatedTexUniform: workshopTexUniform }),
  ];
  workshopSlabs.forEach((s) => workshopGroup.add(s.container));

  const collectionGroup = new THREE.Group();
  instrumentRoot.add(collectionGroup);
  const collectionSlabs = [
    createUiSlab({ x0: 0.060, x1: 0.940, y0: 0.180, y1: 0.780, radius: 0.026, thickness: 0.028, minZ: 0.016, maxZ: 0.05, edgeKind: 'paper', shadowScale: 1.14, tilt: [0, 0, 0], shiftXY: [0.0, 0.08], explodeScale: 1.14 }),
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
     ACT 5 (WATCH & ECOSYSTEM): TRUE SCULPTED 3D DUAL SMARTWATCHES
     Left: Apple Watch Ultra (Natural Titanium + Crown Guard + Orange Action Button + Modular Ultra)
     Right: Samsung Galaxy Watch5 Pro (Dark Titanium + Concave Bezel + Live Day/Night Braun BN0032 + 3D Hands)
     ===================================================================== */
  const watchStageGroup = new THREE.Group();
  watchStageGroup.visible = false;
  stagePivot.add(watchStageGroup);

  const watchUltraTexUniform = { value: placeholderTex };
  const watchGalaxyTexUniform = { value: placeholderTex };

  // Helper: Sculpted Ergonomic Curved 3D Watch Strap (Watertight beveled ExtrudeGeometry arcing along -Z)
  function createCurvedStrapGeo(width, thickness, arcLen, arcDrop, dir = 1) {
    const N = 14;
    const outerPts = [];
    const innerPts = [];
    const halfT = thickness * 0.5;
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const py = u * arcLen * dir;
      const pz = -0.012 - Math.pow(u, 1.68) * arcDrop;
      // Tangent along curve (dz/du, dy/du)
      const dz = -1.68 * Math.pow(Math.max(0.001, u), 0.68) * arcDrop;
      const dy = arcLen * dir;
      const len = Math.hypot(dz, dy) || 1;
      // Outward normal pointing toward +Z / outward
      let nz = dy / len;
      let ny = -dz / len;
      if (dir < 0) {
        nz = -nz;
        ny = -ny;
      }
      // Subtle thickness taper near strap tip
      const taper = 1 - u * 0.22;
      outerPts.push([pz + nz * halfT * taper, py + ny * halfT * taper]);
      innerPts.push([pz - nz * halfT * taper, py - ny * halfT * taper]);
    }
    const shape = new THREE.Shape();
    shape.moveTo(outerPts[0][0], outerPts[0][1]);
    for (let i = 1; i <= N; i++) shape.lineTo(outerPts[i][0], outerPts[i][1]);
    for (let i = N; i >= 0; i--) shape.lineTo(innerPts[i][0], innerPts[i][1]);
    shape.closePath();

    const bevel = Math.min(0.008, thickness * 0.22);
    const coreW = Math.max(0.04, width - bevel * 2);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: coreW,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 3,
      curveSegments: 12,
    });
    geo.translate(0, 0, -coreW * 0.5);
    // Map 2D (x=Z, y=Y, z=X) -> 3D (X, Y, Z)
    geo.rotateY(-Math.PI / 2);
    return geo;
  }

  // Helper: Hollow Squircle Raised Display Guard Bezel (for Apple Watch Ultra)
  function createHollowSquircleGeo(ow, oh, orad, iw, ih, irad, depth, bevel = 0.006) {
    const outer = createRoundedRectShape(ow, oh, orad);
    const hole = new THREE.Path();
    const x = -iw / 2;
    const y = -ih / 2;
    const r = Math.min(irad, iw / 2, ih / 2);
    // Clockwise path for inner cutout
    hole.moveTo(x + r, y);
    hole.quadraticCurveTo(x, y, x, y + r);
    hole.lineTo(x, y + ih - r);
    hole.quadraticCurveTo(x, y + ih, x + r, y + ih);
    hole.lineTo(x + iw - r, y + ih);
    hole.quadraticCurveTo(x + iw, y + ih, x + iw, y + ih - r);
    hole.lineTo(x + iw, y + r);
    hole.quadraticCurveTo(x + iw, y, x + iw - r, y);
    hole.closePath();
    outer.holes.push(hole);

    const geo = new THREE.ExtrudeGeometry(outer, {
      depth: Math.max(0.004, depth - bevel * 2),
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 3,
      curveSegments: 24,
    });
    geo.translate(0, 0, bevel);
    return geo;
  }

  // High-DPI Modular Ultra Braun 3-Slot Watchface CanvasTexture (trilingual, NoColorSpace -> crisp OLED blacks!)
  function createUltraWatchfaceTex(lang) {
    const cw = 768;
    const ch = 944;
    const c = document.createElement('canvas');
    c.width = cw;
    c.height = ch;
    const ctx = c.getContext('2d');

    // Deep jet OLED background
    ctx.fillStyle = '#07080b';
    ctx.fillRect(0, 0, cw, ch);

    // Subtle Modular Ultra perimeter altitude/minute ticks
    ctx.save();
    ctx.strokeStyle = 'rgba(217, 104, 28, 0.36)';
    ctx.lineWidth = 3;
    const m = 24;
    for (let i = 0; i < 24; i++) {
      const tx = m + 64 + (i / 23) * (cw - (m + 64) * 2);
      ctx.beginPath();
      ctx.moveTo(tx, m);
      ctx.lineTo(tx, m + (i % 4 === 0 ? 14 : 8));
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(tx, ch - m);
      ctx.lineTo(tx, ch - m - (i % 4 === 0 ? 14 : 8));
      ctx.stroke();
    }
    ctx.restore();

    // Top tiny Braun orange status line
    const topLabel = lang === 'en' ? 'FLASH MEMO · REC' : lang === 'zh-TW' ? '留聲閃記 · 待命' : '留声闪记 · 待命';
    ctx.fillStyle = '#d9681c';
    ctx.beginPath();
    ctx.arc(76, 86, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(244, 240, 232, 0.72)';
    ctx.font = '600 28px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(topLabel, 100, 88);

    // Crisp digital Modular Ultra time "09:41"
    ctx.fillStyle = '#faf8f4';
    ctx.font = '700 184px -apple-system, BlinkMacSystemFont, "SF Pro Rounded", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('09:41', cw / 2, 238);

    // Middle Braun-style Voice Memo Card with Vermilion Spine
    const cardX = 58;
    const cardY = 374;
    const cardW = cw - 116;
    const cardH = 224;
    ctx.fillStyle = '#14171e';
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, 32);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Vermilion vertical category spine
    ctx.fillStyle = '#cd3726';
    ctx.beginPath();
    ctx.roundRect(cardX + 18, cardY + 24, 14, cardH - 48, 7);
    ctx.fill();

    const cardTag = lang === 'en' ? 'REMINDER · 15:00' : lang === 'zh-TW' ? '待辦提醒 · 15:00' : '待办提醒 · 15:00';
    const cardBody =
      lang === 'en'
        ? 'Product review with studio'
        : lang === 'zh-TW'
          ? '下午三點確認視覺稿'
          : '下午三点确认视觉稿';
    ctx.fillStyle = '#f08642';
    ctx.font = '700 28px ui-monospace, "SF Mono", Menlo, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(cardTag, cardX + 54, cardY + 62);

    ctx.fillStyle = '#f5f2ea';
    ctx.font = '600 42px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText(cardBody, cardX + 54, cardY + 122);

    // Acoustic mini waveform inside card
    const waveBars = [14, 24, 38, 18, 44, 30, 22, 40, 28, 16, 34, 26, 20, 14];
    for (let i = 0; i < waveBars.length; i++) {
      const bx = cardX + 54 + i * 24;
      const bh = waveBars[i];
      ctx.fillStyle = i >= 3 && i <= 8 ? '#d9681c' : 'rgba(245, 242, 234, 0.34)';
      ctx.beginPath();
      ctx.roundRect(bx, cardY + 180 - bh * 0.5, 10, bh, 5);
      ctx.fill();
    }

    // Bottom 3 Modular Ultra Complications (Vermilion REC / 06 Ring / 22° Weather)
    const compY = 746;
    const compR = 88;
    const compXs = [156, cw / 2, cw - 156];

    // Comp 1: Vermilion Instant REC Mic Button
    ctx.fillStyle = '#cd3726';
    ctx.beginPath();
    ctx.arc(compXs[0], compY, compR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fffbf6';
    ctx.beginPath();
    ctx.roundRect(compXs[0] - 18, compY - 46, 36, 56, 18);
    ctx.fill();
    ctx.strokeStyle = '#fffbf6';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(compXs[0], compY - 8, 34, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(compXs[0], compY + 26);
    ctx.lineTo(compXs[0], compY + 46);
    ctx.moveTo(compXs[0] - 20, compY + 46);
    ctx.lineTo(compXs[0] + 20, compY + 46);
    ctx.stroke();

    // Comp 2: 06 Daily Capsules Progress Ring
    ctx.fillStyle = '#15181f';
    ctx.beginPath();
    ctx.arc(compXs[1], compY, compR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(compXs[1], compY, compR - 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#d9681c';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(compXs[1], compY, compR - 14, -Math.PI * 0.5, Math.PI * 0.78);
    ctx.stroke();
    ctx.fillStyle = '#faf8f4';
    ctx.font = '700 54px -apple-system, BlinkMacSystemFont, "SF Pro Rounded", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('06', compXs[1], compY - 4);
    ctx.fillStyle = 'rgba(245, 242, 234, 0.56)';
    ctx.font = '600 22px ui-monospace, "SF Mono", Menlo, sans-serif';
    ctx.fillText(lang === 'en' ? 'NOTES' : lang === 'zh-TW' ? '則' : '条', compXs[1], compY + 38);

    // Comp 3: 22° Swiss Weather Gauge
    ctx.fillStyle = '#15181f';
    ctx.beginPath();
    ctx.arc(compXs[2], compY, compR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(compXs[2], compY, compR - 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#faf8f4';
    ctx.font = '650 56px -apple-system, BlinkMacSystemFont, "SF Pro Rounded", sans-serif';
    ctx.fillText('22°', compXs[2] + 4, compY - 2);
    ctx.fillStyle = '#f2c21a';
    ctx.beginPath();
    ctx.arc(compXs[2], compY + 42, 10, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    return tex;
  }

  // High-DPI Native Braun BN0032 Circular Dial CanvasTexture (Day: Ceramic Ivory / Night: Vinyl Obsidian)
  function createGalaxyBraunDialTex(isDark, lang) {
    const size = 1024;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const cx = size / 2;
    const cy = size / 2;

    // Ceramic Ivory vs Matte Vinyl Obsidian dial surface
    const bgGrad = ctx.createRadialGradient(cx, cy - 80, 40, cx, cy, size * 0.52);
    if (isDark) {
      bgGrad.addColorStop(0, '#181b21');
      bgGrad.addColorStop(1, '#0d0f13');
    } else {
      bgGrad.addColorStop(0, '#f7f3ea');
      bgGrad.addColorStop(1, '#e8e2d5');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, size, size);

    const ink = isDark ? '#f2efe8' : '#181a1f';
    const subInk = isDark ? 'rgba(242, 239, 232, 0.45)' : 'rgba(24, 26, 31, 0.46)';
    const accent = isDark ? '#f2c21a' : '#cd3726';

    // Outer precision 60-minute track (Dieter Rams BN0032 geometry)
    for (let i = 0; i < 60; i++) {
      const ang = (i / 60) * Math.PI * 2 - Math.PI / 2;
      const isHour = i % 5 === 0;
      const rOut = 456;
      const rIn = isHour ? 404 : 426;
      ctx.strokeStyle = isHour ? ink : subInk;
      ctx.lineWidth = isHour ? 11 : 4.5;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * rIn, cy + Math.sin(ang) * rIn);
      ctx.lineTo(cx + Math.cos(ang) * rOut, cy + Math.sin(ang) * rOut);
      ctx.stroke();
    }

    // Minimalist Helvetica / Swiss numerals 12, 3, 6, 9
    ctx.fillStyle = ink;
    ctx.font = '600 72px -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('12', cx, cy - 332);
    ctx.fillText('3', cx + 332, cy + 4);
    ctx.fillText('6', cx, cy + 336);
    ctx.fillText('9', cx - 332, cy + 4);

    // Subtle 24-hour inner ring ticks (authentic BN0032 industrial instrument cue)
    ctx.fillStyle = subInk;
    ctx.font = '500 28px ui-monospace, "SF Mono", Menlo, sans-serif';
    const innerNums = [
      ['13', 1], ['14', 2], ['16', 4], ['17', 5],
      ['19', 7], ['20', 8], ['22', 10], ['23', 11],
    ];
    for (const [label, hr] of innerNums) {
      const ang = (hr / 12) * Math.PI * 2 - Math.PI / 2;
      ctx.fillText(label, cx + Math.cos(ang) * 268, cy + Math.sin(ang) * 268);
    }

    // Top minimalist wordmark (NOTE: zero '博朗' in zh-TW!)
    ctx.fillStyle = ink;
    ctx.font = '700 34px -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif';
    ctx.fillText('FLASH MEMO', cx, cy - 178);
    ctx.fillStyle = subInk;
    ctx.font = '600 21px ui-monospace, "SF Mono", Menlo, sans-serif';
    const subTag = lang === 'zh-TW' ? '百靈 · BN0032' : lang === 'en' ? 'WEAR OS · BN0032' : '博朗 · BN0032';
    ctx.fillText(subTag, cx, cy - 138);

    // 6 o'clock Date Window + Iconic Braun Accent Chevron
    ctx.fillStyle = isDark ? '#20242d' : '#ffffff';
    ctx.beginPath();
    ctx.roundRect(cx - 40, cy + 148, 80, 56, 10);
    ctx.fill();
    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.16)' : 'rgba(24,26,31,0.18)';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = ink;
    ctx.font = '700 34px ui-monospace, "SF Mono", Menlo, sans-serif';
    ctx.fillText('26', cx, cy + 178);

    // Signature Braun accent triangle chevron right above date window
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 138);
    ctx.lineTo(cx - 14, cy + 114);
    ctx.lineTo(cx + 14, cy + 114);
    ctx.closePath();
    ctx.fill();

    // Subtle REC ready pill at 9:30 / left balance
    ctx.fillStyle = '#cd3726';
    ctx.beginPath();
    ctx.arc(cx - 156, cy, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = subInk;
    ctx.font = '700 22px ui-monospace, "SF Mono", Menlo, sans-serif';
    ctx.fillText('REC', cx - 114, cy + 1);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    return tex;
  }

  // ---- WATCH 1: SCULPTED 3D APPLE WATCH ULTRA ----
  const ultraWatch3D = (() => {
    const group = new THREE.Group();
    const allMats = [];
    const regMat = (m, baseOpacity = 1.0) => {
      m.transparent = true;
      m.opacity = 0.0;
      allMats.push({ mat: m, baseOpacity });
      return m;
    };

    const tiMat = regMat(new THREE.MeshStandardMaterial({
      color: 0xcbc4b8,
      metalness: 0.88,
      roughness: 0.28,
      envMapIntensity: 1.42,
    }));
    const tiBrightMat = regMat(new THREE.MeshStandardMaterial({
      color: 0xddd7cc,
      metalness: 0.92,
      roughness: 0.19,
      envMapIntensity: 1.48,
    }));
    const ceramicBackMat = regMat(new THREE.MeshStandardMaterial({
      color: 0x16191f,
      metalness: 0.28,
      roughness: 0.2,
      envMapIntensity: 1.2,
    }));
    const sensorDotMat = regMat(new THREE.MeshStandardMaterial({
      color: 0x1d5b42,
      emissive: 0x0f3b29,
      emissiveIntensity: 0.6,
      metalness: 0.3,
      roughness: 0.18,
    }));
    const actionOrangeMat = regMat(new THREE.MeshStandardMaterial({
      color: 0xea541a,
      emissive: 0x451404,
      emissiveIntensity: 0.18,
      metalness: 0.24,
      roughness: 0.3,
      envMapIntensity: 1.25,
    }));
    const strapMat = regMat(new THREE.MeshStandardMaterial({
      color: 0x353941,
      metalness: 0.06,
      roughness: 0.86,
      envMapIntensity: 0.65,
    }));
    const strapStripeMat = regMat(new THREE.MeshStandardMaterial({
      color: 0xd9681c,
      metalness: 0.08,
      roughness: 0.72,
    }));
    const screenGlassMat = regMat(new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.04,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.25,
      depthWrite: false,
    }), 0.065);

    const uw = 0.70;
    const uh = 0.86;
    const ud = 0.20;

    // Main CNC Brushed Titanium Squircle Case
    const caseMesh = new THREE.Mesh(makeRoundedBoxGeo(uw, uh, ud, 0.175, 0.03), tiMat);
    caseMesh.renderOrder = 14;
    group.add(caseMesh);

    // Raised Titanium Display Guard Lip
    const guardGeo = createHollowSquircleGeo(uw - 0.02, uh - 0.02, 0.165, uw - 0.115, uh - 0.115, 0.122, 0.026, 0.006);
    const guardMesh = new THREE.Mesh(guardGeo, tiBrightMat);
    guardMesh.position.z = ud * 0.5 - 0.004;
    guardMesh.renderOrder = 18;
    group.add(guardMesh);

    // Recessed Flat OLED Display + Modular Ultra Braun Face
    const faceAlpha = { value: 0.0 };
    const faceTex = { value: createUltraWatchfaceTex('zh-CN') };
    const faceGeo = createSliceFaceGeo(uw - 0.105, uh - 0.105, 0.118, 0, 1, 0, 1, false);
    const faceMat = createSingleTexShaderMat(faceTex, faceAlpha);
    const faceMesh = new THREE.Mesh(faceGeo, faceMat);
    faceMesh.position.z = ud * 0.5 + 0.008;
    faceMesh.renderOrder = 16;
    group.add(faceMesh);

    const glassMesh = new THREE.Mesh(faceGeo, screenGlassMat);
    glassMesh.position.z = ud * 0.5 + 0.015;
    glassMesh.renderOrder = 20;
    group.add(glassMesh);

    // Domed Ceramic Optical Heart-Rate Caseback (-Z)
    const backPlate = new THREE.Mesh(makeRoundedBoxGeo(uw * 0.78, uh * 0.78, 0.036, 0.15, 0.014), ceramicBackMat);
    backPlate.position.z = -ud * 0.5 - 0.012;
    backPlate.renderOrder = 13;
    group.add(backPlate);

    const sensorDome = new THREE.Mesh(new THREE.SphereGeometry(0.165, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.48), ceramicBackMat);
    sensorDome.rotation.x = -Math.PI / 2;
    sensorDome.scale.set(1, 0.34, 1);
    sensorDome.position.z = -ud * 0.5 - 0.022;
    sensorDome.renderOrder = 13;
    group.add(sensorDome);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.008, 16), sensorDotMat);
      dot.rotation.x = Math.PI / 2;
      dot.position.set(Math.cos(a) * 0.072, Math.sin(a) * 0.072, -ud * 0.5 - 0.056);
      dot.renderOrder = 14;
      group.add(dot);
    }

    // Right Side: Iconic Protruding Titanium Crown Guard Bridge
    const crownGuard = new THREE.Mesh(makeRoundedBoxGeo(0.095, 0.52, ud * 0.86, 0.044, 0.014), tiMat);
    crownGuard.position.set(uw * 0.5 + 0.026, -0.02, -0.006);
    crownGuard.renderOrder = 15;
    group.add(crownGuard);

    // Right Top: 14-Flute Knurled Digital Crown + International Orange Accent Ring
    const crownGroup = new THREE.Group();
    crownGroup.position.set(uw * 0.5 + 0.068, 0.145, 0.005);
    const crownDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.068, 28), tiBrightMat);
    crownDrum.rotation.z = Math.PI / 2;
    crownDrum.renderOrder = 16;
    crownGroup.add(crownDrum);
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2;
      const flute = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.011, 0.011), tiMat);
      flute.position.set(0, Math.cos(ang) * 0.069, Math.sin(ang) * 0.069);
      flute.rotation.x = ang;
      flute.renderOrder = 17;
      crownGroup.add(flute);
    }
    const crownOrangeRing = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.0085, 12, 28), actionOrangeMat);
    crownOrangeRing.rotation.y = Math.PI / 2;
    crownOrangeRing.position.x = 0.032;
    crownOrangeRing.renderOrder = 18;
    crownGroup.add(crownOrangeRing);
    group.add(crownGroup);

    // Right Bottom: Flush Titanium Side Button
    const sideBtn = new THREE.Mesh(makeRoundedBoxGeo(0.036, 0.16, 0.058, 0.016, 0.006), tiBrightMat);
    sideBtn.position.set(uw * 0.5 + 0.068, -0.155, -0.006);
    sideBtn.renderOrder = 16;
    group.add(sideBtn);

    // Left Side: International-Orange Action Button (animated tactile wrist capture press!)
    const actionBtn = new THREE.Mesh(makeRoundedBoxGeo(0.044, 0.21, 0.072, 0.02, 0.007), actionOrangeMat);
    actionBtn.position.set(-uw * 0.5 - 0.016, -0.04, 0.004);
    actionBtn.renderOrder = 16;
    group.add(actionBtn);

    // Left Side: 3 Precision Acoustic Speaker Slots
    for (let i = 0; i < 3; i++) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.016, 0.042), ceramicBackMat);
      vent.position.set(-uw * 0.5 - 0.002, 0.15 + i * 0.036, 0.0);
      vent.renderOrder = 16;
      group.add(vent);
    }

    // Sculpted Top & Bottom Titanium Lug Connectors + Curved Trail-Loop Strap Arcs
    const topStrapGeo = createCurvedStrapGeo(0.45, 0.046, 0.48, 0.30, 1);
    const botStrapGeo = createCurvedStrapGeo(0.45, 0.046, 0.48, 0.30, -1);

    const topLug = new THREE.Mesh(makeRoundedBoxGeo(0.47, 0.062, 0.074, 0.024, 0.008), tiBrightMat);
    topLug.position.set(0, uh * 0.5 + 0.012, -0.014);
    topLug.renderOrder = 13;
    group.add(topLug);

    const botLug = new THREE.Mesh(makeRoundedBoxGeo(0.47, 0.062, 0.074, 0.024, 0.008), tiBrightMat);
    botLug.position.set(0, -uh * 0.5 - 0.012, -0.014);
    botLug.renderOrder = 13;
    group.add(botLug);

    const topStrap = new THREE.Mesh(topStrapGeo, strapMat);
    topStrap.position.set(0, uh * 0.5 + 0.01, -0.002);
    topStrap.renderOrder = 12;
    group.add(topStrap);

    const botStrap = new THREE.Mesh(botStrapGeo, strapMat);
    botStrap.position.set(0, -uh * 0.5 - 0.01, -0.002);
    botStrap.renderOrder = 12;
    group.add(botStrap);

    // Subtle Orange Trail-Loop Accent Bar + Titanium Loop Buckle on straps
    const topBar = new THREE.Mesh(makeRoundedBoxGeo(0.46, 0.032, 0.056, 0.012, 0.004), strapStripeMat);
    topBar.position.set(0, uh * 0.5 + 0.16, -0.052);
    topBar.rotation.x = 0.28;
    topBar.renderOrder = 13;
    group.add(topBar);

    const botBuckle = new THREE.Mesh(makeRoundedBoxGeo(0.48, 0.048, 0.062, 0.016, 0.005), tiMat);
    botBuckle.position.set(0, -uh * 0.5 - 0.24, -0.095);
    botBuckle.rotation.x = -0.38;
    botBuckle.renderOrder = 13;
    group.add(botBuckle);

    return {
      group,
      allMats,
      faceAlpha,
      faceTex,
      actionBtn,
      actionOrangeMat,
      crownGroup,
      baseActionX: -uw * 0.5 - 0.016,
    };
  })();

  // ---- WATCH 2: SCULPTED 3D SAMSUNG GALAXY WATCH5 PRO (LIVE DAY/NIGHT BRAUN BN0032 + 3D HANDS) ----
  const galaxyWatch3D = (() => {
    const group = new THREE.Group();
    const allMats = [];
    const regMat = (m, baseOpacity = 1.0) => {
      m.transparent = true;
      m.opacity = 0.0;
      allMats.push({ mat: m, baseOpacity });
      return m;
    };

    const darkTiMat = regMat(new THREE.MeshStandardMaterial({
      color: 0x3b4049,
      metalness: 0.88,
      roughness: 0.26,
      envMapIntensity: 1.45,
    }));
    const darkTiLipMat = regMat(new THREE.MeshStandardMaterial({
      color: 0x565c68,
      metalness: 0.92,
      roughness: 0.18,
      envMapIntensity: 1.55,
    }));
    const ceramicBackMat = regMat(new THREE.MeshStandardMaterial({
      color: 0x12151a,
      metalness: 0.3,
      roughness: 0.2,
      envMapIntensity: 1.15,
    }));
    const orangeRingMat = regMat(new THREE.MeshStandardMaterial({
      color: 0xd9681c,
      emissive: 0x451a05,
      emissiveIntensity: 0.2,
      metalness: 0.26,
      roughness: 0.3,
    }));
    const bandMat = regMat(new THREE.MeshStandardMaterial({
      color: 0x22252b,
      metalness: 0.08,
      roughness: 0.68,
      envMapIntensity: 0.75,
    }));
    const handMainMat = regMat(new THREE.MeshStandardMaterial({
      color: 0x181b20,
      metalness: 0.35,
      roughness: 0.28,
    }));
    const handTipMat = regMat(new THREE.MeshStandardMaterial({
      color: 0xf7f5ef,
      emissive: 0xd8d5cc,
      emissiveIntensity: 0.28,
      metalness: 0.1,
      roughness: 0.3,
    }));
    const secHandMat = regMat(new THREE.MeshStandardMaterial({
      color: 0xcd3726,
      emissive: 0x52120a,
      emissiveIntensity: 0.34,
      metalness: 0.2,
      roughness: 0.28,
    }));
    const pinionMat = regMat(new THREE.MeshStandardMaterial({
      color: 0x2a2e36,
      metalness: 0.86,
      roughness: 0.22,
    }));
    const crystalMat = regMat(new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.03,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.28,
      depthWrite: false,
    }), 0.075);

    const gR = 0.43;
    const gD = 0.19;

    // Circular Dark-Titanium Main Case Body
    const caseGeo = new THREE.CylinderGeometry(gR, gR * 0.96, gD, 56);
    caseGeo.rotateX(Math.PI / 2);
    const caseMesh = new THREE.Mesh(caseGeo, darkTiMat);
    caseMesh.renderOrder = 14;
    group.add(caseMesh);

    // Iconic Galaxy Watch5 Pro Raised Concave-Beveled Guard Bezel (LatheGeometry)
    const bezelPts = [
      new THREE.Vector2(gR, 0.0),
      new THREE.Vector2(gR, 0.044),
      new THREE.Vector2(gR - 0.012, 0.056),
      new THREE.Vector2(gR - 0.034, 0.056),
      new THREE.Vector2(gR - 0.054, 0.032),
      new THREE.Vector2(gR - 0.074, 0.011),
      new THREE.Vector2(gR - 0.080, 0.0),
    ];
    const bezelGeo = new THREE.LatheGeometry(bezelPts, 56);
    bezelGeo.rotateX(Math.PI / 2);
    const bezelMesh = new THREE.Mesh(bezelGeo, darkTiLipMat);
    bezelMesh.position.z = gD * 0.5 - 0.008;
    bezelMesh.renderOrder = 19;
    group.add(bezelMesh);

    // Domed Ceramic BioActive Optical Sensor Caseback (-Z)
    const backDome = new THREE.Mesh(new THREE.SphereGeometry(gR * 0.84, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.48), ceramicBackMat);
    backDome.rotation.x = -Math.PI / 2;
    backDome.scale.set(1, 0.24, 1);
    backDome.position.z = -gD * 0.5 + 0.008;
    backDome.renderOrder = 13;
    group.add(backDome);

    // Recessed Dual Day/Night Native Braun BN0032 Circular Dial (smooth shader crossfade!)
    const dialDayTex = createGalaxyBraunDialTex(false, 'zh-CN');
    const dialNightTex = createGalaxyBraunDialTex(true, 'zh-CN');
    const dialUniforms = {
      uTexPrev: { value: dialDayTex },
      uTexCurr: { value: dialNightTex },
      uBlend: { value: 0.0 },
    };
    const dialAlpha = { value: 0.0 };
    const dialGeo = createSliceFaceGeo((gR - 0.072) * 2, (gR - 0.072) * 2, 0, 0, 1, 0, 1, true);
    const dialMat = createCrossfadeShaderMat(dialUniforms, {
      uAlpha: dialAlpha,
      transparent: true,
      depthWrite: true,
    });
    const dialMesh = new THREE.Mesh(dialGeo, dialMat);
    dialMesh.position.z = gD * 0.5 + 0.004;
    dialMesh.renderOrder = 16;
    group.add(dialMesh);

    // REAL 3D Floating Horological Braun BN0032 Hands (Hour / Minute / Live Sweeping Second)
    const handsRoot = new THREE.Group();
    handsRoot.position.z = gD * 0.5 + 0.015;
    group.add(handsRoot);

    const hourPivot = new THREE.Group();
    const hourBar = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.185, 0.006), handMainMat);
    hourBar.position.y = 0.078;
    hourBar.renderOrder = 21;
    hourPivot.add(hourBar);
    const hourTip = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.044, 0.007), handTipMat);
    hourTip.position.set(0, 0.136, 0.0015);
    hourTip.renderOrder = 22;
    hourPivot.add(hourTip);
    handsRoot.add(hourPivot);

    const minPivot = new THREE.Group();
    minPivot.position.z = 0.007;
    const minBar = new THREE.Mesh(new THREE.BoxGeometry(0.017, 0.275, 0.006), handMainMat);
    minBar.position.y = 0.122;
    minBar.renderOrder = 23;
    minPivot.add(minBar);
    const minTip = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.056, 0.007), handTipMat);
    minTip.position.set(0, 0.218, 0.0015);
    minTip.renderOrder = 24;
    minPivot.add(minTip);
    handsRoot.add(minPivot);

    const secPivot = new THREE.Group();
    secPivot.position.z = 0.014;
    const secBar = new THREE.Mesh(new THREE.BoxGeometry(0.0085, 0.34, 0.005), secHandMat);
    secBar.position.y = 0.11;
    secBar.renderOrder = 25;
    secPivot.add(secBar);
    const secCap = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.012, 20), pinionMat);
    secCap.rotation.x = Math.PI / 2;
    secCap.position.z = 0.004;
    secCap.renderOrder = 26;
    secPivot.add(secCap);
    handsRoot.add(secPivot);

    // Recessed Sapphire Crystal Lens
    const crystalMesh = new THREE.Mesh(dialGeo, crystalMat);
    crystalMesh.position.z = gD * 0.5 + 0.036;
    crystalMesh.renderOrder = 28;
    group.add(crystalMesh);

    // Right Side: 2 o'clock (Orange-Ringed Quick-Capture Pusher) & 4 o'clock Titanium Pushers
    const pusher2Group = new THREE.Group();
    const ang2 = Math.PI / 6; // +30 deg (2 o'clock)
    pusher2Group.position.set(Math.cos(ang2) * (gR + 0.018), Math.sin(ang2) * (gR + 0.018), 0.004);
    pusher2Group.rotation.z = ang2;
    const p2Body = new THREE.Mesh(makeRoundedBoxGeo(0.055, 0.135, 0.062, 0.022, 0.007), darkTiLipMat);
    p2Body.renderOrder = 16;
    pusher2Group.add(p2Body);
    const p2OrangeAccent = new THREE.Mesh(makeRoundedBoxGeo(0.018, 0.118, 0.068, 0.008, 0.003), orangeRingMat);
    p2OrangeAccent.position.x = 0.012;
    p2OrangeAccent.renderOrder = 17;
    pusher2Group.add(p2OrangeAccent);
    group.add(pusher2Group);

    const pusher4Group = new THREE.Group();
    const ang4 = -Math.PI / 6; // -30 deg (4 o'clock)
    pusher4Group.position.set(Math.cos(ang4) * (gR + 0.018), Math.sin(ang4) * (gR + 0.018), 0.004);
    pusher4Group.rotation.z = ang4;
    const p4Body = new THREE.Mesh(makeRoundedBoxGeo(0.052, 0.132, 0.062, 0.022, 0.007), darkTiLipMat);
    p4Body.renderOrder = 16;
    pusher4Group.add(p4Body);
    group.add(pusher4Group);

    // 4 Sculpted Integrated Dark-Titanium Lugs + Curved Fluoroelastomer D-Buckle Straps
    const lugCoords = [
      [-0.22,  gR - 0.01,  0.14],
      [ 0.22,  gR - 0.01, -0.14],
      [-0.22, -gR + 0.01, -0.14],
      [ 0.22, -gR + 0.01,  0.14],
    ];
    for (const [lx, ly, rz] of lugCoords) {
      const lug = new THREE.Mesh(makeRoundedBoxGeo(0.088, 0.165, 0.088, 0.028, 0.009), darkTiMat);
      lug.position.set(lx, ly, -0.015);
      lug.rotation.z = rz;
      lug.renderOrder = 13;
      group.add(lug);
    }

    const gTopStrap = new THREE.Mesh(createCurvedStrapGeo(0.39, 0.048, 0.47, 0.30, 1), bandMat);
    gTopStrap.position.set(0, gR - 0.01, -0.008);
    gTopStrap.renderOrder = 12;
    group.add(gTopStrap);

    const gBotStrap = new THREE.Mesh(createCurvedStrapGeo(0.39, 0.048, 0.47, 0.30, -1), bandMat);
    gBotStrap.position.set(0, -gR + 0.01, -0.008);
    gBotStrap.renderOrder = 12;
    group.add(gBotStrap);

    return {
      group,
      allMats,
      dialUniforms,
      dialAlpha,
      hourPivot,
      minPivot,
      secPivot,
      handMainMat,
      secHandMat,
      pusher2Group,
      orangeRingMat,
      ang2,
      baseR2: gR + 0.018,
    };
  })();

  watchStageGroup.add(ultraWatch3D.group, galaxyWatch3D.group);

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
    const aMesh = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.008, 12, 72), aMat);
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
     PROLOGUE ULTRA-CRAFTED MULTI-PLANE BRAUN CNC CONCEPT SCULPTURE
     (6 Non-Coplanar Hardware Modules spanning Z: -1.04 to +1.15)
     ===================================================================== */
  const conceptGroup = new THREE.Group();
  conceptGroup.scale.setScalar(0.84);
  stagePivot.add(conceptGroup);

  const conceptThemeUniform = { value: 0.0 };
  const conceptAlphaUniform = { value: 1.0 };

  const conceptAluMat = new THREE.MeshStandardMaterial({
    color: lightAluColor.clone(),
    metalness: 0.86,
    roughness: 0.24,
    envMapIntensity: 1.32,
    transparent: true,
    opacity: 1.0,
  });
  const conceptAluHiMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xe7e3da),
    metalness: 0.9,
    roughness: 0.18,
    envMapIntensity: 1.4,
    transparent: true,
    opacity: 1.0,
  });
  const conceptSteelMat = new THREE.MeshStandardMaterial({
    color: 0xd8dce2,
    metalness: 0.92,
    roughness: 0.16,
    envMapIntensity: 1.45,
    transparent: true,
    opacity: 1.0,
  });
  const conceptRecessMat = new THREE.MeshStandardMaterial({
    color: 0x14171d,
    metalness: 0.34,
    roughness: 0.44,
    envMapIntensity: 0.85,
    transparent: true,
    opacity: 1.0,
  });
  const conceptOrangeMat = new THREE.MeshStandardMaterial({
    color: 0xd9681c,
    metalness: 0.22,
    roughness: 0.28,
    envMapIntensity: 1.18,
    transparent: true,
    opacity: 1.0,
  });
  const conceptVermilionMat = new THREE.MeshStandardMaterial({
    color: 0xcd3726,
    metalness: 0.14,
    roughness: 0.34,
    envMapIntensity: 1.1,
    transparent: true,
    opacity: 1.0,
  });
  const conceptVermilionGlowMat = new THREE.MeshBasicMaterial({
    color: 0xe6432e,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const conceptPaperEdgeMat = new THREE.MeshStandardMaterial({
    color: edgeColors.paperLight.clone(),
    metalness: 0.05,
    roughness: 0.74,
    transparent: true,
    opacity: 1.0,
  });
  const conceptGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.1,
    roughness: 0.04,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.38,
    depthWrite: false,
  });
  const conceptGlassGlintMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.035,
    depthWrite: false,
  });
  const conceptLedMat = new THREE.MeshStandardMaterial({
    color: 0xffa64d,
    emissive: 0xe86e18,
    emissiveIntensity: 1.9,
    roughness: 0.18,
    metalness: 0.05,
    transparent: true,
    opacity: 1.0,
  });
  function createRadialLedGlowTex() {
    const s = 128;
    const c = document.createElement('canvas');
    c.width = s;
    c.height = s;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, s, s);
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s * 0.42);
    g.addColorStop(0.0, 'rgba(255, 176, 86, 1.0)');
    g.addColorStop(0.32, 'rgba(255, 140, 48, 0.65)');
    g.addColorStop(0.68, 'rgba(232, 108, 26, 0.16)');
    g.addColorStop(1.0, 'rgba(232, 108, 26, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  const conceptLedHaloMat = new THREE.MeshBasicMaterial({
    map: createRadialLedGlowTex(),
    color: 0xffffff,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const conceptTickMat = new THREE.MeshStandardMaterial({
    color: 0x7e7970,
    metalness: 0.72,
    roughness: 0.28,
    transparent: true,
    opacity: 0.9,
  });
  const conceptNeedleShadowMat = new THREE.MeshBasicMaterial({
    color: 0x101216,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  const conceptCardShadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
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
      curveSegments: 22,
    });
    g.translate(0, 0, -core / 2);
    return g;
  }

  function makeMicroScrew(radius = 0.015) {
    const screw = new THREE.Group();
    const head = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.92, 0.008, 18), conceptSteelMat);
    head.rotation.x = Math.PI / 2;
    screw.add(head);
    const slot = new THREE.Mesh(new THREE.BoxGeometry(radius * 1.45, radius * 0.28, 0.004), conceptRecessMat);
    slot.position.z = 0.0042;
    slot.rotation.z = 0.48;
    screw.add(slot);
    return screw;
  }

  // Layer 2 Right Flank (z = 0.00): Strictly Vertical 17-Tooth CNC Knurled Side Thumbwheel + Braun Orange Ring
  const conceptWheel = new THREE.Group();
  const wheelSpinner = new THREE.Group();
  const wheelR = 0.115;
  const wheelH = 0.68;
  const wheelCore = new THREE.Mesh(new THREE.CylinderGeometry(wheelR * 0.92, wheelR * 0.92, wheelH, 36), conceptAluMat);
  wheelCore.renderOrder = 4;
  wheelSpinner.add(wheelCore);

  for (const sy of [-1, 1]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(wheelR * 0.84, wheelR * 0.96, 0.036, 32), conceptSteelMat);
    cap.position.y = sy * (wheelH / 2 + 0.012);
    if (sy < 0) cap.rotation.z = Math.PI;
    cap.renderOrder = 5;
    wheelSpinner.add(cap);
  }

  const knurlCount = 17;
  for (let i = 0; i < knurlCount; i++) {
    const u = i / (knurlCount - 1) - 0.5;
    const isCenter = i === 8;
    const ringGeo = new THREE.TorusGeometry(wheelR * (isCenter ? 0.96 : 0.935), isCenter ? 0.014 : 0.0095, 12, 36);
    const ring = new THREE.Mesh(ringGeo, isCenter ? conceptOrangeMat : conceptAluHiMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = u * (wheelH - 0.08);
    ring.renderOrder = 6;
    wheelSpinner.add(ring);
  }
  for (let k = 0; k < 12; k++) {
    const ang = (k / 12) * Math.PI * 2;
    const flute = new THREE.Mesh(new THREE.BoxGeometry(0.0085, wheelH - 0.1, 0.01), conceptAluMat);
    flute.position.set(Math.cos(ang) * (wheelR * 0.94), 0, Math.sin(ang) * (wheelR * 0.94));
    flute.rotation.y = -ang;
    flute.renderOrder = 6;
    wheelSpinner.add(flute);
  }
  conceptWheel.add(wheelSpinner);
  conceptGroup.add(conceptWheel);

  // Layer 1 Back Plane (z = -0.58 & -0.74): 2 Strictly Parallel Cotton-Paper Voice Cards (Orange & Indigo Spines)
  function makeConceptPaperCard(spineHex, code, dur, orderBase) {
    const grp = new THREE.Group();
    const cw = 1.24;
    const ch = 1.06;
    const cd = 0.022;
    const shMesh = new THREE.Mesh(new THREE.PlaneGeometry(cw * 1.14, ch * 1.12), conceptCardShadowMat);
    shMesh.position.set(0.03, -0.04, -0.042);
    shMesh.renderOrder = orderBase;
    grp.add(shMesh);

    const body = new THREE.Mesh(makeRoundedBoxGeo(cw, ch, cd, 0.048, 0.005), conceptPaperEdgeMat);
    body.renderOrder = orderBase + 1;
    grp.add(body);

    const faceGeo = createSliceFaceGeo(cw - 0.01, ch - 0.01, 0.044, 0, 1, 0, 1, false);
    const faceMat = createDualThemeShaderMat(
      createConceptCardTexture(false, spineHex, code, dur),
      createConceptCardTexture(true, spineHex, code, dur),
      conceptThemeUniform,
      conceptAlphaUniform
    );
    const face = new THREE.Mesh(faceGeo, faceMat);
    face.position.z = cd / 2 + 0.0014;
    face.renderOrder = orderBase + 2;
    grp.add(face);
    return grp;
  }

  const conceptCardBack = makeConceptPaperCard('#3a6289', 'NO. 02  ·  IDEA MEMO', '00:26', 8);
  const conceptCardFront = makeConceptPaperCard('#d9681c', 'NO. 01  ·  VOICE CARD', '00:14', 12);
  conceptGroup.add(conceptCardBack, conceptCardFront);

  // Layer 2 Top-Left (z = 0.00): Dual-Step CNC Analog VU Meter Pod + 4 Screws + 3D Needle + Cast Shadow
  const conceptVuPod = new THREE.Group();
  const vuW = 0.86;
  const vuH = 0.48;
  const vuD = 0.135;
  const vuChassis = new THREE.Mesh(makeRoundedBoxGeo(vuW, vuH, vuD, 0.076, 0.013), conceptAluMat);
  vuChassis.renderOrder = 20;
  conceptVuPod.add(vuChassis);

  const vuFrontLip = new THREE.Mesh(makeRoundedBoxGeo(vuW - 0.046, vuH - 0.046, 0.026, 0.06, 0.006), conceptAluHiMat);
  vuFrontLip.position.z = vuD / 2 + 0.0035;
  vuFrontLip.renderOrder = 21;
  conceptVuPod.add(vuFrontLip);

  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const sc = makeMicroScrew(0.0145);
      sc.position.set(sx * (vuW * 0.425), sy * (vuH * 0.39), vuD / 2 + 0.0175);
      sc.renderOrder = 22;
      conceptVuPod.add(sc);
    }
  }

  const vuBezel = new THREE.Mesh(makeRoundedBoxGeo(vuW - 0.112, vuH - 0.105, 0.024, 0.044, 0.0045), conceptRecessMat);
  vuBezel.position.z = vuD / 2 + 0.008;
  vuBezel.renderOrder = 23;
  conceptVuPod.add(vuBezel);

  const vuFaceGeo = createSliceFaceGeo(vuW - 0.138, vuH - 0.13, 0.036, 0, 1, 0, 1, false);
  const vuFaceMat = createDualThemeShaderMat(
    createConceptVuDialTexture(false),
    createConceptVuDialTexture(true),
    conceptThemeUniform,
    conceptAlphaUniform
  );
  const vuFace = new THREE.Mesh(vuFaceGeo, vuFaceMat);
  vuFace.position.z = vuD / 2 + 0.0205;
  vuFace.renderOrder = 24;
  conceptVuPod.add(vuFace);

  const conceptNeedleLen = vuH * 0.56;

  const conceptVuShadowPivot = new THREE.Group();
  conceptVuShadowPivot.position.set(0.014, -vuH * 0.275 - 0.01, vuD / 2 + 0.0225);
  conceptVuPod.add(conceptVuShadowPivot);
  const vuNeedleShadow = new THREE.Mesh(new THREE.PlaneGeometry(0.011, conceptNeedleLen), conceptNeedleShadowMat);
  vuNeedleShadow.position.y = conceptNeedleLen * 0.5;
  vuNeedleShadow.renderOrder = 25;
  conceptVuShadowPivot.add(vuNeedleShadow);

  const conceptVuNeedlePivot = new THREE.Group();
  conceptVuNeedlePivot.position.set(0, -vuH * 0.275, vuD / 2 + 0.033);
  conceptVuPod.add(conceptVuNeedlePivot);

  const conceptNeedle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0028, 0.0076, conceptNeedleLen, 8),
    conceptVermilionMat
  );
  conceptNeedle.position.y = conceptNeedleLen * 0.5;
  conceptNeedle.renderOrder = 26;
  conceptVuNeedlePivot.add(conceptNeedle);

  const conceptNeedleCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.032, 0.013, 24), conceptRecessMat);
  conceptNeedleCollar.rotation.x = Math.PI / 2;
  conceptNeedleCollar.renderOrder = 27;
  conceptVuNeedlePivot.add(conceptNeedleCollar);

  const conceptNeedleCap = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.016, 20), conceptSteelMat);
  conceptNeedleCap.rotation.x = Math.PI / 2;
  conceptNeedleCap.position.z = 0.0035;
  conceptNeedleCap.renderOrder = 28;
  conceptVuNeedlePivot.add(conceptNeedleCap);

  const vuGlass = new THREE.Mesh(vuFaceGeo, conceptGlassMat);
  vuGlass.position.z = vuD / 2 + 0.044;
  vuGlass.renderOrder = 29;
  conceptVuPod.add(vuGlass);

  const vuGlint = new THREE.Mesh(new THREE.PlaneGeometry(0.12, vuH * 0.6), conceptGlassGlintMat);
  vuGlint.position.set(-0.16, 0.01, vuD / 2 + 0.045);
  vuGlint.rotation.z = -0.38;
  vuGlint.renderOrder = 30;
  conceptVuPod.add(vuGlint);
  conceptGroup.add(conceptVuPod);

  // Layer 2 Top-Right (z = 0.00): Dual-Tier 3-Rib Aluminum Capsule Toggle Switch (Aligned horizontally with VU!)
  const conceptToggle = new THREE.Group();
  const togW = 0.46;
  const togH = 0.24;
  const togD = 0.105;
  const togBase = new THREE.Mesh(makeRoundedBoxGeo(togW, togH, togD, togH * 0.48, 0.012), conceptAluMat);
  togBase.renderOrder = 32;
  conceptToggle.add(togBase);

  const togLip = new THREE.Mesh(makeRoundedBoxGeo(togW - 0.036, togH - 0.036, 0.024, (togH - 0.036) * 0.48, 0.005), conceptAluHiMat);
  togLip.position.z = togD / 2 + 0.002;
  togLip.renderOrder = 33;
  conceptToggle.add(togLip);

  const togTrack = new THREE.Mesh(makeRoundedBoxGeo(togW - 0.088, togH - 0.085, 0.026, (togH - 0.085) * 0.48, 0.0045), conceptRecessMat);
  togTrack.position.z = togD / 2 + 0.0045;
  togTrack.renderOrder = 34;
  conceptToggle.add(togTrack);

  const togLedRing = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.005, 12, 24), conceptSteelMat);
  togLedRing.position.set(-togW * 0.315, 0, togD / 2 + 0.019);
  togLedRing.renderOrder = 35;
  conceptToggle.add(togLedRing);

  const togLed = new THREE.Mesh(new THREE.SphereGeometry(0.021, 20, 16), conceptLedMat);
  togLed.position.set(-togW * 0.315, 0, togD / 2 + 0.02);
  togLed.scale.set(1, 1, 0.72);
  togLed.renderOrder = 36;
  conceptToggle.add(togLed);

  const togLedHalo = new THREE.Mesh(new THREE.CircleGeometry(0.068, 32), conceptLedHaloMat);
  togLedHalo.position.set(-togW * 0.315, 0, togD / 2 + 0.023);
  togLedHalo.renderOrder = 36;
  conceptToggle.add(togLedHalo);

  const togKnob = new THREE.Group();
  togKnob.position.set(0.06, 0, togD / 2 + 0.044);
  const togCap = new THREE.Mesh(makeRoundedBoxGeo(0.162, 0.146, 0.068, 0.070, 0.01), conceptAluHiMat);
  togCap.renderOrder = 37;
  togKnob.add(togCap);
  for (let i = -1; i <= 1; i++) {
    const rib = new THREE.Mesh(makeRoundedBoxGeo(0.014, 0.086, 0.022, 0.006, 0.0035), conceptSteelMat);
    rib.position.set(i * 0.032, 0, 0.038);
    rib.renderOrder = 38;
    togKnob.add(rib);
  }
  conceptToggle.add(togKnob);
  conceptGroup.add(conceptToggle);

  // Layer 3 Bottom-Left (z = +0.58): 4-Layer Concave Matte Vermilion REC Key (LatheGeometry, Left Edge Flush with VU!)
  const conceptRecBtn = new THREE.Group();
  const collarShape = createCircleShape(0.275);
  const collarHole = new THREE.Path();
  collarHole.absarc(0, 0, 0.21, 0, Math.PI * 2, true);
  collarShape.holes.push(collarHole);
  const collarGeo = new THREE.ExtrudeGeometry(collarShape, {
    depth: 0.082,
    bevelEnabled: true,
    bevelThickness: 0.013,
    bevelSize: 0.013,
    bevelSegments: 5,
    curveSegments: 52,
  });
  collarGeo.translate(0, 0, -0.041);
  const recCollar = new THREE.Mesh(collarGeo, conceptAluMat);
  recCollar.renderOrder = 40;
  conceptRecBtn.add(recCollar);

  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2;
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.0085, 0.028, 0.005), conceptRecessMat);
    tick.position.set(Math.sin(ang) * 0.246, Math.cos(ang) * 0.246, 0.054);
    tick.rotation.z = -ang;
    tick.renderOrder = 41;
    conceptRecBtn.add(tick);
  }

  const recWell = new THREE.Mesh(new THREE.CylinderGeometry(0.214, 0.214, 0.074, 44), conceptRecessMat);
  recWell.rotation.x = Math.PI / 2;
  recWell.position.z = 0.005;
  recWell.renderOrder = 42;
  conceptRecBtn.add(recWell);

  const recGlowRing = new THREE.Mesh(new THREE.RingGeometry(0.188, 0.21, 44), conceptVermilionGlowMat);
  recGlowRing.position.z = 0.048;
  recGlowRing.renderOrder = 43;
  conceptRecBtn.add(recGlowRing);

  const recPlunger = new THREE.Group();
  const lathePts = [];
  lathePts.push(new THREE.Vector2(0.0, 0.0));
  lathePts.push(new THREE.Vector2(0.19, 0.0));
  lathePts.push(new THREE.Vector2(0.193, 0.072));
  lathePts.push(new THREE.Vector2(0.188, 0.088));
  lathePts.push(new THREE.Vector2(0.175, 0.096));
  lathePts.push(new THREE.Vector2(0.158, 0.094));
  const dishSteps = 14;
  for (let s = 1; s <= dishSteps; s++) {
    const u = s / dishSteps;
    const r = 0.158 * (1 - u);
    const y = 0.066 + 0.028 * Math.pow(1 - u, 1.85);
    lathePts.push(new THREE.Vector2(r, y));
  }
  const concaveCapGeo = new THREE.LatheGeometry(lathePts, 56);
  concaveCapGeo.rotateX(Math.PI / 2);
  concaveCapGeo.translate(0, 0, -0.012);
  const recCap = new THREE.Mesh(concaveCapGeo, conceptVermilionMat);
  recCap.renderOrder = 44;
  recPlunger.add(recCap);

  const micTexUniform = { value: createConceptMicGlyphTexture() };
  const micMat = createSingleTexShaderMat(micTexUniform, conceptAlphaUniform);
  micMat.depthWrite = false;
  const micPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.178, 0.178), micMat);
  micPlane.position.z = 0.064;
  micPlane.renderOrder = 46;
  recPlunger.add(micPlane);

  conceptRecBtn.add(recPlunger);
  conceptGroup.add(conceptRecBtn);

  // Layer 3 Bottom-Right (z = +0.58): 5-Rib Braun Signal-Orange 4-Stop Fader (Aligned Horizontally with REC!)
  const conceptFader = new THREE.Group();
  const fadW = 0.76;
  const fadH = 0.25;
  const fadD = 0.102;
  const fadBase = new THREE.Mesh(makeRoundedBoxGeo(fadW, fadH, fadD, 0.062, 0.012), conceptAluMat);
  fadBase.renderOrder = 50;
  conceptFader.add(fadBase);

  const fadLip = new THREE.Mesh(makeRoundedBoxGeo(fadW - 0.042, fadH - 0.042, 0.022, 0.048, 0.005), conceptAluHiMat);
  fadLip.position.z = fadD / 2 + 0.002;
  fadLip.renderOrder = 51;
  conceptFader.add(fadLip);

  const fadSlot = new THREE.Mesh(makeRoundedBoxGeo(0.60, 0.088, 0.025, 0.04, 0.004), conceptRecessMat);
  fadSlot.position.z = fadD / 2 + 0.004;
  fadSlot.renderOrder = 52;
  conceptFader.add(fadSlot);

  const stopXs = [-0.21, -0.07, 0.07, 0.21];
  for (const sx of stopXs) {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.016, 16), conceptSteelMat);
    pin.rotation.x = Math.PI / 2;
    pin.position.set(sx, 0, fadD / 2 + 0.014);
    pin.renderOrder = 53;
    conceptFader.add(pin);

    for (const sy of [0.08, -0.08]) {
      const tick = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.028, 0.007), conceptTickMat);
      tick.position.set(sx, sy, fadD / 2 + 0.014);
      tick.renderOrder = 53;
      conceptFader.add(tick);
    }
  }

  const faderThumb = new THREE.Group();
  faderThumb.position.set(stopXs[0], 0, fadD / 2 + 0.048);
  const faderCap = new THREE.Mesh(makeRoundedBoxGeo(0.20, 0.15, 0.078, 0.038, 0.01), conceptOrangeMat);
  faderCap.renderOrder = 54;
  faderThumb.add(faderCap);

  for (let i = -2; i <= 2; i++) {
    const rib = new THREE.Mesh(makeRoundedBoxGeo(0.012, 0.098, 0.02, 0.005, 0.003), conceptOrangeMat);
    rib.position.set(i * 0.028, 0, 0.043);
    rib.renderOrder = 55;
    faderThumb.add(rib);
  }
  conceptFader.add(faderThumb);
  conceptGroup.add(conceptFader);

  // WIDE-OPEN DIETER RAMS ORTHOGONAL 3-PLANE PARALLEL GRID (+38% XY Air Corridors + 1.92-Unit Z Depth!)
  // Master X edges: [-0.79 .. +0.79], Wheel flank: +0.94 | Top axis: y = +0.76 | Bottom axis: y = -0.74
  // Layer 1 (Back Paper Stack): z = -1.16 & -0.96 | Layer 2 (Meters + Vertical Wheel): z = 0.00 | Layer 3 (Controls): z = +0.96
  const CONCEPT_PIECES = [
    { obj: conceptCardBack,  rest: [-0.14,  0.09, -1.16], target: [ 0.00,  0.16, -0.08], restRot: [0, 0, 0], restScale: 1.0, floatAmp: 0.008, phase: 0.0 },
    { obj: conceptCardFront, rest: [-0.04,  0.00, -0.96], target: [ 0.00,  0.16, -0.05], restRot: [0, 0, 0], restScale: 1.0, floatAmp: 0.010, phase: 0.6 },
    { obj: conceptVuPod,     rest: [-0.36,  0.76,  0.00], target: [-0.28,  0.85,  0.04], restRot: [0, 0, 0], restScale: 1.0, floatAmp: 0.012, phase: 1.2 },
    { obj: conceptToggle,    rest: [ 0.56,  0.76,  0.00], target: [ 0.36,  0.84,  0.05], restRot: [0, 0, 0], restScale: 1.0, floatAmp: 0.012, phase: 1.8 },
    { obj: conceptWheel,     rest: [ 0.94,  0.00,  0.00], target: [ 0.54,  0.05,  0.02], restRot: [0, 0, 0], restScale: 1.0, floatAmp: 0.010, phase: 2.4 },
    { obj: conceptRecBtn,    rest: [-0.515,-0.74,  0.96], target: [-0.38, -0.92,  0.08], restRot: [0, 0, 0], restScale: 1.0, floatAmp: 0.014, phase: 3.0 },
    { obj: conceptFader,     rest: [ 0.41, -0.74,  0.96], target: [ 0.14, -0.84,  0.06], restRot: [0, 0, 0], restScale: 1.0, floatAmp: 0.014, phase: 3.6 },
  ];

  const conceptAllMats = [
    conceptAluMat,
    conceptAluHiMat,
    conceptSteelMat,
    conceptRecessMat,
    conceptOrangeMat,
    conceptVermilionMat,
    conceptPaperEdgeMat,
    conceptLedMat,
  ];

  /* =====================================================================
     ACT 4 FRONT PLANE (z = +0.85): DEDICATED 3D CNC 01-08 DARKROOM FILM FADER
     ===================================================================== */
  const filmFaderGroup = new THREE.Group();
  filmFaderGroup.visible = false;
  instrumentRoot.add(filmFaderGroup);

  const ffChassisMat = new THREE.MeshStandardMaterial({
    color: 0x242832,
    metalness: 0.84,
    roughness: 0.26,
    envMapIntensity: 1.3,
    transparent: true,
    opacity: 0.0,
  });
  const ffSlotMat = new THREE.MeshStandardMaterial({
    color: 0x101216,
    metalness: 0.35,
    roughness: 0.48,
    transparent: true,
    opacity: 0.0,
  });
  const ffTickMat = new THREE.MeshStandardMaterial({
    color: 0xb9bdc6,
    metalness: 0.85,
    roughness: 0.22,
    transparent: true,
    opacity: 0.0,
  });
  const ffOrangeMat = new THREE.MeshStandardMaterial({
    color: 0xd9681c,
    metalness: 0.22,
    roughness: 0.28,
    envMapIntensity: 1.2,
    transparent: true,
    opacity: 0.0,
  });

  const ffW = 1.28;
  const ffH = 0.28;
  const ffD = 0.095;
  const ffBase = new THREE.Mesh(makeRoundedBoxGeo(ffW, ffH, ffD, 0.072, 0.012), ffChassisMat);
  ffBase.renderOrder = 84;
  filmFaderGroup.add(ffBase);

  const ffSlot = new THREE.Mesh(makeRoundedBoxGeo(1.08, 0.092, 0.026, 0.044, 0.004), ffSlotMat);
  ffSlot.position.set(0, 0.026, ffD / 2 + 0.003);
  ffSlot.renderOrder = 85;
  filmFaderGroup.add(ffSlot);

  const ffStopXs = [];
  for (let i = 0; i < 8; i++) {
    const sx = -0.455 + (i / 7) * 0.91;
    ffStopXs.push(sx);
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.042, 0.007), ffTickMat);
    tick.position.set(sx, 0.026, ffD / 2 + 0.014);
    tick.renderOrder = 86;
    filmFaderGroup.add(tick);
  }

  // Crisp etched "01  02  03  04  05  06  07  08" scale strip under darkroom fader (4 active-stop highlights cached!)
  const ffScaleAlpha = { value: 0.0 };
  function makeFfScaleTex(activeIdx) {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 96;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.font = '600 32px ui-monospace, "SF Mono", Menlo, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < 8; i++) {
      const px = 148 + (i / 7) * 728;
      ctx.fillStyle = i === activeIdx ? '#ff8b38' : 'rgba(235, 231, 223, 0.56)';
      ctx.fillText(`0${i + 1}`, px, 48);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }
  const ffScaleTexCache = [0, 1, 2, 3].map((idx) => makeFfScaleTex(idx));
  const ffScaleTexUniform = { value: ffScaleTexCache[1] };
  const ffScaleMat = createSingleTexShaderMat(ffScaleTexUniform, ffScaleAlpha);
  ffScaleMat.depthWrite = false;
  const ffScalePlane = new THREE.Mesh(new THREE.PlaneGeometry(ffW * 0.94, 0.075), ffScaleMat);
  ffScalePlane.position.set(0, -0.078, ffD / 2 + 0.015);
  ffScalePlane.renderOrder = 87;
  filmFaderGroup.add(ffScalePlane);

  const filmFaderThumb = new THREE.Group();
  filmFaderThumb.position.set(ffStopXs[1], 0.026, ffD / 2 + 0.048);
  const ffThumbCap = new THREE.Mesh(makeRoundedBoxGeo(0.21, 0.145, 0.076, 0.038, 0.01), ffOrangeMat);
  ffThumbCap.renderOrder = 88;
  filmFaderThumb.add(ffThumbCap);
  for (let i = -2; i <= 2; i++) {
    const rib = new THREE.Mesh(makeRoundedBoxGeo(0.011, 0.092, 0.02, 0.005, 0.003), ffOrangeMat);
    rib.position.set(i * 0.029, 0, 0.042);
    rib.renderOrder = 89;
    filmFaderThumb.add(rib);
  }
  filmFaderGroup.add(filmFaderThumb);

  // Invisible Raycaster hit box covering the 01-08 fader track for direct mouse/touch scrubbing!
  const filmFaderHitMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(ffW * 1.16, ffH * 1.8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  filmFaderHitMesh.position.set(0, 0, ffD * 0.5 + 0.06);
  filmFaderGroup.add(filmFaderHitMesh);

  // Upgrade Act 2 Independent VU Meter (recordingSlabs[1]) to Needle-Free Procedural Braun VU Scale (ZERO double-needle!)
  {
    const vuSlab = recordingSlabs[1];
    const oldGeo = vuSlab.faceMesh.geometry;
    const oldMat = vuSlab.faceMesh.material;
    vuSlab.faceMesh.geometry = createSliceFaceGeo(vuSlab.sw - 0.044, vuSlab.sh - 0.042, 0.018, 0, 1, 0, 1, false);
    vuSlab.faceMesh.material = createDualThemeShaderMat(
      createConceptVuDialTexture(false),
      createConceptVuDialTexture(true),
      conceptThemeUniform,
      vuSlab.alphaUniform
    );
    vuSlab.faceMesh.position.z = vuSlab.thickness + 0.004;
    if (oldGeo && oldGeo.dispose) oldGeo.dispose();
    if (oldMat && oldMat.dispose) oldMat.dispose();

    const recBezelMat = new THREE.MeshStandardMaterial({
      color: 0x16191f,
      metalness: 0.36,
      roughness: 0.42,
      envMapIntensity: 0.9,
      transparent: true,
      opacity: 1.0,
    });
    const recBezel = new THREE.Mesh(
      makeRoundedBoxGeo(vuSlab.sw - 0.024, vuSlab.sh - 0.022, 0.01, 0.021, 0.0025),
      recBezelMat
    );
    recBezel.position.z = vuSlab.thickness - 0.002;
    recBezel.renderOrder = vuSlab.faceMesh.renderOrder - 1;
    vuSlab.slabGroup.add(recBezel);
    vuSlab.extraBezel = recBezel;
    vuSlab.extraBezelMat = recBezelMat;
  }

  /* =====================================================================
     ACT 4 MID PLANE (z = +0.05): 4-STYLE LIVE DYNAMIC FILM CARD GALLERY
     01: Kodak Portra 400 | 02: Polaroid SX-70 | 03: Vinyl Archive + 3D Spinning LP | 04: Braun Cotton Card
     ===================================================================== */
  const filmStyleCardGroup = new THREE.Group();
  filmStyleCardGroup.visible = false;
  instrumentRoot.add(filmStyleCardGroup);

  function createPolaroidCardTex(lang) {
    const cw = 896;
    const ch = 1040;
    const c = document.createElement('canvas');
    c.width = cw;
    c.height = ch;
    const ctx = c.getContext('2d');

    // Warm Polaroid SX-70 instant paper stock
    ctx.fillStyle = '#f6f2e8';
    ctx.fillRect(0, 0, cw, ch);

    // Subtle paper fiber grain
    ctx.fillStyle = 'rgba(130, 118, 98, 0.035)';
    for (let i = 0; i < 900; i++) {
      ctx.fillRect((i * 197) % cw, (i * 313) % ch, 2, 2);
    }

    // Inner recessed darkroom photo frame
    const px = 62;
    const py = 64;
    const pw = cw - 124;
    const ph = 710;
    const photoGrad = ctx.createLinearGradient(px, py, px + pw, py + ph);
    photoGrad.addColorStop(0, '#231f1b');
    photoGrad.addColorStop(0.55, '#191817');
    photoGrad.addColorStop(1, '#2b1e14');
    ctx.fillStyle = photoGrad;
    ctx.fillRect(px, py, pw, ph);

    // Warm darkroom amber corner vignette glow
    const vGlow = ctx.createRadialGradient(px + pw * 0.78, py + ph * 0.24, 10, px + pw * 0.78, py + ph * 0.24, 340);
    vGlow.addColorStop(0, 'rgba(217, 104, 28, 0.26)');
    vGlow.addColorStop(1, 'rgba(217, 104, 28, 0)');
    ctx.fillStyle = vGlow;
    ctx.fillRect(px, py, pw, ph);

    // Thin inner bevel shadow
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.lineWidth = 4;
    ctx.strokeRect(px + 2, py + 2, pw - 4, ph - 4);

    // Top-left darkroom exposure tag
    ctx.fillStyle = '#f08b46';
    ctx.font = '700 24px ui-monospace, "SF Mono", Menlo, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('SX-70 · ISO 640 · 00:14', px + 44, py + 58);

    // Main quote inside Polaroid darkroom image
    const qLines =
      lang === 'en'
        ? ['“Good design is as little', 'design as possible —', 'keep only the truest voice.”']
        : lang === 'zh-TW'
          ? ['「好設計是盡可能少的設計，', '只保留最真實的那一聲。」']
          : ['「好设计是尽可能少的设计，', '只保留最真实的那一声。」'];
    ctx.fillStyle = '#f5f1e8';
    ctx.font = lang === 'en'
      ? '600 44px -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif'
      : '600 48px -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans CJK SC", sans-serif';
    const startY = py + (qLines.length === 3 ? 260 : 285);
    qLines.forEach((line, idx) => {
      ctx.fillText(line, px + 44, startY + idx * 72);
    });

    // Subtle amber acoustic waveform at bottom of darkroom image
    const bars = [14, 28, 42, 22, 54, 38, 62, 34, 48, 24, 40, 26, 18, 34, 20, 14];
    for (let i = 0; i < bars.length; i++) {
      ctx.fillStyle = i >= 4 && i <= 9 ? '#d9681c' : 'rgba(245, 241, 232, 0.32)';
      ctx.beginPath();
      ctx.roundRect(px + 46 + i * 32, py + ph - 76 - bars[i] * 0.5, 11, bars[i], 5);
      ctx.fill();
    }

    // Iconic wide Polaroid bottom white chin typography
    ctx.fillStyle = '#222428';
    ctx.font = '700 32px ui-monospace, "SF Mono", Menlo, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('NO. 02 · POLAROID SX-70', px, py + ph + 86);

    ctx.fillStyle = '#6c6860';
    ctx.font = '500 28px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    const subText = lang === 'en' ? 'Instant Darkroom Print' : lang === 'zh-TW' ? '拍立得暗房相紙 · 留聲閃記' : '拍立得暗房相纸 · 留声闪记';
    ctx.fillText(subText, px, py + ph + 146);

    ctx.fillStyle = '#cd3726';
    ctx.beginPath();
    ctx.arc(cw - px - 14, py + ph + 86, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7c776d';
    ctx.font = '600 26px ui-monospace, "SF Mono", Menlo, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('2026 · 09:41', cw - px, py + ph + 146);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    return tex;
  }

  function createVinylSleeveTex(lang) {
    const size = 960;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');

    // Deep matte vinyl black sleeve
    const bg = ctx.createLinearGradient(0, 0, size, size);
    bg.addColorStop(0, '#181a20');
    bg.addColorStop(1, '#101216');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    // Subtle LP sleeve spine crease along left edge
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.fillRect(34, 0, 3, size);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(37, 0, 4, size);

    // Subtle concentric debossed ring artwork in top-right corner
    ctx.strokeStyle = 'rgba(217, 104, 28, 0.18)';
    ctx.lineWidth = 3;
    for (let r = 120; r <= 320; r += 36) {
      ctx.beginPath();
      ctx.arc(size - 60, 120, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Braun-orange catalog badge (generous width for NO. 03 · SIDE A · 33⅓ RPM)
    ctx.fillStyle = '#d9681c';
    ctx.beginPath();
    ctx.roundRect(78, 76, 424, 48, 8);
    ctx.fill();
    ctx.fillStyle = '#fffbf6';
    ctx.font = '700 24px ui-monospace, "SF Mono", Menlo, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('NO. 03 · SIDE A · 33⅓ RPM', 96, 101);

    // Title
    const title = lang === 'en' ? 'VINYL ARCHIVE' : lang === 'zh-TW' ? '黑膠留聲檔案' : '黑胶留声档案';
    ctx.fillStyle = '#faf7f0';
    ctx.font = '700 58px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText(title, 78, 226);

    // Hairline Swiss rule
    ctx.fillStyle = 'rgba(245, 241, 232, 0.2)';
    ctx.fillRect(78, 286, size - 156, 2);

    // Quote
    const lines =
      lang === 'en'
        ? ['“Press midnight thoughts', 'into warm vinyl grooves,', 'drop the needle anytime.”']
        : lang === 'zh-TW'
          ? ['「把凌晨的靈感壓進紋路裡，', '隨時落針，原聲重播。」']
          : ['「把凌晨的灵感压进纹路里，', '随时落针，原声重播。」'];
    ctx.fillStyle = 'rgba(245, 241, 232, 0.88)';
    ctx.font = lang === 'en'
      ? '500 44px -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif'
      : '500 48px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    lines.forEach((l, idx) => {
      ctx.fillText(l, 78, 395 + idx * 78);
    });

    // Bottom catalog footer (ZERO '博朗' in zh-TW!)
    ctx.fillStyle = 'rgba(245, 241, 232, 0.16)';
    ctx.fillRect(78, size - 156, size - 156, 2);
    ctx.fillStyle = '#d9681c';
    ctx.beginPath();
    ctx.arc(92, size - 96, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(245, 241, 232, 0.65)';
    ctx.font = '600 25px ui-monospace, "SF Mono", Menlo, sans-serif';
    const foot = lang === 'zh-TW' ? 'STEREO · 48kHz · 百靈工業美學' : lang === 'en' ? 'STEREO · 48kHz · FLASH MEMO LP' : 'STEREO · 48kHz · 博朗工业美学';
    ctx.fillText(foot, 122, size - 95);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    return tex;
  }

  function createVinylDiscGrooveTex() {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const cx = size / 2;
    const cy = size / 2;

    ctx.fillStyle = '#111317';
    ctx.fillRect(0, 0, size, size);

    // Concentric fine micro-grooves + diagonal studio specular highlight sheen
    for (let r = 84; r < 248; r += 3.2) {
      const shade = 20 + Math.round(Math.sin(r * 0.45) * 9);
      ctx.strokeStyle = `rgb(${shade}, ${shade + 2}, ${shade + 5})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Subtle anisotropic vinyl sheen arcs
    const sheen = ctx.createConicGradient(0.4, cx, cy);
    sheen.addColorStop(0.0, 'rgba(255,255,255,0.0)');
    sheen.addColorStop(0.11, 'rgba(255,248,236,0.16)');
    sheen.addColorStop(0.22, 'rgba(255,255,255,0.0)');
    sheen.addColorStop(0.50, 'rgba(255,255,255,0.0)');
    sheen.addColorStop(0.61, 'rgba(255,248,236,0.14)');
    sheen.addColorStop(0.72, 'rgba(255,255,255,0.0)');
    sheen.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.arc(cx, cy, 248, 0, Math.PI * 2);
    ctx.fill();

    // Braun-Orange center record label
    ctx.fillStyle = '#d9681c';
    ctx.beginPath();
    ctx.arc(cx, cy, 86, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 250, 242, 0.72)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 70, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#fffbf6';
    ctx.font = '700 17px ui-monospace, "SF Mono", Menlo, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SIDE A', cx, cy - 34);
    ctx.fillText('33⅓ RPM', cx, cy + 38);

    // Spindle hole
    ctx.fillStyle = '#0c0d10';
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    return tex;
  }

  function createCottonCardTex(lang) {
    const cw = 1024;
    const ch = 768;
    const c = document.createElement('canvas');
    c.width = cw;
    c.height = ch;
    const ctx = c.getContext('2d');

    // Warm archival cotton paper
    ctx.fillStyle = '#f4efe3';
    ctx.fillRect(0, 0, cw, ch);

    // Subtle Swiss architectural hairline grid
    ctx.strokeStyle = 'rgba(29, 29, 31, 0.065)';
    ctx.lineWidth = 1.5;
    for (let x = 140; x < cw; x += 88) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, ch);
      ctx.stroke();
    }
    for (let y = 96; y < ch; y += 88) {
      ctx.beginPath();
      ctx.moveTo(76, y);
      ctx.lineTo(cw, y);
      ctx.stroke();
    }

    // Bold Braun-Orange vertical category spine on left
    ctx.fillStyle = '#d9681c';
    ctx.fillRect(0, 0, 82, ch);

    ctx.save();
    ctx.translate(41, ch / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#fffbf6';
    ctx.font = '700 32px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const spineWord = lang === 'en' ? 'IDEA · ARCHIVE' : lang === 'zh-TW' ? '靈感 · 棉紙卡' : '灵感 · 棉纸卡';
    ctx.fillText(spineWord, 0, 0);
    ctx.restore();

    // Header catalog line
    ctx.fillStyle = '#7a7469';
    ctx.font = '700 25px ui-monospace, "SF Mono", Menlo, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('NO. 04 · COTTON ARCHIVE · 09:41', 132, 86);

    ctx.fillStyle = 'rgba(29, 29, 31, 0.14)';
    ctx.fillRect(132, 128, cw - 196, 2);

    // Main cotton card quote
    const lines =
      lang === 'en'
        ? ['“Fleeting sparks vanish like sound.', 'Cotton stock holds them steady.”']
        : lang === 'zh-TW'
          ? ['「靈感像聲音一樣稍縱即逝，', '棉紙卡把它穩穩留住。」']
          : ['「灵感像声音一样稍纵即逝，', '棉纸卡把它稳稳留住。」'];
    ctx.fillStyle = '#1b1d21';
    ctx.font = lang === 'en'
      ? '650 44px -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif'
      : '650 50px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    lines.forEach((l, idx) => {
      ctx.fillText(l, 132, 266 + idx * 82);
    });

    // Bottom Braun acoustic waveform + micro metadata
    const wBars = [16, 28, 44, 22, 62, 46, 76, 52, 34, 68, 42, 28, 54, 36, 22, 40, 26, 18, 30, 16];
    for (let i = 0; i < wBars.length; i++) {
      ctx.fillStyle = i >= 4 && i <= 10 ? '#d9681c' : '#262930';
      ctx.beginPath();
      ctx.roundRect(134 + i * 38, 548 - wBars[i] * 0.5, 14, wBars[i], 7);
      ctx.fill();
    }

    ctx.fillStyle = '#857f74';
    ctx.font = '600 24px ui-monospace, "SF Mono", Menlo, sans-serif';
    const footLabel = lang === 'zh-TW' ? 'FLASH MEMO · 百靈棉紙典藏' : lang === 'en' ? 'FLASH MEMO · COTTON INDEX CARD' : 'FLASH MEMO · 博朗棉纸典藏';
    ctx.fillText(footLabel, 132, 676);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    return tex;
  }

  // Build the 4 individual floating film style cards inside filmStyleCardGroup
  function createFilmStyleCard(w, h, edgeColor, texUniform, uvRect = null, orderBase = 40) {
    const grp = new THREE.Group();
    const depth = 0.032;
    const bodyMat = new THREE.MeshStandardMaterial({
      color: edgeColor,
      metalness: edgeColor === 0x181c23 ? 0.38 : 0.08,
      roughness: edgeColor === 0x181c23 ? 0.34 : 0.68,
      envMapIntensity: 1.05,
      transparent: true,
      opacity: 0.0,
    });
    const body = new THREE.Mesh(makeRoundedBoxGeo(w, h, depth, 0.036, 0.006), bodyMat);
    body.renderOrder = orderBase;
    grp.add(body);

    const alphaUniform = { value: 0.0 };
    const [x0, x1, y0, y1] = uvRect || [0, 1, 0, 1];
    const faceGeo = createSliceFaceGeo(w - 0.012, h - 0.012, 0.03, x0, x1, y0, y1, false);
    const faceMat = createSingleTexShaderMat(texUniform, alphaUniform);
    const face = new THREE.Mesh(faceGeo, faceMat);
    face.position.z = depth * 0.5 + 0.0018;
    face.renderOrder = orderBase + 1;
    grp.add(face);

    filmStyleCardGroup.add(grp);
    return { grp, bodyMat, alphaUniform, texUniform, weight: 0 };
  }

  const polaroidTexUniform = { value: createPolaroidCardTex('zh-CN') };
  const vinylSleeveTexUniform = { value: createVinylSleeveTex('zh-CN') };
  const cottonTexUniform = { value: createCottonCardTex('zh-CN') };

  const filmStyleCards = [
    // 01: Kodak Portra 400 (real cropped shot-share-workshop.webp)
    createFilmStyleCard(1.22, 1.02, 0x181c23, workshopTexUniform, [0.062, 0.938, 0.318, 0.678], 40),
    // 02: Polaroid SX-70 (wide-chin warm alabaster instant photo frame)
    createFilmStyleCard(0.96, 1.12, 0xeae5d9, polaroidTexUniform, null, 44),
    // 03: Vinyl Archive (square matte obsidian LP sleeve + real 3D spinning vinyl disc!)
    createFilmStyleCard(0.94, 0.94, 0x15171d, vinylSleeveTexUniform, null, 48),
    // 04: Braun Cotton Card (horizontal archival cotton index card with Braun-orange spine)
    createFilmStyleCard(1.24, 0.93, 0xe9e3d6, cottonTexUniform, null, 52),
  ];

  // Real 3D Spinning Grooved Black Vinyl LP Disc tucked behind Style 03 Sleeve!
  const vinylDiscGroup = new THREE.Group();
  const vinylDiscTexUniform = { value: createVinylDiscGrooveTex() };
  const vinylDiscAlpha = { value: 0.0 };
  const vinylRimMat = new THREE.MeshStandardMaterial({
    color: 0x121418,
    metalness: 0.45,
    roughness: 0.25,
    envMapIntensity: 1.25,
    transparent: true,
    opacity: 0.0,
  });
  const vinylCylGeo = new THREE.CylinderGeometry(0.435, 0.435, 0.016, 48);
  vinylCylGeo.rotateX(Math.PI / 2);
  const vinylRimMesh = new THREE.Mesh(vinylCylGeo, vinylRimMat);
  vinylRimMesh.renderOrder = 45;
  vinylDiscGroup.add(vinylRimMesh);

  const vinylFaceGeo = createSliceFaceGeo(0.86, 0.86, 0, 0, 1, 0, 1, true);
  const vinylFaceMat = createSingleTexShaderMat(vinylDiscTexUniform, vinylDiscAlpha);
  const vinylFrontFace = new THREE.Mesh(vinylFaceGeo, vinylFaceMat);
  vinylFrontFace.position.z = 0.009;
  vinylFrontFace.renderOrder = 46;
  vinylDiscGroup.add(vinylFrontFace);
  const vinylBackFace = new THREE.Mesh(vinylFaceGeo, vinylFaceMat);
  vinylBackFace.rotation.y = Math.PI;
  vinylBackFace.position.z = -0.009;
  vinylBackFace.renderOrder = 46;
  vinylDiscGroup.add(vinylBackFace);
  vinylDiscGroup.position.set(0.0, 0.0, -0.032);
  filmStyleCards[2].grp.add(vinylDiscGroup);

  /* =====================================================================
     ACT 2 & ACT 3 INDIVIDUAL FLOATING 3D ET66 KEYCAPS (ZERO CONNECTING TRAY!)
     ===================================================================== */
  function createEt66KeyLegendTexture(spec, lang) {
    const isWide = spec.w > 0.35;
    const cw = isWide ? 512 : 256;
    const ch = isWide ? 168 : 168;
    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, cw, ch);

    const text = spec.labels[lang] || spec.labels['zh-CN'];
    const ink = spec.inkColor || '#f5f3ee';
    ctx.strokeStyle = ink;
    ctx.fillStyle = ink;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (spec.layout === 'stacked') {
      // Top minimalist icon + bottom crisp label (Act 2 Cancel & Photo keys)
      const cx = cw / 2;
      const iy = 58;
      if (spec.icon === 'close') {
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.moveTo(cx - 17, iy - 17);
        ctx.lineTo(cx + 17, iy + 17);
        ctx.moveTo(cx + 17, iy - 17);
        ctx.lineTo(cx - 17, iy + 17);
        ctx.stroke();
      } else if (spec.icon === 'camera') {
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.roundRect(cx - 24, iy - 15, 48, 34, 7);
        ctx.stroke();
        ctx.beginPath();
        ctx.roundRect(cx - 11, iy - 23, 22, 9, 3);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, iy + 2, 10, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.font = '600 32px -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans CJK SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, cx, 122);
    } else if (spec.layout === 'inline-stop') {
      // Wide Vermilion Stop REC keycap: crisp white rounded stop badge + bold label
      const cy = ch / 2;
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.roundRect(96, cy - 26, 52, 52, 13);
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(111, cy - 11, 22, 22, 4);
      ctx.fill();

      ctx.font = '650 44px -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans CJK SC", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 174, cy + 2);
    } else {
      // Act 3 Bottom 4 Independent Function Keys (inline glyph + label)
      const cy = ch / 2;
      if (spec.icon === 'save') {
        // Subtle Braun emerald LED indicator dot + checkmark + Save label
        ctx.fillStyle = '#30d158';
        ctx.beginPath();
        ctx.arc(46, cy, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = ink;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.moveTo(74, cy + 1);
        ctx.lineTo(86, cy + 12);
        ctx.lineTo(106, cy - 11);
        ctx.stroke();
        ctx.font = '600 38px -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans CJK SC", sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, 124, cy + 2);
      } else {
        const glyph = spec.icon === 'back' ? '←' : spec.icon === 'play' ? '▶' : '↑';
        ctx.font = '600 38px -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans CJK SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${glyph} ${text}`, cw / 2, cy + 2);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }

  function buildIndividualEt66Keys(parentGroup, specs, orderStart) {
    const keys = [];
    for (let i = 0; i < specs.length; i++) {
      const sp = specs[i];
      const grp = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({
        color: sp.bodyColor,
        metalness: sp.metalness ?? 0.34,
        roughness: sp.roughness ?? 0.32,
        envMapIntensity: 1.2,
        transparent: true,
        opacity: 0.0,
      });
      const body = new THREE.Mesh(makeRoundedBoxGeo(sp.w, sp.h, sp.d, sp.r || 0.036, 0.011), mat);
      body.renderOrder = orderStart + i * 3;
      grp.add(body);

      // Subtle machined inner cap rim step for authentic Braun ET66 keycap feel
      const capStepMat = new THREE.MeshStandardMaterial({
        color: sp.topColor || sp.bodyColor,
        metalness: (sp.metalness ?? 0.34) * 0.75,
        roughness: (sp.roughness ?? 0.32) + 0.06,
        envMapIntensity: 1.05,
        transparent: true,
        opacity: 0.0,
      });
      const capStep = new THREE.Mesh(
        makeRoundedBoxGeo(sp.w - 0.022, sp.h - 0.022, 0.012, Math.max(0.018, (sp.r || 0.036) - 0.008), 0.004),
        capStepMat
      );
      capStep.position.z = sp.d / 2 + 0.001;
      capStep.renderOrder = orderStart + i * 3 + 1;
      grp.add(capStep);

      const labelAlpha = { value: 0.0 };
      const labelTex = { value: createEt66KeyLegendTexture(sp, 'zh-CN') };
      const labelMat = createSingleTexShaderMat(labelTex, labelAlpha);
      labelMat.depthWrite = false;
      const labelPlane = new THREE.Mesh(new THREE.PlaneGeometry(sp.w * 0.9, sp.h * 0.84), labelMat);
      labelPlane.position.z = sp.d / 2 + 0.009;
      labelPlane.renderOrder = orderStart + i * 3 + 2;
      grp.add(labelPlane);

      parentGroup.add(grp);
      keys.push({ spec: sp, grp, mat, capStepMat, labelAlpha, labelTex });
    }
    return keys;
  }

  // Act 2: 3 Truly Independent Floating 3D ET66 Keycaps (Cancel / Photo / Stop REC — ZERO tray!)
  const recKeysGroup = new THREE.Group();
  recKeysGroup.visible = false;
  instrumentRoot.add(recKeysGroup);

  const recKeyUnits = buildIndividualEt66Keys(recKeysGroup, [
    {
      w: 0.25, h: 0.175, d: 0.068, r: 0.042,
      bodyColor: 0x262a33, topColor: 0x2f343f, inkColor: '#f2efe8', metalness: 0.42, roughness: 0.34,
      layout: 'stacked', icon: 'close',
      labels: { 'zh-CN': '取消', 'zh-TW': '取消', 'en': 'Cancel' },
      homeX: -0.36, homeY: -0.97, openX: -0.495, openY: -0.74, openZ: 0.78, phase: 0.0,
    },
    {
      w: 0.25, h: 0.175, d: 0.068, r: 0.042,
      bodyColor: 0xe6e0d4, topColor: 0xf4f0e6, inkColor: '#1d1d1f', metalness: 0.12, roughness: 0.42,
      layout: 'stacked', icon: 'camera',
      labels: { 'zh-CN': '拍照', 'zh-TW': '拍照', 'en': 'Photo' },
      homeX: -0.11, homeY: -0.97, openX: -0.165, openY: -0.74, openZ: 0.84, phase: 0.65,
    },
    {
      w: 0.58, h: 0.175, d: 0.076, r: 0.042,
      bodyColor: 0xb92c1d, topColor: 0xcd3726, inkColor: '#fffbf6', metalness: 0.16, roughness: 0.34,
      layout: 'inline-stop', icon: 'stop',
      labels: { 'zh-CN': '结束录音', 'zh-TW': '結束錄音', 'en': 'Stop REC' },
      homeX: 0.22, homeY: -0.97, openX: 0.33, openY: -0.74, openZ: 0.92, phase: 1.3,
    },
  ], 90);

  // Act 3: 4 Truly Independent Floating 3D ET66 Function Keycaps (Aligned with the 4 Word Columns above — ZERO tray!)
  const bbBottomKeysGroup = new THREE.Group();
  bbBottomKeysGroup.visible = false;
  instrumentRoot.add(bbBottomKeysGroup);

  const bbBottomKeyUnits = buildIndividualEt66Keys(bbBottomKeysGroup, [
    {
      w: 0.27, h: 0.135, d: 0.064, r: 0.036,
      bodyColor: 0x22262e, topColor: 0x2c303a, inkColor: '#ebe7df', metalness: 0.42, roughness: 0.34,
      layout: 'inline', icon: 'back',
      labels: { 'zh-CN': '返回', 'zh-TW': '返回', 'en': 'Back' },
      homeX: -0.37, homeY: -0.92, openX: -0.51, openY: -0.62, openZ: 0.76, phase: 0.0,
    },
    {
      w: 0.27, h: 0.135, d: 0.064, r: 0.036,
      bodyColor: 0x22262e, topColor: 0x2c303a, inkColor: '#ebe7df', metalness: 0.42, roughness: 0.34,
      layout: 'inline', icon: 'play',
      labels: { 'zh-CN': '播放', 'zh-TW': '播放', 'en': 'Play' },
      homeX: -0.12, homeY: -0.92, openX: -0.17, openY: -0.62, openZ: 0.79, phase: 0.5,
    },
    {
      w: 0.27, h: 0.135, d: 0.064, r: 0.036,
      bodyColor: 0x22262e, topColor: 0x2c303a, inkColor: '#ebe7df', metalness: 0.42, roughness: 0.34,
      layout: 'inline', icon: 'save',
      labels: { 'zh-CN': '保存', 'zh-TW': '儲存', 'en': 'Save' },
      homeX: 0.12, homeY: -0.92, openX: 0.17, openY: -0.62, openZ: 0.82, phase: 1.0,
    },
    {
      w: 0.27, h: 0.135, d: 0.072, r: 0.036,
      bodyColor: 0xc25914, topColor: 0xd9681c, inkColor: '#fffbf6', metalness: 0.22, roughness: 0.3,
      layout: 'inline', icon: 'share',
      labels: { 'zh-CN': '分享', 'zh-TW': '分享', 'en': 'Share' },
      homeX: 0.37, homeY: -0.92, openX: 0.51, openY: -0.62, openZ: 0.88, phase: 1.5,
    },
  ], 105);

  function refreshLocalizedKeycaps(lang) {
    const norm = BIGBANG_WORDS_BY_LANG[lang] ? lang : 'zh-CN';
    const words = BIGBANG_WORDS_BY_LANG[norm];
    for (const kc of bigbangKeycaps) {
      const oldTex = kc.labelTex.value;
      kc.labelTex.value = createKeycapFaceTexture(words[kc.idx], kc.isOrange);
      if (oldTex && typeof oldTex.dispose === 'function') oldTex.dispose();
    }
    for (const unit of [...recKeyUnits, ...bbBottomKeyUnits]) {
      const oldTex = unit.labelTex.value;
      unit.labelTex.value = createEt66KeyLegendTexture(unit.spec, norm);
      if (oldTex && typeof oldTex.dispose === 'function') oldTex.dispose();
    }
    // Refresh trilingual Act 4 Film Cards (Polaroid / Vinyl / Cotton)
    const oldPol = polaroidTexUniform.value;
    polaroidTexUniform.value = createPolaroidCardTex(norm);
    if (oldPol && oldPol.dispose) oldPol.dispose();

    const oldVin = vinylSleeveTexUniform.value;
    vinylSleeveTexUniform.value = createVinylSleeveTex(norm);
    if (oldVin && oldVin.dispose) oldVin.dispose();

    const oldCot = cottonTexUniform.value;
    cottonTexUniform.value = createCottonCardTex(norm);
    if (oldCot && oldCot.dispose) oldCot.dispose();

    // Refresh trilingual Act 5 3D Watch Faces (Apple Watch Ultra + Galaxy Watch5 Pro Day/Night BN0032)
    const oldUltra = ultraWatch3D.faceTex.value;
    ultraWatch3D.faceTex.value = createUltraWatchfaceTex(norm);
    if (oldUltra && oldUltra.dispose) oldUltra.dispose();

    const oldGDay = galaxyWatch3D.dialUniforms.uTexPrev.value;
    const oldGNight = galaxyWatch3D.dialUniforms.uTexCurr.value;
    galaxyWatch3D.dialUniforms.uTexPrev.value = createGalaxyBraunDialTex(false, norm);
    galaxyWatch3D.dialUniforms.uTexCurr.value = createGalaxyBraunDialTex(true, norm);
    if (oldGDay && oldGDay.dispose) oldGDay.dispose();
    if (oldGNight && oldGNight.dispose) oldGNight.dispose();
  }

  /* =====================================================================
     5-ACT CHOREOGRAPHY & WIDE-OPEN ZERO-PHONE-SHELL ARCHITECTURAL CAMERA
     ===================================================================== */
  const CHAPTER_CONFIG = {
    0: { // Page 1 · Prologue: Wide-Open 3-Plane Parallel Concept <-> Full UI
      rotY: -0.26,
      rotX: 0.08,
      assembledRotY: -0.14,
      assembledRotX: 0.03,
      offsetY: 0.0,
      assembledOffsetY: 0.0,
      zoom: 1.03,
      macroZoom: 1.06,
      defaultExplode: 0.0,
      animDur: 0.0,
    },
    1: { // Page 2 · Core Capture: Zero Phone Shell — 3 Wide Parallel Floating Hardware Planes
      rotY: -0.26,
      rotX: 0.08,
      assembledRotY: -0.14,
      assembledRotX: 0.03,
      offsetY: 0.02,
      assembledOffsetY: 0.0,
      zoom: 1.03,
      macroZoom: 1.05,
      defaultExplode: 0.94,
      animDur: 1.35,
    },
    2: { // Page 3 · Big Bang: Zero Phone Shell — Wide Dual-Plane 3x4 Word Keycap Matrix + 4 ET66 Keys
      rotY: 0.26,
      rotX: 0.08,
      assembledRotY: 0.14,
      assembledRotX: 0.03,
      offsetY: 0.02,
      assembledOffsetY: 0.0,
      zoom: 1.03,
      macroZoom: 1.05,
      defaultExplode: 0.94,
      animDur: 1.30,
    },
    3: { // Page 4 · Film Share Workshop: Zero Phone Shell — 35mm Film / Kodak Card / 01-08 CNC Fader
      rotY: -0.26,
      rotX: 0.08,
      assembledRotY: -0.14,
      assembledRotX: 0.03,
      offsetY: 0.02,
      assembledOffsetY: 0.0,
      zoom: 1.03,
      macroZoom: 1.04,
      defaultExplode: 0.94,
      animDur: 1.20,
    },
    4: { // Page 5 · Watch & Multi-Device Ecosystem (True Sculpted 3D Dual Smartwatches!)
      rotY: -0.18,
      rotX: 0.08,
      assembledRotY: -0.18,
      assembledRotX: 0.08,
      offsetY: 0.0,
      assembledOffsetY: 0.0,
      zoom: 1.0,
      macroZoom: 1.0,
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
  let explodeCurrent = initCfg.defaultExplode;
  let watchBlend = currentChapter === 4 ? 1.0 : 0.0;
  let conceptBlend = currentChapter === 0 && conceptOverride ? 1.0 : 0.0;
  function computeShellTarget() {
    const c = CHAPTER_CONFIG[currentChapter] || CHAPTER_CONFIG[0];
    const te = explodeOverride !== null ? explodeOverride : c.defaultExplode;
    if (currentChapter === 4) return 0.0;
    if (currentChapter === 0) return conceptOverride ? 0.0 : 1.0;
    return te > 0.5 ? 0.0 : 1.0;
  }
  let shellAlpha = computeShellTarget();

  // Act 4 Film Style state (synced with 01-08 Braun-Orange Fader, interactive click/drag, and ?film=0..3)
  let lockedFilmIdx = urlFilmParam;
  let manualFilmIdx = urlFilmParam;
  let manualFilmLockUntil = 0;
  let filmStopSmooth = urlFilmParam !== null ? urlFilmParam : 1.0;
  let currentActiveFilmIdx = urlFilmParam !== null ? urlFilmParam : 1;

  const initMacro =
    currentChapter === 0
      ? conceptBlend
      : currentChapter >= 1 && currentChapter <= 3
        ? Math.min(1, explodeCurrent / 0.85)
        : 0;
  let camRotY = initCfg.assembledRotY + (initCfg.rotY - initCfg.assembledRotY) * initMacro;
  let camRotX = initCfg.assembledRotX + (initCfg.rotX - initCfg.assembledRotX) * initMacro;
  let camOffsetY = initCfg.assembledOffsetY + (initCfg.offsetY - initCfg.assembledOffsetY) * initMacro;
  let camZoom = initCfg.zoom + (initCfg.macroZoom - initCfg.zoom) * initMacro;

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

  // Eagerly preload dedicated Act 2 Recording & Act 4 Workshop textures right at boot -> ZERO black/blank flash on switch!
  loadTexture(SHOTS.recording, (tex) => { recTexUniform.value = tex; });
  loadTexture(SHOTS.shareWorkshop, (tex) => { workshopTexUniform.value = tex; });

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
    // Act 5 3D Dual Smartwatches use instant procedural PBR + high-DPI Canvas2D faces — ready immediately!
    if (onBothReady) onBothReady();
    loadTexture(SHOTS.watchUltra, (tex) => { watchUltraTexUniform.value = tex; });
    loadTexture(SHOTS.watchGalaxy, (tex) => { watchGalaxyTexUniform.value = tex; });
  }

  function reveal3DStage() {
    if (revealed) return;
    revealed = true;
    renderFrame(performance.now());
    stageVisual.classList.add('is-3d-ready');
    setTimeout(() => {
      Object.values(SHOTS).forEach((u) => loadTexture(u));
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
      if (!revealed) reveal3DStage();
      if (isVisible && !document.hidden) startLoop();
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
      if (targetUrl === SHOTS.recording) recTexUniform.value = tex;
      if (targetUrl === SHOTS.shareWorkshop) workshopTexUniform.value = tex;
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

  // Pointer hover parallax + 3D drag rotation + direct 3D Film Fader Raycaster scrubbing + click-to-lightbox
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const faderLocalPt = new THREE.Vector3();
  let isDraggingFader = false;

  function hitTestFilmFader(clientX, clientY) {
    if (currentChapter !== 3 || currentStudioMode !== 'workshop' || !filmFaderGroup.visible) return null;
    const rect = layer.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObject(filmFaderHitMesh, false);
    if (!hits.length) return null;
    faderLocalPt.copy(hits[0].point);
    filmFaderGroup.worldToLocal(faderLocalPt);
    // Map local X along stops 0..3 (or clamp across 0..3 stops cleanly)
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < 4; i++) {
      const d = Math.abs(faderLocalPt.x - ffStopXs[i]);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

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
    const hitStop = hitTestFilmFader(e.clientX, e.clientY);
    if (hitStop !== null) {
      isDraggingFader = true;
      activePointerId = e.pointerId;
      manualFilmIdx = hitStop;
      manualFilmLockUntil = performance.now() + 7500;
      stageVisual.classList.add('has-interacted');
      try { layer.setPointerCapture(e.pointerId); } catch (_) {}
      if (isVisible && !document.hidden) startLoop();
      return;
    }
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
    if (isDraggingFader && e.pointerId === activePointerId) {
      const hitStop = hitTestFilmFader(e.clientX, e.clientY);
      if (hitStop !== null) {
        manualFilmIdx = hitStop;
        manualFilmLockUntil = performance.now() + 7500;
      }
      return;
    }
    if (!isDragging || e.pointerId !== activePointerId) return;
    const dx = e.clientX - lastPointerX;
    const dy = e.clientY - lastPointerY;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    dragTravel += Math.hypot(dx, dy);
    if (dragTravel > 6) {
      stageVisual.classList.add('has-interacted');
    }

    dragTargetY += dx * 0.011;
    dragTargetX = Math.max(-0.72, Math.min(0.72, dragTargetX + dy * 0.008));
  });

  function endDrag(e) {
    if (isDraggingFader && (!e || e.pointerId === activePointerId)) {
      isDraggingFader = false;
      try {
        if (activePointerId !== null) layer.releasePointerCapture(activePointerId);
      } catch (_) {}
      activePointerId = null;
      return;
    }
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

  // Responsive camera framing (enlarged +25% Apple Showcase presence with guaranteed zero clipping!)
  let baseCamDist = 4.68;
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
    const fitH = (H * 1.20) / (2 * Math.tan(fovRad / 2));
    const fitW = (W * (camera.aspect < 1.0 ? 1.92 : 1.66)) / (2 * Math.tan(fovRad / 2) * camera.aspect);
    baseCamDist = Math.max(4.48, fitH, fitW);
    camera.updateProjectionMatrix();
    if (revealed) renderFrame(performance.now());
  }
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(layer);

  // Smooth dual 3D smartwatch animation state (side-by-side in 'both', centered close-up in 'ultra'/'galaxy')
  const watchState = {
    ultraX: -0.58, ultraY: 0.04, ultraZ: 0.06, ultraScale: 1.02, ultraOp: 1,
    galaxyX: 0.58, galaxyY: -0.02, galaxyZ: 0.10, galaxyScale: 1.02, galaxyOp: 1,
  };

  let isVisible = true;
  let rafId = 0;
  let lastTs = performance.now();
  const reducedMotion = Boolean(
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  // Crisp tactile mechanical button press envelope: quick decisive press (0..0.28), brief hold (0.28..0.46), damped release (0.46..1.0)
  function mechPress(u) {
    if (u <= 0 || u >= 1) return 0;
    if (u < 0.28) {
      const k = u / 0.28;
      return 1 - Math.pow(1 - k, 3);
    }
    if (u < 0.46) return 1.0;
    const k = (u - 0.46) / 0.54;
    return 1 - (k * k * (3 - 2 * k));
  }
  function easeInOutCubic(u) {
    const c = Math.max(0, Math.min(1, u));
    return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
  }
  // Synchronize initial localized keycap silkscreen textures
  refreshLocalizedKeycaps(currentLang);
  const lightRimColor = new THREE.Color(0xffb57d);
  const darkRimColor = new THREE.Color(0xd9681c);
  const lightAluHiColor = new THREE.Color(0xe7e3da);
  const darkAluHiColor = new THREE.Color(0x363c48);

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

    // 3. Chapter dynamic macro dolly camera, explode & Act 5 Watch Stage blend
    const cfg = CHAPTER_CONFIG[currentChapter] || CHAPTER_CONFIG[0];
    const targetExplode = explodeOverride !== null ? explodeOverride : cfg.defaultExplode;
    const extraExplodeAngle = currentChapter === 0 && targetExplode > 0.65 ? -0.34 : 0;

    const poseRate = 1 - Math.exp(-dt * 4.8);
    const conceptTarget = currentChapter === 0 && conceptOverride ? 1.0 : 0.0;
    conceptBlend += (conceptTarget - conceptBlend) * (1 - Math.exp(-dt * 6.2));
    const conceptEase = conceptBlend * conceptBlend * (3 - 2 * conceptBlend);

    explodeCurrent += (targetExplode - explodeCurrent) * (1 - Math.exp(-dt * 5.2));
    const explodeEase = Math.max(0, Math.min(1, explodeCurrent / 0.85));
    const macroFactor =
      currentChapter === 0
        ? conceptEase
        : currentChapter >= 1 && currentChapter <= 3
          ? explodeEase
          : 0;

    const targetRotY = cfg.assembledRotY + (cfg.rotY - cfg.assembledRotY) * macroFactor + extraExplodeAngle;
    const targetRotX = cfg.assembledRotX + (cfg.rotX - cfg.assembledRotX) * macroFactor;
    const targetOffsetY = cfg.assembledOffsetY + (cfg.offsetY - cfg.assembledOffsetY) * macroFactor;
    const targetZoom = cfg.zoom + (cfg.macroZoom - cfg.zoom) * macroFactor;

    camRotY += (targetRotY - camRotY) * poseRate;
    camRotX += (targetRotX - camRotX) * poseRate;
    camOffsetY += (targetOffsetY - camOffsetY) * poseRate;
    camZoom += (targetZoom - camZoom) * poseRate;

    const watchTarget = currentChapter === 4 ? 1.0 : 0.0;
    watchBlend += (watchTarget - watchBlend) * (1 - Math.exp(-dt * 7.5));

    const watchEase = watchBlend * watchBlend * (3 - 2 * watchBlend);
    const phoneVis = Math.max(0, (1.0 - watchEase) * (1.0 - conceptEase));
    // Keep shared dual-theme uniform live across ALL chapters (Act 1 VU + Act 2 needle-free VU!)
    conceptThemeUniform.value = themeCurrent;

    // Update Prologue Ultra-Crafted Multi-Plane Braun CNC Concept Sculpture
    conceptGroup.visible = conceptEase > 0.012;
    if (conceptGroup.visible) {
      conceptAlphaUniform.value = conceptEase;
      conceptAluMat.color.copy(lightAluColor).lerp(darkAluColor, themeCurrent);
      conceptAluHiMat.color.copy(lightAluHiColor).lerp(darkAluHiColor, themeCurrent);
      conceptPaperEdgeMat.color.copy(edgeColors.paperLight).lerp(edgeColors.paperDark, themeCurrent);
      conceptTickMat.color.setHex(themeCurrent > 0.5 ? 0x9aa0ab : 0x767168);
      conceptTickMat.opacity = 0.88 * conceptEase;
      conceptGlassMat.opacity = 0.1 * conceptEase;
      conceptGlassGlintMat.opacity = 0.032 * conceptEase;
      conceptNeedleShadowMat.opacity = 0.24 * conceptEase;
      conceptCardShadowMat.opacity = 0.24 * conceptEase;
      for (const m of conceptAllMats) {
        m.opacity = conceptEase;
      }

      // Story-Synchronized 4-Beat Sequential Mechanical Demo (6.4s cycle, 1.6s/beat — 1:1 aligned with Prologue copy!)
      const p1Cycle = reducedMotion ? 0 : (t % 6.4);
      // Beat 1 (0.0 - 1.6s): Press Concave Vermilion REC Key (-0.09 Z) -> Live Analog VU Needle Surge!
      const b1Press = reducedMotion ? 0 : mechPress(Math.min(1, Math.max(0, (p1Cycle - 0.12) / 1.25)));
      // Beat 2 (1.6 - 3.2s): Click 3-Rib Aluminum Capsule Toggle cleanly right of Amber LED (ZERO overlap!) -> Warm Radial LED Glow!
      const b2Phase = reducedMotion ? 0.5 : Math.min(1, Math.max(0, (p1Cycle - 1.75) / 0.72));
      const b2Return = reducedMotion ? 0 : Math.min(1, Math.max(0, (p1Cycle - 2.65) / 0.55));
      const togPos01 = reducedMotion ? 1.0 : easeInOutCubic(b2Phase) * (1 - easeInOutCubic(b2Return) * 0.92);
      // Beat 3 (3.2 - 4.8s): 5-Rib Braun-Orange Fader Damped Detent Step -> Cotton-Paper Stack Micro-Respond!
      const b3Step = reducedMotion ? 0 : easeInOutCubic(Math.min(1, Math.max(0, (p1Cycle - 3.35) / 0.95)));
      const b3Index = Math.floor(t / 6.4) % 3; // cycles stops 0->1->2->3
      const faderStopA = stopXs[b3Index];
      const faderStopB = stopXs[b3Index + 1];
      const cardBreath = reducedMotion ? 0 : Math.sin(Math.min(1, Math.max(0, (p1Cycle - 3.35) / 1.2)) * Math.PI) * 0.042;
      // Beat 4 (4.8 - 6.4s): 17-Tooth CNC Knurled Side Thumbwheel Ratchet Micro-Rotation!
      const b4Step = reducedMotion ? 0 : easeInOutCubic(Math.min(1, Math.max(0, (p1Cycle - 4.95) / 1.15)));
      const wheelBaseStep = Math.floor(t / 6.4) * 1.05;

      const conv = 1 - conceptEase; // 0 = orthogonal 3-plane sculpture, 1 = converged into full instrument
      for (const item of CONCEPT_PIECES) {
        const hoverFloat = reducedMotion ? 0 : Math.sin(t * 1.15 + item.phase) * item.floatAmp * conceptEase;
        const cardExtraZ =
          (item.obj === conceptCardFront ? cardBreath : item.obj === conceptCardBack ? cardBreath * 0.5 : 0) * conceptEase;
        item.obj.position.set(
          item.rest[0] + (item.target[0] - item.rest[0]) * conv,
          item.rest[1] + (item.target[1] - item.rest[1]) * conv + hoverFloat,
          item.rest[2] + (item.target[2] - item.rest[2]) * conv + cardExtraZ
        );
        // Strict Dieter Rams orthogonal parallelism: every part stays 0, 0, 0 in local space!
        item.obj.rotation.set(0, 0, 0);
        const sc = item.restScale * (1 - conv * 0.55);
        item.obj.scale.setScalar(sc);
      }

      // Apply Beat 1: Concave REC Plunger Press (-0.09 Z) + Rim Glow + Synchronized VU Meter Surge
      recPlunger.position.z = -b1Press * 0.09;
      conceptVermilionGlowMat.opacity = (0.18 + b1Press * 0.42) * conceptEase;
      const idleVu = reducedMotion ? -0.15 : -0.22 + Math.sin(t * 1.8) * 0.14 + Math.cos(t * 3.2) * 0.05;
      const vuAng = idleVu + b1Press * 0.66;
      conceptVuNeedlePivot.rotation.z = -vuAng;
      conceptVuShadowPivot.rotation.z = -vuAng;

      // Apply Beat 2: 3-Rib Capsule Toggle Click (left stop +0.005 stays strictly clear of LED ring -0.112!) + Soft Circular Radial LED Glow
      togKnob.position.x = 0.005 + togPos01 * 0.093;
      conceptLedMat.emissiveIntensity = 0.65 + togPos01 * 1.95;
      conceptLedHaloMat.opacity = (0.28 + togPos01 * 0.62) * conceptEase;

      // Apply Beat 3: 5-Rib Braun-Orange Fader Damped Step across 4 Metallic Detent Pins
      faderThumb.position.x = reducedMotion ? stopXs[1] : faderStopA + (faderStopB - faderStopA) * b3Step;

      // Apply Beat 4: 17-Tooth CNC Knurled Side Thumbwheel Ratchet Micro-Turn
      wheelSpinner.rotation.y = wheelBaseStep + b4Step * 1.05 + (reducedMotion ? 0 : t * 0.08);
    }

    // Structured 3D encapsulation morph: Dedicated shellAlpha keeps phoneShellVis === 0.000 across ALL exploded switches -> ZERO black flash!
    instrumentRoot.visible = phoneVis > 0.015;
    instrumentRoot.position.z = -watchEase * 1.15 - conceptEase * 0.55;
    instrumentRoot.rotation.y = watchEase * Math.PI * 0.62 - conceptEase * 0.42;
    const phoneScale = (1.0 - watchEase * 0.34) * (1.0 - conceptEase * 0.24);
    instrumentRoot.scale.set(phoneScale, phoneScale * (1.0 - watchEase * 0.14), phoneScale);

    const shellTarget = computeShellTarget();
    shellAlpha += (shellTarget - shellAlpha) * (1 - Math.exp(-dt * 8.5));
    if (shellTarget === 0 && shellAlpha < 0.002) shellAlpha = 0.0;
    const phoneShellVis = phoneVis * shellAlpha;
    const showPhoneShell = phoneShellVis > 0.012;
    baseChassis.visible = showPhoneShell;
    baseScreenMesh.visible = showPhoneShell;
    glintMesh.visible = showPhoneShell;
    baseBodyMat.opacity = phoneShellVis;
    baseAlphaUniform.value = phoneShellVis;
    glintMat.opacity = 0.018 * phoneShellVis;
    baseDimUniform.value = explodeCurrent * 0.35;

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

    // 5. Update Strictly Parallel Floating Hardware Slabs (Zero phone shell when exploded; seamless glide back on Assembled!)
    const groupRate = 1 - Math.exp(-dt * 14.0);
    const rawSlabT = Math.max(0, Math.min(1, (explodeCurrent - 0.02) / 0.16));
    const slabReveal = rawSlabT * rawSlabT * (3 - 2 * rawSlabT);

    for (const entry of ALL_GROUPS) {
      entry.weight += (entry.targetWeight - entry.weight) * groupRate;
      const active = entry.weight > 0.008 && phoneVis > 0.02;
      entry.group.visible = active;
      if (!active) continue;

      const w = entry.weight * phoneVis;
      const liftT = explodeCurrent * entry.weight;

      for (let sIdx = 0; sIdx < entry.slabs.length; sIdx++) {
        const slab = entry.slabs[sIdx];
        const slabOpacity = slab.hideWhenExploded
          ? w * slabReveal * Math.max(0, 1 - liftT * 2.4)
          : w * slabReveal;

        const z = slab.minZ * slabReveal + (slab.maxZ - slab.minZ * slabReveal) * liftT;
        const shiftX = (slab.shiftXY ? slab.shiftXY[0] : 0) * liftT;
        let shiftY = (slab.shiftXY ? slab.shiftXY[1] : 0) * liftT;

        // Act 2 Story Beat 1: Thermal paper gently feeds up during voice capture + arrival slide-out
        if (entry.key === 'recording' && sIdx === 0) {
          const slideT = Math.min(1, p / 0.78);
          const slideEase = 1 - Math.pow(1 - slideT, 3);
          const p2Cycle = reducedMotion ? 0 : (t % 5.4);
          const paperFeed = reducedMotion ? 0 : Math.sin(Math.min(1, p2Cycle / 1.8) * Math.PI) * 0.026 * liftT;
          shiftY += -(1 - slideEase) * 0.12 + paperFeed;
        }
        slab.slabGroup.position.set(shiftX, shiftY, z);

        const targetScale = 1.0 + ((slab.explodeScale || 1.0) - 1.0) * liftT;
        slab.slabGroup.scale.setScalar(targetScale);

        const tilt = slab.tilt || [0, 0, 0];
        slab.slabGroup.rotation.set(
          tilt[0] * liftT,
          tilt[1] * liftT,
          tilt[2] * liftT
        );

        const showSlab = slabOpacity > 0.01;
        slab.slabBodyMesh.visible = showSlab;
        slab.faceMesh.visible = showSlab;
        slab.alphaUniform.value = slabOpacity;
        slab.slabEdgeMat.opacity = slabOpacity;
        if (slab.extraBezel) {
          slab.extraBezel.visible = showSlab;
          slab.extraBezelMat.opacity = slabOpacity;
        }

        if (slab.edgeKind === 'paper') {
          slab.slabEdgeMat.color.copy(edgeColors.paperLight).lerp(edgeColors.paperDark, themeCurrent);
        } else if (slab.edgeKind === 'alu') {
          slab.slabEdgeMat.color.copy(edgeColors.aluLight).lerp(edgeColors.aluDark, themeCurrent);
        }

        // Only cast flat shadows onto the phone screen when the phone shell itself is visible!
        const showShadow = showSlab && phoneShellVis > 0.04;
        slab.shadowMesh.visible = showShadow;
        if (showShadow) {
          slab.shadowMesh.position.set(z * 0.09 + shiftX * 0.4, -z * 0.11 + shiftY * 0.4, Math.max(0.0004, Math.abs(z) * 0.06));
          slab.shadowMat.opacity = Math.min(0.42, Math.abs(z) * 1.1) * slabOpacity * phoneShellVis;
        }
      }

      if (entry.key === 'home') {
        homeVuNeedle.nMat.opacity = w;
        homeVuNeedle.capMat.opacity = w;
        homeVuNeedle.pivot.position.z = (slabReveal > 0.01 ? homeVuNeedle.targetSlab.thickness : 0.003) + 0.0045;
        const ang = -0.12 + Math.sin(t * 2.15) * 0.28 + Math.sin(t * 4.7) * 0.11 + Math.cos(t * 1.35) * 0.08;
        homeVuNeedle.pivot.rotation.z = -ang;
      } else if (entry.key === 'recording') {
        recVuNeedle.nMat.opacity = w * slabReveal;
        recVuNeedle.capMat.opacity = w * slabReveal;
        recVuNeedle.pivot.position.z = recVuNeedle.targetSlab.thickness + 0.011;
        const ang = 0.06 + Math.sin(t * 4.2) * 0.34 + Math.sin(t * 9.3) * 0.14 + Math.cos(t * 2.4) * 0.12;
        recVuNeedle.pivot.rotation.z = -ang;
      }
    }

    // 6. Act 2 Tier 1 (Top Back): Twin TG60 Reels 100% Unobstructed ABOVE Thermal Paper + Tier 4: 3 Independent ET66 Keys
    const recHoverWeight = currentChapter === 1 ? explodeEase * phoneVis : 0;
    const recAnimActive = currentChapter === 1 && (p < 0.995 || recHoverWeight > 0.05) && phoneVis > 0.1;
    recAnimGroup.visible = recAnimActive;
    if (recAnimActive) {
      const arrivalEnv = p < 0.995 ? Math.sin(p * Math.PI) : 0;
      const spoolOp = Math.max(recHoverWeight * 0.92, Math.min(1, arrivalEnv * 1.35));
      const spoolSpin = reducedMotion ? 0 : t * 1.35 + (p < 0.995 ? p * 4.0 : 0);
      leftReel.rotation.z = -spoolSpin;
      rightReel.rotation.z = -spoolSpin * 1.04 + 0.4;
      // Elevated cleanly to y = +0.88 (above Thermal Paper top y = +0.58) -> 100% unobstructed, ZERO top clipping!
      leftReel.position.set(-0.36, 0.88, -0.82 * recHoverWeight + 0.08 * (1 - recHoverWeight));
      rightReel.position.set(0.36, 0.88, -0.82 * recHoverWeight + 0.08 * (1 - recHoverWeight));
      leftReel.scale.setScalar(0.94);
      rightReel.scale.setScalar(0.94);
      reelMat.opacity = spoolOp;
      reelHubMat.opacity = spoolOp;
      leftReel.userData.dotMat.opacity = spoolOp;
      rightReel.userData.dotMat.opacity = spoolOp;

      for (const ring of recPulseRings) {
        const rp = p < 0.995 ? Math.max(0, Math.min(1, (p - ring.phase) / 0.65)) : 0;
        const rScale = 0.55 + rp * 2.15;
        ring.mesh.scale.setScalar(rScale);
        ring.mat.opacity = arrivalEnv > 0.01 ? Math.sin(rp * Math.PI) * 0.65 * arrivalEnv : 0;
      }
    }

    const showRecKeys = currentChapter === 1 && recHoverWeight > 0.04;
    recKeysGroup.visible = showRecKeys;
    if (showRecKeys) {
      const p2Cycle = reducedMotion ? 0 : (t % 5.4);
      // Beat 1 (0..1.8s): gentle Cancel micro-breath; Beat 2 (1.8..3.6s): Photo tap; Beat 3 (3.6..5.4s): firm Vermilion Stop REC press!
      const recPresses = [
        reducedMotion ? 0 : mechPress(Math.min(1, Math.max(0, (p2Cycle - 0.5) / 1.05))) * 0.45,
        reducedMotion ? 0 : mechPress(Math.min(1, Math.max(0, (p2Cycle - 1.95) / 1.2))),
        reducedMotion ? 0 : mechPress(Math.min(1, Math.max(0, (p2Cycle - 3.75) / 1.3))),
      ];
      for (let i = 0; i < recKeyUnits.length; i++) {
        const u = recKeyUnits[i];
        const sp = u.spec;
        const press = recPresses[i];
        const kx = sp.homeX + (sp.openX - sp.homeX) * recHoverWeight;
        const ky = sp.homeY + (sp.openY - sp.homeY) * recHoverWeight;
        const kz = 0.04 + (sp.openZ - 0.04) * recHoverWeight - press * (i === 2 ? 0.088 : 0.075);
        u.grp.position.set(kx, ky, kz);
        u.grp.rotation.set(0, 0, 0);
        u.mat.opacity = recHoverWeight;
        u.capStepMat.opacity = recHoverWeight;
        u.labelAlpha.value = recHoverWeight;
        if (i === 2) {
          u.capStepMat.emissive.setHex(0x6e140b);
          u.capStepMat.emissiveIntensity = press * 0.85;
        } else {
          u.capStepMat.emissive.setHex(0x2a2d34);
          u.capStepMat.emissiveIntensity = press * 0.45;
        }
      }
    }

    // 7. Act 3 Wide-Spaced Dual-Plane 3x4 Word Keycaps + 4 Independent Bottom ET66 Keys (Story Beats 1-5!)
    const bbHoverWeight = currentChapter === 2 ? explodeEase * phoneVis : 0;
    const bbAnimActive = currentChapter === 2 && (p < 0.995 || bbHoverWeight > 0.04) && phoneVis > 0.1;
    bigbangAnimGroup.visible = bbAnimActive;
    const p3Cycle = reducedMotion ? 0 : (t % 6.0);
    if (bbAnimActive) {
      const alphaEnv = Math.max(
        bbHoverWeight,
        p < 0.12 ? p / 0.12 : p < 0.995 ? 1.0 : 0
      );

      for (const kc of bigbangKeycaps) {
        let arriveT = 1.0;
        if (p < 0.995) {
          const delay = kc.col * 0.06 + kc.row * 0.05;
          const u = Math.max(0, Math.min(1, (p - delay) / 0.52));
          arriveT = 1 - Math.pow(1 - u, 3);
        }
        const spread = bbHoverWeight * arriveT;
        const waveZ = reducedMotion ? 0 : Math.sin(t * 1.9 - kc.wavePhase) * 0.016 * bbHoverWeight;
        // Beats 1-4 (0.0 - 4.8s): Sequential fingertip tap across the 4 highlighted Braun-orange word keycaps!
        let tapPress = 0;
        if (kc.isOrange && !reducedMotion) {
          const beatStart = kc.col * 1.15 + 0.1;
          tapPress = mechPress(Math.min(1, Math.max(0, (p3Cycle - beatStart) / 0.95)));
          kc.mat.emissive.setHex(0x7a3006);
          kc.mat.emissiveIntensity = 0.12 + tapPress * 0.85;
        } else {
          kc.mat.emissive.setHex(0x000000);
          kc.mat.emissiveIntensity = 0;
        }
        const kx = kc.homeX + (kc.openX - kc.homeX) * spread;
        const ky = kc.homeY + (kc.openY - kc.homeY) * spread;
        const kz = 0.04 + (kc.targetZ - 0.04) * spread + waveZ - tapPress * 0.082;
        kc.mesh.position.set(kx, ky, kz);
        kc.mesh.rotation.set(0, 0, 0);
        kc.mesh.scale.setScalar(1.0 + 0.34 * spread);
        kc.mat.opacity = alphaEnv;
        kc.labelAlpha.value = alphaEnv;
      }
    }

    const showBbBottomKeys = currentChapter === 2 && bbHoverWeight > 0.04;
    bbBottomKeysGroup.visible = showBbBottomKeys;
    if (showBbBottomKeys) {
      // Beat 5 (4.7 - 6.0s): Sequential tactile press of Save (idx 2) -> Share (idx 3) completing recompose!
      const bbKeyPresses = [
        0,
        0,
        reducedMotion ? 0 : mechPress(Math.min(1, Math.max(0, (p3Cycle - 4.65) / 0.68))),
        reducedMotion ? 0 : mechPress(Math.min(1, Math.max(0, (p3Cycle - 5.15) / 0.78))),
      ];
      for (let i = 0; i < bbBottomKeyUnits.length; i++) {
        const u = bbBottomKeyUnits[i];
        const sp = u.spec;
        const press = bbKeyPresses[i];
        const kx = sp.homeX + (sp.openX - sp.homeX) * bbHoverWeight;
        const ky = sp.homeY + (sp.openY - sp.homeY) * bbHoverWeight;
        const kz = 0.04 + (sp.openZ - 0.04) * bbHoverWeight - press * 0.078;
        u.grp.position.set(kx, ky, kz);
        u.grp.rotation.set(0, 0, 0);
        u.mat.opacity = bbHoverWeight;
        u.capStepMat.opacity = bbHoverWeight;
        u.labelAlpha.value = bbHoverWeight;
        u.capStepMat.emissive.setHex(i === 3 ? 0x7c3105 : 0x164a28);
        u.capStepMat.emissiveIntensity = press * 0.78;
      }
    }

    // 8. Act 4 Zero-Phone-Shell 3 Parallel Darkroom Planes: 35mm Film (-0.75) / 4-Style Live Card (+0.05) / Interactive 01-08 Fader (+0.85)
    const filmHoverWeight = currentChapter === 3 ? explodeEase * phoneVis : 0;
    const isWorkshopExploded = currentChapter === 3 && currentStudioMode === 'workshop' && filmHoverWeight > 0.04;

    const fCycle = reducedMotion ? 1.0 : (t % 7.2) / 1.8; // 4 unhurried beats (1.8s/style): 01 -> 02 -> 03 -> 04 -> 01
    const fSeg = Math.floor(fCycle) % 4;
    const fLocal = fCycle - Math.floor(fCycle);
    const fMove = reducedMotion ? 0 : easeInOutCubic(Math.min(1, Math.max(0, (fLocal - 0.65) / 0.30)));
    const fSeq = [0, 1, 2, 3, 0];
    const autoStopPos = reducedMotion ? 1 : fSeq[fSeg] + (fSeq[fSeg + 1] - fSeq[fSeg]) * fMove;

    const hasManualFilm = lockedFilmIdx !== null || (manualFilmIdx !== null && (isDraggingFader || now < manualFilmLockUntil));
    const targetStopPos = lockedFilmIdx !== null ? lockedFilmIdx : hasManualFilm ? manualFilmIdx : autoStopPos;
    if (hasManualFilm) {
      filmStopSmooth += (targetStopPos - filmStopSmooth) * (1 - Math.exp(-dt * 14.0));
    } else {
      filmStopSmooth = autoStopPos;
    }
    const activeFilmIdx = Math.max(0, Math.min(3, Math.round(filmStopSmooth)));
    currentActiveFilmIdx = activeFilmIdx;

    const filmAnimActive = currentChapter === 3 && (p < 0.995 || filmHoverWeight > 0.06) && phoneVis > 0.1;
    filmAnimGroup.visible = filmAnimActive;
    if (filmAnimActive) {
      const filmAdvanceX = -(filmStopSmooth - 1.5) * 0.14;
      const sweepOffset = p < 0.995 ? -(1 - p) * 0.65 : 0;
      filmStripMesh.position.set(filmAdvanceX + sweepOffset, 0.20, -0.75 * filmHoverWeight + 0.25 * (1 - filmHoverWeight));
      filmStripMesh.rotation.set(0, 0, 0);
      filmStripMesh.scale.setScalar(1.08);
      filmGlowMesh.position.set(filmAdvanceX + sweepOffset, 0.20, -0.77 * filmHoverWeight + 0.23 * (1 - filmHoverWeight));
      filmGlowMesh.rotation.set(0, 0, 0);
      filmGlowMesh.scale.setScalar(1.08);
      filmStripMat.opacity = Math.max(filmHoverWeight * 0.88, p < 0.995 ? Math.sin(p * Math.PI) * 0.85 : 0);
      filmGlowMat.opacity = filmHoverWeight * 0.18;
    }

    // 4-Style Live Dynamic Film Card Switching (01 Kodak / 02 Polaroid SX-70 / 03 Vinyl + 3D Spinning LP / 04 Braun Cotton)
    filmStyleCardGroup.visible = isWorkshopExploded;
    if (isWorkshopExploded) {
      filmStyleCardGroup.position.set(0, 0.22, 0.05 * filmHoverWeight);
      filmStyleCardGroup.rotation.set(0, 0, 0);
      const cardRate = 1 - Math.exp(-dt * 10.5);
      for (let i = 0; i < filmStyleCards.length; i++) {
        const card = filmStyleCards[i];
        const targetW = i === activeFilmIdx ? 1.0 : 0.0;
        card.weight += (targetW - card.weight) * cardRate;
        if (lockedFilmIdx !== null && i === activeFilmIdx) card.weight = 1.0;
        if (lockedFilmIdx !== null && i !== activeFilmIdx) card.weight = 0.0;

        const cw = card.weight * filmHoverWeight;
        card.grp.visible = cw > 0.015;
        if (!card.grp.visible) continue;

        const slideIn = (1 - card.weight) * 0.12;
        const vinylCenterShift = i === 2 ? -0.14 * card.weight : 0;
        card.grp.position.set(vinylCenterShift + slideIn, 0, (card.weight - 1) * 0.08);
        card.grp.scale.setScalar(0.94 + card.weight * 0.06);
        card.bodyMat.opacity = cw;
        card.alphaUniform.value = cw;

        if (i === 2) {
          // Real 3D Spinning Grooved Black Vinyl LP smoothly slides out right edge of sleeve!
          vinylDiscGroup.position.set(0.36 * card.weight, 0, -0.028);
          vinylDiscGroup.rotation.z = reducedMotion ? -0.35 : -(t * 0.65);
          vinylRimMat.opacity = cw;
          vinylDiscAlpha.value = cw;
        }
      }
    }

    const showFilmFader = currentChapter === 3 && currentStudioMode === 'workshop' && filmHoverWeight > 0.04;
    filmFaderGroup.visible = showFilmFader;
    if (showFilmFader) {
      const fOp = filmHoverWeight;
      filmFaderGroup.position.set(0, -0.72, 0.85 * filmHoverWeight);
      filmFaderGroup.rotation.set(0, 0, 0);
      ffChassisMat.color.copy(themeCurrent > 0.5 ? darkAluColor : lightAluColor);
      ffChassisMat.opacity = fOp;
      ffSlotMat.opacity = fOp;
      ffTickMat.opacity = fOp * 0.92;
      ffOrangeMat.opacity = fOp;
      ffScaleAlpha.value = fOp;
      ffScaleTexUniform.value = ffScaleTexCache[activeFilmIdx] || ffScaleTexCache[1];

      const stopFloor = Math.max(0, Math.min(3, Math.floor(filmStopSmooth)));
      const stopCeil = Math.max(0, Math.min(3, Math.ceil(filmStopSmooth)));
      const stopFrac = filmStopSmooth - stopFloor;
      filmFaderThumb.position.x = ffStopXs[stopFloor] + (ffStopXs[stopCeil] - ffStopXs[stopFloor]) * stopFrac;
    }

    // 9. Act 5: TRUE SCULPTED 3D DUAL SMARTWATCHES (Apple Watch Ultra + Samsung Galaxy Watch5 Pro with Live BN0032!)
    watchStageGroup.visible = watchBlend > 0.015;
    if (watchStageGroup.visible) {
      const rateW = 1 - Math.exp(-dt * 6.5);
      const uTarget =
        currentWatchMode === 'ultra'
          ? { x: 0.0, y: 0.02, z: 0.22, s: 1.32, op: 1.0 }
          : currentWatchMode === 'galaxy'
            ? { x: -0.95, y: 0.05, z: -0.45, s: 0.68, op: 0.0 }
            : { x: -0.57, y: 0.04, z: 0.06, s: 1.02, op: 1.0 };

      const gTarget =
        currentWatchMode === 'galaxy'
          ? { x: 0.0, y: 0.02, z: 0.22, s: 1.34, op: 1.0 }
          : currentWatchMode === 'ultra'
            ? { x: 0.95, y: -0.05, z: -0.45, s: 0.68, op: 0.0 }
            : { x: 0.57, y: -0.02, z: 0.10, s: 1.02, op: 1.0 };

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

      // Rhythmic tactile wrist-capture actuation (staggered 5.6s loop)
      const wCycle = reducedMotion ? 0 : (t % 5.6);
      const ultraActionPress = reducedMotion ? 0 : mechPress(Math.min(1, Math.max(0, (wCycle - 0.5) / 1.25)));
      const galaxyPusherPress = reducedMotion ? 0 : mechPress(Math.min(1, Math.max(0, (wCycle - 3.1) / 1.25)));

      // Update 3D Apple Watch Ultra
      ultraWatch3D.group.visible = uOp > 0.015;
      if (ultraWatch3D.group.visible) {
        ultraWatch3D.group.position.set(
          watchState.ultraX * watchEase,
          watchState.ultraY * watchEase + unfoldInv * 0.08 + Math.sin(t * 1.15) * 0.02,
          watchState.ultraZ - unfoldInv * 0.45
        );
        ultraWatch3D.group.scale.setScalar(watchState.ultraScale * (0.72 + watchEase * 0.28));
        ultraWatch3D.group.rotation.set(
          0.04,
          (currentWatchMode === 'both' ? 0.16 : 0.08) + unfoldInv * 0.55,
          0
        );
        ultraWatch3D.faceAlpha.value = uOp;
        for (const entry of ultraWatch3D.allMats) {
          entry.mat.opacity = uOp * entry.baseOpacity;
        }
        // Left International-Orange Action Button presses inward along +X
        ultraWatch3D.actionBtn.position.x = ultraWatch3D.baseActionX + ultraActionPress * 0.022;
        ultraWatch3D.actionOrangeMat.emissiveIntensity = 0.18 + ultraActionPress * 0.85;
        ultraWatch3D.crownGroup.rotation.x = reducedMotion ? 0 : t * 0.35;
      }

      // Update 3D Samsung Galaxy Watch5 Pro (Live Day/Night Braun BN0032 Dial + Real 3D Sweeping Hands!)
      galaxyWatch3D.group.visible = gOp > 0.015;
      if (galaxyWatch3D.group.visible) {
        galaxyWatch3D.group.position.set(
          watchState.galaxyX * watchEase,
          watchState.galaxyY * watchEase - unfoldInv * 0.08 + Math.cos(t * 1.05) * 0.02,
          watchState.galaxyZ - unfoldInv * 0.45
        );
        galaxyWatch3D.group.scale.setScalar(watchState.galaxyScale * (0.72 + watchEase * 0.28));
        galaxyWatch3D.group.rotation.set(
          0.04,
          (currentWatchMode === 'both' ? -0.16 : -0.06) - unfoldInv * 0.55,
          0
        );
        galaxyWatch3D.dialAlpha.value = gOp;
        galaxyWatch3D.dialUniforms.uBlend.value = themeCurrent;
        for (const entry of galaxyWatch3D.allMats) {
          entry.mat.opacity = gOp * entry.baseOpacity;
        }

        // Day (Ceramic Ivory -> charcoal hands + vermilion second) <-> Night (Vinyl Obsidian -> ivory hands + Braun yellow second!)
        galaxyWatch3D.handMainMat.color.setHex(0x181b20).lerp(new THREE.Color(0xf2efe8), themeCurrent);
        galaxyWatch3D.secHandMat.color.setHex(0xcd3726).lerp(new THREE.Color(0xf2c21a), themeCurrent);
        galaxyWatch3D.secHandMat.emissive.setHex(0x52120a).lerp(new THREE.Color(0x634d06), themeCurrent);

        // Classic horological 10:09 angle + real live smooth-sweeping 3D second hand!
        galaxyWatch3D.hourPivot.rotation.z = 0.54;
        galaxyWatch3D.minPivot.rotation.z = -0.94;
        galaxyWatch3D.secPivot.rotation.z = reducedMotion ? -2.35 : -(t * 0.42 + 2.1);

        // Right 2 o'clock orange-ringed quick-capture pusher presses radially inward
        const rNow = galaxyWatch3D.baseR2 - galaxyPusherPress * 0.022;
        galaxyWatch3D.pusher2Group.position.set(
          Math.cos(galaxyWatch3D.ang2) * rNow,
          Math.sin(galaxyWatch3D.ang2) * rNow,
          0.004
        );
        galaxyWatch3D.orangeRingMat.emissiveIntensity = 0.2 + galaxyPusherPress * 0.9;
      }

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
      refreshLocalizedKeycaps(normalized);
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
    setFilmStyle(idx) {
      if (idx === null || idx === undefined) {
        lockedFilmIdx = null;
        manualFilmIdx = null;
        manualFilmLockUntil = 0;
      } else {
        const clamped = Math.max(0, Math.min(3, Math.round(Number(idx) || 0)));
        lockedFilmIdx = clamped;
        manualFilmIdx = clamped;
        filmStopSmooth = clamped;
        currentActiveFilmIdx = clamped;
      }
      if (isVisible && !document.hidden) startLoop();
    },
    replayActAnim() {
      triggerActAnim();
    },
    getCurrentLightboxIndex() {
      return resolveCurrentLightboxIndex();
    },
    getKineticSnapshot() {
      return {
        chapter: currentChapter,
        shellAlpha: Number(shellAlpha.toFixed(4)),
        phoneShellVisible: Boolean(baseScreenMesh.visible),
        activeFilmIdx: currentActiveFilmIdx,
        recPlungerZ: Number(recPlunger.position.z.toFixed(4)),
        vuNeedleRotZ: Number(conceptVuNeedlePivot.rotation.z.toFixed(4)),
        toggleKnobX: Number(togKnob.position.x.toFixed(4)),
        faderThumbX: Number(faderThumb.position.x.toFixed(4)),
        wheelRotY: Number(wheelSpinner.rotation.y.toFixed(4)),
        recKeyZs: recKeyUnits.map((u) => Number(u.grp.position.z.toFixed(4))),
        bbOrangeZs: bigbangKeycaps.filter((k) => k.isOrange).map((k) => Number(k.mesh.position.z.toFixed(4))),
        bbBottomKeyZs: bbBottomKeyUnits.map((u) => Number(u.grp.position.z.toFixed(4))),
        filmFaderX: Number(filmFaderThumb.position.x.toFixed(4)),
        filmStripX: Number(filmStripMesh.position.x.toFixed(4)),
        ultraActionX: Number(ultraWatch3D.actionBtn.position.x.toFixed(4)),
        galaxySecRotZ: Number(galaxyWatch3D.secPivot.rotation.z.toFixed(4)),
      };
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
