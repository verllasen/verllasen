import { create, escapeHtml } from '../core/dom';
import { hydrateEmoji } from '../ui/emoji';

const TOAST_LIFETIME = 1700;
const TOAST_FADE = 300;

export function toast(message: string): void {
  const wrap = document.getElementById('toasts');
  if (!wrap) return;

  const node = create(
    'div',
    'toast',
    `<span data-emoji="happy" data-emoji-size="20"></span><span>${escapeHtml(message)}</span>`
  );
  wrap.appendChild(node);
  hydrateEmoji(node);

  window.setTimeout(() => {
    node.style.transition = 'opacity .3s';
    node.style.opacity = '0';
  }, TOAST_LIFETIME);
  window.setTimeout(() => node.remove(), TOAST_LIFETIME + TOAST_FADE);
}
