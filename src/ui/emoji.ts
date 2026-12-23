import { $$ } from '../core/dom';

const MAP: Record<string, string> = {
  happy: '😀', cool: '😎', wow: '😮', love: '😍', fire: '🔥', trophy: '🏆',
  star: '⭐', brain: '🧠', sad: '😢', sleepy: '😴', rocket: '🚀', ghost: '👻',
  chance: '🎲', phone: '💻', palette: '🎨', book: '📚', scroll: '✍️', uk: '🗣️',
  media: '🎬', lock: '🔒', shield: '🛡️', chart: '📈', gear: '⚙️', briefcase: '💼',
  globe: '🌍', flask: '🧪', scales: '⚖️', bricks: '🧱', notebook: '📔'
};

export function emojiSvg(name: string, size?: number): string {
  const emoji = MAP[name] ?? MAP.happy;
  const px = size ?? 28;
  return `<span class="neoji" role="img" aria-label="${name}" style="width:${px}px;height:${px}px">${emoji}</span>`;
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
