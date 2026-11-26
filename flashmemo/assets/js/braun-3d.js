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
    return f !== null && /^[0-7]$/.test(f) ? Number(f) : null;
  } catch (_) {
    return null;
  }
})();

const urlBloomParam = (() => {
  try {
    const b = new URLSearchParams(window.location.search).get('bloom');
    if (b === null || b === '') return null;
    const n = Number(b);
    return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : null;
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
 * Create a museum-grade Braun TG60 / Revox CNC aluminum reel flange with 3 smooth
 * rounded NAB kidney-arc cutouts and centered radial UVs for brushed-metal mapping.
 */
function createReelFlangeGeo(outerR = 0.245, hubR = 0.088, thickness = 0.012) {
  const s = new THREE.Shape();
  s.absarc(0, 0, outerR, 0, Math.PI * 2, false);

  // Center spindle bore
  const centerHole = new THREE.Path();
  centerHole.absarc(0, 0, hubR * 0.46, 0, Math.PI * 2, true);
  s.holes.push(centerHole);

  // 3 sculpted rounded NAB stadium-arc windows (smooth circular corner fillets — ZERO harsh triangles!)
  const rIn = hubR + 0.024;
  const rOut = outerR - 0.036;
  const halfAngIn = 0.22;
  const halfAngOut = 0.285;
  const fillet = 0.017;
  const rInF = rIn + fillet;
  const rOutF = rOut - fillet;
  const dAngIn = fillet / rIn;
  const dAngOut = fillet / rOut;

  for (let i = 0; i < 3; i++) {
    const baseA = (i * Math.PI * 2) / 3 + Math.PI / 2;
    const aInL = baseA - halfAngIn;
    const aInR = baseA + halfAngIn;
    const aOutR = baseA + halfAngOut;
    const aOutL = baseA - halfAngOut;

    const pt = (r, a) => [Math.cos(a) * r, Math.sin(a) * r];
    const hole = new THREE.Path();
    // Clockwise path for Shape hole
    const pStart = pt(rIn, aInR - dAngIn);
    hole.moveTo(pStart[0], pStart[1]);
    // Inner arc right -> left
    hole.absarc(0, 0, rIn, aInR - dAngIn, aInL + dAngIn, true);
    // Fillet inner-left -> radial left wall
    const cInL = pt(rIn, aInL);
    const pLeftBot = pt(rInF, aInL + (aOutL - aInL) * 0.18);
    hole.quadraticCurveTo(cInL[0], cInL[1], pLeftBot[0], pLeftBot[1]);
    // Radial left wall up toward outer-left corner
    const pLeftTop = pt(rOutF, aOutL - (aOutL - aInL) * 0.16);
    hole.lineTo(pLeftTop[0], pLeftTop[1]);
    // Fillet outer-left -> outer arc
    const cOutL = pt(rOut, aOutL);
    const pOutStart = pt(rOut, aOutL + dAngOut);
    hole.quadraticCurveTo(cOutL[0], cOutL[1], pOutStart[0], pOutStart[1]);
    // Outer arc left -> right
    hole.absarc(0, 0, rOut, aOutL + dAngOut, aOutR - dAngOut, false);
    // Fillet outer-right -> radial right wall
    const cOutR = pt(rOut, aOutR);
    const pRightTop = pt(rOutF, aOutR - (aOutR - aInR) * 0.16);
    hole.quadraticCurveTo(cOutR[0], cOutR[1], pRightTop[0], pRightTop[1]);
    // Radial right wall down toward inner-right corner
    const pRightBot = pt(rInF, aInR + (aOutR - aInR) * 0.18);
    hole.lineTo(pRightBot[0], pRightBot[1]);
    // Fillet inner-right -> close
    const cInR = pt(rIn, aInR);
    hole.quadraticCurveTo(cInR[0], cInR[1], pStart[0], pStart[1]);
    hole.closePath();
    s.holes.push(hole);
  }

  const bevel = 0.0028;
  const core = Math.max(0.003, thickness - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: core,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 42,
  });
  geo.translate(0, 0, -core / 2);

  // Normalize planar UVs to [0, 1] centered strictly on spindle axis (0, 0) for radial brushed aluminum map!
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const invSpan = 1 / (outerR * 2);
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) * invSpan + 0.5, pos.getY(i) * invSpan + 0.5);
  }
  uv.needsUpdate = true;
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

/**
 * Sample two normalized top-down sub-rectangles [x0, x1, y0, y1] from one high-DPI
 * atlas texture (e.g. real Day & Night watch faces) and crossfade smoothly with zero sRGB washout.
 */
function createSubrectDualThemeShaderMat(texUniform, dayRect, nightRect, mixUniform, alphaUniform) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTex: texUniform,
      uDayRect: { value: new THREE.Vector4(dayRect[0], dayRect[1], dayRect[2], dayRect[3]) },
      uNightRect: { value: new THREE.Vector4(nightRect[0], nightRect[1], nightRect[2], nightRect[3]) },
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
      uniform sampler2D uTex;
      uniform vec4 uDayRect;
      uniform vec4 uNightRect;
      uniform float uMix;
      uniform float uAlpha;
      varying vec2 vUv;
      void main() {
        vec2 uvDay = vec2(
          uDayRect.x + vUv.x * (uDayRect.y - uDayRect.x),
          (1.0 - uDayRect.w) + vUv.y * (uDayRect.w - uDayRect.z)
        );
        vec2 uvNight = vec2(
          uNightRect.x + vUv.x * (uNightRect.y - uNightRect.x),
          (1.0 - uNightRect.w) + vUv.y * (uNightRect.w - uNightRect.z)
        );
        vec3 col = mix(texture2D(uTex, uvDay).rgb, texture2D(uTex, uvNight).rgb, uMix);
        gl_FragColor = vec4(col, uAlpha);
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
  baseChassis.renderOrder = -20;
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
  baseScreenMesh.renderOrder = -19;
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
  glintMesh.renderOrder = -18;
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
    // Layer 1 Top Hero (z = -0.34, x = 0, y = +0.52): Wide Thermal Printout Paper + Black Roller (ZERO fake reels, ZERO phone shell!)
    createUiSlab({ x0: 0.0389, x1: 0.9600, y0: 0.5084, y1: 0.7365, radius: 0.026, thickness: 0.028, minZ: 0.010, maxZ: -0.34, edgeKind: 'paper', shadowScale: 1.14, tilt: [0, 0, 0], shiftXY: [0.0, 0.84], explodeScale: 1.48, dedicatedTexUniform: recTexUniform }),
    // Layer 2 Center Mid (z = +0.24, STRICTLY CENTERED x = 0 via shiftX = -0.1698, y = -0.215): Pure Single-Needle CNC Analog VU Meter!
    createUiSlab({ x0: 0.3533, x1: 0.9422, y0: 0.7746, y1: 0.9015, radius: 0.024, thickness: 0.034, minZ: 0.014, maxZ: 0.24, edgeKind: 'alu', shadowScale: 1.15, tilt: [0, 0, 0], shiftXY: [-0.1698, 0.564], explodeScale: 1.32, dedicatedTexUniform: recTexUniform }),
    // Hidden when exploded (replaced by 3 truly independent floating 3D ET66 keycaps aligned cleanly beneath VU!)
    createUiSlab({ x0: 0.0500, x1: 0.9511, y0: 0.9080, y1: 0.9750, radius: 0.028, thickness: 0.032, minZ: 0.018, maxZ: 0.25, edgeKind: 'vermilion', shadowScale: 1.16, tilt: [0, 0, 0], shiftXY: [0, 0], hideWhenExploded: true, dedicatedTexUniform: recTexUniform }),
  ];
  recordingSlabs.forEach((s) => recordingGroup.add(s.container));
  const recVuNeedle = attachVuNeedle(recordingSlabs[1], 0.64, -0.34, 0.007);

  // Act 2 Museum-Grade CNC Braun TG60 / Revox 3-Layer Sandwich Open-Reel Tape Transport
  const recAnimGroup = new THREE.Group();
  recAnimGroup.visible = false;
  instrumentRoot.add(recAnimGroup);

  // High-DPI Radial Brushed Anodized Aluminum CanvasTexture (conic anisotropic sheen + micro lathe grooves!)
  function createBrushedAluFlangeTex() {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const cx = size / 2;
    const cy = size / 2;

    // Luminous champagne-silver brushed metal base with realistic 4-quadrant conic specular sheen
    const conic = ctx.createConicGradient(0.55, cx, cy);
    conic.addColorStop(0.00, '#ddd8ce');
    conic.addColorStop(0.12, '#faf7f1');
    conic.addColorStop(0.24, '#cfc9be');
    conic.addColorStop(0.38, '#e6e2d8');
    conic.addColorStop(0.50, '#d6d1c6');
    conic.addColorStop(0.62, '#fbf9f4');
    conic.addColorStop(0.75, '#cac4b9');
    conic.addColorStop(0.88, '#e8e4db');
    conic.addColorStop(1.00, '#ddd8ce');
    ctx.fillStyle = conic;
    ctx.fillRect(0, 0, size, size);

    // Fine concentric lathe-turned brushed hairlines
    for (let r = 24; r < size * 0.5; r += 2.2) {
      const alpha = 0.035 + ((Math.sin(r * 1.7) + 1) * 0.025);
      ctx.strokeStyle = r % 4.4 < 2.2 ? `rgba(255,255,255,${alpha.toFixed(3)})` : `rgba(40,36,32,${(alpha * 0.85).toFixed(3)})`;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Subtle machined perimeter chamfer ring highlight & engraved micro-ring around NAB hub
    ctx.strokeStyle = 'rgba(255, 253, 248, 0.65)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.486, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(55, 52, 48, 0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.195, 0, Math.PI * 2);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    return tex;
  }

  // High-DPI Concentric Wound Magnetic Oxide Tape Pack Texture (deep satin espresso-caramel #1E1510!)
  function createMagneticTapePackTex() {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const cx = size / 2;
    const cy = size / 2;

    ctx.fillStyle = '#201611';
    ctx.fillRect(0, 0, size, size);

    // Concentric wound 1/4-inch magnetic tape layer rings
    for (let r = 64; r < size * 0.5; r += 2.5) {
      const v = Math.sin(r * 0.9) * 8;
      const rr = Math.max(16, Math.min(58, Math.round(36 + v)));
      const gg = Math.max(11, Math.min(40, Math.round(24 + v * 0.7)));
      const bb = Math.max(8, Math.min(30, Math.round(18 + v * 0.5)));
      ctx.strokeStyle = `rgb(${rr},${gg},${bb})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Subtle warm satin specular bands across the wound tape surface
    const sheen = ctx.createConicGradient(0.4, cx, cy);
    sheen.addColorStop(0.0, 'rgba(255,220,185,0.0)');
    sheen.addColorStop(0.14, 'rgba(195,142,102,0.22)');
    sheen.addColorStop(0.28, 'rgba(255,220,185,0.0)');
    sheen.addColorStop(0.50, 'rgba(255,220,185,0.0)');
    sheen.addColorStop(0.64, 'rgba(195,142,102,0.18)');
    sheen.addColorStop(0.78, 'rgba(255,220,185,0.0)');
    sheen.addColorStop(1.0, 'rgba(255,220,185,0.0)');
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.495, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    return tex;
  }

  const brushedAluTex = createBrushedAluFlangeTex();
  const tapePackTex = createMagneticTapePackTex();

  const reelOuterR = 0.245;
  const reelHubR = 0.088;
  const reelFlangeGeo = createReelFlangeGeo(reelOuterR, reelHubR, 0.012);

  // Shared materials registry for clean synchronized opacity fade + Day/Night titanium switching
  const reelAllMats = [];
  const regReelMat = (m, baseOp = 1.0) => {
    m.transparent = true;
    m.opacity = 0.0;
    reelAllMats.push({ mat: m, baseOp });
    return m;
  };

  const reelLightFlangeColor = new THREE.Color(0xf6f2ea);
  const reelDarkFlangeColor = new THREE.Color(0x4e5462);
  const reelFlangeMat = regReelMat(new THREE.MeshStandardMaterial({
    map: brushedAluTex,
    color: reelLightFlangeColor.clone(),
    metalness: 0.56,
    roughness: 0.27,
    envMapIntensity: 1.4,
  }));
  const reelRimHiMat = regReelMat(new THREE.MeshStandardMaterial({
    color: 0xeae6de,
    metalness: 0.86,
    roughness: 0.18,
    envMapIntensity: 1.5,
  }));
  const reelSteelMat = regReelMat(new THREE.MeshStandardMaterial({
    color: 0xd8dce2,
    metalness: 0.9,
    roughness: 0.18,
    envMapIntensity: 1.5,
  }));
  const reelTapePackFaceMat = regReelMat(new THREE.MeshStandardMaterial({
    map: tapePackTex,
    color: 0xffffff,
    metalness: 0.16,
    roughness: 0.36,
    envMapIntensity: 0.95,
  }));
  const reelTapePackSideMat = regReelMat(new THREE.MeshStandardMaterial({
    color: 0x261a13,
    metalness: 0.22,
    roughness: 0.32,
    envMapIntensity: 1.05,
  }));
  const reelHubMat = regReelMat(new THREE.MeshStandardMaterial({
    color: 0x1b1e24,
    metalness: 0.55,
    roughness: 0.32,
    envMapIntensity: 1.1,
  }));
  const reelOrangeAccentMat = regReelMat(new THREE.MeshStandardMaterial({
    color: 0xd9681c,
    metalness: 0.2,
    roughness: 0.3,
    envMapIntensity: 1.1,
  }));

  function makeSandwichReelUnit(xPos, tapePackRadiusRatio) {
    const unit = new THREE.Group();
    unit.position.set(xPos, 0.72, -0.72);

    // 1. Rear CNC Aluminum Flange (z = -0.028)
    const rearFlange = new THREE.Mesh(reelFlangeGeo, reelFlangeMat);
    rearFlange.position.z = -0.028;
    rearFlange.renderOrder = 69;
    unit.add(rearFlange);

    // 2. Center Sandwiched Magnetic Oxide Tape Pack (z = 0.0, thickness = 0.042 — clearly visible at 35° & through NAB windows!)
    const packR = reelOuterR * tapePackRadiusRatio;
    const packThick = 0.042;
    const packCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(packR, packR, packThick, 48, 1, true),
      reelTapePackSideMat
    );
    packCyl.rotation.x = Math.PI / 2;
    packCyl.renderOrder = 70;
    unit.add(packCyl);

    const packCapGeo = new THREE.CircleGeometry(packR, 48);
    const packFront = new THREE.Mesh(packCapGeo, reelTapePackFaceMat);
    packFront.position.z = packThick * 0.5;
    packFront.renderOrder = 70;
    unit.add(packFront);
    const packBack = new THREE.Mesh(packCapGeo, reelTapePackFaceMat);
    packBack.rotation.y = Math.PI;
    packBack.position.z = -packThick * 0.5;
    packBack.renderOrder = 70;
    unit.add(packBack);

    // Inner plastic/metal core hub cylinder visible inside the sandwich
    const coreHub = new THREE.Mesh(
      new THREE.CylinderGeometry(reelHubR * 0.96, reelHubR * 0.96, 0.048, 32),
      reelHubMat
    );
    coreHub.rotation.x = Math.PI / 2;
    coreHub.renderOrder = 70;
    unit.add(coreHub);

    // 3. Front CNC Anodized Brushed Aluminum Flange (z = +0.028)
    const frontFlange = new THREE.Mesh(reelFlangeGeo, reelFlangeMat);
    frontFlange.position.z = 0.028;
    frontFlange.renderOrder = 72;
    unit.add(frontFlange);

    // Raised precision chamfered outer perimeter metallic lip ring
    const outerLip = new THREE.Mesh(new THREE.TorusGeometry(reelOuterR - 0.003, 0.0042, 10, 56), reelRimHiMat);
    outerLip.position.z = 0.034;
    outerLip.renderOrder = 73;
    unit.add(outerLip);

    // 4. Stepped Brushed Stainless NAB Hub Collar + 3 Real 3D Countersunk Micro-Screws
    const collarOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.088, 0.011, 32), reelSteelMat);
    collarOuter.rotation.x = Math.PI / 2;
    collarOuter.position.z = 0.036;
    collarOuter.renderOrder = 73;
    unit.add(collarOuter);

    const collarInner = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.064, 0.012, 28), reelRimHiMat);
    collarInner.rotation.x = Math.PI / 2;
    collarInner.position.z = 0.044;
    collarInner.renderOrder = 74;
    unit.add(collarInner);

    // 3 Stainless Countersunk Micro-Screws with Machined Slots on the 3 solid spokes
    for (let i = 0; i < 3; i++) {
      const sAng = (i * Math.PI * 2) / 3 + Math.PI / 6;
      const sx = Math.cos(sAng) * 0.072;
      const sy = Math.sin(sAng) * 0.072;
      const sHead = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.0085, 0.006, 14), reelSteelMat);
      sHead.rotation.x = Math.PI / 2;
      sHead.position.set(sx, sy, 0.043);
      sHead.renderOrder = 75;
      unit.add(sHead);
      const sSlot = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.0024, 0.003), reelHubMat);
      sSlot.position.set(sx, sy, 0.0462);
      sSlot.rotation.z = sAng + 0.5;
      sSlot.renderOrder = 76;
      unit.add(sSlot);
    }

    // 5. Classic NAB 3-Prong Locking Hub Cap + Braun-Orange Index Dot + Center Steel Spindle
    const nabBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.046, 0.022, 28), reelHubMat);
    nabBarrel.rotation.x = Math.PI / 2;
    nabBarrel.position.z = 0.052;
    nabBarrel.renderOrder = 75;
    unit.add(nabBarrel);

    for (let i = 0; i < 3; i++) {
      const pAng = (i * Math.PI * 2) / 3 + Math.PI / 2;
      const prong = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.032, 0.014), reelSteelMat);
      prong.position.set(Math.cos(pAng) * 0.034, Math.sin(pAng) * 0.034, 0.056);
      prong.rotation.z = pAng - Math.PI / 2;
      prong.renderOrder = 76;
      unit.add(prong);
    }

    const spindlePin = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.028, 20), reelSteelMat);
    spindlePin.rotation.x = Math.PI / 2;
    spindlePin.position.z = 0.056;
    spindlePin.renderOrder = 77;
    unit.add(spindlePin);

    const orangeIdxDot = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.006, 16), reelOrangeAccentMat);
    orangeIdxDot.rotation.x = Math.PI / 2;
    orangeIdxDot.position.set(0, 0.025, 0.064);
    orangeIdxDot.renderOrder = 78;
    unit.add(orangeIdxDot);

    return unit;
  }

  // Left supply reel (fuller 0.86R wound tape pack) + Right take-up reel (mid-recording 0.64R wound tape pack)
  const leftReel = makeSandwichReelUnit(-0.61, 0.86);
  const rightReel = makeSandwichReelUnit(-0.19, 0.64);
  recAnimGroup.add(leftReel, rightReel);

  // Precision Flanged CNC Stainless Guide Rollers + True 3D 1/4-Inch Routed Magnetic Tape Ribbon
  const tapeBridgeGroup = new THREE.Group();
  const tapeRibbonMat = regReelMat(new THREE.MeshStandardMaterial({
    color: 0x2b1c14,
    metalness: 0.24,
    roughness: 0.34,
    envMapIntensity: 1.05,
  }), 0.96);

  // Build watertight 3D routed 1/4-inch tape ribbon exiting left sandwich -> left roller -> right roller -> right sandwich!
  function createRoutedTapeRibbonGeo() {
    const pts = [
      [-0.742, 0.618],
      [-0.654, 0.506],
      [-0.635, 0.488],
      [-0.165, 0.488],
      [-0.146, 0.506],
      [-0.088, 0.635],
    ];
    const halfT = 0.0032;
    const upper = [];
    const lower = [];
    for (let i = 0; i < pts.length; i++) {
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      const dx = next[0] - prev[0];
      const dy = next[1] - prev[1];
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      upper.push([pts[i][0] + nx * halfT, pts[i][1] + ny * halfT]);
      lower.push([pts[i][0] - nx * halfT, pts[i][1] - ny * halfT]);
    }
    const sh = new THREE.Shape();
    sh.moveTo(upper[0][0], upper[0][1]);
    for (let i = 1; i < upper.length; i++) sh.lineTo(upper[i][0], upper[i][1]);
    for (let i = lower.length - 1; i >= 0; i--) sh.lineTo(lower[i][0], lower[i][1]);
    sh.closePath();

    const widthZ = 0.026;
    const geo = new THREE.ExtrudeGeometry(sh, { depth: widthZ, bevelEnabled: false });
    geo.translate(0, 0, -widthZ * 0.5);
    return geo;
  }

  const tapeRibbonMesh = new THREE.Mesh(createRoutedTapeRibbonGeo(), tapeRibbonMat);
  tapeRibbonMesh.renderOrder = 70;
  tapeBridgeGroup.add(tapeRibbonMesh);

  // 2 Precision Flanged CNC Stainless Tape-Guide Rollers (upper/lower flanges + recessed steel barrel + axle cap)
  for (const gx of [-0.635, -0.165]) {
    const roller = new THREE.Group();
    roller.position.set(gx, 0.508, 0);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.036, 22), reelHubMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.renderOrder = 72;
    roller.add(barrel);
    for (const fz of [-0.020, 0.020]) {
      const flg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.006, 24), reelSteelMat);
      flg.rotation.x = Math.PI / 2;
      flg.position.z = fz;
      flg.renderOrder = 73;
      roller.add(flg);
    }
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.052, 16), reelRimHiMat);
    axle.rotation.x = Math.PI / 2;
    axle.renderOrder = 74;
    roller.add(axle);
    tapeBridgeGroup.add(roller);
  }
  recAnimGroup.add(tapeBridgeGroup);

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
    // Compact Row 2 Dual-Plane 3x4 Word Keycap Matrix seated cleanly between Row 1 OLED Bar (+0.76) and Row 3 Recomposed Card (-0.24)!
    const openX = (col - 1.5) * 0.34;
    const openY = 0.50 - row * 0.175;
    const targetZ = isOrange ? 0.46 : -0.22;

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
  filmStripMesh.renderOrder = 22;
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
  filmGlowMesh.renderOrder = 21;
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

  // Exact PIL-measured sub-pixel screen rectangles inside shot-watch-ultra.webp (1280x653) & shot-watch-galaxy.webp (1280x515)
  const ULTRA_DAY_RECT = [0.58047, 0.86406, 0.16692, 0.83155];   // Right silver-titanium warm-paper real Modular Ultra screen
  const ULTRA_NIGHT_RECT = [0.13203, 0.41563, 0.16692, 0.83155]; // Left black-titanium dark OLED real Modular Ultra screen
  const GALAXY_DAY_RECT = [0.41016, 0.65156, 0.19612, 0.79612];  // Middle ceramic warm-ivory BN0032 real dial (vermilion second hand)
  const GALAXY_NIGHT_RECT = [0.07578, 0.31719, 0.19612, 0.79612];// Left vinyl-black BN0032 real dial (Braun yellow second hand)

  const watchMixUniform = { value: 0.0 };

  // ---- WATCH 1: SCULPTED 3D APPLE WATCH ULTRA (100% REAL HIGH-DPI SCREEN TEXTURE!) ----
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
      envMapIntensity: 1.15,
      depthWrite: false,
    }), 0.045);

    // Exact 0.836 inner screen aspect ratio matching real 363x434 shot-watch-ultra.webp 1:1 (ZERO stretching!)
    const uw = 0.72;
    const uh = 0.84;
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

    // Recessed Flat Sapphire OLED Display mapped 1:1 to real shot-watch-ultra.webp (Day: Silver Warm / Night: Black OLED!)
    const faceAlpha = { value: 0.0 };
    const faceGeo = createSliceFaceGeo(uw - 0.105, uh - 0.105, 0.118, 0, 1, 0, 1, false);
    const faceMat = createSubrectDualThemeShaderMat(
      watchUltraTexUniform,
      ULTRA_DAY_RECT,
      ULTRA_NIGHT_RECT,
      watchMixUniform,
      faceAlpha
    );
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
    const crownGuard = new THREE.Mesh(makeRoundedBoxGeo(0.095, 0.50, ud * 0.86, 0.044, 0.014), tiMat);
    crownGuard.position.set(uw * 0.5 + 0.026, -0.02, -0.006);
    crownGuard.renderOrder = 15;
    group.add(crownGuard);

    // Right Top: 14-Flute Knurled Digital Crown + International Orange Accent Ring
    const crownGroup = new THREE.Group();
    crownGroup.position.set(uw * 0.5 + 0.068, 0.14, 0.005);
    const crownDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.068, 28), tiBrightMat);
    crownDrum.rotation.z = Math.PI / 2;
    crownDrum.renderOrder = 16;
    crownGroup.add(crownDrum);
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2;
      const flute = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.011, 0.011), tiMat);
      flute.position.set(0, Math.cos(ang) * 0.067, Math.sin(ang) * 0.067);
      flute.rotation.x = ang;
      flute.renderOrder = 17;
      crownGroup.add(flute);
    }
    const crownOrangeRing = new THREE.Mesh(new THREE.TorusGeometry(0.050, 0.0085, 12, 28), actionOrangeMat);
    crownOrangeRing.rotation.y = Math.PI / 2;
    crownOrangeRing.position.x = 0.032;
    crownOrangeRing.renderOrder = 18;
    crownGroup.add(crownOrangeRing);
    group.add(crownGroup);

    // Right Bottom: Flush Titanium Side Button
    const sideBtn = new THREE.Mesh(makeRoundedBoxGeo(0.036, 0.155, 0.058, 0.016, 0.006), tiBrightMat);
    sideBtn.position.set(uw * 0.5 + 0.068, -0.15, -0.006);
    sideBtn.renderOrder = 16;
    group.add(sideBtn);

    // Left Side: International-Orange Action Button (animated tactile wrist capture press!)
    const actionBtn = new THREE.Mesh(makeRoundedBoxGeo(0.044, 0.20, 0.072, 0.02, 0.007), actionOrangeMat);
    actionBtn.position.set(-uw * 0.5 - 0.016, -0.04, 0.004);
    actionBtn.renderOrder = 16;
    group.add(actionBtn);

    // Left Side: 3 Precision Acoustic Speaker Slots
    for (let i = 0; i < 3; i++) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.016, 0.042), ceramicBackMat);
      vent.position.set(-uw * 0.5 - 0.002, 0.145 + i * 0.036, 0.0);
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
    topBar.position.set(0, uh * 0.5 + 0.15, -0.050);
    topBar.rotation.x = 0.28;
    topBar.renderOrder = 13;
    group.add(topBar);

    const botBuckle = new THREE.Mesh(makeRoundedBoxGeo(0.48, 0.048, 0.062, 0.016, 0.005), tiMat);
    botBuckle.position.set(0, -uh * 0.5 - 0.22, -0.088);
    botBuckle.rotation.x = -0.38;
    botBuckle.renderOrder = 13;
    group.add(botBuckle);

    return {
      group,
      allMats,
      tiMat,
      tiBrightMat,
      faceAlpha,
      actionBtn,
      actionOrangeMat,
      crownGroup,
      baseActionX: -uw * 0.5 - 0.016,
    };
  })();

  // ---- WATCH 2: SCULPTED 3D SAMSUNG GALAXY WATCH5 PRO (100% REAL HIGH-DPI BN0032 DIAL TEXTURE!) ----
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
      color: 0xc2bcb1,
      metalness: 0.88,
      roughness: 0.26,
      envMapIntensity: 1.45,
    }));
    const darkTiLipMat = regMat(new THREE.MeshStandardMaterial({
      color: 0xd8d2c6,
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
      color: 0x2a2d34,
      metalness: 0.08,
      roughness: 0.68,
      envMapIntensity: 0.75,
    }));
    const crystalMat = regMat(new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.03,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.15,
      depthWrite: false,
    }), 0.045);

    const gR = 0.43;
    const gD = 0.19;

    // Circular Titanium Main Case Body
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

    // Recessed Real High-DPI Native Braun BN0032 Circular Dial (Day: Ceramic Ivory + Vermilion / Night: Obsidian + Yellow!)
    const dialAlpha = { value: 0.0 };
    const dialGeo = createSliceFaceGeo((gR - 0.072) * 2, (gR - 0.072) * 2, 0, 0, 1, 0, 1, true);
    const dialMat = createSubrectDualThemeShaderMat(
      watchGalaxyTexUniform,
      GALAXY_DAY_RECT,
      GALAXY_NIGHT_RECT,
      watchMixUniform,
      dialAlpha
    );
    const dialMesh = new THREE.Mesh(dialGeo, dialMat);
    dialMesh.position.z = gD * 0.5 + 0.004;
    dialMesh.renderOrder = 16;
    group.add(dialMesh);

    // Recessed Sapphire Crystal Lens
    const crystalMesh = new THREE.Mesh(dialGeo, crystalMat);
    crystalMesh.position.z = gD * 0.5 + 0.022;
    crystalMesh.renderOrder = 22;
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

    // 4 Sculpted Integrated Titanium Lugs + Curved Fluoroelastomer Straps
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
      darkTiMat,
      darkTiLipMat,
      dialAlpha,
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
    aMesh.visible = false;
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
  const conceptDotMat = new THREE.MeshStandardMaterial({
    color: 0xb87446,
    metalness: 0.25,
    roughness: 0.42,
    transparent: true,
    opacity: 1.0,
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

  // Layer 1 Back Plane (z = -0.92 & -1.10): 2 Strictly Parallel Cotton-Paper Voice Cards (Orange & Indigo Spines)
  const conceptCardAlphaUniform = { value: 0.0 };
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
      conceptCardAlphaUniform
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

  // Ultra-restrained flat flush micro status dot inside track (100% authentic Flash Memo top-bar capsule switch — ZERO bulb/halo!)
  const togMicroDot = new THREE.Mesh(new THREE.CircleGeometry(0.011, 20), conceptDotMat);
  togMicroDot.position.set(-togW * 0.30, 0, togD / 2 + 0.019);
  togMicroDot.renderOrder = 35;
  conceptToggle.add(togMicroDot);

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

  // Recessed dark well safely behind concave vermilion dish (front face at z = +0.010, dish center stays >= +0.032 even at max press!)
  const recWell = new THREE.Mesh(new THREE.CylinderGeometry(0.214, 0.214, 0.048, 44), conceptRecessMat);
  recWell.rotation.x = Math.PI / 2;
  recWell.position.z = -0.014;
  recWell.renderOrder = 42;
  conceptRecBtn.add(recWell);

  const recGlowRing = new THREE.Mesh(new THREE.RingGeometry(0.194, 0.213, 44), conceptVermilionGlowMat);
  recGlowRing.position.z = 0.046;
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
  concaveCapGeo.translate(0, 0, 0.004);
  const recCap = new THREE.Mesh(concaveCapGeo, conceptVermilionMat);
  recCap.renderOrder = 44;
  recPlunger.add(recCap);

  const micTexUniform = { value: createConceptMicGlyphTexture() };
  const micMat = createSingleTexShaderMat(micTexUniform, conceptAlphaUniform);
  micMat.depthWrite = false;
  const micPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.178, 0.178), micMat);
  micPlane.position.z = 0.078;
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
  // Start (`target`) coordinates & `startScale` match pixel-measured `hero-light.webp` controls 1:1 (ZERO double-vision on takeoff!)
  // Layer 1 (Back Paper Stack): z = -1.10 & -0.92 | Layer 2 (Meters + Vertical Wheel): z = 0.00 | Layer 3 (Controls): z = +0.96
  const CONCEPT_PIECES = [
    { obj: conceptCardBack,  rest: [-0.14,  0.09, -1.10], target: [ 0.000,  0.176,  0.018], restRot: [0, 0, 0], startScale: 0.68, restScale: 1.0, floatAmp: 0.008, phase: 0.0 },
    { obj: conceptCardFront, rest: [-0.04,  0.00, -0.92], target: [ 0.000,  0.176,  0.026], restRot: [0, 0, 0], startScale: 0.68, restScale: 1.0, floatAmp: 0.010, phase: 0.6 },
    { obj: conceptVuPod,     rest: [-0.36,  0.76,  0.00], target: [-0.286,  0.852,  0.032], restRot: [0, 0, 0], startScale: 0.514, restScale: 1.0, floatAmp: 0.012, phase: 1.2 },
    { obj: conceptToggle,    rest: [ 0.56,  0.76,  0.00], target: [ 0.437,  1.032,  0.032], restRot: [0, 0, 0], startScale: 0.30, restScale: 1.0, floatAmp: 0.012, phase: 1.8 },
    { obj: conceptWheel,     rest: [ 0.94,  0.00,  0.00], target: [ 0.513, -0.287,  0.024], restRot: [0, 0, 0], startScale: 0.44, restScale: 1.0, floatAmp: 0.010, phase: 2.4 },
    { obj: conceptRecBtn,    rest: [-0.515,-0.74,  0.96], target: [-0.385, -0.936,  0.040], restRot: [0, 0, 0], startScale: 0.416, restScale: 1.0, floatAmp: 0.014, phase: 3.0 },
    { obj: conceptFader,     rest: [ 0.41, -0.74,  0.96], target: [ 0.141, -0.862,  0.040], restRot: [0, 0, 0], startScale: 0.56, restScale: 1.0, floatAmp: 0.014, phase: 3.6 },
  ];

  const conceptAllMats = [
    conceptAluMat,
    conceptAluHiMat,
    conceptSteelMat,
    conceptRecessMat,
    conceptOrangeMat,
    conceptVermilionMat,
    conceptDotMat,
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
  const ffScaleTexCache = [0, 1, 2, 3, 4, 5, 6, 7].map((idx) => makeFfScaleTex(idx));
  const ffScaleTexUniform = { value: ffScaleTexCache[0] };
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

    // Warm Polaroid SX-70 Dusk instant paper stock (#FAF6EE)
    ctx.fillStyle = '#faf6ee';
    ctx.fillRect(0, 0, cw, ch);

    // Subtle paper fiber grain
    ctx.fillStyle = 'rgba(130, 118, 98, 0.032)';
    for (let i = 0; i < 900; i++) {
      ctx.fillRect((i * 197) % cw, (i * 313) % ch, 2, 2);
    }

    // Inner recessed dusk darkroom photo frame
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
    vGlow.addColorStop(0, 'rgba(223, 94, 32, 0.26)');
    vGlow.addColorStop(1, 'rgba(223, 94, 32, 0)');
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
    ctx.fillText('SX-70 DUSK · ISO 640 · 00:14', px + 44, py + 58);

    // Main quote inside Polaroid Dusk frame
    const qLines =
      lang === 'en'
        ? ['“Good design is as little', 'design as possible —', 'keep only the truest voice.”']
        : lang === 'zh-TW'
          ? ['「好設計是盡可能少的設計，', '只保留最真實的那一聲。」']
          : ['「好设计是尽可能少的设计，', '只保留最真实的那一声。」'];
    ctx.fillStyle = '#faf6ee';
    ctx.font = lang === 'en'
      ? '600 44px -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif'
      : '600 48px -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans CJK SC", sans-serif';
    const startY = py + (qLines.length === 3 ? 260 : 285);
    qLines.forEach((line, idx) => {
      ctx.fillText(line, px + 44, startY + idx * 72);
    });

    // Subtle Braun-orange acoustic waveform at bottom of dusk frame
    const bars = [14, 28, 42, 22, 54, 38, 62, 34, 48, 24, 40, 26, 18, 34, 20, 14];
    for (let i = 0; i < bars.length; i++) {
      ctx.fillStyle = i >= 4 && i <= 9 ? '#df5e20' : 'rgba(250, 246, 238, 0.32)';
      ctx.beginPath();
      ctx.roundRect(px + 46 + i * 32, py + ph - 76 - bars[i] * 0.5, 11, bars[i], 5);
      ctx.fill();
    }

    // Iconic wide Polaroid Dusk bottom white chin typography (01 · 宝丽来暮色)
    ctx.fillStyle = '#22211f';
    ctx.font = '700 34px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.textAlign = 'left';
    const polTitle = lang === 'en' ? '01 · SX-70 DUSK' : lang === 'zh-TW' ? '01 · 寶麗來暮色' : '01 · 宝丽来暮色';
    ctx.fillText(polTitle, px, py + ph + 88);

    ctx.fillStyle = '#6c6860';
    ctx.font = '500 26px ui-monospace, "SF Mono", Menlo, sans-serif';
    ctx.fillText('FLASH MEMO · POLAROID SX-70', px, py + ph + 148);

    ctx.fillStyle = '#df5e20';
    ctx.beginPath();
    ctx.arc(cw - px - 14, py + ph + 88, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7c776d';
    ctx.font = '600 26px ui-monospace, "SF Mono", Menlo, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('2026 · 09:41', cw - px, py + ph + 148);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    return tex;
  }

  // 03: Fuji Kamakura Mist (富士镰仓海风 — #FCFDFD sea-salt white + #347E99 Kamakura cerulean frame & hairlines)
  function createKamakuraMistCardTex(lang) {
    const cw = 920;
    const ch = 1040;
    const c = document.createElement('canvas');
    c.width = cw;
    c.height = ch;
    const ctx = c.getContext('2d');

    // Pure sea-salt white paper stock (#FCFDFD)
    ctx.fillStyle = '#fcfdfd';
    ctx.fillRect(0, 0, cw, ch);

    // Subtle top coastal sky-mist wash
    const mistGrad = ctx.createLinearGradient(0, 0, 0, 320);
    mistGrad.addColorStop(0, 'rgba(52, 126, 153, 0.085)');
    mistGrad.addColorStop(1, 'rgba(52, 126, 153, 0.0)');
    ctx.fillStyle = mistGrad;
    ctx.fillRect(0, 0, cw, 320);

    // Crisp Kamakura cerulean architectural double-frame border (#347E99)
    ctx.strokeStyle = '#347e99';
    ctx.lineWidth = 4;
    ctx.strokeRect(42, 42, cw - 84, ch - 84);
    ctx.strokeStyle = 'rgba(52, 126, 153, 0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(58, 58, cw - 116, ch - 116);

    // Top coastal film metadata
    ctx.fillStyle = '#347e99';
    ctx.font = '700 24px ui-monospace, "SF Mono", Menlo, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('FUJI PRO 400H · KAMAKURA', 98, 118);

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(52, 126, 153, 0.72)';
    ctx.fillText('N 35°18′  E 139°33′', cw - 98, 118);

    // Fine sea-horizon rule
    ctx.fillStyle = 'rgba(52, 126, 153, 0.22)';
    ctx.fillRect(98, 162, cw - 196, 2);

    // Minimal geometric Enoden sea-wave motif in upper generous breathing space
    ctx.strokeStyle = 'rgba(52, 126, 153, 0.35)';
    ctx.lineWidth = 2.5;
    for (let row = 0; row < 3; row++) {
      ctx.beginPath();
      const baseY = 248 + row * 22;
      for (let x = 98; x <= cw - 98; x += 8) {
        const y = baseY + Math.sin((x - 98) * 0.018 + row * 1.1) * 5;
        if (x === 98) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Poetic breathing quote
    const lines =
      lang === 'en'
        ? ['“Sea breeze drifts across', 'the quiet coastal station,', 'holding this moment still.”']
        : lang === 'zh-TW'
          ? ['「海風吹過江之電的月台，', '把這一刻的聲音', '輕輕留在紙上。」']
          : ['「海风吹过江之电的站台，', '把这一刻的声音', '轻轻留在纸上。」'];
    ctx.fillStyle = '#1b2d36';
    ctx.font = lang === 'en'
      ? '500 44px -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif'
      : '500 50px -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans CJK SC", sans-serif';
    ctx.textAlign = 'left';
    lines.forEach((l, idx) => {
      ctx.fillText(l, 98, 448 + idx * 84);
    });

    // Bottom delicate cerulean acoustic ticks
    const kBars = [10, 18, 28, 16, 38, 26, 46, 30, 20, 36, 24, 16, 28, 18, 12, 20];
    for (let i = 0; i < kBars.length; i++) {
      ctx.fillStyle = i >= 4 && i <= 9 ? '#347e99' : 'rgba(52, 126, 153, 0.28)';
      ctx.beginPath();
      ctx.roundRect(98 + i * 32, 792 - kBars[i] * 0.5, 9, kBars[i], 4.5);
      ctx.fill();
    }

    // Footer bar (03 · 镰仓海风)
    ctx.fillStyle = 'rgba(52, 126, 153, 0.22)';
    ctx.fillRect(98, ch - 168, cw - 196, 2);

    ctx.fillStyle = '#347e99';
    ctx.beginPath();
    ctx.arc(112, ch - 114, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1e4252';
    ctx.font = '700 32px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    const kTitle = lang === 'en' ? '03 · KAMAKURA MIST' : lang === 'zh-TW' ? '03 · 鎌倉海風' : '03 · 镰仓海风';
    ctx.fillText(kTitle, 138, ch - 112);

    ctx.fillStyle = 'rgba(52, 126, 153, 0.78)';
    ctx.font = '600 24px ui-monospace, "SF Mono", Menlo, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('00:14 · FLASH MEMO', cw - 98, ch - 112);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    return tex;
  }

  // 04: Braun Swiss Grid (博朗瑞士网格 — #EDEAE1 warm gray cotton + #22211F crisp Swiss grid + #DF5A16 signal dot)
  function createSwissGridCardTex(lang) {
    const cw = 1024;
    const ch = 820;
    const c = document.createElement('canvas');
    c.width = cw;
    c.height = ch;
    const ctx = c.getContext('2d');

    // Signature Braun warm-gray archival cotton paper (#EDEAE1)
    ctx.fillStyle = '#edeae1';
    ctx.fillRect(0, 0, cw, ch);

    // Disciplined charcoal Swiss modular grid lines (#22211F)
    ctx.strokeStyle = 'rgba(34, 33, 31, 0.14)';
    ctx.lineWidth = 1.5;
    const cols = 8;
    const rows = 6;
    const padX = 64;
    const padY = 64;
    const gridW = cw - padX * 2;
    const gridH = ch - padY * 2;
    for (let i = 0; i <= cols; i++) {
      const gx = padX + (i / cols) * gridW;
      ctx.beginPath();
      ctx.moveTo(gx, padY);
      ctx.lineTo(gx, padY + gridH);
      ctx.stroke();
    }
    for (let j = 0; j <= rows; j++) {
      const gy = padY + (j / rows) * gridH;
      ctx.beginPath();
      ctx.moveTo(padX, gy);
      ctx.lineTo(padX + gridW, gy);
      ctx.stroke();
    }

    // Crisp outer Swiss border rule
    ctx.strokeStyle = '#22211f';
    ctx.lineWidth = 3;
    ctx.strokeRect(padX, padY, gridW, gridH);

    // Header row with Braun-Orange signal dot (#DF5A16)
    ctx.fillStyle = '#df5a16';
    ctx.beginPath();
    ctx.arc(padX + 42, padY + 56, 13, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#22211f';
    ctx.font = '700 28px ui-monospace, "SF Mono", Menlo, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const headerStr = lang === 'zh-TW' ? '04 · 瑞士網格 · 百靈典藏' : lang === 'en' ? '04 · SWISS GRID · BRAUN ARCHIVE' : '04 · 瑞士网格 · 博朗典藏';
    ctx.fillText(headerStr, padX + 74, padY + 57);

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(34, 33, 31, 0.58)';
    ctx.font = '600 24px ui-monospace, "SF Mono", Menlo, sans-serif';
    ctx.fillText('2026 · 09:41', cw - padX - 32, padY + 57);

    // Strong horizontal divider below header row
    ctx.fillStyle = '#22211f';
    ctx.fillRect(padX, padY + gridH / rows, gridW, 2.5);

    // Main disciplined Swiss typography quote
    const lines =
      lang === 'en'
        ? ['“Less, but better —', 'every fleeting thought', 'aligned to order.”']
        : lang === 'zh-TW'
          ? ['「少，卻更好。', '把轉瞬即逝的念頭，', '安放進秩序裡。」']
          : ['「少，却更好。', '把转瞬即逝的念头，', '安放进秩序里。」'];
    ctx.fillStyle = '#22211f';
    ctx.textAlign = 'left';
    ctx.font = lang === 'en'
      ? '650 48px -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif'
      : '650 52px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    lines.forEach((l, idx) => {
      ctx.fillText(l, padX + 36, padY + 196 + idx * 82);
    });

    // Bottom acoustic waveform row inside grid
    ctx.fillStyle = '#22211f';
    ctx.fillRect(padX, padY + gridH * (4.55 / rows), gridW, 2);

    const wBars = [18, 30, 48, 24, 64, 44, 78, 54, 34, 66, 42, 28, 56, 36, 22, 42, 28, 18, 32, 16];
    for (let i = 0; i < wBars.length; i++) {
      ctx.fillStyle = i >= 4 && i <= 10 ? '#df5a16' : '#22211f';
      ctx.beginPath();
      ctx.roundRect(padX + 36 + i * 38, padY + gridH - 78 - wBars[i] * 0.5, 13, wBars[i], 6.5);
      ctx.fill();
    }

    ctx.fillStyle = '#22211f';
    ctx.font = '700 22px ui-monospace, "SF Mono", Menlo, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('00:14 · 48kHz', cw - padX - 32, padY + gridH - 36);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    return tex;
  }

  // Build the 4 authentic App share card templates synced 1:1 with the 01-08 Braun-Orange Fader (ZERO vinyl!)
  function createFilmStyleCard(w, h, edgeColor, texUniform, uvRect = null, orderBase = 40) {
    const grp = new THREE.Group();
    const depth = 0.032;
    const bodyMat = new THREE.MeshStandardMaterial({
      color: edgeColor,
      metalness: edgeColor === 0x15171c ? 0.38 : 0.08,
      roughness: edgeColor === 0x15171c ? 0.34 : 0.68,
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

  // 05: Sunset Light Leak (落日漏光 — #FAF2E6 warm cream + darkroom caramel-sunset amber leak #832D22 -> #F09A48)
  function createSunsetLeakCardTex(lang) {
    const cw = 900;
    const ch = 1040;
    const c = document.createElement('canvas');
    c.width = cw;
    c.height = ch;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#faf2e6';
    ctx.fillRect(0, 0, cw, ch);

    const px = 58;
    const py = 58;
    const pw = cw - 116;
    const ph = 720;

    // Caramel-sunset darkroom base gradient
    const baseG = ctx.createLinearGradient(px, py, px + pw, py + ph);
    baseG.addColorStop(0.0, '#3a1a16');
    baseG.addColorStop(0.45, '#832d22');
    baseG.addColorStop(0.78, '#c85b28');
    baseG.addColorStop(1.0, '#f09a48');
    ctx.fillStyle = baseG;
    ctx.fillRect(px, py, pw, ph);

    // Diagonal analog 35mm amber light-leak flare
    const leak = ctx.createRadialGradient(px + pw * 0.86, py + ph * 0.72, 24, px + pw * 0.78, py + ph * 0.65, 420);
    leak.addColorStop(0.0, 'rgba(255, 206, 122, 0.58)');
    leak.addColorStop(0.45, 'rgba(240, 134, 52, 0.28)');
    leak.addColorStop(1.0, 'rgba(131, 45, 34, 0.0)');
    ctx.fillStyle = leak;
    ctx.fillRect(px, py, pw, ph);

    ctx.fillStyle = 'rgba(255, 240, 218, 0.85)';
    ctx.font = '700 23px ui-monospace, "SF Mono", Menlo, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('SUNSET LEAK · 1/60s · f/2.0', px + 44, py + 58);

    const lines =
      lang === 'en'
        ? ['“Golden hour light spills', 'across the negative,', 'warming every spoken word.”']
        : lang === 'zh-TW'
          ? ['「落日餘暉滲進底片邊緣，', '把此刻的隻言片語', '烘成琥珀色。」']
          : ['「落日余晖渗进底片边缘，', '把此刻的只言片语', '烘成琥珀色。」'];
    ctx.fillStyle = '#fff9f2';
    ctx.font = lang === 'en'
      ? '600 44px -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif'
      : '600 48px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    lines.forEach((l, idx) => {
      ctx.fillText(l, px + 44, py + 270 + idx * 78);
    });

    // Subtle warm film burn dots along right edge
    ctx.fillStyle = 'rgba(255, 214, 150, 0.42)';
    ctx.fillRect(px + pw - 22, py + 44, 6, ph - 88);

    // Bottom cream chin (05 · 落日漏光)
    ctx.fillStyle = '#d6521e';
    ctx.beginPath();
    ctx.arc(px + 12, py + ph + 86, 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2d1c16';
    ctx.font = '700 34px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    const title = lang === 'en' ? '05 · SUNSET LEAK' : '05 · 落日漏光';
    ctx.fillText(title, px + 38, py + ph + 88);

    ctx.fillStyle = '#8b6a58';
    ctx.font = '600 24px ui-monospace, "SF Mono", Menlo, sans-serif';
    ctx.fillText('FLASH MEMO · DARKROOM FLARE', px, py + ph + 148);
    ctx.textAlign = 'right';
    ctx.fillText('18:42 · 00:14', cw - px, py + ph + 148);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    return tex;
  }

  // 06: Song Woodblock Rice Paper (宋刻宣纸 — #F7F2E6 Xuan paper + vertical ink borders + #B8332A vermilion 闪记 seal!)
  function createRicePaperCardTex(lang) {
    const cw = 900;
    const ch = 1060;
    const c = document.createElement('canvas');
    c.width = cw;
    c.height = ch;
    const ctx = c.getContext('2d');

    // Warm Xuan rice paper (#F7F2E6)
    ctx.fillStyle = '#f7f2e6';
    ctx.fillRect(0, 0, cw, ch);

    // Subtle tactile rice-paper fiber flecks
    ctx.fillStyle = 'rgba(120, 102, 74, 0.045)';
    for (let i = 0; i < 1100; i++) {
      ctx.fillRect((i * 223) % cw, (i * 389) % ch, (i % 3) + 1, 2);
    }

    // Classic Song-dynasty woodblock double-line ink frame (外粗内细乌丝栏)
    ctx.strokeStyle = '#2c2620';
    ctx.lineWidth = 5;
    ctx.strokeRect(52, 52, cw - 104, ch - 104);
    ctx.lineWidth = 1.8;
    ctx.strokeRect(64, 64, cw - 128, ch - 128);

    // Subtle vertical ink column hairlines (乌丝栏)
    ctx.strokeStyle = 'rgba(44, 38, 32, 0.16)';
    ctx.lineWidth = 1.5;
    for (let x = 180; x <= cw - 180; x += 135) {
      ctx.beginPath();
      ctx.moveTo(x, 128);
      ctx.lineTo(x, ch - 210);
      ctx.stroke();
    }

    // Top small Song catalog title
    ctx.fillStyle = '#6f6559';
    ctx.font = '600 24px "Songti SC", "STSong", Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const topTag = lang === 'en' ? 'NO. 06 · SONG RICE PAPER' : lang === 'zh-TW' ? '卷陸 · 宋刻宣紙' : '卷六 · 宋刻宣纸';
    ctx.fillText(topTag, 104, 106);

    ctx.textAlign = 'right';
    ctx.fillText(lang === 'en' ? '2026 · AUTUMN' : '丙午年 · 拾聲', cw - 104, 106);

    // Poetic Song-style quote
    const lines =
      lang === 'en'
        ? ['“Ink settles quietly', 'into warm mulberry fiber,', 'keeping fleeting whispers.”']
        : lang === 'zh-TW'
          ? ['「一念起時如風過松林，', '落紙無聲，', '留住片刻清歡。」']
          : ['「一念起时如风过松林，', '落纸无声，', '留住片刻清欢。」'];
    ctx.fillStyle = '#231e19';
    ctx.textAlign = 'left';
    ctx.font = lang === 'en'
      ? '500 44px Georgia, "Times New Roman", serif'
      : '500 52px "Songti SC", "STSong", "Noto Serif CJK SC", serif';
    lines.forEach((l, idx) => {
      ctx.fillText(l, 114, 310 + idx * 96);
    });

    // Classic Vermilion Carved Square Seal Stamp (#B8332A "闪记" / "閃記")
    const sx = cw - 208;
    const sy = ch - 304;
    const sSize = 98;
    ctx.fillStyle = '#b8332a';
    ctx.beginPath();
    ctx.roundRect(sx, sy, sSize, sSize, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(247, 242, 230, 0.85)';
    ctx.lineWidth = 3;
    ctx.strokeRect(sx + 7, sy + 7, sSize - 14, sSize - 14);
    ctx.fillStyle = '#f7f2e6';
    ctx.font = '700 34px "Songti SC", "STSong", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const sealChar1 = lang === 'zh-TW' ? '閃' : '闪';
    const sealChar2 = lang === 'zh-TW' ? '記' : '记';
    ctx.fillText(sealChar1, sx + sSize * 0.5, sy + 33);
    ctx.fillText(sealChar2, sx + sSize * 0.5, sy + 69);

    // Bottom footer rule & title (06 · 宋刻宣纸)
    ctx.fillStyle = 'rgba(44, 38, 32, 0.22)';
    ctx.fillRect(104, ch - 168, cw - 208, 1.8);
    ctx.fillStyle = '#2c2620';
    ctx.textAlign = 'left';
    ctx.font = '700 30px "Songti SC", "PingFang SC", serif';
    const footTitle = lang === 'en' ? '06 · SONG RICE PAPER' : lang === 'zh-TW' ? '06 · 宋刻宣紙' : '06 · 宋刻宣纸';
    ctx.fillText(footTitle, 104, ch - 116);
    ctx.fillStyle = '#7e7366';
    ctx.font = '600 22px ui-monospace, "SF Mono", Menlo, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('00:14 · FLASH MEMO', cw - 104, ch - 116);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    return tex;
  }

  // 07: Buttercream Espresso (奶油黑咖 — #F7ECCF baked cream magazine page + #2E1E16 thick espresso editorial bars)
  function createEspressoCreamCardTex(lang) {
    const cw = 960;
    const ch = 1020;
    const c = document.createElement('canvas');
    c.width = cw;
    c.height = ch;
    const ctx = c.getContext('2d');

    // Warm baked buttercream magazine stock (#F7ECCF)
    ctx.fillStyle = '#f7eccf';
    ctx.fillRect(0, 0, cw, ch);

    // Bold top espresso masthead bar (#2E1E16)
    ctx.fillStyle = '#2e1e16';
    ctx.fillRect(76, 84, 118, 14);

    ctx.fillStyle = '#6c5242';
    ctx.font = '700 24px ui-monospace, "SF Mono", Menlo, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText('ISSUE 07 · ESPRESSO CREAM', cw - 76, 91);

    // Generous editorial whitespace + bold espresso quote
    const lines =
      lang === 'en'
        ? ['“A morning espresso', 'and one sharp sentence', 'worth keeping all week.”']
        : lang === 'zh-TW'
          ? ['「一杯濃縮黑咖的時間，', '留住今天最清醒的', '那一個靈感。」']
          : ['「一杯浓缩黑咖的时间，', '留住今天最清醒的', '那一个灵感。」'];
    ctx.fillStyle = '#2e1e16';
    ctx.textAlign = 'left';
    ctx.font = lang === 'en'
      ? '700 50px -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif'
      : '700 54px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    lines.forEach((l, idx) => {
      ctx.fillText(l, 76, 330 + idx * 94);
    });

    // Signature short thick espresso bar under quote
    ctx.fillStyle = '#2e1e16';
    ctx.fillRect(76, 650, 84, 10);

    // Editorial audio caption
    ctx.fillStyle = '#755a49';
    ctx.font = '500 27px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    const sub = lang === 'en' ? 'Morning studio memo · 09:41' : lang === 'zh-TW' ? '晨間咖啡館速記 · 09:41' : '晨间咖啡馆速记 · 09:41';
    ctx.fillText(sub, 76, 710);

    // Bottom thick espresso editorial rule
    ctx.fillStyle = '#2e1e16';
    ctx.fillRect(76, ch - 164, cw - 152, 4);

    ctx.font = '700 32px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    const footTitle = lang === 'en' ? '07 · ESPRESSO CREAM' : '07 · 奶油黑咖';
    ctx.fillText(footTitle, 76, ch - 102);

    ctx.fillStyle = '#b45320';
    ctx.beginPath();
    ctx.arc(cw - 88, ch - 102, 11, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    return tex;
  }

  // 08: Midnight Frosted Glass (深夜毛玻璃 — #121620 nocturnal glass + #F8F9FA crisp white + #EA6B20 Braun orange micro dot)
  function createMidnightGlassCardTex(lang) {
    const cw = 960;
    const ch = 980;
    const c = document.createElement('canvas');
    c.width = cw;
    c.height = ch;
    const ctx = c.getContext('2d');

    // Deep nocturnal frosted glass surface (#121620)
    const bg = ctx.createLinearGradient(0, 0, cw, ch);
    bg.addColorStop(0.0, '#181e2c');
    bg.addColorStop(0.55, '#121620');
    bg.addColorStop(1.0, '#0d1018');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, cw, ch);

    // Subtle frosted glass upper specular sheen + warm Braun-orange ambient corner glow
    const glassGlow = ctx.createRadialGradient(210, 160, 20, 210, 160, 480);
    glassGlow.addColorStop(0.0, 'rgba(130, 165, 225, 0.14)');
    glassGlow.addColorStop(1.0, 'rgba(130, 165, 225, 0.0)');
    ctx.fillStyle = glassGlow;
    ctx.fillRect(0, 0, cw, ch);

    const warmGlow = ctx.createRadialGradient(cw - 140, ch - 160, 16, cw - 140, ch - 160, 320);
    warmGlow.addColorStop(0.0, 'rgba(234, 107, 32, 0.22)');
    warmGlow.addColorStop(1.0, 'rgba(234, 107, 32, 0.0)');
    ctx.fillStyle = warmGlow;
    ctx.fillRect(0, 0, cw, ch);

    // Frosted inner glass card border
    ctx.strokeStyle = 'rgba(248, 249, 250, 0.16)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(44, 44, cw - 88, ch - 88, 34);
    ctx.stroke();

    // Top Braun-orange micro signal dot + nocturnal timestamp
    ctx.fillStyle = '#ea6b20';
    ctx.beginPath();
    ctx.arc(98, 114, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(248, 249, 250, 0.65)';
    ctx.font = '700 24px ui-monospace, "SF Mono", Menlo, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('MIDNIGHT GLASS · 23:48', 126, 115);

    // Crisp pure white typography (#F8F9FA)
    const lines =
      lang === 'en'
        ? ['“Late-night clarity arrives', 'when the whole room', 'finally goes quiet.”']
        : lang === 'zh-TW'
          ? ['「所有真正澄澈的念頭，', '往往都在深夜萬籟俱寂時', '悄然浮現。」']
          : ['「所有真正澄澈的念头，', '往往都在深夜万籁俱寂时', '悄然浮现。」'];
    ctx.fillStyle = '#f8f9fa';
    ctx.font = lang === 'en'
      ? '600 46px -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif'
      : '600 50px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    lines.forEach((l, idx) => {
      ctx.fillText(l, 92, 316 + idx * 86);
    });

    // Subtle frosted glass waveform
    const mBars = [14, 24, 40, 20, 56, 38, 66, 42, 26, 52, 34, 22, 44, 28, 18, 30, 20, 14];
    for (let i = 0; i < mBars.length; i++) {
      ctx.fillStyle = i >= 4 && i <= 9 ? '#ea6b20' : 'rgba(248, 249, 250, 0.28)';
      ctx.beginPath();
      ctx.roundRect(92 + i * 38, 686 - mBars[i] * 0.5, 11, mBars[i], 5.5);
      ctx.fill();
    }

    // Bottom frosted divider & label (08 · 深夜毛玻璃)
    ctx.fillStyle = 'rgba(248, 249, 250, 0.14)';
    ctx.fillRect(92, ch - 166, cw - 184, 2);

    ctx.fillStyle = '#f8f9fa';
    ctx.font = '700 32px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    const footTitle = lang === 'en' ? '08 · MIDNIGHT GLASS' : '08 · 深夜毛玻璃';
    ctx.fillText(footTitle, 92, ch - 110);

    ctx.fillStyle = 'rgba(248, 249, 250, 0.56)';
    ctx.font = '600 24px ui-monospace, "SF Mono", Menlo, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('00:14 · FLASH MEMO', cw - 92, ch - 110);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    return tex;
  }

  const polaroidTexUniform = { value: createPolaroidCardTex('zh-CN') };
  const kamakuraTexUniform = { value: createKamakuraMistCardTex('zh-CN') };
  const swissGridTexUniform = { value: createSwissGridCardTex('zh-CN') };
  const sunsetLeakTexUniform = { value: createSunsetLeakCardTex('zh-CN') };
  const ricePaperTexUniform = { value: createRicePaperCardTex('zh-CN') };
  const espressoTexUniform = { value: createEspressoCreamCardTex('zh-CN') };
  const midnightGlassTexUniform = { value: createMidnightGlassCardTex('zh-CN') };

  const filmStyleCards = [
    // 01: 宝丽来暮色 (Polaroid SX-70 Dusk)
    createFilmStyleCard(0.96, 1.12, 0xf2ede3, polaroidTexUniform, null, 40),
    // 02: 柯达胶片 (Kodak Portra 400 — real cropped shot-share-workshop.webp)
    createFilmStyleCard(1.22, 1.02, 0x15171c, workshopTexUniform, [0.062, 0.938, 0.318, 0.678], 42),
    // 03: 富士镰仓海风 (Fuji Kamakura Mist)
    createFilmStyleCard(0.98, 1.10, 0xe8eff2, kamakuraTexUniform, null, 44),
    // 04: 博朗瑞士网格 (Braun Swiss Grid)
    createFilmStyleCard(1.22, 0.98, 0xe2dfd5, swissGridTexUniform, null, 46),
    // 05: 落日漏光 (Sunset Light Leak)
    createFilmStyleCard(0.96, 1.11, 0xf2e8da, sunsetLeakTexUniform, null, 48),
    // 06: 宋刻宣纸 (Song Woodblock Rice Paper + Vermilion Seal)
    createFilmStyleCard(0.95, 1.12, 0xeee8da, ricePaperTexUniform, null, 50),
    // 07: 奶油黑咖 (Buttercream Espresso Editorial)
    createFilmStyleCard(1.00, 1.08, 0xede2c5, espressoTexUniform, null, 52),
    // 08: 深夜毛玻璃 (Midnight Frosted Glass)
    createFilmStyleCard(1.04, 1.06, 0x151a26, midnightGlassTexUniform, null, 54),
  ];

  /* =====================================================================
     ACT 3 REDESIGN (#1699-2): CNC OLED STATUS BAR + TACTILE RECOMPOSED CARD & #TAGS PREVIEW BOARD
     Fills the dead void cleanly between the 3x4 Word Keycap Matrix and Bottom 4 ET66 Keys!
     ===================================================================== */
  const bbWorkbenchGroup = new THREE.Group();
  bbWorkbenchGroup.visible = false;
  instrumentRoot.add(bbWorkbenchGroup);

  function createBbOledBarTex(lang) {
    const cw = 1024;
    const ch = 120;
    const c = document.createElement('canvas');
    c.width = cw;
    c.height = ch;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#14171d';
    ctx.fillRect(0, 0, cw, ch);

    // Subtle etched inner OLED screen border
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(14, 14, cw - 28, ch - 28, 16);
    ctx.stroke();

    // Left Braun-orange live dot + title
    ctx.fillStyle = '#df5e20';
    ctx.beginPath();
    ctx.arc(54, ch / 2, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f4f0e8';
    ctx.font = '700 30px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const leftTitle = lang === 'en' ? 'BIG BANG · SPLIT' : lang === 'zh-TW' ? 'BIG BANG · 大爆炸拆詞' : 'BIG BANG · 大爆炸拆词';
    ctx.fillText(leftTitle, 80, ch / 2 + 1);

    // Right status count + mini #Tag pill
    const selStr = lang === 'en' ? '4 / 12 WORDS' : lang === 'zh-TW' ? '已選 4 / 12 詞' : '已选 4 / 12 词';
    ctx.fillStyle = '#f08b46';
    ctx.font = '700 28px ui-monospace, "SF Mono", Menlo, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(selStr, cw - 236, ch / 2 + 1);

    // Mini pill badge
    ctx.fillStyle = 'rgba(217, 104, 28, 0.22)';
    ctx.beginPath();
    ctx.roundRect(cw - 210, 32, 168, 56, 28);
    ctx.fill();
    ctx.strokeStyle = 'rgba(240, 139, 70, 0.52)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffb074';
    ctx.font = '600 24px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    const pillTxt = lang === 'en' ? '# Set Tags' : lang === 'zh-TW' ? '# 設為標籤' : '# 设为标签';
    ctx.fillText(pillTxt, cw - 126, ch / 2 + 1);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    return tex;
  }

  function createBbRecomposeCardTex(isDark, lang) {
    const cw = 1024;
    const ch = 360;
    const c = document.createElement('canvas');
    c.width = cw;
    c.height = ch;
    const ctx = c.getContext('2d');

    ctx.fillStyle = isDark ? '#1c2028' : '#f5f1e7';
    ctx.fillRect(0, 0, cw, ch);

    // Left signature Braun-Orange vertical spine
    ctx.fillStyle = '#d9681c';
    ctx.fillRect(0, 0, 26, ch);

    // Subtle horizontal rule
    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(29,29,31,0.08)';
    ctx.fillRect(58, 110, cw - 108, 2);
    ctx.fillRect(58, 260, cw - 108, 2);

    // Top row: 2 crisp floating-feel #Tag capsules (ZERO '博朗' in zh-TW!)
    const tag1 = lang === 'en' ? '# Museum' : lang === 'zh-TW' ? '# 美術館' : '# 美术馆';
    const tag2 = lang === 'en' ? '# Braun Design' : lang === 'zh-TW' ? '# 百靈設計展' : '# 博朗设计展';

    const drawTag = (tx, label, accentBg, accentInk, borderCol) => {
      ctx.font = '650 26px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      const tw = ctx.measureText(label).width + 44;
      ctx.fillStyle = accentBg;
      ctx.beginPath();
      ctx.roundRect(tx, 34, tw, 48, 24);
      ctx.fill();
      ctx.strokeStyle = borderCol;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = accentInk;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, tx + 22, 59);
      return tx + tw + 16;
    };

    const nextX = drawTag(
      58,
      tag1,
      isDark ? 'rgba(217, 104, 28, 0.24)' : 'rgba(217, 104, 28, 0.13)',
      isDark ? '#ff9d57' : '#c65410',
      isDark ? 'rgba(217, 104, 28, 0.48)' : 'rgba(217, 104, 28, 0.34)'
    );
    drawTag(
      nextX,
      tag2,
      isDark ? 'rgba(66, 138, 178, 0.24)' : 'rgba(52, 126, 153, 0.12)',
      isDark ? '#88cbe8' : '#2a6b84',
      isDark ? 'rgba(104, 178, 214, 0.45)' : 'rgba(52, 126, 153, 0.32)'
    );

    // Top-right micro tag indicator
    ctx.fillStyle = isDark ? 'rgba(244,240,232,0.42)' : 'rgba(29,29,31,0.42)';
    ctx.font = '600 22px ui-monospace, "SF Mono", Menlo, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const reLabel = lang === 'en' ? 'RECOMPOSED CARD' : lang === 'zh-TW' ? '重組閃記卡' : '重组闪记卡';
    ctx.fillText(reLabel, cw - 54, 59);

    // Middle Hero: Recomposed refined sentence + Braun-orange breathing cursor bar!
    const sentence =
      lang === 'en'
        ? 'Braun Industrial Design Exhibition'
        : lang === 'zh-TW'
          ? '美術館看百靈工業設計展'
          : '美术馆看博朗工业设计展';
    ctx.fillStyle = isDark ? '#f5f2ea' : '#1b1d21';
    ctx.font = lang === 'en'
      ? '650 44px -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif'
      : '650 50px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(sentence, 58, 188);
    const sw = ctx.measureText(sentence).width;
    ctx.fillStyle = '#d9681c';
    ctx.beginPath();
    ctx.roundRect(58 + sw + 14, 160, 10, 56, 4);
    ctx.fill();

    // Bottom: Precision Braun acoustic playback ruler (▶ ··|||··|·· 0:09)
    ctx.fillStyle = '#d9681c';
    ctx.beginPath();
    ctx.moveTo(64, 294);
    ctx.lineTo(64, 326);
    ctx.lineTo(90, 310);
    ctx.closePath();
    ctx.fill();

    const rBars = [10, 18, 28, 14, 38, 24, 44, 30, 18, 36, 22, 16, 32, 24, 14, 26, 18, 12, 22, 14, 10, 18, 12];
    for (let i = 0; i < rBars.length; i++) {
      ctx.fillStyle = i <= 11 ? '#d9681c' : isDark ? 'rgba(244,240,232,0.28)' : 'rgba(29,29,31,0.26)';
      ctx.beginPath();
      ctx.roundRect(114 + i * 30, 310 - rBars[i] * 0.5, 9, rBars[i], 4.5);
      ctx.fill();
    }

    ctx.fillStyle = isDark ? 'rgba(244,240,232,0.58)' : 'rgba(29,29,31,0.56)';
    ctx.font = '700 24px ui-monospace, "SF Mono", Menlo, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('0:09', cw - 54, 311);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    return tex;
  }

  // Build Row 1 OLED Status Bar (w=1.32, h=0.145, d=0.044)
  const bbOledBarGroup = new THREE.Group();
  const bbOledBodyMat = new THREE.MeshStandardMaterial({
    color: 0x22262e,
    metalness: 0.78,
    roughness: 0.26,
    envMapIntensity: 1.25,
    transparent: true,
    opacity: 0.0,
  });
  const bbOledBody = new THREE.Mesh(makeRoundedBoxGeo(1.32, 0.148, 0.044, 0.032, 0.008), bbOledBodyMat);
  bbOledBody.renderOrder = 56;
  bbOledBarGroup.add(bbOledBody);

  const bbOledAlpha = { value: 0.0 };
  const bbOledTexUniform = { value: createBbOledBarTex('zh-CN') };
  const bbOledFace = new THREE.Mesh(
    createSliceFaceGeo(1.27, 0.128, 0.022, 0, 1, 0, 1, false),
    createSingleTexShaderMat(bbOledTexUniform, bbOledAlpha)
  );
  bbOledFace.position.z = 0.024;
  bbOledFace.renderOrder = 57;
  bbOledBarGroup.add(bbOledFace);
  bbWorkbenchGroup.add(bbOledBarGroup);

  // Build Row 3 Tactile Recomposed Card & #Tags Preview Board (w=1.32, h=0.45, d=0.036)
  const bbRecomposeGroup = new THREE.Group();
  const bbRecomposeEdgeMat = new THREE.MeshStandardMaterial({
    color: edgeColors.paperLight.clone(),
    metalness: 0.08,
    roughness: 0.68,
    envMapIntensity: 0.9,
    transparent: true,
    opacity: 0.0,
  });
  const bbRecomposeBody = new THREE.Mesh(makeRoundedBoxGeo(1.32, 0.455, 0.034, 0.032, 0.006), bbRecomposeEdgeMat);
  bbRecomposeBody.renderOrder = 58;
  bbRecomposeGroup.add(bbRecomposeBody);

  const bbRecomposeAlpha = { value: 0.0 };
  const bbRecomposeLightTex = { value: createBbRecomposeCardTex(false, 'zh-CN') };
  const bbRecomposeDarkTex = { value: createBbRecomposeCardTex(true, 'zh-CN') };
  const bbRecomposeMat = createCrossfadeShaderMat(
    { uTexPrev: bbRecomposeLightTex, uTexCurr: bbRecomposeDarkTex, uBlend: conceptThemeUniform },
    { uAlpha: bbRecomposeAlpha, transparent: true, depthWrite: true }
  );
  const bbRecomposeFace = new THREE.Mesh(
    createSliceFaceGeo(1.305, 0.44, 0.028, 0, 1, 0, 1, false),
    bbRecomposeMat
  );
  bbRecomposeFace.position.z = 0.019;
  bbRecomposeFace.renderOrder = 59;
  bbRecomposeGroup.add(bbRecomposeFace);
  bbWorkbenchGroup.add(bbRecomposeGroup);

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
      w: 0.30, h: 0.195, d: 0.068, r: 0.044,
      bodyColor: 0x262a33, topColor: 0x2f343f, inkColor: '#f2efe8', metalness: 0.42, roughness: 0.34,
      layout: 'stacked', icon: 'close',
      labels: { 'zh-CN': '取消', 'zh-TW': '取消', 'en': 'Cancel' },
      homeX: -0.389, homeY: -0.970, startScale: 0.56, openX: -0.60, openY: -0.68, openZ: 0.76, phase: 0.0,
    },
    {
      w: 0.30, h: 0.195, d: 0.068, r: 0.044,
      bodyColor: 0xe6e0d4, topColor: 0xf4f0e6, inkColor: '#1d1d1f', metalness: 0.12, roughness: 0.42,
      layout: 'stacked', icon: 'camera',
      labels: { 'zh-CN': '拍照', 'zh-TW': '拍照', 'en': 'Photo' },
      homeX: -0.173, homeY: -0.970, startScale: 0.56, openX: -0.24, openY: -0.68, openZ: 0.82, phase: 0.65,
    },
    {
      w: 0.78, h: 0.195, d: 0.076, r: 0.044,
      bodyColor: 0xb92c1d, topColor: 0xcd3726, inkColor: '#fffbf6', metalness: 0.16, roughness: 0.34,
      layout: 'inline-stop', icon: 'stop',
      labels: { 'zh-CN': '结束录音', 'zh-TW': '結束錄音', 'en': 'Stop REC' },
      homeX: 0.240, homeY: -0.970, startScale: 0.58, openX: 0.36, openY: -0.68, openZ: 0.90, phase: 1.3,
    },
  ], 90);

  // Act 3: 4 Truly Independent Floating 3D ET66 Function Keycaps (Aligned flush with 1.32-wide OLED Bar & Recomposed Card!)
  const bbBottomKeysGroup = new THREE.Group();
  bbBottomKeysGroup.visible = false;
  instrumentRoot.add(bbBottomKeysGroup);

  const bbBottomKeyUnits = buildIndividualEt66Keys(bbBottomKeysGroup, [
    {
      w: 0.27, h: 0.135, d: 0.064, r: 0.036,
      bodyColor: 0x22262e, topColor: 0x2c303a, inkColor: '#ebe7df', metalness: 0.42, roughness: 0.34,
      layout: 'inline', icon: 'back',
      labels: { 'zh-CN': '返回', 'zh-TW': '返回', 'en': 'Back' },
      homeX: -0.37, homeY: -0.935, startScale: 0.72, openX: -0.51, openY: -0.72, openZ: 0.76, phase: 0.0,
    },
    {
      w: 0.27, h: 0.135, d: 0.064, r: 0.036,
      bodyColor: 0x22262e, topColor: 0x2c303a, inkColor: '#ebe7df', metalness: 0.42, roughness: 0.34,
      layout: 'inline', icon: 'play',
      labels: { 'zh-CN': '播放', 'zh-TW': '播放', 'en': 'Play' },
      homeX: -0.12, homeY: -0.935, startScale: 0.72, openX: -0.17, openY: -0.72, openZ: 0.79, phase: 0.5,
    },
    {
      w: 0.27, h: 0.135, d: 0.064, r: 0.036,
      bodyColor: 0x22262e, topColor: 0x2c303a, inkColor: '#ebe7df', metalness: 0.42, roughness: 0.34,
      layout: 'inline', icon: 'save',
      labels: { 'zh-CN': '保存', 'zh-TW': '儲存', 'en': 'Save' },
      homeX: 0.12, homeY: -0.935, startScale: 0.72, openX: 0.17, openY: -0.72, openZ: 0.82, phase: 1.0,
    },
    {
      w: 0.27, h: 0.135, d: 0.072, r: 0.036,
      bodyColor: 0xc25914, topColor: 0xd9681c, inkColor: '#fffbf6', metalness: 0.22, roughness: 0.3,
      layout: 'inline', icon: 'share',
      labels: { 'zh-CN': '分享', 'zh-TW': '分享', 'en': 'Share' },
      homeX: 0.37, homeY: -0.935, startScale: 0.72, openX: 0.51, openY: -0.72, openZ: 0.88, phase: 1.5,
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
    // Refresh all 7 trilingual Act 4 Film Cards (01, 03, 04, 05, 06, 07, 08) + Act 3 OLED Bar & Recomposed Card!
    const swapTex = (uniform, nextTex) => {
      const oldTex = uniform.value;
      uniform.value = nextTex;
      if (oldTex && oldTex.dispose) oldTex.dispose();
    };
    swapTex(polaroidTexUniform, createPolaroidCardTex(norm));
    swapTex(kamakuraTexUniform, createKamakuraMistCardTex(norm));
    swapTex(swissGridTexUniform, createSwissGridCardTex(norm));
    swapTex(sunsetLeakTexUniform, createSunsetLeakCardTex(norm));
    swapTex(ricePaperTexUniform, createRicePaperCardTex(norm));
    swapTex(espressoTexUniform, createEspressoCreamCardTex(norm));
    swapTex(midnightGlassTexUniform, createMidnightGlassCardTex(norm));
    swapTex(bbOledTexUniform, createBbOledBarTex(norm));
    swapTex(bbRecomposeLightTex, createBbRecomposeCardTex(false, norm));
    swapTex(bbRecomposeDarkTex, createBbRecomposeCardTex(true, norm));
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
    1: { // Page 2 · Core Capture: Pure 3-Layer Centered Essentialist Layout (Thermal Paper -> Centered VU -> 3 ET66 Keys, ZERO fake reels!)
      rotY: -0.22,
      rotX: 0.07,
      assembledRotY: -0.14,
      assembledRotX: 0.03,
      offsetY: 0.0,
      assembledOffsetY: 0.0,
      zoom: 1.03,
      macroZoom: 1.04,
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
    4: { // Page 5 · Watch & Multi-Device Ecosystem (Direct Clean Dual 3D Parallel Smartwatches — ZERO phone shell, ZERO halos!)
      rotY: -0.18,
      rotX: 0.08,
      assembledRotY: -0.18,
      assembledRotX: 0.08,
      offsetY: 0.0,
      assembledOffsetY: 0.0,
      zoom: 1.0,
      macroZoom: 1.0,
      defaultExplode: 0.0,
      animDur: 0.0,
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
  function computeWantBloom() {
    if (currentChapter === 4) return true;
    if (currentChapter === 0) return Boolean(conceptOverride);
    return explodeOverride !== null ? explodeOverride > 0.5 : true;
  }
  function smoothstep(e0, e1, x) {
    const u = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return u * u * (3 - 2 * u);
  }

  // Unified 4-Chapter "Phone App -> Bloom Deconstruction" State Machine (0.00-0.90s App -> 0.90-2.45s Bloom -> 2.45s+ Pure 3D!)
  // Act 5 (Watch) ALWAYS presents clean direct Dual 3D Smartwatches with ZERO phone shell / ZERO handoff bloom!
  let lockedBloom = urlBloomParam;
  let bloomClock = currentChapter === 4 || urlBloomParam !== null ? 99.0 : 0.0;
  let bloomCurrent = currentChapter === 4 ? 1.0 : urlBloomParam !== null ? urlBloomParam : 0.0;
  let explodeCurrent = currentChapter >= 1 && currentChapter <= 3 ? bloomCurrent * 0.94 : 0.0;
  let watchBlend = currentChapter === 4 ? 1.0 : 0.0;
  let conceptBlend = currentChapter === 0 ? bloomCurrent : 0.0;
  let shellAlpha = currentChapter === 4 ? 0.0 : 1.0 - smoothstep(0.14, 0.46, bloomCurrent);

  // Act 4 Film Style state: ALWAYS starts on index 1 (02 Kodak Film) matching `shot-share-workshop.webp` 100%!
  // Auto-cycle clock ONLY advances once bloom settles (bloomCurrent >= 0.98) so card NEVER jumps mid-bloom!
  let lockedFilmIdx = urlFilmParam;
  let manualFilmIdx = urlFilmParam;
  let manualFilmLockUntil = 0;
  let filmAutoClock = 0.0;
  let filmStopSmooth = urlFilmParam !== null ? urlFilmParam : 1.0;
  let currentActiveFilmIdx = urlFilmParam !== null ? urlFilmParam : 1;
  let lockedDemoTime = null;

  function resetFilmToKodak() {
    filmAutoClock = 0.0;
    if (lockedFilmIdx === null) {
      manualFilmIdx = null;
      manualFilmLockUntil = 0;
      filmStopSmooth = 1.0;
      currentActiveFilmIdx = 1;
      for (let i = 0; i < filmStyleCards.length; i++) {
        filmStyleCards[i].weight = i === 1 ? 1.0 : 0.0;
      }
    }
  }
  resetFilmToKodak();

  let camRotY = initCfg.assembledRotY + (initCfg.rotY - initCfg.assembledRotY) * bloomCurrent;
  let camRotX = initCfg.assembledRotX + (initCfg.rotX - initCfg.assembledRotX) * bloomCurrent;
  let camOffsetY = initCfg.assembledOffsetY + (initCfg.offsetY - initCfg.assembledOffsetY) * bloomCurrent;
  let camZoom = initCfg.zoom + (initCfg.macroZoom - initCfg.zoom) * bloomCurrent;

  // Act conceptual animation state
  let actAnimClock = urlAnimMode === 'mid' ? 0.5 : 0.0;
  let lockAnimMid = urlAnimMode === 'mid';

  function restartChapterBloom(fromAssembled = false) {
    if (currentChapter === 4) {
      // Chapter 5: direct clean Dual 3D Watches — never trigger Phone App handoff bloom
      lockedBloom = null;
      bloomClock = 99.0;
      bloomCurrent = 1.0;
      shellAlpha = 0.0;
      if (isVisible && !document.hidden) startLoop();
      return;
    }
    if (currentChapter === 3) {
      resetFilmToKodak();
    }
    lockedBloom = null;
    lockAnimMid = false;
    actAnimClock = 0.0;
    // When clicking "拆解/概念" directly from already-visible assembled App, begin bloom smoothly right away;
    // on chapter switch or Replay, present the real Phone App for 0.90s before blooming smoothly over 1.55s!
    bloomClock = fromAssembled ? 0.85 : 0.0;
    if (!fromAssembled) {
      bloomCurrent = 0.0;
    }
    if (isVisible && !document.hidden) startLoop();
  }

  function triggerActAnim() {
    if (currentChapter === 4) return;
    // Replaying animation resets to Phase A (real Phone App 0..0.90s) -> Phase B (bloom 0.90..2.45s) -> Phase C (3D loop)!
    if (currentChapter === 0) conceptOverride = true;
    else if (currentChapter >= 1 && currentChapter <= 3) explodeOverride = 1.0;
    restartChapterBloom(false);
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

  // Eagerly preload ALL 5 chapter textures + both real high-DPI watch faces right at boot -> ZERO black flash on ANY switch!
  loadTexture(HERO_LIGHT_SRC[currentLang]);
  loadTexture(SHOTS.heroDark);
  loadTexture(SHOTS.recording, (tex) => { recTexUniform.value = tex; });
  loadTexture(SHOTS.bigbang);
  loadTexture(SHOTS.shareWorkshop, (tex) => { workshopTexUniform.value = tex; });
  loadTexture(SHOTS.collectionLong);
  loadTexture(SHOTS.watchUltra, (tex) => { watchUltraTexUniform.value = tex; });
  loadTexture(SHOTS.watchGalaxy, (tex) => { watchGalaxyTexUniform.value = tex; });

  function resolveActiveShotUrl() {
    if (currentChapter === 0 || currentChapter === 4) {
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
  }

  function syncTextureAndGroups(immediate = false) {
    const activeKey = resolveActiveGroupKey();
    ALL_GROUPS.forEach((g) => {
      g.targetWeight = g.key === activeKey ? 1 : 0;
      if (immediate || !revealed || bloomCurrent < 0.08) {
        g.weight = g.targetWeight;
      }
    });

    if (currentChapter === 4) {
      ensureWatchTexturesLoaded(() => {
        if (isVisible && !document.hidden) startLoop();
      });
    }

    const targetUrl = resolveActiveShotUrl();
    if (targetUrl === activeTexUrl && revealed) return;
    activeTexUrl = targetUrl;

    loadTexture(targetUrl, (tex) => {
      if (targetUrl === SHOTS.recording) recTexUniform.value = tex;
      if (targetUrl === SHOTS.shareWorkshop) workshopTexUniform.value = tex;
      if (activeTexUrl !== targetUrl) return;
      // Snap cleanly without stale crossfade if phone shell was hidden or on initial load!
      const snapDirect = immediate || !revealed || shellAlpha < 0.08;
      if (snapDirect) {
        sharedTexUniforms.uTexPrev.value = tex;
        sharedTexUniforms.uTexCurr.value = tex;
        sharedTexUniforms.uBlend.value = 1.0;
        blendProgress = 1.0;
        if (!revealed) {
          if (currentChapter === 4) {
            ensureWatchTexturesLoaded(() => reveal3DStage());
          } else {
            reveal3DStage();
          }
        }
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
    // Map local X along ALL 8 real App film stops 0..7 (01..08)
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < 8; i++) {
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

  // Smooth dual 3D smartwatch animation state (strictly coplanar & level side-by-side in 'both')
  const watchState = {
    ultraX: -0.58, ultraY: 0.02, ultraZ: 0.08, ultraScale: 1.02, ultraOp: 1,
    galaxyX: 0.58, galaxyY: 0.02, galaxyZ: 0.08, galaxyScale: 1.02, galaxyOp: 1,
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
    const t = lockedDemoTime !== null ? lockedDemoTime : now * 0.001;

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

    // 3. Unhurried Apple Keynote Timeline (0.00-0.90s Real Phone App | 0.90-2.45s Smooth Bloom | 2.45s+ Pure 3D)
    // Chapter 5 (Watch) ALWAYS displays clean direct Dual 3D Watches with ZERO phone shell!
    const cfg = CHAPTER_CONFIG[currentChapter] || CHAPTER_CONFIG[0];
    const wantBloom = computeWantBloom();
    if (currentChapter === 4) {
      bloomCurrent = 1.0;
    } else if (lockedBloom !== null) {
      bloomCurrent = lockedBloom;
    } else if (reducedMotion) {
      bloomCurrent = wantBloom ? 1.0 : 0.0;
    } else if (wantBloom) {
      if (bloomClock < 2.45) {
        bloomClock = Math.min(2.45, bloomClock + dt);
      }
      const targetBloom =
        bloomClock <= 0.90
          ? 0.0
          : bloomClock >= 2.45
            ? 1.0
            : easeInOutCubic((bloomClock - 0.90) / 1.55);
      bloomCurrent = targetBloom;
    } else {
      // User switched to Assembled / Full UI -> smoothly fold 3D parts back into the real Phone App!
      bloomCurrent += (0.0 - bloomCurrent) * (1 - Math.exp(-dt * 5.8));
      if (bloomCurrent < 0.002) bloomCurrent = 0.0;
    }

    const poseRate = 1 - Math.exp(-dt * 5.6);
    conceptBlend = currentChapter === 0 ? bloomCurrent : 0.0;
    const conceptEase = conceptBlend;
    explodeCurrent = currentChapter >= 1 && currentChapter <= 3 ? bloomCurrent * 0.94 : 0.0;
    const explodeEase = currentChapter >= 1 && currentChapter <= 3 ? bloomCurrent : 0.0;
    watchBlend = currentChapter === 4 ? 1.0 : 0.0;
    const watchEase = watchBlend;
    const macroFactor = bloomCurrent;

    const targetRotY = cfg.assembledRotY + (cfg.rotY - cfg.assembledRotY) * macroFactor;
    const targetRotX = cfg.assembledRotX + (cfg.rotX - cfg.assembledRotX) * macroFactor;
    const targetOffsetY = cfg.assembledOffsetY + (cfg.offsetY - cfg.assembledOffsetY) * macroFactor;
    const targetZoom = cfg.zoom + (cfg.macroZoom - cfg.zoom) * macroFactor;

    camRotY += (targetRotY - camRotY) * poseRate;
    camRotX += (targetRotX - camRotX) * poseRate;
    camOffsetY += (targetOffsetY - camOffsetY) * poseRate;
    camZoom += (targetZoom - camZoom) * poseRate;

    // Crisp Apple Handoff: Phone shell holds 1.0 during 0..0.14 in-place takeover, recedes rapidly behind ALL 3D parts
    // with depthWrite=false during 0.14..0.46, and is 100% gone by bloom >= 0.48 (ZERO ghosting, ZERO z-slicing!)
    shellAlpha = currentChapter === 4 ? 0.0 : 1.0 - smoothstep(0.14, 0.46, bloomCurrent);
    const phoneShellVis = shellAlpha;
    // Keep shared dual-theme uniform live across ALL chapters (Act 1 VU + Act 2 VU + Act 3 Recompose + Act 5 Real Watches!)
    conceptThemeUniform.value = themeCurrent;

    // Update Prologue Ultra-Crafted Multi-Plane Braun CNC Concept Sculpture (1:1 aligned takeoff from Home Phone App!)
    const conceptPartOp = smoothstep(0.12, 0.36, conceptEase);
    const conceptCardOp = smoothstep(0.18, 0.44, conceptEase);
    const conceptMoveT = smoothstep(0.12, 1.0, conceptEase);
    conceptGroup.visible = currentChapter === 0 && conceptPartOp > 0.012;
    if (conceptGroup.visible) {
      conceptAlphaUniform.value = conceptPartOp;
      conceptCardAlphaUniform.value = conceptCardOp;
      conceptAluMat.color.copy(lightAluColor).lerp(darkAluColor, themeCurrent);
      conceptAluHiMat.color.copy(lightAluHiColor).lerp(darkAluHiColor, themeCurrent);
      conceptPaperEdgeMat.color.copy(edgeColors.paperLight).lerp(edgeColors.paperDark, themeCurrent);
      conceptPaperEdgeMat.opacity = conceptCardOp;
      conceptTickMat.color.setHex(themeCurrent > 0.5 ? 0x9aa0ab : 0x767168);
      conceptTickMat.opacity = 0.88 * conceptPartOp;
      conceptGlassMat.opacity = 0.1 * conceptPartOp;
      conceptGlassGlintMat.opacity = 0.032 * conceptPartOp;
      conceptNeedleShadowMat.opacity = 0.24 * conceptPartOp;
      conceptCardShadowMat.opacity = 0.24 * conceptCardOp;
      conceptCardBack.visible = conceptCardOp > 0.012;
      conceptCardFront.visible = conceptCardOp > 0.012;
      for (const m of conceptAllMats) {
        m.opacity = conceptPartOp;
      }

      // Unhurried Story-Synchronized 4-Beat Sequential Mechanical Demo (10.0s cycle, 2.5s/beat)
      const mechWeight = smoothstep(0.75, 1.0, conceptEase);
      const p1Cycle = reducedMotion ? 0 : (t % 10.0);
      const b1Press = (reducedMotion ? 0 : mechPress(Math.min(1, Math.max(0, (p1Cycle - 0.20) / 1.95)))) * mechWeight;
      const b2Phase = reducedMotion ? 0.5 : Math.min(1, Math.max(0, (p1Cycle - 2.70) / 1.10));
      const b2Return = reducedMotion ? 0 : Math.min(1, Math.max(0, (p1Cycle - 4.10) / 0.85));
      const togPos01 = reducedMotion ? 1.0 : easeInOutCubic(b2Phase) * (1 - easeInOutCubic(b2Return) * 0.92);
      const b3Step = reducedMotion ? 0 : easeInOutCubic(Math.min(1, Math.max(0, (p1Cycle - 5.20) / 1.45)));
      const b3Index = Math.floor(t / 10.0) % 3;
      const faderStopA = stopXs[b3Index];
      const faderStopB = stopXs[b3Index + 1];
      const cardBreath = (reducedMotion ? 0 : Math.sin(Math.min(1, Math.max(0, (p1Cycle - 5.20) / 1.85)) * Math.PI) * 0.040) * mechWeight;
      const b4Step = reducedMotion ? 0 : easeInOutCubic(Math.min(1, Math.max(0, (p1Cycle - 7.70) / 1.80)));
      const wheelBaseStep = Math.floor(t / 10.0) * 1.05;

      const conv = 1 - conceptMoveT; // 1 = seated pixel-exact inside Home App screen, 0 = bloomed into 3-plane sculpture!
      for (const item of CONCEPT_PIECES) {
        const hoverFloat = reducedMotion ? 0 : Math.sin(t * 0.85 + item.phase) * item.floatAmp * conceptMoveT;
        const cardExtraZ =
          (item.obj === conceptCardFront ? cardBreath : item.obj === conceptCardBack ? cardBreath * 0.5 : 0) * conceptMoveT;
        item.obj.position.set(
          item.rest[0] + (item.target[0] - item.rest[0]) * conv,
          item.rest[1] + (item.target[1] - item.rest[1]) * conv + hoverFloat,
          item.rest[2] + (item.target[2] - item.rest[2]) * conv + cardExtraZ
        );
        // Strict Dieter Rams orthogonal parallelism: every part stays 0, 0, 0 in local space!
        item.obj.rotation.set(0, 0, 0);
        const sc = item.startScale + (item.restScale - item.startScale) * conceptMoveT;
        item.obj.scale.setScalar(sc);
      }

      // Apply Beat 1: Concave REC Plunger Safe Mechanical Travel (-0.038 Z -> dish center >= +0.032, well ahead of recWell +0.010!)
      recPlunger.position.z = -b1Press * 0.038;
      conceptVermilionGlowMat.opacity = (0.18 + b1Press * 0.42) * conceptPartOp;
      const idleVu = reducedMotion ? -0.15 : -0.22 + Math.sin(t * 1.35) * 0.13 + Math.cos(t * 2.4) * 0.05;
      const vuAng = idleVu + b1Press * 0.66;
      conceptVuNeedlePivot.rotation.z = -vuAng;
      conceptVuShadowPivot.rotation.z = -vuAng;

      // Apply Beat 2: 3-Rib Capsule Toggle Click (100% authentic top-bar switch — flat flush micro-dot, ZERO bulb/halo!)
      togKnob.position.x = -0.025 + togPos01 * 0.12;
      conceptDotMat.opacity = conceptPartOp * (0.45 + togPos01 * 0.55);

      // Apply Beat 3: 5-Rib Braun-Orange Fader Damped Step across 4 Metallic Detent Pins
      faderThumb.position.x = reducedMotion ? stopXs[1] : faderStopA + (faderStopB - faderStopA) * b3Step;

      // Apply Beat 4: 17-Tooth CNC Knurled Side Thumbwheel Ratchet Micro-Turn
      wheelSpinner.rotation.y = wheelBaseStep + b4Step * 1.05 + (reducedMotion ? 0 : t * 0.05);
    }

    // Phone App Host stays strictly aligned (rotation 0,0,0) on Acts 1-4 and is completely hidden on Act 5!
    instrumentRoot.visible = currentChapter <= 3;
    instrumentRoot.position.set(0, 0, 0);
    instrumentRoot.rotation.set(0, 0, 0);
    instrumentRoot.scale.setScalar(1.0);

    const showPhoneShell = currentChapter <= 3 && phoneShellVis > 0.012;
    const shellSolid = phoneShellVis >= 0.995;
    // Physically recede phone shell well behind ALL negative-Z back planes (-1.25) starting AFTER 0.16 in-place handoff!
    const shellRecedeZ = -smoothstep(0.16, 0.52, bloomCurrent) * 1.25;
    baseChassis.visible = showPhoneShell;
    baseScreenMesh.visible = showPhoneShell;
    glintMesh.visible = showPhoneShell;
    baseChassis.position.z = shellRecedeZ;
    baseScreenMesh.position.z = Z_FRONT + 0.0012 + shellRecedeZ;
    glintMesh.position.z = Z_FRONT + 0.0024 + shellRecedeZ;
    baseBodyMat.depthWrite = shellSolid;
    baseScreenMat.depthWrite = shellSolid;
    baseBodyMat.opacity = phoneShellVis;
    baseAlphaUniform.value = phoneShellVis;
    glintMat.opacity = 0.018 * phoneShellVis;
    baseDimUniform.value = smoothstep(0.14, 0.44, bloomCurrent) * 0.18;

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

    // 5. Update Strictly Parallel Floating Hardware Slabs (In-place takeover 0..0.12, smooth takeoff 0.12..1.00!)
    const groupRate = 1 - Math.exp(-dt * 14.0);
    const slabReveal = smoothstep(0.12, 0.34, explodeEase);
    const slabMoveT = smoothstep(0.12, 1.0, explodeEase);

    for (const entry of ALL_GROUPS) {
      entry.weight += (entry.targetWeight - entry.weight) * groupRate;
      const active = entry.weight > 0.008 && currentChapter <= 3;
      entry.group.visible = active;
      if (!active) continue;

      const w = entry.weight;
      const liftT = slabMoveT * 0.94 * entry.weight;

      for (let sIdx = 0; sIdx < entry.slabs.length; sIdx++) {
        const slab = entry.slabs[sIdx];
        // hideWhenExploded slabs yield immediately to the sculpted 3D replacements (ZERO double-vision ghost slabs!)
        const slabOpacity = slab.hideWhenExploded ? 0.0 : w * slabReveal;

        const z = slab.minZ * slabReveal + (slab.maxZ - slab.minZ * slabReveal) * liftT;
        const shiftX = (slab.shiftXY ? slab.shiftXY[0] : 0) * liftT;
        let shiftY = (slab.shiftXY ? slab.shiftXY[1] : 0) * liftT;

        // Act 2 Story Beat 1 (unhurried 8.4s loop): Thermal paper gently feeds up during voice capture
        if (entry.key === 'recording' && sIdx === 0) {
          const p2Cycle = reducedMotion ? 0 : (t % 8.4);
          const paperFeed = reducedMotion ? 0 : Math.sin(Math.min(1, p2Cycle / 2.8) * Math.PI) * 0.024 * liftT;
          shiftY += paperFeed;
        }
        slab.slabGroup.position.set(shiftX, shiftY, z);

        const targetScale = 1.0 + ((slab.explodeScale || 1.0) - 1.0) * liftT;
        slab.slabGroup.scale.setScalar(targetScale);
        slab.slabGroup.rotation.set(0, 0, 0);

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

        const showShadow = showSlab && phoneShellVis > 0.04;
        slab.shadowMesh.visible = showShadow;
        if (showShadow) {
          slab.shadowMesh.position.set(z * 0.09 + shiftX * 0.4, -z * 0.11 + shiftY * 0.4, Math.max(0.0004, Math.abs(z) * 0.06));
          slab.shadowMat.opacity = Math.min(0.42, Math.abs(z) * 1.1) * slabOpacity * phoneShellVis;
        }
      }

      if (entry.key === 'home') {
        homeVuNeedle.nMat.opacity = w * slabReveal;
        homeVuNeedle.capMat.opacity = w * slabReveal;
        homeVuNeedle.pivot.position.z = (slabReveal > 0.01 ? homeVuNeedle.targetSlab.thickness : 0.003) + 0.0045;
        const ang = -0.12 + Math.sin(t * 1.65) * 0.25 + Math.sin(t * 3.4) * 0.10 + Math.cos(t * 1.05) * 0.07;
        homeVuNeedle.pivot.rotation.z = -ang;
      } else if (entry.key === 'recording') {
        recVuNeedle.nMat.opacity = w * slabReveal;
        recVuNeedle.capMat.opacity = w * slabReveal;
        recVuNeedle.pivot.position.z = recVuNeedle.targetSlab.thickness + 0.011;
        const ang = 0.06 + Math.sin(t * 2.8) * 0.30 + Math.sin(t * 6.2) * 0.12 + Math.cos(t * 1.6) * 0.10;
        recVuNeedle.pivot.rotation.z = -ang;
      }
    }

    // 6. Act 2 Pure 3-Layer Centered Recording Layout (#1696: Open-Reel Tape Spools permanently removed!)
    const recHoverWeight = currentChapter === 1 ? explodeEase : 0;
    const recMoveT = smoothstep(0.12, 1.0, recHoverWeight);
    const recKeyOp = smoothstep(0.14, 0.38, recHoverWeight);
    recAnimGroup.visible = false;

    const showRecKeys = currentChapter === 1 && recKeyOp > 0.012;
    recKeysGroup.visible = showRecKeys;
    if (showRecKeys) {
      // Unhurried 8.4s loop synced with Thermal Printout + VU Needle
      const p2Cycle = reducedMotion ? 0 : (t % 8.4);
      const pressWeight = smoothstep(0.75, 1.0, recHoverWeight);
      const recPresses = [
        (reducedMotion ? 0 : mechPress(Math.min(1, Math.max(0, (p2Cycle - 0.85) / 1.55))) * 0.45) * pressWeight,
        (reducedMotion ? 0 : mechPress(Math.min(1, Math.max(0, (p2Cycle - 3.10) / 1.75)))) * pressWeight,
        (reducedMotion ? 0 : mechPress(Math.min(1, Math.max(0, (p2Cycle - 5.85) / 1.95)))) * pressWeight,
      ];
      for (let i = 0; i < recKeyUnits.length; i++) {
        const u = recKeyUnits[i];
        const sp = u.spec;
        const press = recPresses[i];
        const kx = sp.homeX + (sp.openX - sp.homeX) * recMoveT;
        const ky = sp.homeY + (sp.openY - sp.homeY) * recMoveT;
        const kz = 0.032 + (sp.openZ - 0.032) * recMoveT - press * (i === 2 ? 0.082 : 0.070);
        u.grp.position.set(kx, ky, kz);
        u.grp.rotation.set(0, 0, 0);
        const startSc = sp.startScale || 0.58;
        u.grp.scale.setScalar(startSc + (1.0 - startSc) * recMoveT);
        u.mat.opacity = recKeyOp;
        u.capStepMat.opacity = recKeyOp;
        u.labelAlpha.value = recKeyOp;
        if (i === 2) {
          u.capStepMat.emissive.setHex(0x6e140b);
          u.capStepMat.emissiveIntensity = press * 0.85;
        } else {
          u.capStepMat.emissive.setHex(0x2a2d34);
          u.capStepMat.emissiveIntensity = press * 0.45;
        }
      }
    }

    // 7. Act 3 Redesigned 4-Layer Braun Big Bang Workbench (#1699-2 + #1708 clean staggered bloom!)
    const bbHoverWeight = currentChapter === 2 ? explodeEase : 0;
    const bbMoveT = smoothstep(0.12, 1.0, bbHoverWeight);
    const bbPartOp = smoothstep(0.08, 0.34, bbHoverWeight);
    const bbOledOp = smoothstep(0.14, 0.40, bbHoverWeight);
    // Recomposed cotton card emerges cleanly AFTER dark phone screen dissolves (0.26 -> 0.58) -> ZERO messy white-on-black overlap!
    const bbCardOp = smoothstep(0.26, 0.58, bbHoverWeight);
    const bbAnimActive = currentChapter === 2 && bbPartOp > 0.012;
    bigbangAnimGroup.visible = bbAnimActive;
    const p3Cycle = reducedMotion ? 0 : (t % 9.6);
    let maxBbTap = 0;
    if (bbAnimActive) {
      const pressWeight = smoothstep(0.75, 1.0, bbHoverWeight);
      for (const kc of bigbangKeycaps) {
        const spread = bbMoveT;
        const waveZ = reducedMotion ? 0 : Math.sin(t * 1.35 - kc.wavePhase) * 0.014 * bbMoveT;
        let tapPress = 0;
        if (kc.isOrange && !reducedMotion) {
          const beatStart = kc.col * 1.80 + 0.25;
          tapPress = mechPress(Math.min(1, Math.max(0, (p3Cycle - beatStart) / 1.45))) * pressWeight;
          if (tapPress > maxBbTap) maxBbTap = tapPress;
          kc.mat.emissive.setHex(0x7a3006);
          kc.mat.emissiveIntensity = 0.12 + tapPress * 0.85;
        } else {
          kc.mat.emissive.setHex(0x000000);
          kc.mat.emissiveIntensity = 0;
        }
        const kx = kc.homeX + (kc.openX - kc.homeX) * spread;
        const ky = kc.homeY + (kc.openY - kc.homeY) * spread;
        const kz = 0.032 + (kc.targetZ - 0.032) * spread + waveZ - tapPress * 0.076;
        kc.mesh.position.set(kx, ky, kz);
        kc.mesh.rotation.set(0, 0, 0);
        kc.mesh.scale.setScalar(0.76 + 0.42 * spread);
        kc.mat.opacity = bbPartOp;
        kc.labelAlpha.value = bbPartOp;
      }
    }

    // Row 1 CNC OLED Status Bar + Row 3 Tactile Recomposed Card & #Tags Preview Board
    bbWorkbenchGroup.visible = currentChapter === 2 && (bbOledOp > 0.012 || bbCardOp > 0.012);
    if (bbWorkbenchGroup.visible) {
      bbOledBarGroup.visible = bbOledOp > 0.012;
      if (bbOledBarGroup.visible) {
        const oScale = 0.72 + 0.28 * bbMoveT;
        bbOledBarGroup.position.set(
          0,
          0.92 + (0.76 - 0.92) * bbMoveT,
          0.025 + (-0.42 - 0.025) * bbMoveT
        );
        bbOledBarGroup.rotation.set(0, 0, 0);
        bbOledBarGroup.scale.setScalar(oScale);
        bbOledBodyMat.opacity = bbOledOp;
        bbOledAlpha.value = bbOledOp;
      }

      bbRecomposeGroup.visible = bbCardOp > 0.012;
      if (bbRecomposeGroup.visible) {
        const cScale = 0.78 + 0.22 * bbMoveT;
        bbRecomposeGroup.position.set(
          0,
          -0.26 + (-0.24 - (-0.26)) * bbMoveT,
          0.025 + (0.06 - 0.025) * bbMoveT + maxBbTap * 0.032
        );
        bbRecomposeGroup.rotation.set(0, 0, 0);
        bbRecomposeGroup.scale.setScalar(cScale);
        bbRecomposeEdgeMat.color.copy(edgeColors.paperLight).lerp(edgeColors.paperDark, themeCurrent);
        bbRecomposeEdgeMat.opacity = bbCardOp;
        bbRecomposeAlpha.value = bbCardOp;
      }
    }

    const showBbBottomKeys = currentChapter === 2 && bbOledOp > 0.012;
    bbBottomKeysGroup.visible = showBbBottomKeys;
    if (showBbBottomKeys) {
      const pressWeight = smoothstep(0.75, 1.0, bbHoverWeight);
      const bbKeyPresses = [
        0,
        0,
        (reducedMotion ? 0 : mechPress(Math.min(1, Math.max(0, (p3Cycle - 7.35) / 1.05)))) * pressWeight,
        (reducedMotion ? 0 : mechPress(Math.min(1, Math.max(0, (p3Cycle - 8.20) / 1.15)))) * pressWeight,
      ];
      for (let i = 0; i < bbBottomKeyUnits.length; i++) {
        const u = bbBottomKeyUnits[i];
        const sp = u.spec;
        const press = bbKeyPresses[i];
        const kx = sp.homeX + (sp.openX - sp.homeX) * bbMoveT;
        const ky = sp.homeY + (sp.openY - sp.homeY) * bbMoveT;
        const kz = 0.032 + (sp.openZ - 0.032) * bbMoveT - press * 0.072;
        u.grp.position.set(kx, ky, kz);
        u.grp.rotation.set(0, 0, 0);
        const startSc = sp.startScale || 0.72;
        u.grp.scale.setScalar(startSc + (1.0 - startSc) * bbMoveT);
        u.mat.opacity = bbOledOp;
        u.capStepMat.opacity = bbOledOp;
        u.labelAlpha.value = bbOledOp;
        u.capStepMat.emissive.setHex(i === 3 ? 0x7c3105 : 0x164a28);
        u.capStepMat.emissiveIntensity = press * 0.78;
      }
    }

    // 8. Act 4 Darkroom Bloom: Starts 100% locked to 02 Kodak Film (idx=1) matching Phone UI; auto-cycle starts ONLY after bloom settles!
    const filmHoverWeight = currentChapter === 3 ? explodeEase : 0;
    const filmMoveT = smoothstep(0.12, 1.0, filmHoverWeight);
    const filmCardOp = smoothstep(0.14, 0.38, filmHoverWeight);
    const filmFaderOp = smoothstep(0.14, 0.38, filmHoverWeight);
    const filmStripOp = smoothstep(0.36, 0.66, filmHoverWeight);
    const isWorkshopExploded = currentChapter === 3 && currentStudioMode === 'workshop' && filmCardOp > 0.012;

    const hasManualFilm = lockedFilmIdx !== null || (manualFilmIdx !== null && (isDraggingFader || now < manualFilmLockUntil));
    // Auto-cycle clock ONLY runs once bloom has completely settled (bloomCurrent >= 0.98) -> ZERO mid-bloom card jumps!
    if (currentChapter === 3 && bloomCurrent >= 0.98 && !reducedMotion && !hasManualFilm && lockedDemoTime === null) {
      filmAutoClock += dt;
    }

    // Unhurried 17.6s cycle starting from index 1 (02 Kodak Film) -> 03 -> 04 -> ... -> 08 -> 01 -> 02 (2.2s/stop!)
    const fCycle = reducedMotion ? 0.0 : (filmAutoClock % 17.6) / 2.2;
    const fSeg = Math.floor(fCycle) % 8;
    const fLocal = fCycle - Math.floor(fCycle);
    const fMove = reducedMotion ? 0 : easeInOutCubic(Math.min(1, Math.max(0, (fLocal - 0.68) / 0.28)));
    const fSeq = [1, 2, 3, 4, 5, 6, 7, 0, 1];
    const autoStopPos = reducedMotion ? 1.0 : fSeq[fSeg] + (fSeq[fSeg + 1] - fSeq[fSeg]) * fMove;

    const targetStopPos = lockedFilmIdx !== null ? lockedFilmIdx : hasManualFilm ? manualFilmIdx : autoStopPos;
    if (hasManualFilm) {
      filmStopSmooth += (targetStopPos - filmStopSmooth) * (1 - Math.exp(-dt * 12.0));
    } else {
      filmStopSmooth = autoStopPos;
    }
    const activeFilmIdx = Math.max(0, Math.min(7, Math.round(filmStopSmooth)));
    currentActiveFilmIdx = activeFilmIdx;

    // 35mm perforated film strip stays tucked cleanly behind the card while phone is visible, then unfurls symmetrically left & right!
    const filmAnimActive = currentChapter === 3 && filmStripOp > 0.012;
    filmAnimGroup.visible = filmAnimActive;
    if (filmAnimActive) {
      const filmAdvanceX = -(filmStopSmooth - 3.5) * 0.042;
      const stripUnfoldX = 0.30 + 0.78 * smoothstep(0.32, 0.96, filmHoverWeight);
      const stripScaleY = 0.85 + 0.23 * filmHoverWeight;
      filmStripMesh.position.set(filmAdvanceX, 0.20, 0.02 + (-0.75 - 0.02) * filmMoveT);
      filmStripMesh.rotation.set(0, 0, 0);
      filmStripMesh.scale.set(stripUnfoldX, stripScaleY, 1.0);
      filmGlowMesh.position.set(filmAdvanceX, 0.20, 0.0 + (-0.77 - 0.0) * filmMoveT);
      filmGlowMesh.rotation.set(0, 0, 0);
      filmGlowMesh.scale.set(stripUnfoldX, stripScaleY, 1.0);
      filmStripMat.opacity = filmStripOp * 0.88;
      filmGlowMat.opacity = filmStripOp * 0.18;
    }

    filmStyleCardGroup.visible = isWorkshopExploded;
    if (isWorkshopExploded) {
      filmStyleCardGroup.position.set(0, 0.004 + 0.216 * filmMoveT, 0.03 + 0.02 * filmMoveT);
      filmStyleCardGroup.rotation.set(0, 0, 0);
      filmStyleCardGroup.scale.setScalar(0.775 + 0.225 * filmMoveT);
      const cardRate = 1 - Math.exp(-dt * 9.5);
      for (let i = 0; i < filmStyleCards.length; i++) {
        const card = filmStyleCards[i];
        const targetW = i === activeFilmIdx ? 1.0 : 0.0;
        card.weight += (targetW - card.weight) * cardRate;
        if ((lockedFilmIdx !== null || bloomCurrent < 0.98) && i === activeFilmIdx) card.weight = 1.0;
        if ((lockedFilmIdx !== null || bloomCurrent < 0.98) && i !== activeFilmIdx) card.weight = 0.0;

        const cw = card.weight * filmCardOp;
        card.grp.visible = cw > 0.015;
        if (!card.grp.visible) continue;

        const slideIn = (1 - card.weight) * 0.10;
        card.grp.position.set(slideIn, 0, (card.weight - 1) * 0.08);
        card.grp.rotation.set(0, 0, 0);
        card.grp.scale.setScalar(0.95 + card.weight * 0.05);
        card.bodyMat.opacity = cw;
        card.alphaUniform.value = cw;
      }
    }

    const showFilmFader = currentChapter === 3 && currentStudioMode === 'workshop' && filmFaderOp > 0.012;
    filmFaderGroup.visible = showFilmFader;
    if (showFilmFader) {
      const fOp = filmFaderOp;
      filmFaderGroup.position.set(0, -0.840 + 0.120 * filmMoveT, 0.035 + 0.815 * filmMoveT);
      filmFaderGroup.rotation.set(0, 0, 0);
      filmFaderGroup.scale.setScalar(0.72 + 0.28 * filmMoveT);
      ffChassisMat.color.copy(themeCurrent > 0.5 ? darkAluColor : lightAluColor);
      ffChassisMat.opacity = fOp;
      ffSlotMat.opacity = fOp;
      ffTickMat.opacity = fOp * 0.92;
      ffOrangeMat.opacity = fOp;
      ffScaleAlpha.value = fOp;
      ffScaleTexUniform.value = ffScaleTexCache[activeFilmIdx] || ffScaleTexCache[1];

      const stopFloor = Math.max(0, Math.min(7, Math.floor(filmStopSmooth)));
      const stopCeil = Math.max(0, Math.min(7, Math.ceil(filmStopSmooth)));
      const stopFrac = filmStopSmooth - stopFloor;
      filmFaderThumb.position.x = ffStopXs[stopFloor] + (ffStopXs[stopCeil] - ffStopXs[stopFloor]) * stopFrac;
    }

    // 9. Act 5 (#1695): Direct Clean 100% Parallel [0,0,0] Real-Face 3D Dual Smartwatches (ZERO phone shell, ZERO bloom, ZERO halos!)
    const watchPartOp = currentChapter === 4 ? 1.0 : 0.0;
    watchStageGroup.visible = currentChapter === 4;
    if (watchStageGroup.visible) {
      watchMixUniform.value = themeCurrent;
      const rateW = 1 - Math.exp(-dt * 6.5);
      const uTarget =
        currentWatchMode === 'ultra'
          ? { x: 0.0, y: 0.02, z: 0.22, s: 1.32, op: 1.0 }
          : currentWatchMode === 'galaxy'
            ? { x: -0.95, y: 0.02, z: -0.45, s: 0.68, op: 0.0 }
            : { x: -0.58, y: 0.02, z: 0.08, s: 1.02, op: 1.0 };

      const gTarget =
        currentWatchMode === 'galaxy'
          ? { x: 0.0, y: 0.02, z: 0.22, s: 1.34, op: 1.0 }
          : currentWatchMode === 'ultra'
            ? { x: 0.95, y: 0.02, z: -0.45, s: 0.68, op: 0.0 }
            : { x: 0.58, y: 0.02, z: 0.08, s: 1.02, op: 1.0 };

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

      const uOp = watchState.ultraOp * watchPartOp;
      const gOp = watchState.galaxyOp * watchPartOp;

      const wCycle = reducedMotion ? 0 : (t % 8.4);
      const ultraActionPress = reducedMotion ? 0 : mechPress(Math.min(1, Math.max(0, (wCycle - 0.8) / 1.85)));
      const galaxyPusherPress = reducedMotion ? 0 : mechPress(Math.min(1, Math.max(0, (wCycle - 4.8) / 1.85)));

      // Update 3D Apple Watch Ultra (strictly rotation 0, 0, 0 — direct clean presentation!)
      ultraWatch3D.group.visible = uOp > 0.015;
      if (ultraWatch3D.group.visible) {
        ultraWatch3D.group.position.set(watchState.ultraX, watchState.ultraY, watchState.ultraZ);
        ultraWatch3D.group.scale.setScalar(watchState.ultraScale);
        ultraWatch3D.group.rotation.set(0, 0, 0);
        ultraWatch3D.faceAlpha.value = uOp;
        ultraWatch3D.tiMat.color.setHex(0xcbc4b8).lerp(new THREE.Color(0x282c34), themeCurrent);
        ultraWatch3D.tiBrightMat.color.setHex(0xddd7cc).lerp(new THREE.Color(0x3a3f4a), themeCurrent);
        for (const entry of ultraWatch3D.allMats) {
          entry.mat.opacity = uOp * entry.baseOpacity;
        }
        ultraWatch3D.actionBtn.position.x = ultraWatch3D.baseActionX + ultraActionPress * 0.022;
        ultraWatch3D.actionOrangeMat.emissiveIntensity = 0.18 + ultraActionPress * 0.85;
        ultraWatch3D.crownGroup.rotation.x = reducedMotion ? 0 : t * 0.22;
      }

      // Update 3D Samsung Galaxy Watch5 Pro (strictly rotation 0, 0, 0 — direct clean presentation!)
      galaxyWatch3D.group.visible = gOp > 0.015;
      if (galaxyWatch3D.group.visible) {
        galaxyWatch3D.group.position.set(watchState.galaxyX, watchState.galaxyY, watchState.galaxyZ);
        galaxyWatch3D.group.scale.setScalar(watchState.galaxyScale);
        galaxyWatch3D.group.rotation.set(0, 0, 0);
        galaxyWatch3D.dialAlpha.value = gOp;
        galaxyWatch3D.darkTiMat.color.setHex(0xc2bcb1).lerp(new THREE.Color(0x2d313a), themeCurrent);
        galaxyWatch3D.darkTiLipMat.color.setHex(0xd8d2c6).lerp(new THREE.Color(0x464c58), themeCurrent);
        for (const entry of galaxyWatch3D.allMats) {
          entry.mat.opacity = gOp * entry.baseOpacity;
        }

        const rNow = galaxyWatch3D.baseR2 - galaxyPusherPress * 0.022;
        galaxyWatch3D.pusher2Group.position.set(
          Math.cos(galaxyWatch3D.ang2) * rNow,
          Math.sin(galaxyWatch3D.ang2) * rNow,
          0.004
        );
        galaxyWatch3D.orangeRingMat.emissiveIntensity = 0.2 + galaxyPusherPress * 0.9;
      }

      // Sync pulse halos permanently hidden on Act 5 for pure clean watch showcase!
      for (const arc of watchSyncArcs) {
        arc.mesh.visible = false;
        arc.mat.opacity = 0;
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
      if (changed) {
        if (clamped === 4) {
          // Act 5 (#1695): immediate clean Dual 3D Watches — ZERO phone shell, ZERO bloom!
          lockedBloom = null;
          bloomClock = 99.0;
          bloomCurrent = 1.0;
          shellAlpha = 0.0;
          const watchCfg = CHAPTER_CONFIG[4];
          camRotY = watchCfg.rotY;
          camRotX = watchCfg.rotX;
          camOffsetY = watchCfg.offsetY;
          camZoom = watchCfg.macroZoom;
        } else {
          if (clamped === 3) {
            resetFilmToKodak();
          }
          if (lockedBloom === null) {
            restartChapterBloom(false);
          }
          // Snap camera cleanly toward assembled phone angle if transitioning from hidden phone shell
          if (shellAlpha < 0.08 && lockedBloom === null) {
            const nextCfg = CHAPTER_CONFIG[clamped] || CHAPTER_CONFIG[0];
            camRotY = nextCfg.assembledRotY;
            camRotX = nextCfg.assembledRotX;
            camOffsetY = nextCfg.assembledOffsetY;
            camZoom = nextCfg.zoom;
          }
        }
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
      const want = Boolean(flag);
      explodeOverride = want ? 1.0 : 0.0;
      if (want) {
        restartChapterBloom(bloomCurrent < 0.25);
      } else {
        lockedBloom = null;
      }
      if (isVisible && !document.hidden) startLoop();
    },
    setConceptMode(flag) {
      const next = Boolean(flag);
      const changed = next !== conceptOverride;
      conceptOverride = next;
      if (conceptOverride) {
        if (changed) restartChapterBloom(bloomCurrent < 0.25);
      } else {
        explodeOverride = 0.0;
        lockedBloom = null;
      }
      syncTextureAndGroups(false);
      if (isVisible && !document.hidden) startLoop();
    },
    setBloom(val) {
      if (val === null || val === undefined) {
        lockedBloom = null;
      } else {
        const clamped = Math.max(0, Math.min(1, Number(val) || 0));
        lockedBloom = clamped;
        bloomCurrent = clamped;
        if (currentChapter === 3 && clamped < 0.98) {
          resetFilmToKodak();
        }
        const c = CHAPTER_CONFIG[currentChapter] || CHAPTER_CONFIG[0];
        camRotY = c.assembledRotY + (c.rotY - c.assembledRotY) * clamped;
        camRotX = c.assembledRotX + (c.rotX - c.assembledRotX) * clamped;
        camOffsetY = c.assembledOffsetY + (c.offsetY - c.assembledOffsetY) * clamped;
        camZoom = c.zoom + (c.macroZoom - c.zoom) * clamped;
        renderFrame(performance.now());
      }
      if (isVisible && !document.hidden) startLoop();
    },
    setDemoTime(sec) {
      lockedDemoTime = sec === null || sec === undefined ? null : Number(sec);
      renderFrame(performance.now());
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
        const clamped = Math.max(0, Math.min(7, Math.round(Number(idx) || 0)));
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
        bloomProgress: Number(bloomCurrent.toFixed(4)),
        shellAlpha: Number(shellAlpha.toFixed(4)),
        phoneShellVisible: Boolean(baseScreenMesh.visible),
        recAnimVisible: Boolean(recAnimGroup.visible),
        bbWorkbenchVisible: Boolean(bbWorkbenchGroup.visible),
        watchSyncVisible: watchSyncArcs.some((a) => a.mesh.visible),
        activeFilmIdx: currentActiveFilmIdx,
        filmCardCount: filmStyleCards.length,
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
        ultraRot: [ultraWatch3D.group.rotation.x, ultraWatch3D.group.rotation.y, ultraWatch3D.group.rotation.z],
        galaxyRot: [galaxyWatch3D.group.rotation.x, galaxyWatch3D.group.rotation.y, galaxyWatch3D.group.rotation.z],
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
