import * as THREE from '../vendor/three.module.min.js';

const HERO_LIGHT_SRC = {
  'zh-CN': '/flashmemo/assets/shots/hero-light.webp',
  'zh-TW': '/flashmemo/assets/shots/hero-light-tw.webp',
  'en': '/flashmemo/assets/shots/hero-light-en.webp',
};

const SHOTS = {
  heroDark: '/flashmemo/assets/shots/hero-dark.webp',
  multiDelete: '/flashmemo/assets/shots/shot-multi-delete.webp',
  shareWorkshop: '/flashmemo/assets/shots/shot-share-workshop.webp',
  collectionLong: '/flashmemo/assets/shots/shot-collection-long.webp',
  settingsLight: '/flashmemo/assets/shots/shot-settings-light.webp',
  settingsDark: '/flashmemo/assets/shots/shot-settings-dark.webp',
};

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

function createCircleShape(radius) {
  const s = new THREE.Shape();
  s.absarc(0, 0, radius, 0, Math.PI * 2, false);
  return s;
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
  // Soft rounded-rect elevation shadow (deep neutral slate, never milky)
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

  // Clean studio lighting for aluminum bevels & extruded slab edges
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

  // Instrument master dimensions (strictly 900 / 1837 — NO smartphone bezel!)
  const W = 1.08;
  const H = W * (1837 / 900); // 2.2044
  const R = 0.088;
  const BASE_DEPTH = 0.036;
  const BASE_BEVEL = 0.008;
  const BASE_CORE = BASE_DEPTH - BASE_BEVEL * 2;
  const Z_FRONT = BASE_DEPTH / 2; // +0.018

  const instrumentRoot = new THREE.Group();
  scene.add(instrumentRoot);

  // Shared cross-fade texture uniforms
  const placeholderTex = new THREE.DataTexture(new Uint8Array([243, 239, 230, 255]), 1, 1);
  placeholderTex.colorSpace = THREE.SRGBColorSpace;
  placeholderTex.needsUpdate = true;

  const sharedTexUniforms = {
    uTexPrev: { value: placeholderTex },
    uTexCurr: { value: placeholderTex },
    uBlend: { value: 1.0 },
  };

  // 1. Layer Z0 — Ultra-slim CNC Chamfered Aluminum Card-Instrument Base (no phone shell!)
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
  });
  const baseChassis = new THREE.Mesh(baseGeo, baseBodyMat);
  instrumentRoot.add(baseChassis);

  // Base full-UI screen face (exact 0..1 UV, toneMapped: false -> zero grey washout)
  const baseDimUniform = { value: 0.0 };
  const baseScreenGeo = createSliceFaceGeo(W - 0.006, H - 0.006, R - 0.003, 0, 1, 0, 1, false);
  const baseScreenMat = createCrossfadeShaderMat(sharedTexUniforms, {
    uDim: baseDimUniform,
    transparent: false,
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

  // Shared shadow texture for floating physical UI layers
  const shadowTex = createShadowTex();

  // Palette for slab edges (dynamically adapts light <-> dark where appropriate)
  const edgeColors = {
    paperLight: new THREE.Color(0xe9e4d8),
    paperDark: new THREE.Color(0x2a2f3a),
    aluLight: new THREE.Color(0xd2cdc2),
    aluDark: new THREE.Color(0x262b35),
    slate: new THREE.Color(0x181c23),
    orange: new THREE.Color(0xd9681c),
    vermilion: new THREE.Color(0xcd3726),
  };

  /**
   * Factory for a real 3D physical UI functional module sliced 1:1 from the 900x1837 screen.
   * Each module has:
   * - Real extruded thickness & chamfered physical edge
   * - Exact UV-mapped true-color front face
   * - Elevation-linked soft dark drop shadow
   */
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

    // Elevation shadow anchored behind the lifted slab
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

    // Moving 3D slab group
    const slabGroup = new THREE.Group();
    container.add(slabGroup);

    const bevel = Math.min(0.004, thickness * 0.25);
    const coreThick = Math.max(0.003, thickness - bevel * 2);
    const slabShape = isCircle
      ? createCircleShape(Math.min(sw, sh) * 0.5 - bevel)
      : createRoundedRectShape(Math.max(0.01, sw - bevel * 2), Math.max(0.01, sh - bevel * 2), Math.max(0.004, radius - bevel));

    const slabBodyGeo = new THREE.ExtrudeGeometry(slabShape, {
      depth: coreThick,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 3,
      curveSegments: isCircle ? 32 : 16,
    });
    // Back of slab at local z = 0, front at local z = thickness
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

    // Exact UV-cropped front UI surface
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
     CHAPTER MODULE GROUPS (1-PIXEL EXACT COORDINATES ON 900x1837)
     ===================================================================== */

  // --- Home Console Layers (Active in Ch 0 Overview & Ch 1 Exploded Architecture) ---
  const homeGroup = new THREE.Group();
  instrumentRoot.add(homeGroup);

  const homeSlabs = [
    // Layer A: Top Dual Instrument Bay (Analog VU Meter + Dark OLED Screen)
    createUiSlab({ x0: 0.031, x1: 0.440, y0: 0.056, y1: 0.171, radius: 0.026, thickness: 0.022, minZ: 0.010, maxZ: 0.16, edgeKind: 'alu' }),
    createUiSlab({ x0: 0.468, x1: 0.967, y0: 0.056, y1: 0.171, radius: 0.026, thickness: 0.024, minZ: 0.012, maxZ: 0.20, edgeKind: 'slate' }),

    // Layer B: 4 Stepped Colored-Spine Paper Cards (Back to Front!)
    createUiSlab({ x0: 0.061, x1: 0.938, y0: 0.195, y1: 0.252, radius: 0.022, thickness: 0.012, minZ: 0.006, maxZ: 0.08, edgeKind: 'paper', shadowScale: 1.1 }),
    createUiSlab({ x0: 0.061, x1: 0.938, y0: 0.249, y1: 0.298, radius: 0.022, thickness: 0.012, minZ: 0.010, maxZ: 0.14, edgeKind: 'paper', shadowScale: 1.1 }),
    createUiSlab({ x0: 0.061, x1: 0.938, y0: 0.296, y1: 0.425, radius: 0.026, thickness: 0.014, minZ: 0.015, maxZ: 0.23, edgeKind: 'paper', shadowScale: 1.12 }),
    createUiSlab({ x0: 0.061, x1: 0.938, y0: 0.431, y1: 0.548, radius: 0.028, thickness: 0.016, minZ: 0.022, maxZ: 0.34, edgeKind: 'paper', shadowScale: 1.14 }),

    // Layer C: Bottom 4-Stop Braun-Orange Category Slider Track + Protruding 5-Rib Thumb
    createUiSlab({ x0: 0.294, x1: 0.967, y0: 0.860, y1: 0.922, radius: 0.024, thickness: 0.018, minZ: 0.008, maxZ: 0.16, edgeKind: 'alu' }),
    createUiSlab({ x0: 0.297, x1: 0.464, y0: 0.864, y1: 0.898, radius: 0.016, thickness: 0.026, minZ: 0.022, maxZ: 0.28, edgeKind: 'orange', shadowScale: 1.24 }),

    // Layer D: Circular Vermilion REC Key + Play / Search / Delete Deck
    createUiSlab({ x0: 0.038, x1: 0.250, y0: 0.869, y1: 0.980, radius: 0.11, thickness: 0.032, minZ: 0.024, maxZ: 0.30, edgeKind: 'vermilion', isCircle: true, shadowScale: 1.24 }),
    createUiSlab({ x0: 0.295, x1: 0.968, y0: 0.938, y1: 0.986, radius: 0.022, thickness: 0.020, minZ: 0.012, maxZ: 0.20, edgeKind: 'alu' }),
  ];

  homeSlabs.forEach((s) => homeGroup.add(s.container));

  // Real 3D Vermilion Analog VU Needle mounted directly onto the VU Meter Slab!
  const vuSlab = homeSlabs[0];
  const vuNeedlePivot = new THREE.Group();
  // Position pivot at lower-center of VU dial window
  vuNeedlePivot.position.set(0, -vuSlab.sh * 0.34, vuSlab.thickness + 0.0065);
  vuSlab.slabGroup.add(vuNeedlePivot);

  const vuNeedleMat = new THREE.MeshStandardMaterial({
    color: 0xcd3726,
    emissive: 0x5c1108,
    emissiveIntensity: 0.35,
    metalness: 0.2,
    roughness: 0.32,
    transparent: true,
    opacity: 1.0,
  });
  const needleLen = vuSlab.sh * 0.62;
  const needleMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.0055, needleLen, 0.0045),
    vuNeedleMat
  );
  needleMesh.position.y = needleLen * 0.5;
  vuNeedlePivot.add(needleMesh);

  const pivotCapMat = new THREE.MeshStandardMaterial({
    color: 0x1b1e23,
    metalness: 0.7,
    roughness: 0.28,
    transparent: true,
    opacity: 1.0,
  });
  const pivotCap = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.007, 18), pivotCapMat);
  pivotCap.rotation.x = Math.PI / 2;
  vuNeedlePivot.add(pivotCap);

  // --- Chapter 2: Multi-Select & Vermilion Slide-to-Delete Safety Mechanism ---
  const deleteGroup = new THREE.Group();
  instrumentRoot.add(deleteGroup);
  const deleteSlabs = [
    createUiSlab({ x0: 0.055, x1: 0.945, y0: 0.195, y1: 0.565, radius: 0.028, thickness: 0.016, minZ: 0.012, maxZ: 0.16, edgeKind: 'paper', shadowScale: 1.12 }),
    createUiSlab({ x0: 0.460, x1: 0.970, y0: 0.935, y1: 0.988, radius: 0.024, thickness: 0.028, minZ: 0.022, maxZ: 0.28, edgeKind: 'vermilion', shadowScale: 1.22 }),
  ];
  deleteSlabs.forEach((s) => deleteGroup.add(s.container));

  // --- Chapter 3A: Kodak 35mm Film Share Workshop ---
  const workshopGroup = new THREE.Group();
  instrumentRoot.add(workshopGroup);
  const workshopSlabs = [
    createUiSlab({ x0: 0.060, x1: 0.940, y0: 0.320, y1: 0.680, radius: 0.024, thickness: 0.020, minZ: 0.018, maxZ: 0.28, edgeKind: 'slate', shadowScale: 1.14 }),
    createUiSlab({ x0: 0.030, x1: 0.970, y0: 0.855, y1: 0.915, radius: 0.024, thickness: 0.022, minZ: 0.014, maxZ: 0.18, edgeKind: 'orange', shadowScale: 1.14 }),
  ];
  workshopSlabs.forEach((s) => workshopGroup.add(s.container));

  // --- Chapter 3B: Collection Long Card Strip ---
  const collectionGroup = new THREE.Group();
  instrumentRoot.add(collectionGroup);
  const collectionSlabs = [
    createUiSlab({ x0: 0.060, x1: 0.940, y0: 0.180, y1: 0.780, radius: 0.026, thickness: 0.018, minZ: 0.016, maxZ: 0.25, edgeKind: 'paper', shadowScale: 1.12 }),
  ];
  collectionSlabs.forEach((s) => collectionGroup.add(s.container));

  // --- Chapter 4: Braun Tactile V3 Settings Panel ---
  const settingsGroup = new THREE.Group();
  instrumentRoot.add(settingsGroup);
  const settingsSlabs = [
    createUiSlab({ x0: 0.040, x1: 0.960, y0: 0.500, y1: 0.890, radius: 0.028, thickness: 0.022, minZ: 0.016, maxZ: 0.25, edgeKind: 'alu', shadowScale: 1.12 }),
  ];
  settingsSlabs.forEach((s) => settingsGroup.add(s.container));

  const ALL_GROUPS = [
    { key: 'home', group: homeGroup, slabs: homeSlabs, weight: 1, targetWeight: 1 },
    { key: 'delete', group: deleteGroup, slabs: deleteSlabs, weight: 0, targetWeight: 0 },
    { key: 'workshop', group: workshopGroup, slabs: workshopSlabs, weight: 0, targetWeight: 0 },
    { key: 'collection', group: collectionGroup, slabs: collectionSlabs, weight: 0, targetWeight: 0 },
    { key: 'settings', group: settingsGroup, slabs: settingsSlabs, weight: 0, targetWeight: 0 },
  ];

  // Assign deterministic back-to-front renderOrder by maxZ within each group
  ALL_GROUPS.forEach((entry) => {
    const ordered = [...entry.slabs].sort((a, b) => a.maxZ - b.maxZ);
    ordered.forEach((slab, idx) => {
      const baseOrder = 10 + idx * 3;
      slab.shadowMesh.renderOrder = baseOrder;
      slab.slabBodyMesh.renderOrder = baseOrder + 1;
      slab.faceMesh.renderOrder = baseOrder + 2;
    });
  });
  needleMesh.renderOrder = 60;
  pivotCap.renderOrder = 61;

  // Soft floor contact shadow
  const floorShadowMat = new THREE.MeshBasicMaterial({
    map: createContactShadowTexture(),
    transparent: true,
    opacity: 0.66,
    depthWrite: false,
  });
  const floorShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 0.58), floorShadowMat);
  floorShadow.rotation.x = -Math.PI / 2;
  floorShadow.position.set(0, -H / 2 - 0.18, 0);
  scene.add(floorShadow);

  /* =====================================================================
     CHAPTER CHOREOGRAPHY & STATE MACHINE
     ===================================================================== */
  const CHAPTER_CONFIG = {
    0: { // Overview (Hero — flush razor-sharp assembled 3D software instrument)
      rotY: -0.18,
      rotX: 0.04,
      offsetY: 0.0,
      zoom: 1.03,
      defaultExplode: 0.0,
    },
    1: { // 5-Layer Architecture Explosion (dramatic architectural oblique angle)
      rotY: -0.54,
      rotX: 0.15,
      offsetY: 0.0,
      zoom: 0.94,
      defaultExplode: 1.0,
    },
    2: { // Multi-select Slide-to-Delete
      rotY: 0.34,
      rotX: -0.09,
      offsetY: 0.12,
      zoom: 1.05,
      defaultExplode: 0.92,
    },
    3: { // Film Share Studio / Collection Long
      rotY: -0.34,
      rotX: 0.06,
      offsetY: 0.02,
      zoom: 1.03,
      defaultExplode: 0.92,
    },
    4: { // Braun Tactile V3 Settings
      rotY: 0.32,
      rotX: 0.08,
      offsetY: -0.04,
      zoom: 1.04,
      defaultExplode: 0.92,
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
  let explodeOverride = null; // null | 0 | 1

  let themeTarget = currentTheme === 'dark' ? 1 : 0;
  let themeCurrent = themeTarget;

  const initCfg = CHAPTER_CONFIG[currentChapter] || CHAPTER_CONFIG[0];
  let camRotY = initCfg.rotY;
  let camRotX = initCfg.rotX;
  let camOffsetY = initCfg.offsetY;
  let camZoom = initCfg.zoom;
  let explodeCurrent = initCfg.defaultExplode;

  // Texture loader & crossfade state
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
    if (currentChapter === 0 || currentChapter === 1) {
      return currentTheme === 'dark' ? SHOTS.heroDark : HERO_LIGHT_SRC[currentLang];
    }
    if (currentChapter === 2) return SHOTS.multiDelete;
    if (currentChapter === 3) {
      return currentStudioMode === 'collection' ? SHOTS.collectionLong : SHOTS.shareWorkshop;
    }
    if (currentChapter === 4) {
      return currentTheme === 'dark' ? SHOTS.settingsDark : SHOTS.settingsLight;
    }
    return HERO_LIGHT_SRC[currentLang];
  }

  function resolveActiveGroupKey() {
    if (currentChapter === 0 || currentChapter === 1) return 'home';
    if (currentChapter === 2) return 'delete';
    if (currentChapter === 3) return currentStudioMode === 'collection' ? 'collection' : 'workshop';
    return 'settings';
  }

  function resolveCurrentLightboxIndex() {
    if (currentChapter === 0 || currentChapter === 1) return currentTheme === 'dark' ? 1 : 0;
    if (currentChapter === 2) return 2;
    if (currentChapter === 3) return currentStudioMode === 'collection' ? 4 : 3;
    if (currentChapter === 4) return currentTheme === 'dark' ? 6 : 5;
    return 0;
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

  // Initial load of active chapter texture first (other textures preload only after first paint!)
  syncTextureAndGroups(true);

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

  // Responsive camera framing
  let baseCamDist = 5.15;
  function resize() {
    const w = Math.max(1, layer.clientWidth);
    const h = Math.max(1, layer.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const fovRad = camera.fov * (Math.PI / 180);
    const fitH = (H * 1.24) / (2 * Math.tan(fovRad / 2));
    const fitW = (W * 1.65) / (2 * Math.tan(fovRad / 2) * camera.aspect);
    baseCamDist = Math.max(4.65, fitH, fitW);
    camera.updateProjectionMatrix();
  }
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(layer);

  // Render loop with viewport & tab visibility pause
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
      blendProgress = Math.min(1.0, blendProgress + dt * 3.6);
      // Smoothstep easing
      const ease = blendProgress * blendProgress * (3 - 2 * blendProgress);
      sharedTexUniforms.uBlend.value = ease;
    }

    // 2. Smooth theme transition for chassis aluminum & paper edges
    const themeRate = 1 - Math.exp(-dt * 6.0);
    themeCurrent += (themeTarget - themeCurrent) * themeRate;
    baseBodyMat.color.copy(lightAluColor).lerp(darkAluColor, themeCurrent);
    rimLight.color.copy(lightRimColor).lerp(darkRimColor, themeCurrent);
    rimLight.intensity = 0.85 + themeCurrent * 0.42;

    // 3. Chapter camera pose & explode interpolation
    const cfg = CHAPTER_CONFIG[currentChapter] || CHAPTER_CONFIG[0];
    const targetExplode = explodeOverride !== null ? explodeOverride : cfg.defaultExplode;
    // If user forces explode on Chapter 0, give a gentle extra angle so Z layers shine clearly
    const extraExplodeAngle =
      currentChapter === 0 && targetExplode > 0.65 ? -0.24 : 0;

    const poseRate = 1 - Math.exp(-dt * 4.8);
    camRotY += (cfg.rotY + extraExplodeAngle - camRotY) * poseRate;
    camRotX += (cfg.rotX - camRotX) * poseRate;
    camOffsetY += (cfg.offsetY - camOffsetY) * poseRate;
    camZoom += (cfg.zoom - camZoom) * poseRate;
    explodeCurrent += (targetExplode - explodeCurrent) * (1 - Math.exp(-dt * 5.2));

    // Dim the underlying base plate cleanly when modules lift out so foreground 3D layers pop with zero visual noise
    baseDimUniform.value = explodeCurrent * 0.54;

    // 4. Update all chapter module groups (zero double-ghosting when assembled; crisp solid lift when exploded!)
    const groupRate = 1 - Math.exp(-dt * 14.0);
    // Smooth fade-in of extruded UI slabs only once explosion begins (> 0.02), keeping Assembled mode 100% razor sharp!
    const rawSlabT = Math.max(0, Math.min(1, (explodeCurrent - 0.02) / 0.16));
    const slabReveal = rawSlabT * rawSlabT * (3 - 2 * rawSlabT);

    for (const entry of ALL_GROUPS) {
      entry.weight += (entry.targetWeight - entry.weight) * groupRate;
      const active = entry.weight > 0.008;
      entry.group.visible = active;
      if (!active) continue;

      const w = entry.weight;
      const slabOpacity = w * slabReveal;
      const liftT = explodeCurrent * w;

      for (const slab of entry.slabs) {
        const z = slab.minZ * slabReveal + (slab.maxZ - slab.minZ * slabReveal) * liftT;
        slab.slabGroup.position.z = z;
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

        // Physical elevation drop shadow behind the lifted slab (clean 0 when assembled)
        slab.shadowMesh.visible = showSlab;
        slab.shadowMesh.position.set(z * 0.09, -z * 0.11, Math.max(0.0004, z * 0.08));
        slab.shadowMat.opacity = Math.min(0.48, z * 1.9) * slabOpacity;
      }

      if (entry.key === 'home') {
        // Keep the live 3D analog VU needle alive & crisp in BOTH Assembled and Exploded states!
        vuNeedleMat.opacity = w;
        pivotCapMat.opacity = w;
        vuNeedlePivot.position.z = (slabReveal > 0.01 ? vuSlab.thickness : 0.003) + 0.0045;
        const needleAngle =
          -0.12 +
          Math.sin(t * 2.15) * 0.28 +
          Math.sin(t * 4.7) * 0.11 +
          Math.cos(t * 1.35) * 0.08;
        vuNeedlePivot.rotation.z = -needleAngle;
      }
    }

    // 5. Hover parallax + 3D drag spring damping
    const hoverRate = 1 - Math.exp(-dt * 7.2);
    hoverX += (hoverTargetX - hoverX) * hoverRate;
    hoverY += (hoverTargetY - hoverY) * hoverRate;

    const dragRate = 1 - Math.exp(-dt * (isDragging ? 18 : 4.2));
    dragX += (dragTargetX - dragX) * dragRate;
    dragY += (dragTargetY - dragY) * dragRate;

    // 6. Gentle Keynote floating breath
    const floatY = Math.sin(t * 1.1) * 0.03;
    const idleBreathY = Math.sin(t * 0.58) * 0.045;
    const idleBreathX = Math.cos(t * 0.52) * 0.018;

    instrumentRoot.position.y = floatY + camOffsetY;
    instrumentRoot.rotation.y = camRotY + idleBreathY + hoverY + dragY;
    instrumentRoot.rotation.x = camRotX + idleBreathX + hoverX + dragX;

    camera.position.z = baseCamDist / camZoom;

    const shadowScale = 1 - floatY * 1.1;
    floorShadow.scale.set(shadowScale, shadowScale, 1);
    floorShadow.position.y = -H / 2 - 0.17 + camOffsetY * 0.3;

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

  startLoop();

  return {
    setChapter(idx) {
      const clamped = Math.max(0, Math.min(4, Number(idx) || 0));
      if (clamped === currentChapter) return;
      currentChapter = clamped;
      explodeOverride = null;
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
    setStudioMode(mode) {
      currentStudioMode = mode === 'collection' ? 'collection' : 'workshop';
      syncTextureAndGroups(false);
      if (isVisible && !document.hidden) startLoop();
    },
    getCurrentLightboxIndex() {
      return resolveCurrentLightboxIndex();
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
    }
  }
  initAcousticBackdrop();
}
