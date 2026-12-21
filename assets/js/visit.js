/* ============================================================
   Учёт посещений сайта.
   Пишет визит в общее хранилище (restful-api.dev), чтобы панель
   владельца (admin.html) могла показать, кто заходил.
   IP-адрес фиксируется только после согласия на cookie (см. cookie.js).
   ============================================================ */
(function () {
  'use strict';

  var API  = 'https://api.restful-api.dev/objects/ff808181a2289a8e01a29533d7b9593d';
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

  var VID = visitorId();

  function page() { var p = location.pathname.split('/').pop(); return p || 'index.html'; }
  function scr()  { return window.screen ? screen.width + 'x' + screen.height : ''; }
  function tz()   { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } }

  function readVisits() {
    return fetch(API, { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (o) { return (o && o.data && Array.isArray(o.data.visits)) ? o.data.visits : []; });
  }
  function writeVisits(visits) {
    if (visits.length > MAX) visits = visits.slice(visits.length - MAX);
    return fetch(API, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify({ name: NAME, data: { visits: visits } })
    });
  }
  function appendVisit(rec) {
    return readVisits().then(function (visits) { visits.push(rec); return writeVisits(visits); });
  }

  // Проставить IP (и согласие) последней записи этого браузера, иначе создать запись
  function upsertIp(ip) {
    return readVisits().then(function (visits) {
      var rec = null;
      for (var i = visits.length - 1; i >= 0; i--) {
        if (visits[i] && visits[i].vid === VID) { rec = visits[i]; break; }
      }
      if (rec) {
        rec.ip = ip || '';
        rec.consent = 1;
      } else {
        visits.push({
          vid: VID, t: Date.now(), page: page(), q: location.search || '',
          ref: document.referrer || '', ua: navigator.userAgent || '',
          lang: navigator.language || '', scr: scr(), tz: tz(), ip: ip || '', consent: 1
        });
      }
      return writeVisits(visits);
    });
  }

  var now = Date.now();
  var throttled = now - (+get('sa.vlast') || 0) < THROTTLE_MS;
  var cookieOk = get('sa.cookieOk') === '1';
  var sending;

  if (!throttled) {
    var rec = {
      vid: VID,
      t: now,
      page: page(),
      q: location.search || '',
      ref: document.referrer || '',
      ua: navigator.userAgent || '',
      lang: navigator.language || '',
      scr: scr(),
      tz: tz(),
      ip: cookieOk ? (get('sa.ip') || '') : '',
      consent: cookieOk ? 1 : 0
    };
    sending = new Promise(function (resolve) {
      setTimeout(function () {
        appendVisit(rec)
          .then(function () { set('sa.vlast', String(Date.now())); resolve(); })
          .catch(function () { resolve(); });
      }, 900);
    });
  } else {
    sending = Promise.resolve();
  }

  // Публичный интерфейс для cookie-баннера
  window.SiteVisit = {
    vid: VID,
    accept: function (ip) {
      if (ip) set('sa.ip', ip);
      set('sa.cookieOk', '1');
      return sending
        .then(function () { return upsertIp(ip || get('sa.ip') || ''); })
        .catch(function () { /* сеть недоступна — пропускаем */ });
    }
  };
})();
