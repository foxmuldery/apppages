(function () {
  "use strict";

  const params = new URLSearchParams(window.location.search);
  const IS_SCREENSHOT = params.get("screenshot") === "1";
  const QA_P = params.has("p") ? parseFloat(params.get("p")) : null;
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

  // DOM refs
  const loader = document.getElementById("stage-loader");
  const header = document.getElementById("corner-header");
  const brandTopBtn = document.getElementById("brand-top-btn");
  const scrollTrack = document.getElementById("scroll-track");

  const scenes = {
    1: document.getElementById("scene-1"),
    2: document.getElementById("scene-2"),
    3: document.getElementById("scene-3"),
    4: document.getElementById("scene-4"),
    5: document.getElementById("scene-5"),
  };

  const els = {
    s1Scene: document.getElementById("s1-scene"),
    s1Title: document.getElementById("s1-title-wrap"),
    s1Mid: document.getElementById("s1-mid"),
    s1Near: document.getElementById("s1-near"),

    s2Scene: document.getElementById("s2-scene"),
    s2Phone: document.getElementById("s2-phone-wrap"),
    s2Mid: document.getElementById("s2-mid"),
    s2Near: document.getElementById("s2-near"),
    s2Copy: document.getElementById("s2-copy"),

    wipePillar: document.getElementById("wipe-pillar"),

    s3Scene: document.getElementById("s3-scene"),
    s3Phone: document.getElementById("s3-phone-wrap"),
    s3Mid: document.getElementById("s3-mid"),
    s3Near: document.getElementById("s3-near"),
    s3Copy: document.getElementById("s3-copy"),

    wipeBeam: document.getElementById("wipe-beam"),

    s4Scene: document.getElementById("s4-scene"),
    s4Phone: document.getElementById("s4-phone-wrap"),
    s4Mid: document.getElementById("s4-mid"),
    s4Near: document.getElementById("s4-near"),
    s4Copy: document.getElementById("s4-copy"),

    doorLeft: document.getElementById("wipe-door-left"),
    doorRight: document.getElementById("wipe-door-right"),

    s5Scene: document.getElementById("s5-scene"),
    s5Near: document.getElementById("s5-near"),
    s5Copy: document.getElementById("s5-copy"),
  };

  const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
  const invLerp = (a, b, v) => clamp01((v - a) / (b - a));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (t) => t * t * (3 - 2 * t);

  // Pointer Parallax State (disabled on coarse pointers, reduced motion, or screenshot mode)
  let ptrTargetX = 0, ptrTargetY = 0;
  let ptrX = 0, ptrY = 0;
  if (!COARSE_POINTER && !REDUCED_MOTION && !IS_SCREENSHOT) {
    window.addEventListener("pointermove", (e) => {
      ptrTargetX = (e.clientX / window.innerWidth - 0.5) * 2;
      ptrTargetY = (e.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true });
  }

  let currentP = QA_P !== null && Number.isFinite(QA_P) ? clamp01(QA_P) : 0;
  let targetP = currentP;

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
    } else {
      el.classList.remove("is-visible");
      el.style.opacity = "0";
    }
  }

  // Pure reversible render function of scroll progress p in [0, 1]
  function render(p) {
    const px = REDUCED_MOTION ? 0 : ptrX;
    const py = REDUCED_MOTION ? 0 : ptrY;

    // 0. Corner Header: hidden throughout cover, revealed cleanly once inside Scene 2 dark conservatory
    const showHeader = p >= 0.19;
    if (showHeader) {
      header.classList.remove("is-hidden");
      header.removeAttribute("inert");
    } else {
      header.classList.add("is-hidden");
      header.setAttribute("inert", "");
    }

    // ------------------------------------------------------------
    // SCENE 1 (0.00 -> 0.222) + TRANSITION 1: Archway Threshold Push-Through (0.14 -> 0.22)
    // Zero double-exposure ghosting AND zero geometric mask seam:
    // s1-scene dips cleanly into obsidian shadow under the zooming iron archway (0.14 -> 0.164),
    // then s2 emerges strictly after s1-scene reaches 0 (0.164 -> 0.198) while s1-near passes the lens.
    // ------------------------------------------------------------
    const s1On = p < 0.222;
    setSceneActive(1, s1On);
    if (s1On) {
      const tBeat1 = invLerp(0.0, 0.14, p);
      const tTrans1 = smoothstep(invLerp(0.14, 0.22, p));

      const s1SceneScale = REDUCED_MOTION ? 1.04 : lerp(1.04, 1.18, tBeat1) + tTrans1 * 0.18;
      els.s1Scene.style.transform = `translate3d(${(-px * 8).toFixed(1)}px, ${(-py * 5).toFixed(1)}px, 0) scale(${s1SceneScale.toFixed(3)})`;
      els.s1Scene.style.opacity = String((1 - smoothstep(invLerp(0.14, 0.164, p))).toFixed(3));

      // Monumental Z-Sandwiched Title holds full brightness through p=0.085, then clears before Scene 2
      const titleOut = smoothstep(invLerp(0.085, 0.142, p));
      const titleY = REDUCED_MOTION ? 0 : lerp(0, -68, titleOut);
      els.s1Title.style.transform = `translate3d(${(-px * 14).toFixed(1)}px, ${(titleY - py * 8).toFixed(1)}px, 0)`;
      els.s1Title.style.opacity = String((1 - titleOut).toFixed(3));

      // s1-mid white Phalaenopsis: grounded at bottom (+6.5%), clears completely off-bottom by p = 0.145
      const midExit = smoothstep(invLerp(0.085, 0.145, p));
      const midScale = REDUCED_MOTION ? 1.0 : lerp(1.0, 1.16, tBeat1) + midExit * 0.35;
      const midY = REDUCED_MOTION ? 6.5 : lerp(6.5, 14, tBeat1) + midExit * 52;
      els.s1Mid.style.transform = `translate3d(${(px * 18).toFixed(1)}px, ${midY.toFixed(2)}%, 0) scale(${midScale.toFixed(3)})`;
      els.s1Mid.style.opacity = String((1 - smoothstep(invLerp(0.12, 0.145, p))).toFixed(3));

      // s1-near Victorian iron archway (lives above S1 & S2): zooms past the lens cleanly
      const archScale = REDUCED_MOTION ? 1.02 : lerp(1.02, 1.10, tBeat1) + tTrans1 * 2.15;
      els.s1Near.style.visibility = "visible";
      els.s1Near.style.transform = `translate3d(${(px * 26).toFixed(1)}px, ${(py * 16).toFixed(1)}px, 0) scale(${archScale.toFixed(3)})`;
      els.s1Near.style.opacity = String((1 - smoothstep(invLerp(0.192, 0.222, p))).toFixed(3));
      setFilterClean(els.s1Near, REDUCED_MOTION ? 0 : tTrans1 * 9);
    } else {
      els.s1Near.style.visibility = "hidden";
      setFilterClean(els.s1Near, 0);
    }

    // ------------------------------------------------------------
    // SCENE 2 (0.164 -> 0.455) — Strictly activates after s1-scene reaches 0 (zero ghosting, zero cutout seam)
    // ------------------------------------------------------------
    const s2On = p >= 0.164 && p < 0.455;
    setSceneActive(2, s2On);
    if (s2On) {
      const tEnter2 = smoothstep(invLerp(0.164, 0.198, p));
      const tBeat2 = invLerp(0.22, 0.37, p);
      scenes[2].style.opacity = String(tEnter2.toFixed(3));
      scenes[2].style.zIndex = "12";
      scenes[2].style.clipPath = "none";

      const sc2 = REDUCED_MOTION ? 1.06 : lerp(1.12, 1.04, tEnter2) + tBeat2 * 0.06;
      const panX2 = REDUCED_MOTION ? 0 : lerp(1.5, -2.5, tBeat2);
      els.s2Scene.style.transform = `translate3d(${(panX2 - px * 0.6).toFixed(2)}%, ${(-py * 0.4).toFixed(2)}%, 0) scale(${sc2.toFixed(3)})`;

      const phoneY2 = REDUCED_MOTION ? -50 : lerp(-44, -54, tBeat2);
      els.s2Phone.style.transform = `translate3d(${(px * 12).toFixed(1)}px, ${phoneY2.toFixed(2)}%, 0)`;
      els.s2Phone.style.opacity = String(smoothstep(invLerp(0.185, 0.23, p)).toFixed(3));

      // Grounded bottom-right Cattleya pot (+13% outward tuck so petals frame lower-right corner of phone cleanly)
      const midX2 = REDUCED_MOTION ? 5 : lerp(7, 2, tBeat2);
      els.s2Mid.style.transform = `translate3d(${(midX2 + px * 1.1).toFixed(2)}%, 13%, 0) scale(1.02)`;

      // Right-anchored hanging aerial roots & leaves
      const nearX2 = REDUCED_MOTION ? 2 : lerp(4, -2, tBeat2);
      els.s2Near.style.transform = `translate3d(${(nearX2 + px * 1.8).toFixed(2)}%, ${(-2 + py * 0.9).toFixed(2)}%, 0) scale(1.06)`;

      const copyAlpha2 = smoothstep(invLerp(0.19, 0.24, p)) * (1 - smoothstep(invLerp(0.36, 0.39, p)));
      setCopyAlpha(els.s2Copy, copyAlpha2);
    } else {
      setCopyAlpha(els.s2Copy, 0);
    }

    // ------------------------------------------------------------
    // TRANSITION 2: Solid Vertical Pillar Wipe (0.37 -> 0.45)
    // Incoming Scene 3 is strictly clip-path masked inside pillar's opaque spine!
    // ------------------------------------------------------------
    const tWipe2 = invLerp(0.37, 0.45, p);
    const wipe2Active = p >= 0.37 && p < 0.452;
    if (wipe2Active) {
      const w = smoothstep(tWipe2);
      // Pillar sweeps Right (+60%) -> Left (-60%) across viewport
      const pillarTx = lerp(60, -60, w);
      els.wipePillar.style.visibility = "visible";
      els.wipePillar.style.transform = `translate3d(${pillarTx.toFixed(2)}%, 0, 0) scale(1.06)`;
      // Solid spine center is at 50% + pillarTx%
      const revealLeftPct = clamp01((50 + pillarTx) / 100) * 100;
      scenes[3].style.clipPath = `inset(0 0 0 ${revealLeftPct.toFixed(2)}%)`;
    } else {
      els.wipePillar.style.visibility = "hidden";
    }

    // ------------------------------------------------------------
    // SCENE 3 (0.37 -> 0.67) — Strictly activates at wipe boundary (zero pre-flash!)
    // ------------------------------------------------------------
    const s3On = p >= 0.37 && p < 0.675;
    setSceneActive(3, s3On);
    if (s3On) {
      scenes[3].style.zIndex = "14";
      if (!wipe2Active) scenes[3].style.clipPath = "none";

      const tBeat3 = invLerp(0.45, 0.59, p);
      const tTrans3 = smoothstep(invLerp(0.59, 0.67, p));

      const sc3 = REDUCED_MOTION ? 1.06 : lerp(1.05, 1.12, tBeat3);
      const panX3 = REDUCED_MOTION ? 0 : lerp(-2, 2.5, tBeat3);
      els.s3Scene.style.transform = `translate3d(${(panX3 - px * 0.6).toFixed(2)}%, ${(-py * 0.4).toFixed(2)}%, 0) scale(${sc3.toFixed(3)})`;

      const phoneY3 = REDUCED_MOTION ? -46 : lerp(-42, -50, tBeat3);
      els.s3Phone.style.transform = `translate3d(${(px * 12).toFixed(1)}px, ${phoneY3.toFixed(2)}%, 0)`;

      // Grounded bottom-left Paphiopedilum Maudiae tucked outward-left so 3D Flower Nebula shines cleanly
      const midX3 = REDUCED_MOTION ? -7 : lerp(-9, -4, tBeat3);
      els.s3Mid.style.transform = `translate3d(${(midX3 + px * 1.1).toFixed(2)}%, 10%, 0) scale(1.02)`;

      // Overhead top-anchored foliage canopy sits cleanly above the iPhone bezel & lifts off-top on Transition 3
      const liftY3 = REDUCED_MOTION ? -14 - tTrans3 * 45 : lerp(-13, -17, tBeat3) - tTrans3 * 48;
      els.s3Near.style.transform = `translate3d(${(px * 1.6).toFixed(2)}%, ${liftY3.toFixed(2)}%, 0) scale(1.05)`;

      const copyAlpha3 = smoothstep(invLerp(0.43, 0.48, p)) * (1 - smoothstep(invLerp(0.57, 0.60, p)));
      setCopyAlpha(els.s3Copy, copyAlpha3);
    } else {
      setCopyAlpha(els.s3Copy, 0);
    }

    // ------------------------------------------------------------
    // TRANSITION 3: Solid Horizontal Conservatory Crossbeam Wipe (0.59 -> 0.67)
    // Scene 4 clip-path seam stays strictly hidden inside the opaque center of wipe-beam!
    // ------------------------------------------------------------
    const wipe3Active = p >= 0.59 && p < 0.672;
    let beamTopInset = 0;
    if (wipe3Active) {
      const w3 = smoothstep(invLerp(0.59, 0.67, p));
      const beamTy = lerp(65, -65, w3);
      els.wipeBeam.style.visibility = "visible";
      els.wipeBeam.style.transform = `translate3d(0, ${beamTy.toFixed(2)}%, 0) scale(1.06)`;
      beamTopInset = clamp01((50 + beamTy) / 100) * 100;
    } else {
      els.wipeBeam.style.visibility = "hidden";
    }

    // ------------------------------------------------------------
    // SCENE 4 (0.59 -> 0.86) — Cleanly masked behind horizontal crossbeam during Transition 3
    // ------------------------------------------------------------
    const s4On = p >= 0.59 && p < 0.86;
    setSceneActive(4, s4On);
    if (s4On) {
      scenes[4].style.zIndex = "16";
      if (wipe3Active) {
        scenes[4].style.clipPath = `inset(${beamTopInset.toFixed(2)}% 0 0 0)`;
      } else {
        scenes[4].style.clipPath = "none";
      }

      const tBeat4 = invLerp(0.67, 0.81, p);
      const sc4 = REDUCED_MOTION ? 1.06 : lerp(1.05, 1.12, tBeat4);
      const panX4 = REDUCED_MOTION ? 0 : lerp(2, -2.5, tBeat4);
      els.s4Scene.style.transform = `translate3d(${(panX4 - px * 0.6).toFixed(2)}%, ${(-py * 0.4).toFixed(2)}%, 0) scale(${sc4.toFixed(3)})`;

      const phoneY4 = REDUCED_MOTION ? -50 : lerp(-46, -54, tBeat4);
      els.s4Phone.style.transform = `translate3d(${(px * 12).toFixed(1)}px, ${phoneY4.toFixed(2)}%, 0)`;

      // Grounded bottom-right Cymbidium tucked outward-right so widgets screen stays clean
      const midX4 = REDUCED_MOTION ? 6 : lerp(8, 3, tBeat4);
      els.s4Mid.style.transform = `translate3d(${(midX4 + px * 1.1).toFixed(2)}%, 12%, 0) scale(1.02)`;

      // Bottom-left terracotta & Cymbidium tips
      const nearX4 = REDUCED_MOTION ? -2 : lerp(-4, 1, tBeat4);
      els.s4Near.style.transform = `translate3d(${(nearX4 + px * 1.8).toFixed(2)}%, 6%, 0) scale(1.04)`;

      const copyAlpha4 = smoothstep(invLerp(0.66, 0.70, p)) * (1 - smoothstep(invLerp(0.79, 0.815, p)));
      setCopyAlpha(els.s4Copy, copyAlpha4);
    } else {
      setCopyAlpha(els.s4Copy, 0);
    }

    // ------------------------------------------------------------
    // TRANSITION 4: Symmetrical Parting Conservatory French Doors (0.81 -> 0.90)
    // Doors close tightly at 0.855, swap S4 -> S5 cleanly behind closed seam, then part open!
    // ------------------------------------------------------------
    const doorsActive = p >= 0.81 && p <= 0.905;
    if (doorsActive) {
      let doorTravel; // 0 = closed meeting tightly at center, 56 = completely offscreen
      if (p < 0.855) {
        const tClose = smoothstep(invLerp(0.81, 0.852, p));
        doorTravel = lerp(56, 0, tClose);
      } else {
        const tOpen = smoothstep(invLerp(0.858, 0.905, p));
        doorTravel = lerp(0, 56, tOpen);
      }
      els.doorLeft.style.visibility = "visible";
      els.doorRight.style.visibility = "visible";
      // Scale 1.09 guarantees solid edge-to-edge seal with zero gap around outer border
      els.doorLeft.style.transform = `translate3d(${(-doorTravel).toFixed(2)}%, 0, 0) scale(1.09)`;
      els.doorRight.style.transform = `translate3d(${(doorTravel).toFixed(2)}%, 0, 0) scale(1.09)`;
    } else {
      els.doorLeft.style.visibility = "hidden";
      els.doorRight.style.visibility = "hidden";
    }

    // ------------------------------------------------------------
    // SCENE 5: TWILIGHT SANCTUARY FINALE (0.855 -> 1.00)
    // ------------------------------------------------------------
    const s5On = p >= 0.855;
    setSceneActive(5, s5On);
    if (s5On) {
      scenes[5].style.zIndex = "18";
      const tBeat5 = invLerp(0.86, 1.0, p);
      const sc5 = REDUCED_MOTION ? 1.04 : lerp(1.10, 1.03, tBeat5);
      els.s5Scene.style.transform = `translate3d(${(-px * 0.5).toFixed(2)}%, ${(-py * 0.4).toFixed(2)}%, 0) scale(${sc5.toFixed(3)})`;

      const nearScale5 = REDUCED_MOTION ? 1.02 : lerp(1.10, 1.02, tBeat5);
      els.s5Near.style.transform = `translate3d(${(px * 1.4).toFixed(2)}%, ${(py * 0.9).toFixed(2)}%, 0) scale(${nearScale5.toFixed(3)})`;

      const copyAlpha5 = smoothstep(invLerp(0.885, 0.92, p));
      setCopyAlpha(els.s5Copy, copyAlpha5);
    } else {
      setCopyAlpha(els.s5Copy, 0);
    }
  }

  function readScrollP() {
    const maxScroll = Math.max(1, scrollTrack.offsetHeight - window.innerHeight);
    return clamp01(window.scrollY / maxScroll);
  }

  if (!IS_SCREENSHOT) {
    window.addEventListener("scroll", () => {
      targetP = readScrollP();
    }, { passive: true });
  }

  function tick() {
    if (IS_SCREENSHOT) {
      render(currentP);
      return;
    }
    const ease = REDUCED_MOTION ? 1 : 0.14;
    currentP += (targetP - currentP) * ease;
    if (Math.abs(targetP - currentP) < 0.0001) currentP = targetP;

    ptrX += (ptrTargetX - ptrX) * 0.08;
    ptrY += (ptrTargetY - ptrY) * 0.08;

    render(currentP);
    requestAnimationFrame(tick);
  }

  // Brand return-to-top
  if (brandTopBtn) {
    brandTopBtn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: REDUCED_MOTION ? "auto" : "smooth" });
    });
  }

  // Native Dialog wiring (triggered from both header quick-button and finale button)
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
  // 30-LOCALE ADAPTIVE I18N + RTL + LOCALIZED IPHONE SWAP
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

  function renderDict(lang, dict, persist) {
    document.documentElement.lang = lang;
    document.documentElement.dir = RTL_LANGS[lang] ? "rtl" : "ltr";
    if (dict.title) document.title = dict.title;
    document.querySelectorAll("[data-i18n]").forEach((node) => {
      const key = node.getAttribute("data-i18n");
      if (Object.prototype.hasOwnProperty.call(dict, key)) {
        node.textContent = dict[key];
      }
    });
    const regionNote = document.getElementById("store-region-note");
    if (regionNote) {
      const txt = dict.store_region_note || "";
      regionNote.textContent = txt;
      regionNote.style.display = txt ? "" : "none";
    }
    const phoneSet = (lang === "zh-Hans" || lang === "zh-Hant") ? "zh" : (lang === "ja" ? "ja" : "en");
    document.querySelectorAll("[data-phone-role]").forEach((img) => {
      const role = img.getAttribute("data-phone-role");
      const nextSrc = `./assets/phones/phone-${role}-${phoneSet}.webp`;
      if (img.getAttribute("src") !== nextSrc) img.setAttribute("src", nextSrc);
    });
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

  function loadLocale(lang, persist) {
    const req = ++pendingLangReq;
    if (localeCache[lang]) {
      renderDict(lang, localeCache[lang], persist);
      return Promise.resolve();
    }
    return fetch(`./locales/${lang}.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((d) => {
        localeCache[lang] = d;
        if (req === pendingLangReq) renderDict(lang, d, persist);
      })
      .catch(() => {});
  }

  const langSel = document.getElementById("lang-select");
  if (langSel) {
    langSel.addEventListener("change", () => {
      const next = normalizeLang(langSel.value) || "en";
      loadLocale(next, true);
      try {
        const u = new URL(window.location.href);
        u.searchParams.set("lang", next);
        window.history.replaceState({}, "", u.toString());
      } catch (_) {}
    });
  }

  // ============================================================
  // BOOT GATE & PLAYWRIGHT QA READINESS HOOK
  // ============================================================
  const initialLang = detectLang();
  const localeReady = loadLocale(initialLang, false);

  function waitImgLoaded(img) {
    return new Promise((resolve) => {
      if (img.complete && img.naturalWidth > 0) return resolve();
      const done = () => resolve();
      img.addEventListener("load", done, { once: true });
      img.addEventListener("error", done, { once: true });
      setTimeout(done, 4500);
    });
  }

  const bootImgs = IS_SCREENSHOT
    ? Array.from(document.querySelectorAll("img"))
    : [els.s1Scene, els.s1Mid, els.s1Near];

  Promise.all([
    Promise.all(bootImgs.map(waitImgLoaded)),
    localeReady,
    document.fonts ? document.fonts.ready.catch(() => {}) : Promise.resolve(),
  ]).then(() => {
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
      // Asynchronously warm-decode remaining 4K textures after Beat 0 boots
      for (const img of layerImgs) {
        if (img.decode) img.decode().catch(() => {});
      }
      requestAnimationFrame(tick);
    }
  });
})();
