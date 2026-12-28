(function () {
  "use strict";

  const ASSET_VERSION = "20261229a";
  const params = new URLSearchParams(window.location.search);
  const IS_SCREENSHOT = params.get("screenshot") === "1";
  const QA_P = params.has("p") ? parseFloat(params.get("p")) : null;
  const QA_SCENE = params.has("scene") ? parseInt(params.get("scene"), 10) : null;
  const REDUCED_MOTION =
    params.get("reducedMotion") === "1" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const COARSE_POINTER = window.matchMedia("(pointer: coarse)").matches;

  // Responsive WebP tier selection: 1280 (mobile) / 1920 (standard desktop) / 3840 (4K/Retina)
  function pickLayerTier() {
    const effW = window.innerWidth * Math.min(window.devicePixelRatio || 1, 2);
    if (effW <= 1280) return { dir: "./assets/layers-1280", suffix: "1280" };
    if (effW <= 2200) return { dir: "./assets/layers-1920", suffix: "1920" };
    return { dir: "./assets/layers", suffix: "3840" };
  }

  const TIER = pickLayerTier();
  const layerImgs = Array.from(document.querySelectorAll("img[data-layer]"));
  for (const img of layerImgs) {
    const name = img.getAttribute("data-layer");
    img.src = `${TIER.dir}/${name}-${TIER.suffix}.webp`;
  }

  const loader = document.getElementById("stage-loader");
  const header = document.getElementById("corner-header");
  const rail = document.getElementById("scene-rail");
  const railDots = Array.from(document.querySelectorAll(".rail-dot[data-jump-scene]"));
  const brandTopBtn = document.getElementById("brand-top-btn");
  const scrollTrack = document.getElementById("scroll-track");

  // 10 Dedicated Scenes:
  // 1: Cover -> (Archway) -> 2..9: 8 Dedicated Feature Scenes -> (Parting Doors) -> 10: Finale
  const scenes = {};
  const copies = {};
  const featureRig = {};
  for (let i = 1; i <= 10; i++) {
    scenes[i] = document.getElementById(`scene-${i}`);
    copies[i] = document.getElementById(`s${i}-copy`);
    if (i >= 2 && i <= 9 && scenes[i]) {
      featureRig[i] = {
        scene: scenes[i].querySelector('[data-role="scene"]'),
        phone: scenes[i].querySelector('[data-role="phone"]'),
        mid: scenes[i].querySelector('[data-role="mid"]'),
        near: scenes[i].querySelector('[data-role="near"]'),
      };
    }
  }

  const els = {
    s1Scene: document.getElementById("s1-scene"),
    s1Title: document.getElementById("s1-title-wrap"),
    s1Mid: document.getElementById("s1-mid"),
    s1Near: document.getElementById("s1-near"),
    wipePillar: document.getElementById("wipe-pillar"),
    wipeBeam: document.getElementById("wipe-beam"),
    doorLeft: document.getElementById("wipe-door-left"),
    doorRight: document.getElementById("wipe-door-right"),
    s10Scene: document.getElementById("s10-scene"),
    s10Near: document.getElementById("s10-near"),
  };

  // Normalized scroll timeline across 10 scenes (p in [0, 1])
  // Scene 1: 0.000 -> 0.115 (archway transition 0.072 -> 0.115)
  // Scenes 2..9: 8 equal feature chapters spanning 0.115 -> 0.891 (0.097 per chapter, 0.032 wipe)
  // Scene 10: 0.891 -> 1.000 (parting French conservatory doors 0.875 -> 0.942)
  const STEP = 0.097;
  const FEAT_START = 0.115;
  const WIPE_LEN = 0.032;
  const SCENE_ANCHOR_P = {
    1: 0.00,
    2: FEAT_START + STEP * 0 + 0.036,
    3: FEAT_START + STEP * 1 + 0.036,
    4: FEAT_START + STEP * 2 + 0.036,
    5: FEAT_START + STEP * 3 + 0.036,
    6: FEAT_START + STEP * 4 + 0.036,
    7: FEAT_START + STEP * 5 + 0.036,
    8: FEAT_START + STEP * 6 + 0.036,
    9: FEAT_START + STEP * 7 + 0.036,
    10: 0.985,
  };

  const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
  const invLerp = (a, b, v) => clamp01((v - a) / (b - a));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (t) => t * t * (3 - 2 * t);

  let ptrTargetX = 0, ptrTargetY = 0;
  let ptrX = 0, ptrY = 0;
  let rafId = 0;

  function scheduleTick() {
    if (IS_SCREENSHOT || document.hidden || rafId !== 0) return;
    rafId = requestAnimationFrame(tick);
  }

  if (!COARSE_POINTER && !REDUCED_MOTION && !IS_SCREENSHOT) {
    window.addEventListener("pointermove", (e) => {
      ptrTargetX = (e.clientX / window.innerWidth - 0.5) * 2;
      ptrTargetY = (e.clientY / window.innerHeight - 0.5) * 2;
      scheduleTick();
    }, { passive: true });
  }

  let initialP = 0;
  if (QA_SCENE !== null && SCENE_ANCHOR_P[QA_SCENE] !== undefined) {
    initialP = SCENE_ANCHOR_P[QA_SCENE];
  } else if (QA_P !== null && Number.isFinite(QA_P)) {
    initialP = clamp01(QA_P);
  }
  let currentP = initialP;
  let targetP = currentP;
  let lastActiveScene = 0;

  function setSceneActive(num, active) {
    const sc = scenes[num];
    if (!sc) return;
    if (active) {
      sc.classList.add("is-active");
      sc.style.visibility = "visible";
    } else {
      sc.classList.remove("is-active");
      sc.style.visibility = "hidden";
      sc.style.clipPath = "none";
    }
  }

  function setFilterClean(el, blurPx) {
    if (!el) return;
    if (blurPx > 0.25) {
      el.style.filter = `blur(${blurPx.toFixed(1)}px)`;
    } else if (el.style.filter !== "none") {
      el.style.filter = "none";
    }
  }

  function setCopyAlpha(el, alpha) {
    if (!el) return;
    if (alpha > 0.02) {
      el.classList.add("is-visible");
      el.style.opacity = String(alpha.toFixed(3));
      el.removeAttribute("inert");
    } else {
      el.classList.remove("is-visible");
      el.style.opacity = "0";
      el.setAttribute("inert", "");
    }
  }

  const scrollCue = document.getElementById("cover-scroll-cue");
  const mobPrevBtn = document.getElementById("mob-prev-btn");
  const mobNextBtn = document.getElementById("mob-next-btn");
  const mobCounter = document.getElementById("mob-scene-counter");

  function updateRailActive(sceneNum) {
    if (sceneNum === lastActiveScene) return;
    lastActiveScene = sceneNum;
    for (const dot of railDots) {
      const n = parseInt(dot.getAttribute("data-jump-scene"), 10);
      const active = n === sceneNum;
      dot.classList.toggle("is-active", active);
      if (active) {
        dot.setAttribute("aria-current", "step");
      } else {
        dot.removeAttribute("aria-current");
      }
    }
    if (mobCounter) {
      mobCounter.textContent = String(sceneNum).padStart(2, "0") + " / 10";
    }
    if (mobPrevBtn) mobPrevBtn.disabled = sceneNum <= 1;
    if (mobNextBtn) mobNextBtn.disabled = sceneNum >= 10;
  }

  // Pure reversible render function of scroll progress p in [0, 1]
  function render(p) {
    const px = REDUCED_MOTION ? 0 : ptrX;
    const py = REDUCED_MOTION ? 0 : ptrY;

    const showChrome = p >= 0.098;
    if (showChrome) {
      header.classList.remove("is-hidden");
      header.removeAttribute("inert");
      if (rail) {
        rail.classList.remove("is-hidden");
        rail.removeAttribute("inert");
      }
    } else {
      header.classList.add("is-hidden");
      header.setAttribute("inert", "");
      if (rail) {
        rail.classList.add("is-hidden");
        rail.setAttribute("inert", "");
      }
    }

    if (scrollCue) {
      scrollCue.classList.toggle("is-hidden", p > 0.015);
    }

    // Track active scene for nav rail
    let activeRailScene = 1;
    if (p >= 0.895) {
      activeRailScene = 10;
    } else if (p >= 0.098) {
      activeRailScene = Math.min(9, Math.max(2, Math.floor((p - FEAT_START + WIPE_LEN * 0.5) / STEP) + 2));
    }
    updateRailActive(activeRailScene);

    // 1. SCENE 1 + ARCHWAY PUSH-THROUGH (0.000 -> 0.118)
    const s1On = p < 0.118;
    setSceneActive(1, s1On);
    if (s1On) {
      const tBeat1 = invLerp(0.0, 0.072, p);
      const tTrans1 = smoothstep(invLerp(0.072, 0.116, p));

      const s1SceneScale = REDUCED_MOTION ? 1.04 : lerp(1.04, 1.18, tBeat1) + tTrans1 * 0.18;
      els.s1Scene.style.transform = `translate3d(${(-px * 8).toFixed(1)}px, ${(-py * 5).toFixed(1)}px, 0) scale(${s1SceneScale.toFixed(3)})`;
      els.s1Scene.style.opacity = String((1 - smoothstep(invLerp(0.074, 0.090, p))).toFixed(3));

      const titleOut = smoothstep(invLerp(0.042, 0.074, p));
      const titleY = REDUCED_MOTION ? 0 : lerp(0, -68, titleOut);
      els.s1Title.style.transform = `translate3d(${(-px * 14).toFixed(1)}px, ${(titleY - py * 8).toFixed(1)}px, 0)`;
      els.s1Title.style.opacity = String((1 - titleOut).toFixed(3));

      const midExit = smoothstep(invLerp(0.044, 0.076, p));
      const midScale = REDUCED_MOTION ? 1.0 : lerp(1.0, 1.16, tBeat1) + midExit * 0.35;
      const midY = REDUCED_MOTION ? 6.5 : lerp(6.5, 14, tBeat1) + midExit * 52;
      els.s1Mid.style.transform = `translate3d(${(px * 18).toFixed(1)}px, ${midY.toFixed(2)}%, 0) scale(${midScale.toFixed(3)})`;
      els.s1Mid.style.opacity = String((1 - smoothstep(invLerp(0.062, 0.078, p))).toFixed(3));

      const archScale = REDUCED_MOTION ? 1.02 : lerp(1.02, 1.10, tBeat1) + tTrans1 * 2.15;
      els.s1Near.style.visibility = "visible";
      els.s1Near.style.transform = `translate3d(${(px * 26).toFixed(1)}px, ${(py * 16).toFixed(1)}px, 0) scale(${archScale.toFixed(3)})`;
      els.s1Near.style.opacity = String((1 - smoothstep(invLerp(0.100, 0.118, p))).toFixed(3));
      setFilterClean(els.s1Near, REDUCED_MOTION ? 0 : tTrans1 * 9);
    } else {
      els.s1Near.style.visibility = "hidden";
      setFilterClean(els.s1Near, 0);
    }

    // 2. SCENES 2..9 (8 Dedicated Feature Chambers with alternating Pillar / Crossbeam architectural wipes)
    let activePillarTx = null;
    let activeBeamTy = null;

    for (let i = 2; i <= 9; i++) {
      const idx = i - 2; // 0..7
      const start = FEAT_START + idx * STEP;
      const end = start + STEP;
      const enterStart = i === 2 ? 0.088 : start - WIPE_LEN;
      const exitEnd = i === 9 ? 0.908 : end + 0.002;
      const on = p >= enterStart && p < exitEnd;

      setSceneActive(i, on);
      if (!on) {
        setCopyAlpha(copies[i], 0);
        continue;
      }

      const rig = featureRig[i];
      scenes[i].style.zIndex = String(10 + i * 2);

      // Entry clip reveal driven by alternating vertical pillar (odd i: 3, 5, 7, 9) and horizontal crossbeam (even i: 4, 6, 8)
      if (i === 2) {
        const tEnter2 = smoothstep(invLerp(0.088, 0.108, p));
        scenes[2].style.opacity = String(tEnter2.toFixed(3));
        scenes[2].style.clipPath = "none";
      } else {
        scenes[i].style.opacity = "1";
        const inWipe = p >= start - WIPE_LEN && p < start + 0.002;
        if (inWipe) {
          const w = smoothstep(invLerp(start - WIPE_LEN, start, p));
          if (i % 2 === 1) {
            const tx = lerp(60, -60, w);
            activePillarTx = tx;
            const revealLeftPct = clamp01((50 + tx) / 100) * 100;
            scenes[i].style.clipPath = `inset(0 0 0 ${revealLeftPct.toFixed(2)}%)`;
          } else {
            const ty = lerp(65, -65, w);
            activeBeamTy = ty;
            const topInset = clamp01((50 + ty) / 100) * 100;
            scenes[i].style.clipPath = `inset(${topInset.toFixed(2)}% 0 0 0)`;
          }
        } else {
          scenes[i].style.clipPath = "none";
        }
      }

      const beat = invLerp(start, end - WIPE_LEN, p);
      const dirSign = i % 2 === 0 ? 1 : -1;
      const sc = REDUCED_MOTION ? 1.06 : lerp(1.05, 1.11, beat);
      const panX = REDUCED_MOTION ? 0 : lerp(2.0 * dirSign, -2.2 * dirSign, beat);
      rig.scene.style.transform = `translate3d(${(panX - px * 0.6).toFixed(2)}%, ${(-py * 0.4).toFixed(2)}%, 0) scale(${sc.toFixed(3)})`;

      const phoneY = REDUCED_MOTION ? -50 : lerp(-46, -54, beat);
      rig.phone.style.transform = `translate3d(${(px * 12).toFixed(1)}px, ${phoneY.toFixed(2)}%, 0)`;
      if (i === 2) {
        rig.phone.style.opacity = String(smoothstep(invLerp(0.098, 0.120, p)).toFixed(3));
      } else {
        rig.phone.style.opacity = "1";
      }

      const midX = REDUCED_MOTION ? 6 * dirSign : lerp(8 * dirSign, 3 * dirSign, beat);
      rig.mid.style.transform = `translate3d(${(midX + px * 1.1).toFixed(2)}%, 13%, 0) scale(1.02)`;

      const nearX = REDUCED_MOTION ? 2 * dirSign : lerp(4 * dirSign, -2 * dirSign, beat);
      rig.near.style.transform = `translate3d(${(nearX + px * 1.8).toFixed(2)}%, ${(2 + py * 0.8).toFixed(2)}%, 0) scale(1.05)`;

      const fadeInStart = i === 2 ? 0.104 : start - 0.006;
      const fadeInEnd = i === 2 ? 0.122 : start + 0.014;
      const fadeOutStart = i === 9 ? 0.865 : end - WIPE_LEN - 0.005;
      const fadeOutEnd = i === 9 ? 0.884 : end - WIPE_LEN + 0.007;
      const copyAlpha = smoothstep(invLerp(fadeInStart, fadeInEnd, p)) * (1 - smoothstep(invLerp(fadeOutStart, fadeOutEnd, p)));
      setCopyAlpha(copies[i], copyAlpha);
    }

    if (activePillarTx !== null) {
      els.wipePillar.style.visibility = "visible";
      els.wipePillar.style.transform = `translate3d(${activePillarTx.toFixed(2)}%, 0, 0) scale(1.06)`;
    } else {
      els.wipePillar.style.visibility = "hidden";
    }

    if (activeBeamTy !== null) {
      els.wipeBeam.style.visibility = "visible";
      els.wipeBeam.style.transform = `translate3d(0, ${activeBeamTy.toFixed(2)}%, 0) scale(1.06)`;
    } else {
      els.wipeBeam.style.visibility = "hidden";
    }

    // 3. PARTING FRENCH CONSERVATORY DOORS (0.875 -> 0.942)
    const doorsActive = p >= 0.875 && p <= 0.942;
    if (doorsActive) {
      let doorTravel;
      if (p < 0.906) {
        const tClose = smoothstep(invLerp(0.875, 0.904, p));
        doorTravel = lerp(56, 0, tClose);
      } else {
        const tOpen = smoothstep(invLerp(0.908, 0.942, p));
        doorTravel = lerp(0, 56, tOpen);
      }
      els.doorLeft.style.visibility = "visible";
      els.doorRight.style.visibility = "visible";
      els.doorLeft.style.transform = `translate3d(${(-doorTravel).toFixed(2)}%, 0, 0) scale(1.09)`;
      els.doorRight.style.transform = `translate3d(${(doorTravel).toFixed(2)}%, 0, 0) scale(1.09)`;
    } else {
      els.doorLeft.style.visibility = "hidden";
      els.doorRight.style.visibility = "hidden";
    }

    // 4. SCENE 10: TWILIGHT SANCTUARY FINALE (0.906 -> 1.000)
    const s10On = p >= 0.906;
    setSceneActive(10, s10On);
    if (s10On) {
      scenes[10].style.zIndex = "34";
      const tBeat10 = invLerp(0.908, 1.0, p);
      const sc10 = REDUCED_MOTION ? 1.04 : lerp(1.10, 1.03, tBeat10);
      els.s10Scene.style.transform = `translate3d(${(-px * 0.5).toFixed(2)}%, ${(-py * 0.4).toFixed(2)}%, 0) scale(${sc10.toFixed(3)})`;

      const nearScale10 = REDUCED_MOTION ? 1.02 : lerp(1.10, 1.02, tBeat10);
      els.s10Near.style.transform = `translate3d(${(px * 1.4).toFixed(2)}%, ${(py * 0.9).toFixed(2)}%, 0) scale(${nearScale10.toFixed(3)})`;

      const copyAlpha10 = smoothstep(invLerp(0.928, 0.955, p));
      setCopyAlpha(copies[10], copyAlpha10);
    } else {
      setCopyAlpha(copies[10], 0);
    }
  }

  function readScrollP() {
    const maxScroll = Math.max(1, scrollTrack.offsetHeight - window.innerHeight);
    return clamp01(window.scrollY / maxScroll);
  }

  function scrollToScene(sceneNum) {
    const anchor = SCENE_ANCHOR_P[sceneNum];
    if (anchor === undefined) return;
    const maxScroll = Math.max(1, scrollTrack.offsetHeight - window.innerHeight);
    window.scrollTo({
      top: Math.round(anchor * maxScroll),
      behavior: REDUCED_MOTION ? "auto" : "smooth",
    });
  }

  for (const dot of railDots) {
    dot.addEventListener("click", () => {
      const n = parseInt(dot.getAttribute("data-jump-scene"), 10);
      scrollToScene(n);
    });
  }
  if (scrollCue) {
    scrollCue.addEventListener("click", () => scrollToScene(2));
  }
  if (mobPrevBtn) {
    mobPrevBtn.addEventListener("click", () => scrollToScene(Math.max(1, (lastActiveScene || 1) - 1)));
  }
  if (mobNextBtn) {
    mobNextBtn.addEventListener("click", () => scrollToScene(Math.min(10, (lastActiveScene || 1) + 1)));
  }
  window.addEventListener("keydown", (e) => {
    const dlgEl = document.getElementById("details-dialog");
    if (dlgEl && dlgEl.open) return;
    if (e.target && (e.target.tagName === "SELECT" || e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
    if (e.key === "ArrowRight" || e.key === "PageDown") {
      e.preventDefault();
      scrollToScene(Math.min(10, (lastActiveScene || 1) + 1));
    } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
      e.preventDefault();
      scrollToScene(Math.max(1, (lastActiveScene || 1) - 1));
    }
  });

  if (!IS_SCREENSHOT) {
    window.addEventListener("scroll", () => {
      targetP = readScrollP();
      scheduleTick();
    }, { passive: true });
    window.addEventListener("resize", () => {
      targetP = readScrollP();
      scheduleTick();
    }, { passive: true });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        if (rafId !== 0) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else {
        targetP = readScrollP();
        scheduleTick();
      }
    });
  }

  function tick() {
    rafId = 0;
    if (IS_SCREENSHOT) {
      render(currentP);
      return;
    }
    const ease = REDUCED_MOTION ? 1 : 0.14;
    currentP += (targetP - currentP) * ease;
    if (Math.abs(targetP - currentP) < 0.0001) currentP = targetP;

    if (REDUCED_MOTION) {
      ptrX = ptrTargetX;
      ptrY = ptrTargetY;
    } else {
      ptrX += (ptrTargetX - ptrX) * 0.08;
      ptrY += (ptrTargetY - ptrY) * 0.08;
      if (Math.abs(ptrTargetX - ptrX) < 0.0005) ptrX = ptrTargetX;
      if (Math.abs(ptrTargetY - ptrY) < 0.0005) ptrY = ptrTargetY;
    }

    render(currentP);

    const needsNextFrame =
      currentP !== targetP ||
      (!REDUCED_MOTION && (ptrX !== ptrTargetX || ptrY !== ptrTargetY));
    if (needsNextFrame && !document.hidden) {
      rafId = requestAnimationFrame(tick);
    }
  }

  if (brandTopBtn) {
    brandTopBtn.addEventListener("click", () => {
      scrollToScene(1);
    });
  }

  // Native Dialog wiring
  const dlg = document.getElementById("details-dialog");
  const btnCloseDlg = document.getElementById("btn-close-details");
  const openBtns = document.querySelectorAll("[data-open-dossier]");
  if (dlg && btnCloseDlg) {
    openBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!dlg.open) dlg.showModal();
      });
    });
    btnCloseDlg.addEventListener("click", () => dlg.close());
    dlg.addEventListener("click", (e) => {
      if (e.target === dlg) dlg.close();
    });
  }

  // ============================================================
  // REAL IPHONE SCREENSHOT SWITCHER (ZH / EN / JA)
  // ============================================================
  let currentPhoneLang = "en";

  function syncAllScenePhones() {
    document.querySelectorAll("img[data-scene-phone]").forEach((img) => {
      const screen = img.getAttribute("data-screen");
      const nextSrc = `./assets/phones-v112/${currentPhoneLang}_${screen}.webp?v=${ASSET_VERSION}`;
      if (img.getAttribute("src") !== nextSrc) {
        img.setAttribute("src", nextSrc);
      }
    });
  }

  document.querySelectorAll("button[data-pick-screen]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const sceneNum = btn.getAttribute("data-target-scene");
      const screen = btn.getAttribute("data-pick-screen");
      const img = document.querySelector(`img[data-scene-phone="${sceneNum}"]`);
      if (!img || !screen) return;
      document.querySelectorAll(`button[data-target-scene="${sceneNum}"]`).forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", active ? "true" : "false");
      });
      img.setAttribute("data-screen", screen);
      img.setAttribute("src", `./assets/phones-v112/${currentPhoneLang}_${screen}.webp?v=${ASSET_VERSION}`);
    });
  });

  // ============================================================
  // 30-LOCALE ADAPTIVE I18N + RTL
  // ============================================================
  const RTL_LANGS = { ar: true, he: true };
  const localeCache = {};
  let pendingLangReq = 0;

  function normalizeLang(raw) {
    if (!raw) return null;
    const s = String(raw).trim().toLowerCase().replace(/_/g, "-");
    if (s === "zh-hant" || s === "zh-tw" || s === "zh-hk" || s === "zh-mo" || s.startsWith("zh-hant-")) return "zh-Hant";
    if (s === "zh-hans" || s === "zh-cn" || s === "zh-sg" || s === "zh" || s.startsWith("zh-")) return "zh-Hans";
    if (s === "pt-br" || s.startsWith("pt-br-")) return "pt-BR";
    if (s === "pt-pt" || s === "pt" || s.startsWith("pt-")) return "pt-PT";
    if (s === "no" || s === "nb" || s === "nn" || s.startsWith("nb-") || s.startsWith("nn-") || s.startsWith("no-")) return "nb";
    if (s === "iw" || s === "he" || s.startsWith("he-") || s.startsWith("iw-")) return "he";
    if (s === "in" || s === "id" || s.startsWith("id-") || s.startsWith("in-")) return "id";
    const simple = ["ar", "cs", "da", "de", "el", "en", "es", "fi", "fr", "hu", "it", "ja", "ko", "ms", "nl", "pl", "ro", "ru", "sv", "th", "tr", "uk", "vi"];
    for (const code of simple) {
      if (s === code || s.startsWith(code + "-")) return code;
    }
    return null;
  }

  function detectLang() {
    const q = normalizeLang(params.get("lang"));
    if (q) return q;
    try {
      const saved = normalizeLang(window.localStorage.getItem("orchid_archive_lang"));
      if (saved) return saved;
    } catch (_) {}
    const langs = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || "en"];
    for (const l of langs) {
      const m = normalizeLang(l);
      if (m) return m;
    }
    return "en";
  }

  const NBSP = "\u00A0";
  const NNBSP = "\u202F";

  // Locale-native publishing micro-typography rules (Imprimerie Nationale, Polish sierotki,
  // Czech/Russian/Ukrainian hanging prepositions, number+unit binding, and zero-widow last pair).
  function applyLocaleMicroTypography(lang, text, isHeading) {
    let s = text;
    // 1) French orthotypographie: thin non-breaking space before : ; ? and inside « »
    if (lang === "fr") {
      s = s.replace(/\s+([:;?])/g, `${NNBSP}$1`);
      s = s.replace(/«\s*/g, `«${NNBSP}`).replace(/\s*»/g, `${NNBSP}»`);
    }
    // 2) Slavic & Central European: never leave 1-letter (or short) prepositions/conjunctions hanging at line end
    if (lang === "pl") {
      s = s.replace(/(^|[\s(„«])([aAiIoOuUwWzZ])\s+/g, `$1$2${NBSP}`);
    } else if (lang === "cs") {
      s = s.replace(/(^|[\s(„«])([aAiIkKoOsSuUvVzZ])\s+/g, `$1$2${NBSP}`);
    } else if (lang === "ru") {
      s = s.replace(/(^|[\s(«])(в|и|к|о|с|у|а|я|на|по|из|от|до|за|не|ни|но|во|со|об|ко)\s+/gi, `$1$2${NBSP}`);
    } else if (lang === "uk") {
      s = s.replace(/(^|[\s(«])(в|у|і|й|з|о|а|та|на|по|до|за|не|ні|зі|із|від)\s+/gi, `$1$2${NBSP}`);
    } else if (lang === "hu") {
      s = s.replace(/(^|[\s(„])(a|az|és|is)\s+/gi, `$1$2${NBSP}`);
    } else if (lang === "ro") {
      s = s.replace(/(^|[\s(„])(a|o|e|și|cu|în|de|la|pe|un)\s+/gi, `$1$2${NBSP}`);
    }
    // 3) Bind numbers with units/nouns & brand abbreviations (300 DPI, iOS 17+, Kew WCVP, 20 orchids)
    s = s.replace(/\b(\d[\d.,\u00A0]*)\s+([^\s.,;:!?()]{1,12})/g, `$1${NBSP}$2`);
    s = s.replace(/\b(iOS|iPhone|Kew|SHA-256)\s+(\S+)/g, `$1${NBSP}$2`);

    // 4) Zero single-word widows on the last line for all spaced scripts (Latin, Cyrillic, Greek, Korean, Arabic, Hebrew)
    if (lang !== "zh-Hans" && lang !== "zh-Hant" && lang !== "ja" && lang !== "th") {
      const words = s.split(" ");
      const minWords = isHeading ? 3 : 4;
      if (words.length >= minWords) {
        const last = words[words.length - 1];
        const prev = words[words.length - 2];
        // Bind last two words only when combined length stays graceful (< 22 chars) so narrow columns never overflow
        if ((prev.length + last.length) <= 22) {
          words.splice(words.length - 2, 2, `${prev}${NBSP}${last}`);
          s = words.join(" ");
        }
      }
    }
    return s;
  }

  function setSafeNoOrphanText(node, text, tailChars) {
    const chars = Array.from(text);
    if (chars.length < tailChars + 5) {
      node.textContent = text;
      return;
    }
    const splitAt = chars.length - tailChars;
    node.textContent = "";
    node.appendChild(document.createTextNode(chars.slice(0, splitAt).join("")));
    const tail = document.createElement("span");
    tail.className = "nowrap-tail";
    tail.textContent = chars.slice(splitAt).join("");
    node.appendChild(tail);
  }

  function renderDict(lang, dict, persist) {
    document.documentElement.lang = lang;
    document.documentElement.dir = RTL_LANGS[lang] ? "rtl" : "ltr";
    if (dict.title) document.title = dict.title;
    const isCJK = lang === "zh-Hans" || lang === "zh-Hant" || lang === "ja";
    document.querySelectorAll("[data-i18n]").forEach((node) => {
      const key = node.getAttribute("data-i18n");
      if (Object.prototype.hasOwnProperty.call(dict, key)) {
        const val = dict[key];
        const isBody = node.matches(".copy-block p, .module-card p, .price-card p, .contrast-card p, .credits-bar");
        const isHead = node.matches(".copy-block h2, .module-card h5, .price-card h5, .contrast-card h5");
        const isMetric = node.matches(".metric-val, .metric-lbl");
        if (isCJK && isBody) {
          setSafeNoOrphanText(node, val, 6);
        } else if (isCJK && isHead) {
          setSafeNoOrphanText(node, val, 4);
        } else if (isCJK && isMetric) {
          setSafeNoOrphanText(node, val, 4);
        } else if (isBody || isHead || isMetric) {
          node.textContent = applyLocaleMicroTypography(lang, val, isHead || isMetric);
        } else {
          node.textContent = val;
        }
      }
    });
    currentPhoneLang = (lang === "zh-Hans" || lang === "zh-Hant") ? "zh" : (lang === "ja" ? "ja" : "en");
    syncAllScenePhones();
    const sel = document.getElementById("lang-select");
    if (sel && sel.value !== lang) sel.value = lang;
    document.querySelectorAll('a[href^="./privacy.html"], a[href^="./support.html"]').forEach((a) => {
      const base = a.getAttribute("href").split("?")[0];
      a.setAttribute("href", `${base}?lang=${encodeURIComponent(lang)}`);
    });
    if (persist) {
      try { window.localStorage.setItem("orchid_archive_lang", lang); } catch (_) {}
    }
  }

  function loadLocale(lang, persist, options) {
    const opts = options || {};
    const req = ++pendingLangReq;
    if (localeCache[lang]) {
      renderDict(lang, localeCache[lang], persist);
      return Promise.resolve({ ok: true, lang });
    }
    return fetch(`./locales/${lang}.json?v=${ASSET_VERSION}`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((d) => {
        localeCache[lang] = d;
        if (req === pendingLangReq) {
          renderDict(lang, d, persist);
          return { ok: true, lang };
        }
        return { ok: false, stale: true, lang };
      })
      .catch((err) => {
        console.warn(`[orchid] Failed to load locale "${lang}":`, err);
        if (req !== pendingLangReq) {
          return { ok: false, stale: true, lang };
        }
        if (opts.fallbackToEn && lang !== "en") {
          return loadLocale("en", false, { fallbackToEn: false });
        }
        return { ok: false, lang, error: err };
      });
  }

  const langSel = document.getElementById("lang-select");
  if (langSel) {
    langSel.addEventListener("change", () => {
      const prevLang = document.documentElement.lang || "en";
      const next = normalizeLang(langSel.value) || "en";
      loadLocale(next, true, { fallbackToEn: false }).then((res) => {
        if (res && res.ok) {
          try {
            const u = new URL(window.location.href);
            u.searchParams.set("lang", res.lang);
            window.history.replaceState({}, "", u.toString());
          } catch (_) {}
        } else if (!res || !res.stale) {
          langSel.value = document.documentElement.lang || prevLang;
        }
      });
    });
  }

  const initialLang = detectLang();
  const localeReady = loadLocale(initialLang, false, { fallbackToEn: true });

  function waitImgLoaded(img, maxMs) {
    return new Promise((resolve) => {
      if (img.complete && img.naturalWidth > 0) return resolve();
      const done = () => resolve();
      img.addEventListener("load", done, { once: true });
      img.addEventListener("error", done, { once: true });
      setTimeout(done, maxMs || 1500);
    });
  }

  function waitHeroFont(maxMs) {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return Promise.race([
      document.fonts.load("400 1em OrchidHeroSerif").catch(() => {}),
      new Promise((r) => setTimeout(r, maxMs || 900)),
    ]);
  }

  localeReady.then(() => {
    const bootImgs = IS_SCREENSHOT
      ? Array.from(document.querySelectorAll("img"))
      : [els.s1Scene];
    return Promise.all([
      Promise.all(bootImgs.map((img) => waitImgLoaded(img, IS_SCREENSHOT ? 4500 : 1500))),
      IS_SCREENSHOT
        ? (document.fonts ? document.fonts.ready.catch(() => {}) : Promise.resolve())
        : waitHeroFont(900),
    ]);
  }).then(() => {
    const hasExplicitTarget =
      (QA_SCENE !== null && SCENE_ANCHOR_P[QA_SCENE] !== undefined) ||
      (QA_P !== null && Number.isFinite(QA_P));

    if (!IS_SCREENSHOT) {
      if (hasExplicitTarget) {
        const maxScroll = Math.max(1, scrollTrack.offsetHeight - window.innerHeight);
        window.scrollTo({ top: Math.round(initialP * maxScroll), behavior: "auto" });
        targetP = initialP;
        currentP = initialP;
      } else {
        targetP = readScrollP();
        currentP = targetP;
      }
    }

    render(currentP);

    if (IS_SCREENSHOT) {
      loader.style.display = "none";
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          document.body.id = "screenshot-ready";
        });
      });
    } else {
      loader.classList.add("is-ready");
      for (const img of layerImgs) {
        if (img.decode) img.decode().catch(() => {});
      }
      if (currentP !== targetP) scheduleTick();
    }
  });
})();
