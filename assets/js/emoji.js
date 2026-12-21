/* ============================================================
   EMOJI — анимированные эмодзи Noto (Lottie) с картинкой-заглушкой
   Публичный интерфейс сохранён:
     window.Emoji.svg(name, size) -> HTML-строка
     window.Emoji.set             -> массив имён
     window.Emoji.hydrate(root)   -> заполняет [data-emoji]
   ============================================================ */
(function () {
  'use strict';

  // Анимированные эмодзи Google Noto (fonts.gstatic.com)
  var BASE = 'https://fonts.gstatic.com/s/e/notoemoji/latest/';
  var LOTTIE_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/lottie-web/5.12.2/lottie.min.js';

  // Имя -> кодпоинт (проверено, что такие анимированные эмодзи существуют)
  var MAP = {
    // настроения / реакции
    happy:   '1f600',
    cool:    '1f60e',
    wow:     '1f62e',
    love:    '1f60d',
    fire:    '1f525',
    trophy:  '1f3c6',
    star:    '2b50',
    brain:   '1f9e0',
    sad:     '1f622',
    sleepy:  '1f634',
    rocket:  '1f680',
    ghost:   '1f47b',

    // идентификаторы предметов
    chance:  '1f3b2',
    phone:   '1f4bb',
    palette: '1f3ad',
    book:    '1f4da',
    scroll:  '270f',
    uk:      '1f5e3',
    media:   '1f3ac'
  };

  function staticUrl(cp) { return BASE + cp + '/emoji.svg'; }
  function animUrl(cp) { return BASE + cp + '/lottie.json'; }

  var animEnabled = true;
  try { animEnabled = localStorage.getItem('sa.anim') !== 'false'; } catch (e) {}

  var lottieQueue = null;

  function loadLottie(cb) {
    if (window.lottie) { cb(); return; }
    if (lottieQueue) { lottieQueue.push(cb); return; }
    lottieQueue = [cb];
    var s = document.createElement('script');
    s.src = LOTTIE_CDN;
    s.async = true;
    s.onload = function () {
      var q = lottieQueue; lottieQueue = null;
      (q || []).forEach(function (fn) { try { fn(); } catch (e) {} });
    };
    s.onerror = function () { lottieQueue = null; }; // останутся статичные картинки
    document.head.appendChild(s);
  }

  // Запускает анимацию внутри одного .neoji (заглушка остаётся до готовности)
  function play(host) {
    if (host.getAttribute('data-neoji-done')) return;
    host.setAttribute('data-neoji-done', '1');
    var cp = host.getAttribute('data-neoji');
    if (!cp) return;

    var media = document.createElement('span');
    media.className = 'neoji-media';
    host.appendChild(media);

    function start() {
      if (!window.lottie) return;
      try {
        var anim = window.lottie.loadAnimation({
          container: media,
          renderer: 'svg',
          loop: true,
          autoplay: true,
          path: animUrl(cp)
        });
        anim.addEventListener('DOMLoaded', function () { host.classList.add('neoji-play'); });
        anim.addEventListener('data_failed', function () { host.removeAttribute('data-neoji-done'); });
      } catch (e) { /* оставляем статичную картинку */ }
    }

    if (window.lottie) start();
    else loadLottie(start);
  }

  function scan(root) {
    var scope = root && root.querySelectorAll ? root : document;
    scope.querySelectorAll('.neoji:not([data-neoji-done])').forEach(play);
  }

  // html-заглушка: статичная картинка Noto + место под lottie
  function svg(name, size) {
    var cp = MAP[name] || MAP.happy;
    var s = size || 28;
    return '<span class="neoji" data-neoji="' + cp + '" style="width:' + s + 'px;height:' + s + 'px">' +
      '<img src="' + staticUrl(cp) + '" alt="" loading="lazy" ' +
      'onerror="this.style.visibility=\'hidden\'">' +
      '</span>';
  }

  window.Emoji = {
    svg: svg,
    set: Object.keys(MAP),
    hydrate: function (root) {
      (root || document).querySelectorAll('[data-emoji]').forEach(function (el) {
        if (el.dataset.emojiDone) return;
        el.innerHTML = svg(el.dataset.emoji, parseInt(el.dataset.emojiSize || '0', 10) || undefined);
        el.dataset.emojiDone = '1';
      });
      if (animEnabled) scan(root || document);
    }
  };

  // Наблюдаем за динамически добавляемыми эмодзи (например, экран результатов)
  if (animEnabled) {
    document.addEventListener('DOMContentLoaded', function () {
      scan(document);
      try {
        new MutationObserver(function (muts) {
          muts.forEach(function (m) {
            m.addedNodes && m.addedNodes.forEach(function (n) {
              if (n.nodeType !== 1) return;
              if (n.classList && n.classList.contains('neoji')) play(n);
              scan(n);
            });
          });
        }).observe(document.body, { childList: true, subtree: true });
      } catch (e) {}
    });
  }
})();
