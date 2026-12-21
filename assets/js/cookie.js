/* ============================================================
   COOKIE-баннер.
   Показывается при первом заходе. По нажатию «Ок» запрашивает
   внешний IP и передаёт его учёту посещений (window.SiteVisit),
   чтобы он появился в панели владельца (admin.html).
   ============================================================ */
(function () {
  'use strict';

  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

  if (get('sa.cookieOk') === '1') return; // уже соглашались — баннер не показываем

  function fetchIp() {
    return new Promise(function (resolve) {
      var done = false;
      var timer = setTimeout(function () { if (!done) { done = true; resolve(''); } }, 4000);
      fetch('https://api.ipify.org?format=json', { cache: 'no-store' })
        .then(function (r) { return r.json(); })
        .then(function (o) { if (!done) { done = true; clearTimeout(timer); resolve(o && o.ip ? o.ip : ''); } })
        .catch(function () { if (!done) { done = true; clearTimeout(timer); resolve(''); } });
    });
  }

  function build() {
    var bar = document.createElement('div');
    bar.className = 'cookie-bar';
    bar.setAttribute('role', 'dialog');
    bar.setAttribute('aria-live', 'polite');
    bar.innerHTML =
      '<div class="cookie-txt">' +
        '<i class="ri-cookie-line" style="font-size:24px;color:var(--accent)"></i>' +
        '<p>Мы используем cookie, чтобы понимать, кто заходит на сайт ' +
        '(дата, устройство, IP). <b>Нажмите «Ок»</b>, чтобы продолжить.</p>' +
      '</div>' +
      '<div class="cookie-actions">' +
        '<button class="btn btn-primary" type="button"><i class="ri-check-line"></i> Ок</button>' +
      '</div>';

    var btn = bar.querySelector('button');

    function hide() {
      bar.classList.remove('on');
      setTimeout(function () { bar.remove(); }, 500);
    }

    btn.addEventListener('click', function () {
      btn.disabled = true;
      btn.innerHTML = '<i class="ri-loader-4-line spin"></i> Минутку…';
      fetchIp()
        .then(function (ip) {
          if (window.SiteVisit && typeof window.SiteVisit.accept === 'function') {
            return window.SiteVisit.accept(ip);
          }
        })
        .then(hide, hide);
    });

    document.body.appendChild(bar);
    requestAnimationFrame(function () { setTimeout(function () { bar.classList.add('on'); }, 60); });
  }

  function start() { setTimeout(build, 1200); }
  if (document.readyState === 'complete' || document.readyState === 'interactive') start();
  else document.addEventListener('DOMContentLoaded', start);
})();
