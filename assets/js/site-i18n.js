(function () {
  var STORAGE_KEY = 'foxlaoy_apps_lang';
  var SUPPORTED = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'];

  function normalize(value) {
    var v = String(value || '').toLowerCase().replace(/_/g, '-').trim();
    if (!v) return null;
    if (v.indexOf('ja') === 0) return 'ja';
    if (v.indexOf('ko') === 0) return 'ko';
    if (
      v.indexOf('yue') === 0 ||
      v.indexOf('hant') !== -1 ||
      /^zh-(tw|hk|mo)\b/.test(v)
    ) {
      return 'zh-TW';
    }
    if (v.indexOf('zh') === 0) return 'zh-CN';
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
        var hit = normalize(langs[i]);
        if (hit) return hit;
      }
    } catch (_) {}

    return 'en';
  }

  function getDict(lang) {
    var store = window.FOXLAOY_I18N;
    if (!store) return null;
    return store[lang] || store.en || store['zh-CN'] || null;
  }

  function applyTree(root, lang) {
    if (!root) return;
    var activeLang = normalize(lang) || getLang();
    var dict = getDict(activeLang);
    if (!dict) return;

    var nodes = root.querySelectorAll(
      '[data-i18n],[data-i18n-html],[data-i18n-placeholder],[data-i18n-aria],[data-i18n-alt],[data-i18n-title]'
    );
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var k;
      if ((k = el.getAttribute('data-i18n')) && dict[k] !== undefined) {
        el.textContent = dict[k];
      }
      if ((k = el.getAttribute('data-i18n-html')) && dict[k] !== undefined) {
        el.innerHTML = dict[k];
      }
      if ((k = el.getAttribute('data-i18n-placeholder')) && dict[k] !== undefined) {
        el.setAttribute('placeholder', dict[k]);
      }
      if ((k = el.getAttribute('data-i18n-aria')) && dict[k] !== undefined) {
        el.setAttribute('aria-label', dict[k]);
      }
      if ((k = el.getAttribute('data-i18n-alt')) && dict[k] !== undefined) {
        el.setAttribute('alt', dict[k]);
      }
      if ((k = el.getAttribute('data-i18n-title')) && dict[k] !== undefined) {
        el.setAttribute('title', dict[k]);
      }
    }
  }

  function syncMeta(lang) {
    var metaStore = window.FOXLAOY_PAGE_META;
    var dict = getDict(lang);
    var entry = (metaStore && metaStore[lang]) || null;
    var title = (entry && entry.title) || (dict && dict._title);
    var description = (entry && entry.description) || (dict && dict._description);
    var ogTitle = (entry && (entry.ogTitle || entry.title)) || (dict && (dict._ogTitle || dict._title));

    if (title) document.title = title;
    if (description) {
      var desc = document.querySelector('meta[name="description"]');
      if (desc) desc.setAttribute('content', description);
      var ogDesc = document.querySelector('meta[property="og:description"]');
      if (ogDesc) ogDesc.setAttribute('content', description);
    }
    if (ogTitle) {
      var ogT = document.querySelector('meta[property="og:title"]');
      if (ogT) ogT.setAttribute('content', ogTitle);
    }
  }

  function syncSwitches(lang) {
    var opts = document.querySelectorAll('[data-lang-opt]');
    for (var i = 0; i < opts.length; i++) {
      var opt = opts[i];
      var code = normalize(opt.getAttribute('data-lang-opt'));
      var active = code === lang;
      opt.classList.toggle('is-active', active);
      opt.setAttribute('aria-pressed', String(active));
    }
  }

  function getLang() {
    return normalize(document.documentElement.dataset.lang) || detectLang();
  }

  function applyLang(lang, opts) {
    var next = normalize(lang) || 'en';
    document.documentElement.dataset.lang = next;
    document.documentElement.lang = next;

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
    applyTree(document, next);
    syncSwitches(next);
    document.documentElement.removeAttribute('data-i18n-pending');

    try {
      window.dispatchEvent(
        new CustomEvent('foxlaoy:langchange', { detail: { lang: next } })
      );
    } catch (_) {}
    return next;
  }

  function init() {
    applyLang(getLang(), { persist: false });

    document.addEventListener('click', function (e) {
      var opt = e.target && e.target.closest ? e.target.closest('[data-lang-opt]') : null;
      if (!opt) return;
      var desired = normalize(opt.getAttribute('data-lang-opt'));
      if (desired) applyLang(desired, { persist: true });
    });
  }

  window.FoxlaoyI18n = {
    supported: SUPPORTED,
    normalize: normalize,
    detect: detectLang,
    get: getLang,
    t: function (key, fallback) {
      var dict = getDict(getLang());
      if (dict && dict[key] !== undefined) return dict[key];
      return fallback !== undefined ? fallback : key;
    },
    set: function (lang, opts) {
      return applyLang(lang, opts || { persist: true });
    },
    applyTree: function (root) {
      applyTree(root || document, getLang());
    },
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
