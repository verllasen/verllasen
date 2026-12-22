import { $$ } from '../core/dom';

const BASE = 'https://fonts.gstatic.com/s/e/notoemoji/latest/';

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
  lock: '1f512',
  shield: '1f6e1',
  chart: '1f4c8',
  gear: '2699',
  briefcase: '1f4bc',
  globe: '1f30d',
  flask: '1f9ea',
  scales: '2696',
  bricks: '1f9f1',
  notebook: '1f4d2'
};

/* Статические SVG-эмодзи Google Noto: без внешней lottie-библиотеки и без
   десятков одновременно работающих анимаций — страница грузится быстро. */
function staticUrl(code: string): string {
  return `${BASE}${code}/emoji.svg`;
}

export function emojiSvg(name: string, size?: number): string {
  const code = MAP[name] ?? MAP.happy;
  const px = size ?? 28;
  return (
    `<span class="neoji" data-neoji="${code}" style="width:${px}px;height:${px}px">` +
    `<img src="${staticUrl(code)}" alt="" loading="lazy" decoding="async">` +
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
}

export const EMOJI_NAMES = Object.keys(MAP);

if (typeof document !== 'undefined') {
  /* прячем сломанную иконку без inline-обработчика (совместимо со строгим CSP) */
  document.addEventListener(
    'error',
    (event) => {
      const target = event.target as HTMLElement | null;
      if (target instanceof HTMLImageElement && target.closest('.neoji')) {
        target.style.visibility = 'hidden';
      }
    },
    true
  );
}
