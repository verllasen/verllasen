const MIN_VISIBLE_MS = 600;
const FAILSAFE_MS = 6500;

const startedAt = performance.now();
let revealed = false;

export function hideSplash(): void {
  if (revealed) return;
  revealed = true;
  const splash = document.getElementById('splash');
  if (!splash) return;

  const wait = Math.max(0, MIN_VISIBLE_MS - (performance.now() - startedAt));
  window.setTimeout(() => {
    splash.classList.add('is-hidden');
    window.setTimeout(() => splash.remove(), 700);
  }, wait);
}

/* страховка: экран загрузки не должен остаться навсегда */
if (typeof window !== 'undefined') {
  window.setTimeout(hideSplash, FAILSAFE_MS);
}
