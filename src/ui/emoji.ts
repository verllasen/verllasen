import { $$ } from '../core/dom';

interface LottieAnimation {
  addEventListener(type: string, handler: () => void): void;
}

interface LottiePlayer {
  loadAnimation(options: Record<string, unknown>): LottieAnimation;
}

declare global {
  interface Window {
    lottie?: LottiePlayer;
  }
}

const BASE = 'https://fonts.gstatic.com/s/e/notoemoji/latest/';
const LOTTIE_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/lottie-web/5.12.2/lottie.min.js';

const MAP: Record<string, string> = {
  happy: '1f600',
  cool: '1f60e',
  wow: '1f62e',
  love: '1f60d',
  fire: '1f525',
  trophy: '1f3c6',
  star: '2b50',
  brain: '1f9e0',
  sad: '1f622',
  sleepy: '1f634',
  rocket: '1f680',
  ghost: '1f47b',
  chance: '1f3b2',
  phone: '1f4bb',
  palette: '1f3ad',
  book: '1f4da',
  scroll: '270f',
  uk: '1f5e3',
  media: '1f3ac',
  lock: '1f512'
};

let animationEnabled = true;
try {
  animationEnabled = localStorage.getItem('sa.anim') !== 'false';
} catch {
  animationEnabled = true;
}

let loadingQueue: Array<() => void> | null = null;

function staticUrl(code: string): string {
  return `${BASE}${code}/emoji.svg`;
}

function animationUrl(code: string): string {
  return `${BASE}${code}/lottie.json`;
}

function loadLottie(done: () => void): void {
  if (window.lottie) {
    done();
    return;
  }
  if (loadingQueue) {
    loadingQueue.push(done);
    return;
  }
  loadingQueue = [done];
  const script = document.createElement('script');
  script.src = LOTTIE_CDN;
  script.async = true;
  script.onload = () => {
    const queue = loadingQueue ?? [];
    loadingQueue = null;
    queue.forEach((fn) => fn());
  };
  script.onerror = () => {
    loadingQueue = null;
  };
  document.head.appendChild(script);
}

function play(host: HTMLElement): void {
  if (host.dataset.neojiDone) return;
  host.dataset.neojiDone = '1';
  const code = host.dataset.neoji;
  if (!code) return;

  const media = document.createElement('span');
  media.className = 'neoji-media';
  host.appendChild(media);

  const start = (): void => {
    try {
      const player = window.lottie;
      if (!player) return;
      const animation = player.loadAnimation({
        container: media,
        renderer: 'svg',
        loop: true,
        autoplay: true,
        path: animationUrl(code)
      });
      animation.addEventListener('DOMLoaded', () => host.classList.add('neoji-play'));
      animation.addEventListener('data_failed', () => delete host.dataset.neojiDone);
    } catch {
      /* остаётся статичная картинка */
    }
  };

  if (window.lottie) start();
  else loadLottie(start);
}

function scan(root: ParentNode): void {
  $$<HTMLElement>('.neoji:not([data-neoji-done])', root).forEach(play);
}

export function emojiSvg(name: string, size?: number): string {
  const code = MAP[name] ?? MAP.happy;
  const px = size ?? 28;
  return (
    `<span class="neoji" data-neoji="${code}" style="width:${px}px;height:${px}px">` +
    `<img src="${staticUrl(code)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` +
    '</span>'
  );
}

export function hydrateEmoji(root: ParentNode = document): void {
  $$<HTMLElement>('[data-emoji]', root).forEach((node) => {
    if (node.dataset.emojiDone) return;
    node.innerHTML = emojiSvg(
      node.dataset.emoji ?? 'happy',
      parseInt(node.dataset.emojiSize ?? '0', 10) || undefined
    );
    node.dataset.emojiDone = '1';
  });
  if (animationEnabled) scan(root);
}

export const EMOJI_NAMES = Object.keys(MAP);

if (animationEnabled && typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => {
    scan(document);
    new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType !== 1) return;
          const element = node as HTMLElement;
          if (element.classList.contains('neoji')) play(element);
          scan(element);
        });
      });
    }).observe(document.body, { childList: true, subtree: true });
  });
}
