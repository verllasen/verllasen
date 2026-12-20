/* ============================================================
   Фон: мягкий снег на <canvas>.
   Не рябит: медленный, мелкий, полупрозрачный; учитывает
   prefers-reduced-motion и настройку анимаций (sa.anim).
   ============================================================ */
(function () {
  'use strict';

  function start() {
    var canvas = document.getElementById('snow');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var animOn = true;
    try { animOn = JSON.parse(localStorage.getItem('sa.anim')) !== false; } catch (e) {}
    var animate = !reduced && animOn;

    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = 0, h = 0;
    var flakes = [];
    var raf = null, running = false, last = 0;

    function isDark() {
      return document.documentElement.getAttribute('data-theme') !== 'light';
    }

    function makeFlake(initial) {
      var r = 1 + Math.random() * 1.8;              // 1–2.8 px — мелкий
      return {
        x: Math.random() * w,
        y: initial ? Math.random() * h : -6,
        r: r,
        vy: 8 + r * 6 + Math.random() * 9,          // px/сек — медленный
        phase: Math.random() * Math.PI * 2,
        amp: 6 + Math.random() * 16,                // лёгкий горизонтальный дрейф
        freq: 0.15 + Math.random() * 0.35,
        a: 0.22 + Math.random() * 0.34              // мягкая прозрачность
      };
    }

    function resize() {
      w = canvas.clientWidth || window.innerWidth;
      h = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var target = Math.round(Math.min(140, Math.max(36, w / 13)));
      while (flakes.length > target) flakes.pop();
      while (flakes.length < target) flakes.push(makeFlake(true));
    }

    function draw(dt) {
      ctx.clearRect(0, 0, w, h);
      var dark = isDark();
      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        f.phase += f.freq * dt;
        f.y += f.vy * dt;
        var x = f.x + Math.sin(f.phase) * f.amp;
        if (f.y - f.r > h) { f.y = -f.r; f.x = Math.random() * w; }

        ctx.beginPath();
        ctx.arc(x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = dark
          ? 'rgba(255,255,255,' + f.a + ')'
          : 'rgba(96,106,138,' + (f.a * 0.7) + ')';
        ctx.fill();
      }
    }

    function loop(now) {
      if (!last) last = now;
      var dt = Math.min(0.05, (now - last) / 1000); // сек
      last = now;
      draw(dt);
      raf = requestAnimationFrame(loop);
    }
    function startLoop() {
      if (running) return;
      running = true; last = 0;
      raf = requestAnimationFrame(loop);
    }
    function stopLoop() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = null;
    }

    resize();
    window.addEventListener('resize', function () {
      resize();
      if (!animate) draw(0);
    });

    if (!animate) {
      draw(0); // статичный снег без движения
      return;
    }

    startLoop();
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stopLoop(); else startLoop();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
