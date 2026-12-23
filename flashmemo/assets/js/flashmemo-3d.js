import * as THREE from '../vendor/three.module.min.js';
import { SCREEN_SPECS } from './screen-specs.js?v=18';
import { paintScreen, ensureScreenFonts, getScreenText, fontFamily } from './screen-painter.js?v=19';

function drawRoundRectPath(ctx, x, y, w, h, r) {
  const cr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + cr, y);
  ctx.lineTo(x + w - cr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + cr);
  ctx.lineTo(x + w, y + h - cr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - cr, y + h);
  ctx.lineTo(x + cr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - cr);
  ctx.lineTo(x, y + cr);
  ctx.quadraticCurveTo(x, y, x + cr, y);
  ctx.closePath();
}

function createRoundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw * 0.95, hh * 0.95);
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  s.lineTo(hw, hh - cr);
  s.quadraticCurveTo(hw, hh, hw - cr, hh);
  s.lineTo(-hw + cr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  s.lineTo(-hw, -hh + cr);
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  return s;
}

function createNormalizedRoundedPlaneGeo(w, h, r, segs = 16) {
  const shape = createRoundedRectShape(w, h, r);
  const geo = new THREE.ShapeGeometry(shape, segs);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uv.setXY(i, (x + w / 2) / w, (y + h / 2) / h);
  }
  uv.needsUpdate = true;
  return geo;
}

function createBottomRoundedPlaneGeo(w, h, r, segs = 14) {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw * 0.95, hh * 0.95);
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  s.lineTo(hw, hh);
  s.lineTo(-hw, hh);
  s.lineTo(-hw, -hh + cr);
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  const geo = new THREE.ShapeGeometry(s, segs);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) + hw) / w, (pos.getY(i) + hh) / h);
  }
  uv.needsUpdate = true;
  return geo;
}

function createStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x16191f);

  const panels = [
    { pos: [0, 6.5, 2.8], rot: [Math.PI / 2.2, 0, 0], size: [9.5, 4.6], color: 0xfffaf2, intensity: 2.9 },
    { pos: [-6.2, 1.8, 3.0], rot: [0, Math.PI / 2.4, 0], size: [4.6, 8.2], color: 0xf4f7ff, intensity: 2.4 },
    { pos: [6.2, 0.8, 2.6], rot: [0, -Math.PI / 2.4, 0], size: [3.8, 7.2], color: 0xffe5cc, intensity: 2.1 },
    { pos: [0, -5.2, 2.6], rot: [-Math.PI / 2.2, 0, 0], size: [8.0, 4.2], color: 0xd9d2c5, intensity: 1.0 },
    { pos: [0, 2.0, -6.4], rot: [0, 0, 0], size: [7.6, 5.4], color: 0xede8df, intensity: 1.6 },
  ];

  for (const p of panels) {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(p.color).multiplyScalar(p.intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(p.size[0], p.size[1]), mat);
    mesh.position.set(...p.pos);
    mesh.rotation.set(...p.rot);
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

// Engraved metallic backplate (512x1024 on mobile, 1024x2048 on desktop, repaintable per language)
function createBackplateTexture(isLight, maxAniso, S, lang, scale = 2) {
  const c = document.createElement('canvas');
  c.width = 512 * scale;
  c.height = 1024 * scale;
  paintBackplate(c, isLight, S, lang, scale);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function paintBackplate(c, isLight, S, lang, scale = 2) {
  const ctx = c.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.scale(scale, scale);

  ctx.fillStyle = isLight ? '#e5e0d6' : '#1b1e23';
  ctx.fillRect(0, 0, 512, 1024);

  ctx.strokeStyle = isLight ? 'rgba(0,0,0,0.03)' : 'rgba(255,255,255,0.025)';
  ctx.lineWidth = 1;
  for (let x = 0; x < 512; x += 3) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 1024);
    ctx.stroke();
  }

  ctx.fillStyle = isLight ? 'rgba(28,30,33,0.22)' : 'rgba(0,0,0,0.58)';
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 14; col++) {
      ctx.beginPath();
      ctx.arc(92 + col * 25, 140 + row * 25, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.fillStyle = '#d83e26';
  ctx.beginPath();
  ctx.arc(256, 480, 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isLight ? '#46433e' : '#a8a296';
  ctx.textAlign = 'center';
  const latinBrand = /^[\x00-\x7f]+$/.test(S.backBrand);
  ctx.font = `600 ${latinBrand ? 30 : 26}px ${fontFamily(lang, false)}`;
  ctx.fillText(S.backBrand, 256, 540);
  ctx.font = '500 16px "IBM Plex Mono", monospace';
  ctx.fillText(latinBrand ? 'LOCAL-FIRST DECK' : 'FLASH MEMO  ·  LOCAL-FIRST DECK', 256, 574);
  ctx.fillStyle = isLight ? '#7a756c' : '#6c6861';
  ctx.font = '400 13px "IBM Plex Mono", monospace';
  ctx.fillText('OFFLINE ACOUSTIC CAPTURE  ·  0 ACCOUNT', 256, 610);
  ctx.fillText('300 DPI CARD WORKSHOP  ·  SENSEVOICE', 256, 634);

  const screws = [[56, 56], [456, 56], [56, 968], [456, 968]];
  for (const [sx, sy] of screws) {
    ctx.fillStyle = isLight ? '#b8b2a6' : '#2d3139';
    ctx.beginPath();
    ctx.arc(sx, sy, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isLight ? '#6e6a62' : '#111317';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx - 6, sy);
    ctx.lineTo(sx + 6, sy);
    ctx.stroke();
  }
}

// Privacy specification sheet texture (1024x820 on mobile, 2048x1640 on desktop)
function createPrivacySpecTexture(paperImg, maxAniso, S, lang, scale = 2) {
  const c = document.createElement('canvas');
  c.width = 1024 * scale;
  c.height = 820 * scale;
  paintPrivacySpec(c, paperImg, S, lang, scale);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function wrapForSheet(ctx, text, maxW, lang) {
  const lines = [];
  const cjk = lang === 'zh-CN' || lang === 'zh-TW' || lang === 'ja';
  const units = cjk ? Array.from(text) : text.split(/(\s+)/);
  let line = '';
  for (const u of units) {
    if (!u) continue;
    const test = line + u;
    if (line && ctx.measureText(test).width > maxW) {
      lines.push(line.trimEnd());
      line = u.trim() ? u : '';
    } else {
      line = test;
    }
  }
  if (line.trim()) lines.push(line.trimEnd());
  return lines;
}

function paintPrivacySpec(c, paperImg, S, lang, scale = 2) {
  const ctx = c.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.scale(scale, scale);
  const sans = fontFamily(lang, false);

  ctx.fillStyle = '#f5f0e4';
  ctx.fillRect(0, 0, 1024, 820);
  if (paperImg && paperImg.complete && paperImg.naturalWidth > 0) {
    const pat = ctx.createPattern(paperImg, 'repeat');
    if (pat) {
      ctx.globalAlpha = 0.42;
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, 1024, 820);
      ctx.globalAlpha = 1;
    }
  }

  ctx.fillStyle = '#1b1d22';
  ctx.fillRect(0, 0, 1024, 96);
  ctx.fillStyle = '#d83e26';
  ctx.beginPath();
  ctx.arc(54, 48, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e5a34e';
  ctx.font = '600 24px "IBM Plex Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('LOCAL-FIRST ARCHIVE  ·  0 ACCOUNT  ·  0 TRACKING', 82, 56);

  const rows = S.privacy;
  rows.forEach((r, idx) => {
    const y = 148 + idx * 212;
    ctx.fillStyle = '#202329';
    drawRoundRectPath(ctx, 48, y, 134, 44, 8);
    ctx.fill();
    ctx.fillStyle = '#f5f0e4';
    ctx.font = '600 22px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(r.tag, 115, y + 30);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#1a1c20';
    let ts = 32;
    ctx.font = `700 ${ts}px ${sans}`;
    while (ctx.measureText(r.title).width > 780 && ts > 20) {
      ts -= 1;
      ctx.font = `700 ${ts}px ${sans}`;
    }
    ctx.fillText(r.title, 206, y + 34);

    ctx.fillStyle = '#4e4b44';
    ctx.font = `400 24px ${sans}`;
    const lines = wrapForSheet(ctx, r.desc, 768, lang).slice(0, 3);
    lines.forEach((ln, li) => ctx.fillText(ln, 206, y + 84 + li * 36));

    if (idx < 2) {
      ctx.strokeStyle = 'rgba(28,30,33,0.14)';
      ctx.setLineDash([8, 8]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(48, y + 178);
      ctx.lineTo(976, y + 178);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  });
}

// Refined low-profile sculpted 3D mechanical keycap geometry
function createSculptedKeycapGeometry(width = 0.44, length = 0.42, height = 0.14, isMobile = false) {
  const geo = new THREE.BufferGeometry();
  const baseHW = width * 0.5;
  const baseHL = length * 0.5;
  const topHW = width * 0.415;
  const topHL = length * 0.405;
  const ringSteps = isMobile ? 6 : 10;
  const radialSegs = isMobile ? 24 : 44;
  const dishRings = isMobile ? 3 : 5;

  function roundedRectPoint(angle, hw, hl, cornerSharpness) {
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    const p = 2 / cornerSharpness;
    return [
      Math.sign(ca) * Math.pow(Math.abs(ca), p) * hw,
      Math.sign(sa) * Math.pow(Math.abs(sa), p) * hl,
    ];
  }

  const positions = [];
  const uvs = [];
  const indices = [];

  const zBottom = -height * 0.44;
  const zTop = height * 0.56;

  for (let r = 0; r <= ringSteps; r++) {
    const t = r / ringSteps;
    const shoulder = t > 0.85 ? Math.sin(((t - 0.85) / 0.15) * (Math.PI / 2)) * 0.028 : 0;
    const taper = Math.pow(t, 0.88);
    const hw = baseHW + (topHW - baseHW) * taper - shoulder * width;
    const hl = baseHL + (topHL - baseHL) * taper - shoulder * length;
    const z = zBottom + (zTop - zBottom) * (t < 0.88 ? t : 0.88 + Math.sin(((t - 0.88) / 0.12) * (Math.PI / 2)) * 0.12);
    const n = 5.8 - 1.2 * t;

    for (let s = 0; s <= radialSegs; s++) {
      const a = (s / radialSegs) * Math.PI * 2;
      const [x, y] = roundedRectPoint(a, hw, hl, n);
      positions.push(x, y, z);
      uvs.push(0.5 + x / (baseHW * 2.1), 0.5 + y / (baseHL * 2.1));
    }
  }

  const stride = radialSegs + 1;
  for (let r = 0; r < ringSteps; r++) {
    for (let s = 0; s < radialSegs; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = (r + 1) * stride + s;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const dishStartIdx = positions.length / 3;
  const dishHW = topHW - 0.028 * width;
  const dishHL = topHL - 0.028 * length;
  const dishDepth = height * 0.17;

  for (let dr = 0; dr <= dishRings; dr++) {
    const u = dr / dishRings;
    const f = 1 - u;
    const hw = dishHW * f;
    const hl = dishHL * f;
    const z = zTop - dishDepth * (1 - f * f);
    for (let s = 0; s <= radialSegs; s++) {
      const a = (s / radialSegs) * Math.PI * 2;
      const [x, y] = roundedRectPoint(a, hw, hl, 4.6);
      positions.push(x, y, z);
      uvs.push(0.5 + x / (dishHW * 2.06), 0.5 + y / (dishHL * 2.06));
    }
  }

  const topSkirtStart = ringSteps * stride;
  for (let s = 0; s < radialSegs; s++) {
    const a = topSkirtStart + s;
    const b = a + 1;
    const c = dishStartIdx + s;
    const d = c + 1;
    indices.push(a, b, d, a, d, c);
  }
  for (let dr = 0; dr < dishRings; dr++) {
    for (let s = 0; s < radialSegs; s++) {
      const a = dishStartIdx + dr * stride + s;
      const b = a + 1;
      const c = dishStartIdx + (dr + 1) * stride + s;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const botCenterIdx = positions.length / 3;
  positions.push(0, 0, zBottom + height * 0.12);
  uvs.push(0.5, 0.5);
  for (let s = 0; s < radialSegs; s++) {
    indices.push(botCenterIdx, s + 1, s);
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return { geo, dishHW, dishHL, zTop, dishDepth };
}

function keycapVisualLen(label) {
  let n = 0;
  for (const ch of Array.from(label)) n += /[\u2e80-\u9fff\uac00-\ud7af\uff00-\uffef]/.test(ch) ? 1 : 0.55;
  return n;
}

function createSculptedKeycapTopTexture(label, isOrange, aspect, maxAniso, lang, isMobile = false) {
  const baseH = isMobile ? 256 : 512;
  const k = baseH / 512;
  const w = Math.round(baseH * aspect);
  const h = baseH;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.scale(k, k);

  const vw = w / k;
  const vh = 512;

  const bg = ctx.createRadialGradient(vw * 0.5, vh * 0.5, 24, vw * 0.5, vh * 0.5, Math.max(vw, vh) * 0.56);
  if (isOrange) {
    bg.addColorStop(0, '#ce441d');
    bg.addColorStop(0.68, '#e35527');
    bg.addColorStop(1, '#f06e3f');
  } else {
    bg.addColorStop(0, '#9ba2ac');
    bg.addColorStop(0.66, '#b2b8c1');
    bg.addColorStop(1, '#c8cdd5');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, vw, vh);

  if (!isOrange) {
    ctx.strokeStyle = 'rgba(255,255,255,0.065)';
    ctx.lineWidth = 1.5;
    for (let y = 0; y < vh; y += 5) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(vw, y);
      ctx.stroke();
    }
  }

  ctx.strokeStyle = isOrange ? 'rgba(255,240,225,0.16)' : 'rgba(28,32,38,0.12)';
  ctx.lineWidth = 3;
  drawRoundRectPath(ctx, 22, 22, vw - 44, vh - 44, 68);
  ctx.stroke();

  if (isOrange) {
    ctx.fillStyle = 'rgba(255, 238, 200, 0.9)';
    ctx.beginPath();
    ctx.arc(vw - 78, 78, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isOrange ? '#fffaf4' : '#1c2026';
  let fs = keycapVisualLen(label) >= 3 ? 98 : 114;
  const fam = fontFamily(lang || 'zh-CN', false);
  ctx.font = `600 ${fs}px ${fam}`;
  while (ctx.measureText(label).width > vw * 0.74 && fs > 30) {
    fs -= 3;
    ctx.font = `600 ${fs}px ${fam}`;
  }
  ctx.fillText(label, vw / 2, vh / 2 + 4);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createContactShadowTex(isMobile = false) {
  const sz = isMobile ? 128 : 256;
  const half = sz / 2;
  const c = document.createElement('canvas');
  c.width = sz;
  c.height = sz;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(half, half, sz * 0.05, half, half, sz * 0.48);
  g.addColorStop(0, 'rgba(10,10,12,0.52)');
  g.addColorStop(0.5, 'rgba(10,10,12,0.20)');
  g.addColorStop(1, 'rgba(10,10,12,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, sz, sz);
  return new THREE.CanvasTexture(c);
}

export function createFlashMemo3D({ canvas, onReady, onDragStateChange, lang: initialLang = 'zh-CN', initialChapter = 1 }) {
  let currentLang = initialLang;
  const isMobile3D = window.innerWidth <= 860 || window.matchMedia('(pointer: coarse)').matches;
  const canvasScale = isMobile3D ? 1 : 2;
  const texScale = isMobile3D ? 0.5 : 1;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: isMobile3D ? 'default' : 'high-performance',
  });
  // Cap mobile DPR to 2x (55% fewer pixels on 3x phones, zero perceptible sharpness loss)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile3D ? 2 : 3));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  const envTex = createStudioEnvironment(renderer);
  scene.environment = envTex;

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 45);
  camera.position.set(0, 0, 9.2);

  // Studio 3-point lighting
  const keyLight = new THREE.DirectionalLight(0xfff7ec, 1.55);
  keyLight.position.set(4.5, 6.2, 7.0);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xdde8ff, 0.85);
  rimLight.position.set(-5.5, 2.0, -4.5);
  scene.add(rimLight);

  const warmBounce = new THREE.DirectionalLight(0xffcb96, 0.65);
  warmBounce.position.set(3.0, -3.8, 3.2);
  scene.add(warmBounce);

  scene.add(new THREE.HemisphereLight(0xf7f4ee, 0x262930, 0.55));

  const loader = new THREE.TextureLoader();
  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), isMobile3D ? 4 : 16);
  const chapterPromises = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 7: [] };

  function loadTex(url, isColor = true, chapterBucket = 1) {
    let resolveFn;
    const prom = new Promise((res) => { resolveFn = res; });
    if (chapterPromises[chapterBucket]) chapterPromises[chapterBucket].push(prom);
    const tex = loader.load(
      url,
      () => resolveFn(),
      undefined,
      () => resolveFn()
    );
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    return tex;
  }

  function resolveUiUrl(url) {
    return isMobile3D ? url.replace('assets/ui-loc/', 'assets/ui-loc-m/') : url;
  }

  // Lazy per-screen CanvasTexture creator: paints immediately as soon as its base image arrives.
  const screens = {};
  function makeScreen(name, chapterBucket) {
    if (screens[name]) return screens[name].tex;
    const spec = SCREEN_SPECS[name];
    const cv = document.createElement('canvas');
    cv.width = Math.round(spec.w * texScale);
    cv.height = Math.round(spec.h * texScale);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAniso;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true;
    const entry = { name, cv, tex: t, img: new Image(), loaded: false };
    const prom = new Promise((res) => {
      entry.img.onload = () => {
        entry.loaded = true;
        paintScreen(entry.cv, entry.name, entry.img, currentLang, texScale);
        entry.tex.needsUpdate = true;
        res();
      };
      entry.img.onerror = () => res();
    });
    if (chapterPromises[chapterBucket]) chapterPromises[chapterBucket].push(prom);
    entry.img.decoding = 'async';
    entry.img.src = resolveUiUrl(spec.img);
    screens[name] = entry;
    return t;
  }

  function repaintScreens() {
    for (const e of Object.values(screens)) {
      if (!e.loaded) continue;
      paintScreen(e.cv, e.name, e.img, currentLang, texScale);
      e.tex.needsUpdate = true;
    }
  }

  // Core shared textures loaded immediately (ONLY ~35 KB total on mobile!)
  const S0 = getScreenText(currentLang);
  const tex = {
    heroLight: makeScreen('heroLight', 1),
    aluBump: loadTex('assets/skeuo/texture_00_aluminium_seamless.webp', false, 1),
    backLight: createBackplateTexture(true, maxAniso, S0, currentLang, canvasScale),
    shadow: createContactShadowTex(isMobile3D),
  };

  tex.aluBump.wrapS = tex.aluBump.wrapT = THREE.RepeatWrapping;
  tex.aluBump.repeat.set(3, 6);

  function ensureBackDark() {
    if (!tex.backDark) {
      tex.backDark = createBackplateTexture(false, maxAniso, getScreenText(currentLang), currentLang, canvasScale);
    }
    return tex.backDark;
  }

  function ensureHeroDark(chapterBucket = 7) {
    if (!tex.heroDark) {
      tex.heroDark = makeScreen('heroDark', chapterBucket);
    }
    return tex.heroDark;
  }

  const matLightMetal = new THREE.MeshStandardMaterial({
    color: 0xe7e2d9,
    metalness: 0.42,
    roughness: 0.34,
    bumpMap: tex.aluBump,
    bumpScale: 0.008,
    envMapIntensity: 1.15,
  });

  const matDarkMetal = new THREE.MeshStandardMaterial({
    color: 0x262930,
    metalness: 0.62,
    roughness: 0.32,
    bumpMap: tex.aluBump,
    bumpScale: 0.008,
    envMapIntensity: 1.25,
  });

  const matSilverMetal = new THREE.MeshStandardMaterial({
    color: 0xd5d2cb,
    metalness: 0.82,
    roughness: 0.24,
    envMapIntensity: 1.35,
  });

  const matKnurlDark = new THREE.MeshStandardMaterial({
    color: 0x393d46,
    metalness: 0.72,
    roughness: 0.38,
  });

  const matVermilion = new THREE.MeshStandardMaterial({
    color: 0xd83e26,
    metalness: 0.12,
    roughness: 0.35,
  });

  function buildDeviceSlab(screenTex, isLight, opts = {}) {
    const W = opts.width || 2.02;
    const H = opts.height || 4.02;
    const D = opts.depth || 0.22;
    const R = opts.radius || 0.22;
    const group = new THREE.Group();

    const bodyShape = createRoundedRectShape(W, H, R);
    const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
      depth: D,
      bevelEnabled: true,
      bevelThickness: 0.036,
      bevelSize: 0.032,
      bevelSegments: isMobile3D ? 3 : 4,
      curveSegments: isMobile3D ? 12 : 18,
    });
    bodyGeo.translate(0, 0, -D / 2);

    const chassis = new THREE.Mesh(bodyGeo, isLight ? matLightMetal : matDarkMetal);
    group.add(chassis);

    const sw = W - 0.14;
    const sh = H - 0.14;
    const screenGeo = createNormalizedRoundedPlaneGeo(sw, sh, R * 0.76, isMobile3D ? 10 : 16);
    const screenMat = new THREE.MeshBasicMaterial({
      map: screenTex,
      toneMapped: false,
    });
    const screenMesh = new THREE.Mesh(screenGeo, screenMat);
    screenMesh.position.z = D / 2 + 0.038;
    group.add(screenMesh);

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.055,
      roughness: 0.08,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      depthWrite: false,
    });
    const glassMesh = new THREE.Mesh(screenGeo, glassMat);
    glassMesh.position.z = D / 2 + 0.041;
    group.add(glassMesh);

    const backGeo = createNormalizedRoundedPlaneGeo(W - 0.1, H - 0.1, R * 0.8, isMobile3D ? 10 : 16);
    const backMat = new THREE.MeshStandardMaterial({
      map: isLight ? tex.backLight : ensureBackDark(),
      metalness: isLight ? 0.25 : 0.45,
      roughness: 0.42,
    });
    const backMesh = new THREE.Mesh(backGeo, backMat);
    backMesh.rotation.y = Math.PI;
    backMesh.position.z = -(D / 2 + 0.038);
    group.add(backMesh);

    const wheelH = H * 0.24;
    const wheelMat = isLight ? matSilverMetal : matKnurlDark;
    const wheelGeo = new THREE.BoxGeometry(0.055, wheelH, 0.095);
    [-1, 1].forEach((side) => {
      const wheel = new THREE.Mesh(wheelGeo, wheelMat);
      wheel.position.set(side * (W / 2 + 0.036), -H * 0.04, 0);
      group.add(wheel);
      const ridgeGeo = new THREE.BoxGeometry(0.064, 0.018, 0.102);
      for (let k = -4; k <= 4; k++) {
        const ridge = new THREE.Mesh(ridgeGeo, side === 1 && k === 0 ? matVermilion : wheelMat);
        ridge.position.set(side * (W / 2 + 0.036), -H * 0.04 + k * (wheelH / 9.5), 0);
        group.add(ridge);
      }
    });

    group.userData = { chassis, screenMesh, screenMat, backMesh, backMat };
    return group;
  }

  function buildPulseRing(colorHex, innerR = 0.22, outerR = 0.27) {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    return new THREE.Mesh(new THREE.RingGeometry(innerR, outerR, isMobile3D ? 32 : 48), mat);
  }

  const stageRoot = new THREE.Group();
  scene.add(stageRoot);

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(5.0, 2.3),
    new THREE.MeshBasicMaterial({ map: tex.shadow, transparent: true, opacity: 0.5, depthWrite: false })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(0, -2.32, 0);
  stageRoot.add(shadowPlane);

  const chapterGroups = {};
  const chapterBuilt = {};
  for (let i = 1; i <= 7; i++) {
    const g = new THREE.Group();
    g.visible = i === initialChapter;
    stageRoot.add(g);
    chapterGroups[i] = g;
    chapterBuilt[i] = false;
  }

  // --- CHAPTER 1 (Always built immediately) ---
  const ch1Device = buildDeviceSlab(tex.heroLight, true);
  chapterGroups[1].add(ch1Device);
  const ch1Pulse = buildPulseRing(0xd83e26, 0.22, 0.28);
  ch1Pulse.position.set(-0.62, -1.66, 0.18);
  chapterGroups[1].add(ch1Pulse);
  chapterBuilt[1] = true;

  // Lazy chapter references
  let ch2PaperSheet = null;
  let ch2Knob = null;
  let ch2Pulse = null;

  const BLAST_CENTER = [0.0, 0.42, 0.16];
  let ch3Device = null;
  let ch3BlastRing = null;
  let ch3HaloRing = null;
  let ch3LockRing = null;
  let ch3Parts = null;

  let ch4Workshop = null;
  let ch4Collection = null;

  let ch5Round = null;
  let ch5Sq = null;
  let ch5Flywheel = null;
  let ch5RecPulse = null;
  let ch5SyncPulse = null;

  let privacyTex = null;
  let paperImg = null;
  let barMesh = null;

  let ch7Dark = null;
  let ch7Light = null;

  const CH3_WORDS = [
    { slot: ['o', 0], orange: true,  size: 0.43, angle: 0.24,  rad: 1.56, zOut: 1.15, spin: [0.38, -0.42, -0.22], ambient: [1.24, -0.92, 0.42] },
    { slot: ['o', 3], orange: true,  size: 0.42, angle: 0.88,  rad: 1.50, zOut: 1.02, spin: [-0.34, 0.40, 0.26],  ambient: [1.44, -0.20, 0.28] },
    { slot: ['t'],    orange: true,  size: 0.41, angle: 1.62,  rad: 1.44, zOut: 1.24, spin: [0.40, 0.36, -0.24],  ambient: [-1.22, 0.90, 0.36] },
    { slot: ['s', 0], orange: false, size: 0.40, angle: 2.32,  rad: 1.60, zOut: 0.98, spin: [-0.36, -0.40, 0.22], ambient: null },
    { slot: ['s', 1], orange: false, size: 0.39, angle: 2.95,  rad: 1.52, zOut: 1.12, spin: [0.40, -0.34, 0.24],  ambient: null },
    { slot: ['s', 2], orange: false, size: 0.40, angle: 3.55,  rad: 1.58, zOut: 1.06, spin: [-0.38, 0.42, -0.20], ambient: null },
    { slot: ['o', 1], orange: true,  size: 0.42, angle: 4.18,  rad: 1.48, zOut: 1.28, spin: [0.34, 0.38, 0.26],   ambient: null },
    { slot: ['o', 2], orange: true,  size: 0.41, angle: 4.82,  rad: 1.52, zOut: 1.12, spin: [-0.40, -0.32, 0.24], ambient: null },
    { slot: ['s', 3], orange: false, size: 0.39, angle: 5.42,  rad: 1.62, zOut: 1.02, spin: [0.32, -0.40, -0.26], ambient: null },
    { slot: ['s', 4], orange: false, size: 0.38, angle: 5.98,  rad: 1.44, zOut: 1.20, spin: [-0.36, 0.36, 0.28],  ambient: null },
    { slot: ['o', 4], orange: true,  size: 0.40, angle: 1.26,  rad: 1.20, zOut: 1.44, spin: [0.34, -0.32, 0.20],  ambient: null },
    { slot: ['s', 5], orange: false, size: 0.39, angle: 4.48,  rad: 1.24, zOut: 1.38, spin: [-0.32, 0.36, -0.22], ambient: null },
  ];

  function keycapLabel(cfg, S) {
    const kc = S.keycaps;
    if (cfg.slot[0] === 't') return kc.tag;
    return (cfg.slot[0] === 'o' ? kc.orange : kc.silver)[cfg.slot[1]];
  }

  function buildWordKeycap(label, isOrange, size) {
    const kg = new THREE.Group();
    const vl = keycapVisualLen(label);
    const aspect = vl <= 2.2 ? 1.04 : Math.min(1.82, 1.04 + (vl - 2) * 0.2);
    const keyW = size * aspect;
    const keyL = size;
    const keyHeight = size * 0.30;
    const { geo, dishHW, dishHL, zTop, dishDepth } = createSculptedKeycapGeometry(keyW, keyL, keyHeight, isMobile3D);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: isOrange ? 0xe05224 : 0xadb3bc,
      metalness: isOrange ? 0.14 : 0.44,
      roughness: isOrange ? 0.32 : 0.28,
      bumpMap: tex.aluBump,
      bumpScale: 0.003,
      envMapIntensity: isOrange ? 1.0 : 1.25,
    });
    kg.add(new THREE.Mesh(geo, bodyMat));

    const dishShapeGeo = createNormalizedRoundedPlaneGeo(dishHW * 1.92, dishHL * 1.92, Math.min(dishHW, dishHL) * 0.34, isMobile3D ? 8 : 14);
    const sPos = dishShapeGeo.attributes.position;
    for (let i = 0; i < sPos.count; i++) {
      const vx = sPos.getX(i);
      const vy = sPos.getY(i);
      const rNorm = Math.min(1, Math.hypot(vx / dishHW, vy / dishHL));
      sPos.setZ(i, zTop - dishDepth * (1 - rNorm * rNorm) + 0.004);
    }
    dishShapeGeo.computeVertexNormals();

    const legendMat = new THREE.MeshBasicMaterial({
      map: createSculptedKeycapTopTexture(label, isOrange, aspect, maxAniso, currentLang, isMobile3D),
      transparent: true,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    kg.add(new THREE.Mesh(dishShapeGeo, legendMat));

    const stemMat = new THREE.MeshStandardMaterial({ color: 0x242830, roughness: 0.55, metalness: 0.3 });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(size * 0.12, size * 0.12, keyHeight * 0.38, isMobile3D ? 10 : 16), stemMat);
    stem.rotation.x = Math.PI / 2;
    stem.position.z = -keyHeight * 0.44;
    kg.add(stem);

    kg.userData = { label, isOrange };
    return kg;
  }

  function disposeKeycap(kg) {
    kg.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        if (o.material.map && o.material.map.isCanvasTexture) o.material.map.dispose();
        o.material.dispose();
      }
    });
  }

  function rebuildKeycaps() {
    if (!ch3Parts) return;
    const S = getScreenText(currentLang);
    ch3Parts.forEach((p) => {
      const old = p.mesh;
      const fresh = buildWordKeycap(keycapLabel(p, S), p.orange, p.size);
      fresh.position.copy(old.position);
      fresh.rotation.copy(old.rotation);
      fresh.scale.copy(old.scale);
      fresh.visible = old.visible;
      chapterGroups[3].add(fresh);
      chapterGroups[3].remove(old);
      disposeKeycap(old);
      p.mesh = fresh;
    });
  }

  function repaintPrivacy() {
    if (!privacyTex) return;
    paintPrivacySpec(privacyTex.image, paperImg, getScreenText(currentLang), currentLang, canvasScale);
    privacyTex.needsUpdate = true;
  }

  function ensureChapter(n) {
    if (n < 1 || n > 7 || chapterBuilt[n]) return;
    chapterBuilt[n] = true;

    if (n === 2) {
      tex.recordingBase = loadTex(resolveUiUrl('assets/ui-loc/recording-base.webp?v=18'), true, 2);
      tex.recordingPaper = makeScreen('recSheet', 2);
      tex.recordingSlotMask = makeScreen('recMask', 2);
      tex.knob = loadTex('assets/skeuo/rotor_tone_dial_knob_v2_opt.webp', true, 2);

      const ch2Device = buildDeviceSlab(tex.recordingBase, false);
      chapterGroups[2].add(ch2Device);

      const ch2PaperW = 1.88;
      const ch2PaperH = (762 / 2939) * 3.88;
      ch2PaperSheet = new THREE.Mesh(
        new THREE.PlaneGeometry(ch2PaperW, ch2PaperH),
        new THREE.MeshBasicMaterial({
          map: tex.recordingPaper,
          transparent: true,
          toneMapped: false,
          depthWrite: false,
        })
      );
      ch2PaperSheet.position.set(0, -0.535, 0.156);
      ch2PaperSheet.renderOrder = 2;
      ch2Device.add(ch2PaperSheet);

      const ch2MaskH = (883 / 2939) * 3.88;
      const ch2MaskY = 1.94 - (2056 / 2939) * 3.88 - ch2MaskH / 2;
      const ch2SlotMask = new THREE.Mesh(
        createBottomRoundedPlaneGeo(1.88, ch2MaskH, 0.22 * 0.76, isMobile3D ? 10 : 14),
        new THREE.MeshBasicMaterial({
          map: tex.recordingSlotMask,
          transparent: true,
          toneMapped: false,
        })
      );
      ch2SlotMask.position.set(0, ch2MaskY, 0.162);
      ch2SlotMask.renderOrder = 3;
      ch2Device.add(ch2SlotMask);

      ch2Knob = new THREE.Group();
      const knobCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.56, 0.15, isMobile3D ? 32 : 48), matSilverMetal);
      knobCyl.rotation.x = Math.PI / 2;
      ch2Knob.add(knobCyl);
      const knobFace = new THREE.Mesh(
        new THREE.CircleGeometry(0.52, isMobile3D ? 32 : 48),
        new THREE.MeshBasicMaterial({ map: tex.knob, transparent: true, toneMapped: false })
      );
      knobFace.position.z = 0.078;
      ch2Knob.add(knobFace);
      ch2Knob.position.set(1.26, -1.22, 0.48);
      chapterGroups[2].add(ch2Knob);

      ch2Pulse = buildPulseRing(0xd83e26, 0.26, 0.32);
      ch2Pulse.position.set(0.45, -1.58, 0.19);
      chapterGroups[2].add(ch2Pulse);
      return;
    }

    if (n === 3) {
      tex.bigbang = makeScreen('bigbang', 3);
      ch3Device = buildDeviceSlab(tex.bigbang, false);
      chapterGroups[3].add(ch3Device);

      ch3BlastRing = buildPulseRing(0xd83e26, 0.22, 0.255);
      ch3BlastRing.position.set(BLAST_CENTER[0], BLAST_CENTER[1], BLAST_CENTER[2] + 0.06);
      chapterGroups[3].add(ch3BlastRing);

      ch3HaloRing = buildPulseRing(0xf0a84b, 0.27, 0.295);
      ch3HaloRing.position.set(BLAST_CENTER[0], BLAST_CENTER[1], BLAST_CENTER[2] + 0.04);
      chapterGroups[3].add(ch3HaloRing);

      ch3LockRing = buildPulseRing(0x43c97d, 0.22, 0.27);
      ch3LockRing.position.set(BLAST_CENTER[0], BLAST_CENTER[1], BLAST_CENTER[2] + 0.05);
      chapterGroups[3].add(ch3LockRing);

      const S = getScreenText(currentLang);
      ch3Parts = CH3_WORDS.map((cfg) => {
        const mesh = buildWordKeycap(keycapLabel(cfg, S), cfg.orange, cfg.size);
        if (cfg.ambient) {
          mesh.position.set(...cfg.ambient);
          mesh.visible = true;
        } else {
          mesh.position.set(...BLAST_CENTER);
          mesh.scale.setScalar(0.01);
          mesh.visible = false;
        }
        chapterGroups[3].add(mesh);
        return { ...cfg, mesh };
      });
      return;
    }

    if (n === 4) {
      tex.workshop = makeScreen('workshop', 4);
      tex.collection = makeScreen('collection', 4);
      ch4Workshop = buildDeviceSlab(tex.workshop, false, { width: 1.94, height: 3.88 });
      ch4Collection = buildDeviceSlab(tex.collection, false, { width: 1.94, height: 3.88 });
      ch4Workshop.position.set(-1.08, 0.04, 0.16);
      ch4Workshop.rotation.y = 0.14;
      ch4Collection.position.set(1.08, -0.04, -0.08);
      ch4Collection.rotation.y = -0.14;
      chapterGroups[4].add(ch4Workshop);
      chapterGroups[4].add(ch4Collection);
      return;
    }

    if (n === 5) {
      tex.dialRound = makeScreen('dialRound', 5);
      tex.dialSquare = makeScreen('dialSquare', 5);
      tex.flywheel = loadTex('assets/skeuo/rotor_flywheel_disc_v2_opt.webp', true, 5);

      const seg = isMobile3D ? 40 : 64;
      ch5Round = new THREE.Group();
      const roundRim = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 0.22, seg), matLightMetal);
      roundRim.rotation.x = Math.PI / 2;
      ch5Round.add(roundRim);
      const roundBevel = new THREE.Mesh(new THREE.TorusGeometry(0.99, 0.04, 14, seg), matSilverMetal);
      roundBevel.position.z = 0.105;
      ch5Round.add(roundBevel);
      const roundFace = new THREE.Mesh(
        new THREE.CircleGeometry(0.95, seg),
        new THREE.MeshBasicMaterial({ map: tex.dialRound, transparent: true, toneMapped: false })
      );
      roundFace.position.z = 0.115;
      ch5Round.add(roundFace);
      const roundBack = new THREE.Mesh(new THREE.CircleGeometry(0.96, seg), matSilverMetal);
      roundBack.rotation.y = Math.PI;
      roundBack.position.z = -0.114;
      ch5Round.add(roundBack);
      ch5RecPulse = buildPulseRing(0xd83e26, 0.22, 0.29);
      ch5RecPulse.position.set(0.50, -0.02, 0.14);
      ch5Round.add(ch5RecPulse);
      ch5Round.position.set(-1.14, 0.12, 0.16);
      ch5Round.rotation.y = 0.14;
      chapterGroups[5].add(ch5Round);

      ch5Sq = new THREE.Group();
      const sqW = 1.94;
      const sqH = 2.24;
      const sqD = 0.22;
      const sqGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(sqW, sqH, 0.42), {
        depth: sqD,
        bevelEnabled: true,
        bevelThickness: 0.036,
        bevelSize: 0.034,
        bevelSegments: isMobile3D ? 3 : 4,
        curveSegments: isMobile3D ? 12 : 20,
      });
      sqGeo.translate(0, 0, -sqD / 2);
      ch5Sq.add(new THREE.Mesh(sqGeo, matDarkMetal));
      const sqFaceGeo = createNormalizedRoundedPlaneGeo(sqW - 0.14, sqH - 0.14, 0.34, isMobile3D ? 10 : 16);
      const sqFace = new THREE.Mesh(sqFaceGeo, new THREE.MeshBasicMaterial({ map: tex.dialSquare, transparent: true, toneMapped: false }));
      sqFace.position.z = sqD / 2 + 0.039;
      ch5Sq.add(sqFace);
      const sqBack = new THREE.Mesh(sqFaceGeo, matDarkMetal);
      sqBack.rotation.y = Math.PI;
      sqBack.position.z = -(sqD / 2 + 0.039);
      ch5Sq.add(sqBack);
      ch5SyncPulse = buildPulseRing(0x38c976, 0.32, 0.38);
      ch5SyncPulse.position.set(0, -0.58, sqD / 2 + 0.07);
      ch5Sq.add(ch5SyncPulse);
      ch5Sq.position.set(1.12, 0.06, -0.02);
      ch5Sq.rotation.y = -0.14;
      chapterGroups[5].add(ch5Sq);

      ch5Flywheel = new THREE.Group();
      const fwCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.12, isMobile3D ? 32 : 48), matDarkMetal);
      fwCyl.rotation.x = Math.PI / 2;
      ch5Flywheel.add(fwCyl);
      const fwFace = new THREE.Mesh(
        new THREE.CircleGeometry(0.53, isMobile3D ? 32 : 48),
        new THREE.MeshBasicMaterial({ map: tex.flywheel, transparent: true, toneMapped: false })
      );
      fwFace.position.z = 0.064;
      ch5Flywheel.add(fwFace);
      ch5Flywheel.position.set(0.0, -1.48, 0.42);
      chapterGroups[5].add(ch5Flywheel);
      return;
    }

    if (n === 6) {
      tex.orangeBar = loadTex('assets/skeuo/return_bar_orange.webp', true, 6);
      const ch6Vault = new THREE.Group();
      const vW = 3.24;
      const vH = 2.78;
      const vD = 0.26;
      const vGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(vW, vH, 0.22), {
        depth: vD,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.035,
        bevelSegments: isMobile3D ? 3 : 4,
        curveSegments: isMobile3D ? 12 : 16,
      });
      vGeo.translate(0, 0, -vD / 2);
      ch6Vault.add(new THREE.Mesh(vGeo, matDarkMetal));

      paperImg = new Image();
      paperImg.decoding = 'async';
      const paperProm = new Promise((res) => {
        paperImg.onload = () => { repaintPrivacy(); res(); };
        paperImg.onerror = () => res();
      });
      chapterPromises[6].push(paperProm);
      paperImg.src = 'assets/skeuo/paper_fiber.webp';

      const vaultFaceGeo = createNormalizedRoundedPlaneGeo(vW - 0.26, vH - 0.64, 0.12, isMobile3D ? 10 : 16);
      privacyTex = createPrivacySpecTexture(null, maxAniso, getScreenText(currentLang), currentLang, canvasScale);
      const vaultFace = new THREE.Mesh(vaultFaceGeo, new THREE.MeshBasicMaterial({ map: privacyTex, toneMapped: false }));
      vaultFace.position.set(0, 0.16, vD / 2 + 0.043);
      ch6Vault.add(vaultFace);

      const trackMesh = new THREE.Mesh(
        new THREE.BoxGeometry(vW - 0.34, 0.34, 0.06),
        new THREE.MeshStandardMaterial({ color: 0x0f1115, roughness: 0.7, metalness: 0.3 })
      );
      trackMesh.position.set(0, -1.07, vD / 2 + 0.028);
      ch6Vault.add(trackMesh);

      barMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.98, 0.28),
        new THREE.MeshBasicMaterial({ map: tex.orangeBar, transparent: true, toneMapped: false })
      );
      barMesh.position.set(-0.92, -1.07, vD / 2 + 0.068);
      ch6Vault.add(barMesh);

      const vaultBack = new THREE.Mesh(
        createNormalizedRoundedPlaneGeo(vW - 0.14, vH - 0.14, 0.16, isMobile3D ? 10 : 16),
        new THREE.MeshStandardMaterial({ map: ensureBackDark(), metalness: 0.5, roughness: 0.38 })
      );
      vaultBack.rotation.y = Math.PI;
      vaultBack.position.z = -(vD / 2 + 0.043);
      ch6Vault.add(vaultBack);
      chapterGroups[6].add(ch6Vault);
      return;
    }

    if (n === 7) {
      ch7Dark = buildDeviceSlab(ensureHeroDark(7), false, { width: 1.94, height: 3.88 });
      ch7Light = buildDeviceSlab(tex.heroLight, true, { width: 1.94, height: 3.88 });
      ch7Dark.position.set(-1.16, 0.04, 0.14);
      ch7Dark.rotation.y = 0.14;
      ch7Light.position.set(1.16, -0.02, 0.02);
      ch7Light.rotation.y = -0.14;
      chapterGroups[7].add(ch7Dark);
      chapterGroups[7].add(ch7Light);
    }
  }

  if (initialChapter > 1) ensureChapter(initialChapter);

  let ch3TapCycleTime = -1;
  let smoothCh3U = 0;
  let lastNotifiedDragged = false;

  function notifyDragged(isOffset) {
    if (isOffset === lastNotifiedDragged) return;
    lastNotifiedDragged = isOffset;
    if (typeof onDragStateChange === 'function') onDragStateChange(isOffset);
  }

  // --- 360° Interactive Drag + Tap-to-Interact ---
  let dragYaw = 0;
  let dragPitch = 0;
  let targetYaw = 0;
  let targetPitch = 0;
  let isDragging = false;
  let activePointerId = null;
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastY = 0;
  let totalMovePx = 0;
  let dragLockedHorizontal = false;
  let coverDarkMode = false;
  let currentChapter = initialChapter;
  let currentOpacity = 1;
  let currentIsPortrait = false;
  let currentVpH = window.innerHeight;
  let timeSec = 0;
  let lastDt = 0.016;

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    activePointerId = e.pointerId;
    startX = lastX = e.clientX;
    startY = lastY = e.clientY;
    totalMovePx = 0;
    isDragging = true;
    dragLockedHorizontal = e.pointerType === 'mouse';
    if (dragLockedHorizontal) {
      canvas.setPointerCapture(e.pointerId);
      canvas.classList.add('is-dragging');
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!isDragging || e.pointerId !== activePointerId) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    totalMovePx += Math.hypot(dx, dy);
    if (!dragLockedHorizontal) {
      const adx = Math.abs(e.clientX - startX);
      const ady = Math.abs(e.clientY - startY);
      if (adx > 8 && adx > ady * 1.1) {
        dragLockedHorizontal = true;
        try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
        canvas.classList.add('is-dragging');
      } else if (ady > 10 && ady > adx) {
        isDragging = false;
        activePointerId = null;
        return;
      } else {
        return;
      }
    }
    lastX = e.clientX;
    lastY = e.clientY;
    targetYaw += dx * 0.011;
    targetPitch = Math.max(-0.55, Math.min(0.55, targetPitch + dy * 0.008));
    notifyDragged(Math.abs(targetYaw) > 0.08 || Math.abs(targetPitch) > 0.06);
  });

  function endDrag(e) {
    if (e.pointerId !== activePointerId) return;
    const wasQuickTap = totalMovePx < 6;
    isDragging = false;
    activePointerId = null;
    dragLockedHorizontal = false;
    canvas.classList.remove('is-dragging');
    if (wasQuickTap && currentChapter === 3 && currentOpacity > 0.5) {
      ch3TapCycleTime = 0.0;
    }
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  function setCoverTheme(isDark) {
    coverDarkMode = Boolean(isDark);
    const u = ch1Device.userData;
    u.chassis.material = coverDarkMode ? matDarkMetal : matLightMetal;
    u.screenMat.map = coverDarkMode ? ensureHeroDark(1) : tex.heroLight;
    u.screenMat.needsUpdate = true;
    u.backMat.map = coverDarkMode ? ensureBackDark() : tex.backLight;
    u.backMat.needsUpdate = true;
    targetYaw += Math.PI * 2;
  }

  function resetRotation() {
    targetYaw = 0;
    targetPitch = 0;
    notifyDragged(false);
  }

  function resize(w, h) {
    const width = Math.max(1, w);
    const height = Math.max(1, h);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    currentVpH = height;
    currentIsPortrait = height > width * 1.05 || width <= 860;
    camera.fov = currentIsPortrait ? 38 : 32;
    camera.position.z = currentIsPortrait ? 9.8 : 8.7;
    camera.updateProjectionMatrix();
  }

  function lerpV(a, b, t) { return a + (b - a) * t; }
  function clamp01(v) { return Math.max(0, Math.min(1, v)); }
  function smoothstep(a, b, v) {
    const t = clamp01((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  }

  function setChapterState(chapter, localK, opacity, pointerX = 0, pointerY = 0, isReduced = false) {
    ensureChapter(chapter);
    if (chapter !== currentChapter) {
      currentChapter = chapter;
      targetYaw = 0;
      targetPitch = 0;
      ch3TapCycleTime = -1;
      smoothCh3U = clamp01(localK);
      notifyDragged(false);
    }
    currentOpacity = opacity;

    for (let i = 1; i <= 7; i++) {
      chapterGroups[i].visible = i === chapter && opacity > 0.01;
    }

    canvas.style.opacity = opacity.toFixed(3);
    canvas.style.pointerEvents = opacity > 0.15 ? 'auto' : 'none';

    if (currentIsPortrait) {
      if (chapter === 1) {
        const isShortMobile = currentVpH <= 740;
        stageRoot.position.set(0, isShortMobile ? -1.16 : -1.12, 0);
        stageRoot.scale.setScalar(isShortMobile ? 0.74 : 0.78);
      } else if (chapter === 4) {
        stageRoot.position.set(0, 0.80, 0);
        stageRoot.scale.setScalar(0.68);
      } else if (chapter === 5) {
        stageRoot.position.set(0, 0.78, 0);
        stageRoot.scale.setScalar(0.64);
      } else if (chapter === 6) {
        stageRoot.position.set(0, 0.80, 0);
        stageRoot.scale.setScalar(0.82);
      } else if (chapter === 7) {
        stageRoot.position.set(0, 0.98, 0);
        stageRoot.scale.setScalar(0.62);
      } else {
        stageRoot.position.set(0, 0.76, 0);
        stageRoot.scale.setScalar(0.86);
      }
    } else {
      if (chapter === 1) {
        stageRoot.position.set(0, -0.88, 0);
        stageRoot.scale.setScalar(0.75);
      } else if (chapter === 4 || chapter === 7) {
        stageRoot.position.set(1.48, -0.02, 0);
        stageRoot.scale.setScalar(0.86);
      } else if (chapter === 5) {
        stageRoot.position.set(1.50, -0.02, 0);
        stageRoot.scale.setScalar(0.95);
      } else if (chapter === 6) {
        stageRoot.position.set(1.52, -0.02, 0);
        stageRoot.scale.setScalar(1.04);
      } else {
        stageRoot.position.set(1.58, -0.02, 0);
        stageRoot.scale.setScalar(1.02);
      }
    }

    const dAlpha = 1 - Math.exp(-6.0 * lastDt);
    dragYaw += (targetYaw - dragYaw) * dAlpha;
    dragPitch += (targetPitch - dragPitch) * dAlpha;

    const baseScrollYaw = isReduced ? 0 : (localK - 0.5) * 0.20;
    const idleFloatY = isReduced ? 0 : Math.sin(timeSec * 0.42) * 0.024;
    const hoverYaw = isReduced || currentIsPortrait ? 0 : pointerX * 0.07;
    const hoverPitch = isReduced || currentIsPortrait ? 0 : pointerY * 0.04;

    const defaultAngleY = chapter === 1 ? -0.10 : (chapter === 4 || chapter === 7 ? -0.08 : -0.18);
    const defaultAngleX = chapter === 1 ? 0.04 : 0.035;

    stageRoot.rotation.y = defaultAngleY + baseScrollYaw + dragYaw + hoverYaw;
    stageRoot.rotation.x = defaultAngleX + dragPitch + hoverPitch;
    stageRoot.position.y += idleFloatY;

    // Chapter 1
    if (chapter === 1 && !isReduced) {
      const wave = (timeSec * 0.14 + localK * 0.35) % 1;
      ch1Pulse.scale.setScalar(0.9 + wave * 1.7);
      ch1Pulse.material.opacity = (1 - wave) * 0.42;
    } else {
      ch1Pulse.material.opacity = 0;
    }

    // Chapter 2
    if (chapter === 2 && ch2PaperSheet) {
      const feedProgress = isReduced ? 0.62 : smoothstep(0.06, 0.88, localK);
      ch2PaperSheet.position.y = lerpV(-0.98, -0.28, feedProgress);
      ch2PaperSheet.position.z = 0.155 + feedProgress * 0.004;
      ch2Knob.rotation.z = -localK * Math.PI * 0.55 - dragYaw * 0.9;
      if (!isReduced) {
        const wave = (timeSec * 0.18) % 1;
        ch2Pulse.scale.setScalar(0.9 + wave * 1.45);
        ch2Pulse.material.opacity = (1 - wave) * 0.48 * Math.min(1, 0.25 + feedProgress);
      } else {
        ch2Pulse.material.opacity = 0;
      }
    }

    // Chapter 3
    if (chapter === 3 && ch3Device && ch3Parts) {
      const rawU = ch3TapCycleTime >= 0
        ? clamp01(ch3TapCycleTime / 3.8)
        : (isReduced ? 0.54 : clamp01(localK));
      const kAlpha = isReduced ? 1 : (1 - Math.exp(-7.5 * lastDt));
      smoothCh3U += (rawU - smoothCh3U) * kAlpha;
      const cycleU = smoothCh3U;

      const U_CHARGE = 0.10;
      const U_BLAST_END = 0.42;
      const U_HANG_END = 0.76;
      const U_GATHER_END = 0.95;

      if (cycleU < U_CHARGE) {
        const u = cycleU / U_CHARGE;
        ch3Device.position.z = -0.12 * u;
        ch3Device.scale.setScalar(1 - 0.025 * u);
      } else if (cycleU < U_BLAST_END) {
        const u = (cycleU - U_CHARGE) / (U_BLAST_END - U_CHARGE);
        ch3Device.position.z = -0.18 * (1 - u);
        ch3Device.scale.setScalar(1 + 0.018 * Math.sin(u * Math.PI));
      } else if (cycleU >= U_GATHER_END) {
        const u = (cycleU - U_GATHER_END) / (1 - U_GATHER_END);
        const rebound = Math.sin(u * Math.PI) * (1 - u);
        ch3Device.position.z = 0.06 * rebound;
        ch3Device.scale.setScalar(1 + 0.022 * rebound);
      } else {
        ch3Device.position.z = 0;
        ch3Device.scale.setScalar(1);
      }

      if (cycleU >= U_CHARGE && cycleU < 0.50) {
        const u = (cycleU - U_CHARGE) / (0.50 - U_CHARGE);
        const e = 1 - Math.pow(1 - u, 2.2);
        ch3BlastRing.scale.setScalar(0.3 + e * 4.8);
        ch3BlastRing.material.opacity = (1 - u) * 0.82;
        ch3HaloRing.scale.setScalar(0.2 + e * 3.6);
        ch3HaloRing.material.opacity = (1 - u) * 0.55;
      } else {
        ch3BlastRing.material.opacity = 0;
        ch3HaloRing.material.opacity = 0;
      }

      if (cycleU >= U_GATHER_END) {
        const u = (cycleU - U_GATHER_END) / (1 - U_GATHER_END);
        ch3LockRing.scale.setScalar(0.4 + u * 2.4);
        ch3LockRing.material.opacity = (1 - u) * 0.78;
      } else {
        ch3LockRing.material.opacity = 0;
      }

      ch3Parts.forEach((p, idx) => {
        const bx = BLAST_CENTER[0];
        const by = BLAST_CENTER[1];
        const bz = BLAST_CENTER[2];
        const ex = bx + Math.cos(p.angle) * p.rad;
        const ey = by + Math.sin(p.angle) * p.rad * 0.72;
        const ez = bz + p.zOut;

        if (cycleU < U_CHARGE) {
          const u = cycleU / U_CHARGE;
          p.mesh.visible = u > 0.15;
          p.mesh.position.set(bx, by, bz);
          p.mesh.scale.setScalar(0.08 + u * 0.24);
          p.mesh.rotation.set(0, 0, 0);
        } else if (cycleU < U_BLAST_END) {
          const u = (cycleU - U_CHARGE) / (U_BLAST_END - U_CHARGE);
          const e = 1 - Math.pow(1 - u, 2.2);
          p.mesh.visible = true;
          p.mesh.position.set(lerpV(bx, ex, e), lerpV(by, ey, e), lerpV(bz, ez, e));
          p.mesh.scale.setScalar(lerpV(0.26, 1.04, e));
          p.mesh.rotation.set(p.spin[0] * e, p.spin[1] * e, p.spin[2] * e);
        } else if (cycleU < U_HANG_END) {
          const u = (cycleU - U_BLAST_END) / (U_HANG_END - U_BLAST_END);
          const drift = Math.sin(u * Math.PI);
          const bob = isReduced ? 0 : Math.sin(timeSec * 0.55 + idx) * 0.032;
          p.mesh.visible = true;
          p.mesh.position.set(
            ex + Math.cos(p.angle) * 0.10 * drift,
            ey + Math.sin(p.angle) * 0.08 * drift + bob,
            ez + 0.08 * drift
          );
          p.mesh.scale.setScalar(1.03 + 0.025 * drift);
          p.mesh.rotation.set(p.spin[0] * (1 + u * 0.10), p.spin[1] * (1 + u * 0.10), p.spin[2] * (1 + u * 0.08));
        } else if (cycleU < U_GATHER_END) {
          const u = (cycleU - U_HANG_END) / (U_GATHER_END - U_HANG_END);
          const e = u * u * (3 - 2 * u);
          p.mesh.visible = true;
          p.mesh.position.set(lerpV(ex, bx, e), lerpV(ey, by, e), lerpV(ez, bz, e));
          p.mesh.scale.setScalar(lerpV(1.03, 0.16, e));
          p.mesh.rotation.set(p.spin[0] * (1 - e), p.spin[1] * (1 - e), p.spin[2] * (1 - e));
        } else {
          p.mesh.visible = false;
        }
      });
    }

    // Chapter 4
    if (chapter === 4 && ch4Workshop && ch4Collection) {
      const s4 = isReduced ? 0 : smoothstep(0.32, 0.72, localK);
      ch4Workshop.position.set(lerpV(-1.08, -1.04, s4), lerpV(0.06, -0.05, s4), lerpV(0.24, -0.18, s4));
      ch4Workshop.rotation.y = lerpV(0.16, 0.06, s4);
      ch4Collection.position.set(lerpV(1.08, 1.04, s4), lerpV(-0.05, 0.06, s4), lerpV(-0.18, 0.24, s4));
      ch4Collection.rotation.y = lerpV(-0.06, -0.16, s4);
    }

    // Chapter 5
    if (chapter === 5 && ch5Round && ch5Sq) {
      const lift = isReduced ? 0 : Math.sin(clamp01(localK) * Math.PI);
      ch5Round.rotation.x = -lift * 0.12;
      ch5Sq.rotation.x = -lift * 0.12;
      ch5Flywheel.rotation.z = localK * Math.PI * 0.55 + dragYaw * 0.9;
      if (!isReduced) {
        const recW = (timeSec * 0.15 + localK * 0.25) % 1;
        ch5RecPulse.scale.setScalar(0.9 + recW * 1.7);
        ch5RecPulse.material.opacity = (1 - recW) * 0.56;
        const syncW = (timeSec * 0.15 + localK * 0.25 + 0.5) % 1;
        ch5SyncPulse.scale.setScalar(0.9 + syncW * 1.5);
        ch5SyncPulse.material.opacity = (1 - syncW) * 0.48;
      } else {
        ch5RecPulse.material.opacity = 0;
        ch5SyncPulse.material.opacity = 0;
      }
    }

    // Chapter 6
    if (chapter === 6 && barMesh) {
      const slideP = isReduced ? 0.5 : smoothstep(0.14, 0.84, localK);
      barMesh.position.x = lerpV(-0.92, 0.92, slideP);
    }

    // Chapter 7
    if (chapter === 7 && ch7Dark && ch7Light) {
      const s7 = isReduced ? 0.5 : smoothstep(0.15, 0.85, localK);
      ch7Dark.position.set(-1.16, lerpV(0.06, -0.02, s7), lerpV(0.18, -0.06, s7));
      ch7Dark.rotation.y = lerpV(0.18, 0.08, s7);
      ch7Light.position.set(1.16, lerpV(-0.04, 0.06, s7), lerpV(-0.06, 0.22, s7));
      ch7Light.rotation.y = lerpV(-0.08, -0.18, s7);
    }

    shadowPlane.visible = chapter !== 6;
    shadowPlane.position.y = chapter === 5 ? -1.95 : -2.28;
    shadowPlane.material.opacity = (chapter === 1 || chapter === 5) ? 0.28 : 0.54;
  }

  function renderFrame(dtSec = 0.016) {
    lastDt = dtSec;
    timeSec += dtSec;
    if (ch3TapCycleTime >= 0) {
      ch3TapCycleTime += dtSec;
      if (ch3TapCycleTime >= 3.8) ch3TapCycleTime = -1;
    }
    if (currentOpacity > 0.01) {
      renderer.render(scene, camera);
    }
  }

  function waitForChapter(ch) {
    ensureChapter(ch);
    const list = [...(chapterPromises[1] || []), ...(ch !== 1 ? (chapterPromises[ch] || []) : [])];
    return Promise.all(list);
  }

  // Ready immediately once initial chapter's textures load (no waiting for Google Fonts or chapters 2-7!)
  const readyPromise = waitForChapter(initialChapter).then(() => {
    if (typeof onReady === 'function') onReady();
  });

  async function setLanguage(next) {
    if (!next || next === currentLang) return;
    currentLang = next;
    repaintAll();
    if (!isMobile3D) {
      await ensureScreenFonts(next);
      if (currentLang === next) repaintAll();
    }
  }

  function repaintAll() {
    const S = getScreenText(currentLang);
    repaintScreens();
    paintBackplate(tex.backLight.image, true, S, currentLang, canvasScale);
    tex.backLight.needsUpdate = true;
    if (tex.backDark) {
      paintBackplate(tex.backDark.image, false, S, currentLang, canvasScale);
      tex.backDark.needsUpdate = true;
    }
    repaintPrivacy();
    rebuildKeycaps();
  }

  if (document.fonts && document.fonts.addEventListener) {
    let fontTimer = 0;
    document.fonts.addEventListener('loadingdone', () => {
      clearTimeout(fontTimer);
      fontTimer = setTimeout(repaintAll, 350);
    });
  }

  return {
    setLanguage,
    resize,
    setChapterState,
    renderFrame,
    setCoverTheme,
    resetRotation,
    warmChapter: ensureChapter,
    waitForChapter,
    readyPromise,
  };
}
