(function () {
  var STORAGE_KEY = 'foxlaoy_apps_lang';

  function normalize(value) {
    var v = String(value || '').toLowerCase().replace(/_/g, '-').trim();
    if (!v) return null;
    if (v.indexOf('zh') === 0 || v.indexOf('yue') === 0) return 'zh';
    if (v.indexOf('en') === 0) return 'en';
    return null;
  }

  function detectLang() {
    try {
      var params = new URLSearchParams(window.location.search);
      var forced = normalize(params.get('lang'));
      if (forced) return forced;
    } catch (_) {}

    try {
      var saved = normalize(window.localStorage.getItem(STORAGE_KEY));
      if (saved) return saved;
    } catch (_) {}

    try {
      var langs =
        navigator.languages && navigator.languages.length
          ? navigator.languages
          : [navigator.language];
      for (var i = 0; i < langs.length; i++) {
        var tag = String(langs[i] || '').toLowerCase().replace(/_/g, '-').trim();
        if (!tag) continue;
        if (tag.indexOf('zh') === 0 || tag.indexOf('yue') === 0) return 'zh';
        return 'en';
      }
    } catch (_) {}

    return 'en';
  }

  function syncAttributes(lang) {
    var nodes = document.querySelectorAll(
      '[data-zh-aria],[data-en-aria],[data-zh-placeholder],[data-en-placeholder],[data-zh-alt],[data-en-alt],[data-zh-title],[data-en-title]'
    );
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var aria = el.getAttribute(lang === 'en' ? 'data-en-aria' : 'data-zh-aria');
      if (aria !== null) el.setAttribute('aria-label', aria);
      var ph = el.getAttribute(
        lang === 'en' ? 'data-en-placeholder' : 'data-zh-placeholder'
      );
      if (ph !== null) el.setAttribute('placeholder', ph);
      var alt = el.getAttribute(lang === 'en' ? 'data-en-alt' : 'data-zh-alt');
      if (alt !== null) el.setAttribute('alt', alt);
      var ttl = el.getAttribute(lang === 'en' ? 'data-en-title' : 'data-zh-title');
      if (ttl !== null) el.setAttribute('title', ttl);
    }
  }

  function syncMeta(lang) {
    var meta = window.FOXLAOY_PAGE_META;
    if (!meta || !meta[lang]) return;
    var entry = meta[lang];
    if (entry.title) document.title = entry.title;
    if (entry.description) {
      var desc = document.querySelector('meta[name="description"]');
      if (desc) desc.setAttribute('content', entry.description);
      var ogDesc = document.querySelector('meta[property="og:description"]');
      if (ogDesc) ogDesc.setAttribute('content', entry.description);
    }
    if (entry.ogTitle || entry.title) {
      var ogTitle = document.querySelector('meta[property="og:title"]');
      if (ogTitle) ogTitle.setAttribute('content', entry.ogTitle || entry.title);
    }
  }

  function syncToggles(lang) {
    var btns = document.querySelectorAll('[data-lang-toggle]');
    for (var i = 0; i < btns.length; i++) {
      var btn = btns[i];
      var zhPart = btn.querySelector('[data-lang-opt="zh"]');
      var enPart = btn.querySelector('[data-lang-opt="en"]');
      if (zhPart && enPart) {
        zhPart.classList.toggle('is-active', lang === 'zh');
        enPart.classList.toggle('is-active', lang === 'en');
      } else {
        btn.textContent = lang === 'en' ? '中文' : 'EN';
      }
      btn.setAttribute(
        'aria-label',
        lang === 'en' ? '切换到中文' : 'Switch to English'
      );
      btn.setAttribute('title', lang === 'en' ? '切换到中文' : 'Switch to English');
    }
  }

  function applyLang(lang, opts) {
    var next = lang === 'zh' ? 'zh' : 'en';
    document.documentElement.dataset.lang = next;
    document.documentElement.lang = next === 'zh' ? 'zh-CN' : 'en';

    if (opts && opts.persist) {
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch (_) {}
      try {
        var url = new URL(window.location.href);
        if (url.searchParams.has('lang')) {
          url.searchParams.set('lang', next);
          window.history.replaceState(null, '', url.toString());
        }
      } catch (_) {}
    }

    syncMeta(next);
    syncAttributes(next);
    syncToggles(next);

    try {
      window.dispatchEvent(
        new CustomEvent('foxlaoy:langchange', { detail: { lang: next } })
      );
    } catch (_) {}
    return next;
  }

  function init() {
    var current = normalize(document.documentElement.dataset.lang) || detectLang();
    applyLang(current, { persist: false });

    document.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('[data-lang-toggle]') : null;
      if (!btn) return;
      var target = e.target.closest && e.target.closest('[data-lang-opt]');
      var desired = target ? target.getAttribute('data-lang-opt') : null;
      var now = document.documentElement.dataset.lang === 'zh' ? 'zh' : 'en';
      var next = desired && (desired === 'zh' || desired === 'en') ? desired : now === 'zh' ? 'en' : 'zh';
      applyLang(next, { persist: true });
    });
  }

  window.FoxlaoyI18n = {
    detect: detectLang,
    get: function () {
      return document.documentElement.dataset.lang === 'zh' ? 'zh' : 'en';
    },
    set: function (lang, opts) {
      return applyLang(lang, opts || { persist: true });
    },
    toggle: function () {
      return applyLang(this.get() === 'zh' ? 'en' : 'zh', { persist: true });
    },
    sync: function () {
      syncAttributes(this.get());
    },
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
