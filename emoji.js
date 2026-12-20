/* ============================================================
   CUSTOM EMOJI — собственный набор «эмодзи» на SVG
   Экспортирует window.Emoji.svg(name, size) и window.Emoji.set[]
   ============================================================ */
(function () {
  'use strict';

  // Каждое эмодзи — глянцевый «пузырь» с градиентом и лицом.
  const DEFS = {
    // настроения / реакции
    happy:   { c1: '#FFE066', c2: '#F59E0B', face: 'happy' },
    cool:    { c1: '#8B7CFF', c2: '#4F46E5', face: 'cool' },
    wow:     { c1: '#5BD6FF', c2: '#2563EB', face: 'wow' },
    love:    { c1: '#FF9AD5', c2: '#DB2777', face: 'love' },
    fire:    { c1: '#FF9F45', c2: '#EF4444', face: 'fire' },
    trophy:  { c1: '#FFE082', c2: '#F59E0B', face: 'star' },
    star:    { c1: '#C4B5FD', c2: '#7C3AED', face: 'star' },
    brain:   { c1: '#F9A8D4', c2: '#DB2777', face: 'happy' },
    sad:     { c1: '#A5B4C7', c2: '#64748B', face: 'sad' },
    sleepy:  { c1: '#C7D2FE', c2: '#818CF8', face: 'sleepy' },
    rocket:  { c1: '#67E8F9', c2: '#4F46E5', face: 'wow' },
    ghost:   { c1: '#E5E7EB', c2: '#94A3B8', face: 'wow' },

    // идентификаторы предметов
    chance:  { c1: '#A78BFA', c2: '#6D28D9', face: 'happy', glyph: 'dice' },
    phone:   { c1: '#67E8F9', c2: '#2563EB', face: 'cool',  glyph: 'phone' },
    palette: { c1: '#FDA4AF', c2: '#E11D8F', face: 'love',  glyph: 'brush' },
    book:    { c1: '#FDBA74', c2: '#EA580C', face: 'happy', glyph: 'book' },
    scroll:  { c1: '#86EFAC', c2: '#16A34A', face: 'cool',  glyph: 'scroll' },
    uk:      { c1: '#93C5FD', c2: '#2563EB', face: 'happy', glyph: 'uk' },
    media:   { c1: '#D8B4FE', c2: '#7C3AED', face: 'star',  glyph: 'play' }
  };

  const FACES = {
    happy: `<circle cx="37" cy="45" r="4.4" fill="#111827"/><circle cx="63" cy="45" r="4.4" fill="#111827"/>
            <path d="M38 58 Q50 70 62 58" fill="none" stroke="#111827" stroke-width="3.4" stroke-linecap="round"/>`,
    cool:  `<rect x="24" y="40" width="52" height="13" rx="6" fill="#111827"/>
            <rect x="27" y="43" width="18" height="7" rx="3.5" fill="#38bdf8" opacity=".85"/>
            <rect x="55" y="43" width="18" height="7" rx="3.5" fill="#38bdf8" opacity=".85"/>
            <path d="M40 63 Q50 69 60 63" fill="none" stroke="#111827" stroke-width="3.2" stroke-linecap="round"/>`,
    wow:   `<circle cx="37" cy="45" r="4.6" fill="#111827"/><circle cx="63" cy="45" r="4.6" fill="#111827"/>
            <ellipse cx="50" cy="62" rx="7" ry="9" fill="#111827"/>`,
    love:  `<path d="M37 40c-2.5-4-9-2.5-9 2.5 0 4 6 7.5 9 9.5 3-2 9-5.5 9-9.5 0-5-6.5-6.5-9-2.5z" fill="#ef4444"/>
            <path d="M63 40c-2.5-4-9-2.5-9 2.5 0 4 6 7.5 9 9.5 3-2 9-5.5 9-9.5 0-5-6.5-6.5-9-2.5z" fill="#ef4444"/>`,
    fire:  `<path d="M30 45 Q37 38 44 45" fill="none" stroke="#111827" stroke-width="3" stroke-linecap="round"/>
            <path d="M56 45 Q63 38 70 45" fill="none" stroke="#111827" stroke-width="3" stroke-linecap="round"/>
            <path d="M39 57 Q50 69 61 57" fill="none" stroke="#111827" stroke-width="3.4" stroke-linecap="round"/>`,
    star:  `<path d="M50 34l3.4 7 7.6 1.1-5.5 5.4 1.3 7.6L50 51.5 43.2 55l1.3-7.6-5.5-5.4 7.6-1.1z" fill="#111827" transform="translate(-14 0) scale(.85) translate(6 4)"/>
            <path d="M50 34l3.4 7 7.6 1.1-5.5 5.4 1.3 7.6L50 51.5 43.2 55l1.3-7.6-5.5-5.4 7.6-1.1z" fill="#111827" transform="translate(14 0) scale(.85) translate(-6 4)"/>
            <path d="M38 60 Q50 72 62 60" fill="none" stroke="#111827" stroke-width="3.2" stroke-linecap="round"/>`,
    sad:   `<circle cx="37" cy="46" r="4" fill="#111827"/><circle cx="63" cy="46" r="4" fill="#111827"/>
            <path d="M38 66 Q50 55 62 66" fill="none" stroke="#111827" stroke-width="3.2" stroke-linecap="round"/>
            <path d="M30 50 q-2 6 1 9" fill="none" stroke="#38bdf8" stroke-width="3" stroke-linecap="round"/>`,
    sleepy:`<path d="M31 46 Q37 42 43 46" fill="none" stroke="#111827" stroke-width="3" stroke-linecap="round"/>
            <path d="M57 46 Q63 42 69 46" fill="none" stroke="#111827" stroke-width="3" stroke-linecap="round"/>
            <path d="M42 60 Q50 66 58 60" fill="none" stroke="#111827" stroke-width="3" stroke-linecap="round"/>
            <text x="76" y="34" font-size="16" font-weight="700" fill="#111827">z</text>`
  };

  const GLYPHS = {
    dice:   `<path d="M50 30l16 9v22l-16 9-16-9V39z" fill="none" stroke="#fff" stroke-width="3.2" stroke-linejoin="round"/>
             <circle cx="50" cy="50" r="3.4" fill="#fff"/>`,
    phone:  `<rect x="41" y="30" width="18" height="40" rx="5" fill="none" stroke="#fff" stroke-width="3.2"/>
             <circle cx="50" cy="62" r="2.4" fill="#fff"/>`,
    brush:  `<path d="M38 66c8 2 14-2 16-10" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/>
             <circle cx="60" cy="38" r="8" fill="none" stroke="#fff" stroke-width="3.2"/>`,
    book:   `<path d="M34 34h14a6 6 0 016 6v26a5 5 0 00-5-5H34z" fill="none" stroke="#fff" stroke-width="3"/>
             <path d="M66 34H52a6 6 0 00-6 6v26a5 5 0 015-5h15z" fill="none" stroke="#fff" stroke-width="3"/>`,
    scroll: `<rect x="36" y="32" width="28" height="36" rx="4" fill="none" stroke="#fff" stroke-width="3"/>
             <path d="M43 43h14M43 51h14M43 59h9" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`,
    uk:     `<path d="M50 30l18 32H32z" fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>
             <path d="M37 54h26" stroke="#fff" stroke-width="3"/>`,
    play:   `<path d="M43 35l22 15-22 15z" fill="none" stroke="#fff" stroke-width="3.4" stroke-linejoin="round"/>`
  };

  let uid = 0;

  function svg(name, size) {
    const d = DEFS[name] || DEFS.happy;
    const s = size || 28;
    const id = 'em' + (++uid);
    const seems = FACES[d.face] || FACES.happy;
    const gloss = `<ellipse cx="37" cy="30" rx="15" ry="9.5" fill="#ffffff" opacity=".42"/>`;
    const badge = d.glyph
      ? `<circle cx="74" cy="74" r="19" fill="rgba(15,23,42,.92)"/>` +
        `<svg x="60" y="60" width="28" height="28" viewBox="0 0 100 100">${GLYPHS[d.glyph] || ''}</svg>`
      : '';
    return `<svg class="emoji" viewBox="0 0 100 100" width="${s}" height="${s}" role="img" aria-label="${name}">
      <defs>
        <radialGradient id="${id}" cx="35%" cy="28%" r="85%">
          <stop offset="0" stop-color="${d.c1}"/>
          <stop offset="1" stop-color="${d.c2}"/>
        </radialGradient>
      </defs>
      <circle cx="50" cy="52" r="42" fill="url(#${id})"/>
      <circle cx="50" cy="52" r="42" fill="none" stroke="rgba(15,23,42,.12)" stroke-width="2"/>
      ${gloss}
      ${seems}
      ${badge}
    </svg>`;
  }

  window.Emoji = {
    svg,
    set: Object.keys(DEFS),
    // вставить эмодзи в элемент по data-emoji атрибуту
    hydrate(root) {
      (root || document).querySelectorAll('[data-emoji]').forEach(function (el) {
        if (el.dataset.emojiDone) return;
        el.innerHTML = svg(el.dataset.emoji, parseInt(el.dataset.emojiSize || '0', 10) || undefined);
        el.dataset.emojiDone = '1';
      });
    }
  };
})();
