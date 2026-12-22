window.FOXLAOY_GUIDE_INIT = function (spec) {
  var SHELL = {
    'zh-CN': {
      navAria: '站点导航',
      navAll: '全部工具',
      navGuides: '实战指南',
      navAbout: '关于',
      crumbAria: '面包屑',
      crumbHome: '首页',
      crumbGuides: '实战指南',
      footBrand: 'FOXLAOY LABS · 老袁的本地优先独立工具集',
      footUpdated: '更新于 ' + spec.updated + ' · ',
      footHome: '返回首页',
    },
    'zh-TW': {
      navAria: '網站導覽',
      navAll: '全部工具',
      navGuides: '實作指南',
      navAbout: '關於',
      crumbAria: '麵包屑',
      crumbHome: '首頁',
      crumbGuides: '實作指南',
      footBrand: 'FOXLAOY LABS · 老袁的本機優先獨立工具集',
      footUpdated: '更新於 ' + spec.updated + ' · ',
      footHome: '返回首頁',
    },
    en: {
      navAria: 'Site navigation',
      navAll: 'All Tools',
      navGuides: 'Guides',
      navAbout: 'About',
      crumbAria: 'Breadcrumb',
      crumbHome: 'Home',
      crumbGuides: 'Field Guides',
      footBrand: 'FOXLAOY LABS · Local-First Indie Tools by Lao Yuan',
      footUpdated: 'Updated ' + spec.updated + ' · ',
      footHome: 'Back to Home',
    },
    ja: {
      navAria: 'サイトナビゲーション',
      navAll: 'すべてのツール',
      navGuides: '実践ガイド',
      navAbout: '概要',
      crumbAria: 'パンくずリスト',
      crumbHome: 'ホーム',
      crumbGuides: '実践ガイド',
      footBrand: 'FOXLAOY LABS · 老袁のローカル優先個人ツール集',
      footUpdated: '更新日 ' + spec.updated + ' · ',
      footHome: 'ホームへ戻る',
    },
    ko: {
      navAria: '사이트 메뉴',
      navAll: '모든 도구',
      navGuides: '실전 가이드',
      navAbout: '소개',
      crumbAria: '이동 경로',
      crumbHome: '홈',
      crumbGuides: '실전 가이드',
      footBrand: 'FOXLAOY LABS · 라오위안의 로컬 우선 개인 도구 모음',
      footUpdated: '업데이트 ' + spec.updated + ' · ',
      footHome: '홈으로 돌아가기',
    },
  };

  var out = {};
  ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'].forEach(function (lang) {
    var base = SHELL[lang];
    var data = spec.langs[lang] || spec.langs.en;
    out[lang] = Object.assign({}, base, data);
  });
  window.FOXLAOY_I18N = out;
};
