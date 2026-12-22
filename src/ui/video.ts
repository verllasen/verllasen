import { byId } from '../core/dom';

interface NetworkInformation {
  saveData?: boolean;
  effectiveType?: string;
}

function prefersReduced(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/* пользовательская настройка «Анимации и фон» */
function animationOff(): boolean {
  try {
    return JSON.parse(localStorage.getItem('sa.anim') ?? 'true') === false;
  } catch {
    return false;
  }
}

/* не тянем тяжёлое видео на медленном или экономном соединении */
function slowNetwork(): boolean {
  const conn = (navigator as Navigator & { connection?: NetworkInformation }).connection;
  if (!conn) return false;
  if (conn.saveData) return true;
  const type = conn.effectiveType ?? '';
  return type === 'slow-2g' || type === '2g' || type === '3g';
}

/* ленивый запуск: видео грузится только когда реально понадобится,
   плавно проявляется и ставится на паузу в фоновой вкладке */
function start(video: HTMLVideoElement, host: HTMLElement): void {
  const src = video.dataset.src;
  if (!src) return;

  const play = (): void => {
    if (document.hidden) return;
    void video.play().catch(() => {});
  };

  video.addEventListener('playing', () => host.classList.add('is-playing'), { once: true });
  video.addEventListener('error', () => host.classList.remove('is-playing'), { once: true });

  video.src = src;
  video.load();
  play();

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) video.pause();
    else play();
  });
}

export function initVideos(): void {
  if (prefersReduced() || animationOff()) return;

  const bgWrap = byId<HTMLElement>('bgVideoWrap');
  const bg = byId<HTMLVideoElement>('bgVideo');
  if (bgWrap && bg && !slowNetwork()) start(bg, bgWrap);

  const header = byId<HTMLVideoElement>('headerVideo');
  const headerHost = header?.closest('.app-header');
  if (header && headerHost instanceof HTMLElement) start(header, headerHost);
}
