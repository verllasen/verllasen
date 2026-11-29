/*! AMouse Tracker v1.0 — сайт #5 · http://localhost:7842
 *  Установите этот файл в корень сайта и подключите как /amouse.js
 */
(function () {
  if (window.__amouseTracker) return;
  window.__amouseTracker = { siteId: 5, endpoint: "http://localhost:7842" };

  var SID = 5;
  var EP = "http://localhost:7842";
  var KEY = 'amouse_sid';
  var sid = null;
  try { sid = localStorage.getItem(KEY); } catch (e) {}
  if (!sid) {
    sid = 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    try { localStorage.setItem(KEY, sid); } catch (e) {}
  }

  function param(name) {
    try { return new URLSearchParams(location.search).get(name) || null; } catch (e) { return null; }
  }
  function timezone() {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || null; } catch (e) { return null; }
  }
  function send(path, data, beacon) {
    var url = EP + path;
    var body = JSON.stringify(data);
    try {
      if (beacon && navigator.sendBeacon) {
        navigator.sendBeacon(url, new Blob([body], { type: 'application/json' }));
        return;
      }
    } catch (e) {}
    try {
      var x = new XMLHttpRequest();
      x.open('POST', url, true);
      x.setRequestHeader('Content-Type', 'application/json');
      x.send(body);
    } catch (e) {}
  }

  var startedAt = Date.now();

  send('/api/track', {
    siteId: SID,
    sessionId: sid,
    page: location.href,
    title: document.title || null,
    referrer: document.referrer || null,
    userAgent: navigator.userAgent,
    screen: screen.width + 'x' + screen.height,
    viewport: (window.innerWidth || 0) + 'x' + (window.innerHeight || 0),
    language: navigator.language || navigator.userLanguage || null,
    timezone: timezone(),
    utmSource: param('utm_source'),
    utmMedium: param('utm_medium'),
    utmCampaign: param('utm_campaign')
  }, false);

  var hb = setInterval(function () {
    send('/api/heartbeat', { siteId: SID, sessionId: sid, page: location.href }, false);
  }, 15000);

  var closed = false;
  function leave() {
    if (closed) return;
    closed = true;
    clearInterval(hb);
    send('/api/leave', {
      siteId: SID,
      sessionId: sid,
      page: location.href,
      duration: Math.round((Date.now() - startedAt) / 1000)
    }, true);
  }

  if ('onpagehide' in window) window.addEventListener('pagehide', leave);
  else window.addEventListener('beforeunload', leave);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') leave();
  });
})();
