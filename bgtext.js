/* ============================================================
   Фон: неброско парящая надпись «Арсений (Сигма) Усов».
   Лежит позади контента, не перехватывает клики.
   ============================================================ */
(function () {
  'use strict';

  var TEXT = 'Арсений (Сигма) Усов';

  function start() {
    if (!document.body) return;
    if (document.getElementById('bgTextLayer')) return;

    var animate = true;
    try { animate = JSON.parse(localStorage.getItem('sa.anim')) !== false; } catch (e) {}

    var layer = document.createElement('div');
    layer.id = 'bgTextLayer';
    layer.setAttribute('aria-hidden', 'true');

    var count = 6;
    for (var i = 0; i < count; i++) {
      var el = document.createElement('div');
      el.className = 'bg-text';
      el.textContent = TEXT;
      el.style.left = (Math.random() * 78 - 4).toFixed(1) + 'vw';
      el.style.top = (Math.random() * 86).toFixed(1) + 'vh';
      el.style.fontSize = (16 + Math.round(Math.random() * 26)) + 'px';
      el.style.animationDuration = (26 + Math.random() * 22).toFixed(1) + 's';
      el.style.animationDelay = (-Math.random() * 30).toFixed(1) + 's';
      if (!animate) el.style.animation = 'none';
      layer.appendChild(el);
    }

    document.body.insertBefore(layer, document.body.firstChild);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
