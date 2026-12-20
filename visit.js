/* ============================================================
   Учёт посещений сайта.
   Пишет визит в общее хранилище (restful-api.dev), чтобы панель
   владельца (admin.html) могла показать, кто заходил.
   Не блокирует загрузку страницы и не мешает посетителю.
   ============================================================ */
(function () {
  'use strict';

  var API = 'https://api.restful-api.dev/objects/ff808181a2289a8e01a29533d7b9593d';
  var NAME = 'verllasen_site_visits_v1';
  var MAX = 400;                      // максимум записей в хранилище
  var THROTTLE_MS = 5 * 60 * 1000;    // с одного браузера — не чаще раза в 5 минут

  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  // Уникальный идентификатор браузера (постоянный)
  function visitorId() {
    var v = get('sa.vid');
    if (!v) {
      v = 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      set('sa.vid', v);
    }
    return v;
  }

  var now = Date.now();
  if (now - (+get('sa.vlast') || 0) < THROTTLE_MS) return; // недавно уже фиксировали

  var rec = {
    vid: visitorId(),
    t: now,
    page: (location.pathname.split('/').pop() || 'index.html'),
    q: location.search || '',
    ref: document.referrer || '',
    ua: navigator.userAgent || '',
    lang: navigator.language || '',
    scr: (window.screen ? screen.width + 'x' + screen.height : ''),
    tz: ''
  };
  try { rec.tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}

  function send() {
    fetch(API, { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (obj) {
        var visits = (obj && obj.data && Array.isArray(obj.data.visits)) ? obj.data.visits : [];
        visits.push(rec);
        if (visits.length > MAX) visits = visits.slice(visits.length - MAX);
        return fetch(API, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          body: JSON.stringify({ name: NAME, data: { visits: visits } })
        });
      })
      .then(function () { set('sa.vlast', String(now)); })
      .catch(function () { /* сеть недоступна — просто пропускаем */ });
  }

  function schedule() { setTimeout(send, 900); }
  if (document.readyState === 'complete') schedule();
  else window.addEventListener('load', schedule);
})();
