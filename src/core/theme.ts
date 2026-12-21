import { $, $$ } from '../core/dom';
import { load, save } from '../core/storage';
import type { Accent, ThemeMode } from '../core/types';

export const ACCENTS: Accent[] = [
  'violet',
  'indigo',
  'blue',
  'teal',
  'emerald',
  'rose',
  'amber',
  'slate'
];

export const ACCENT_COLORS: Record<Accent, string> = {
  violet: '#6d4aff',
  indigo: '#4f46e5',
  blue: '#2563eb',
  teal: '#0d9488',
  emerald: '#059669',
  rose: '#e11d48',
  amber: '#d97706',
  slate: '#475569'
};

export const ACCENT_LABELS: Record<Accent, string> = {
  violet: 'Фиолетовый',
  indigo: 'Индиго',
  blue: 'Синий',
  teal: 'Бирюзовый',
  emerald: 'Изумрудный',
  rose: 'Розовый',
  amber: 'Янтарный',
  slate: 'Графит'
};

export function isAccent(value: string): value is Accent {
  return (ACCENTS as string[]).includes(value);
}

export function currentTheme(): ThemeMode {
  return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
}

export function currentAccent(): Accent {
  const value = document.documentElement.getAttribute('data-accent') ?? 'violet';
  return isAccent(value) ? value : 'violet';
}

function syncControls(): void {
  const mode = currentTheme();
  const accent = currentAccent();

  $$<HTMLElement>('[data-set-theme]').forEach((button) => {
    button.classList.toggle('on', button.dataset.setTheme === mode);
  });
  $$<HTMLElement>('[data-theme-icon]').forEach((icon) => {
    icon.className = mode === 'dark' ? 'ri-sun-line' : 'ri-moon-line';
  });
  $$<HTMLElement>('[data-set-accent]').forEach((swatch) => {
    swatch.classList.toggle('on', swatch.dataset.setAccent === accent);
  });
}

export function setTheme(mode: ThemeMode): void {
  document.documentElement.setAttribute('data-theme', mode);
  save('theme', mode);
  syncControls();
}

export function setAccent(accent: Accent): void {
  document.documentElement.setAttribute('data-accent', accent);
  save('accent', accent);
  syncControls();
}

export function toggleTheme(): ThemeMode {
  const next: ThemeMode = currentTheme() === 'dark' ? 'light' : 'dark';
  setTheme(next);
  return next;
}

function paintSwatches(): void {
  $$<HTMLElement>('[data-swatches]').forEach((box) => {
    box.innerHTML = ACCENTS.map(
      (accent) =>
        `<button class="swatch" type="button" data-set-accent="${accent}" ` +
        `style="background:${ACCENT_COLORS[accent]}" title="${ACCENT_LABELS[accent]}" ` +
        `aria-label="${ACCENT_LABELS[accent]}"></button>`
    ).join('');
  });
}

export function initTheme(): void {
  const mode = load<ThemeMode>('theme', 'dark');
  const accent = load<string>('accent', 'violet');
  document.documentElement.setAttribute('data-theme', mode === 'light' ? 'light' : 'dark');
  document.documentElement.setAttribute('data-accent', isAccent(accent) ? accent : 'violet');

  paintSwatches();
  syncControls();

  const toggle = $('[data-theme-toggle]');
  toggle?.addEventListener('click', () => toggleTheme());

  $$<HTMLElement>('[data-set-theme]').forEach((button) => {
    button.addEventListener('click', () => {
      const value = button.dataset.setTheme;
      if (value === 'light' || value === 'dark') setTheme(value);
    });
  });

  $$<HTMLElement>('[data-set-accent]').forEach((swatch) => {
    swatch.addEventListener('click', () => {
      const value = swatch.dataset.setAccent;
      if (value && isAccent(value)) setAccent(value);
    });
  });
}
