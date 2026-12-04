/* Boot de idioma: roda antes da primeira pintura.
   Carrega o dicionario grande so quando o idioma salvo nao e pt-BR.
   Sem este arquivo, o site continua em portugues. */
(function () {
  'use strict';

  var KEY = 'vizier.lang';
  var LANGS = ['pt-BR', 'en-US', 'es'];
  var PT = 'pt-BR';
  var I18N_SRC = '/js/i18n.js?v=7';
  var html = document.documentElement;
  var loading = false;
  var queue = [];

  function normalize(value) {
    var v = String(value || '').toLowerCase();
    if (v.indexOf('en') === 0) return 'en-US';
    if (v.indexOf('es') === 0) return 'es';
    return PT;
  }

  function stored() {
    try {
      var saved = localStorage.getItem(KEY);
      return saved && LANGS.indexOf(saved) !== -1 ? saved : null;
    } catch (e) {
      return null;
    }
  }

  function save(value) {
    try { localStorage.setItem(KEY, value); } catch (e) { /* modo privado */ }
  }

  function syncSelects(value) {
    var selects = document.querySelectorAll('[data-lang-select]');
    for (var i = 0; i < selects.length; i++) selects[i].value = value;
  }

  function clearPending() {
    html.removeAttribute('data-i18n-pending');
  }

  function withI18n(callback) {
    if (typeof window.setLang === 'function') { callback(); return; }
    queue.push(callback);
    if (loading) return;
    loading = true;
    var s = document.createElement('script');
    s.src = I18N_SRC;
    s.async = true;
    s.onload = function () {
      var pending = queue;
      queue = [];
      loading = false;
      for (var i = 0; i < pending.length; i++) pending[i]();
    };
    s.onerror = function () {
      queue = [];
      loading = false;
      clearPending();
    };
    document.head.appendChild(s);
  }

  function apply(value) {
    html.lang = value;
    save(value);
    syncSelects(value);
    if (value === PT) { clearPending(); return; }
    html.setAttribute('data-i18n-pending', '');
    window.setTimeout(clearPending, 1500);
    withI18n(function () {
      if (typeof window.setLang === 'function') window.setLang(value, false);
      clearPending();
      syncSelects(value);
    });
  }

  var initial = stored() || PT;
  if (initial !== PT) {
    html.lang = initial;
    html.setAttribute('data-i18n-pending', '');
    window.setTimeout(clearPending, 1500);
    withI18n(function () {
      if (typeof window.setLang === 'function') window.setLang(initial, false);
      clearPending();
      syncSelects(initial);
    });
  } else {
    syncSelects(initial);
  }

  document.addEventListener('change', function (event) {
    var target = event.target;
    if (!target || !target.hasAttribute || !target.hasAttribute('data-lang-select')) return;
    apply(normalize(target.value));
  });
})();
