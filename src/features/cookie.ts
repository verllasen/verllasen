import { create } from '../core/dom';
import { readRaw } from '../core/storage';
import { acceptConsent } from './visit';

async function fetchIp(): Promise<string> {
  return new Promise((resolve) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve('');
      }
    }, 4000);

    fetch('https://api.ipify.org?format=json', { cache: 'no-store' })
      .then((response) => response.json())
      .then((payload: { ip?: string }) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        resolve(payload?.ip ?? '');
      })
      .catch(() => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        resolve('');
      });
  });
}

function buildBanner(): void {
  const bar = create(
    'div',
    'cookie-bar',
    '<div class="cookie-txt">' +
      '<i class="ri-cookie-line" style="font-size:23px;color:var(--accent)"></i>' +
      '<p>Мы используем cookie, чтобы понимать, кто заходит на сайт. ' +
      '<b>Нажмите «Ок»</b>, чтобы продолжить.</p>' +
      '</div>' +
      '<div class="cookie-actions">' +
      '<button class="btn btn-primary" type="button"><i class="ri-check-line"></i> Ок</button>' +
      '</div>'
  );
  bar.setAttribute('role', 'dialog');
  bar.setAttribute('aria-live', 'polite');

  const button = bar.querySelector('button') as HTMLButtonElement;

  const hide = (): void => {
    bar.classList.remove('on');
    window.setTimeout(() => bar.remove(), 500);
  };

  button.addEventListener('click', () => {
    button.disabled = true;
    button.innerHTML = '<i class="ri-loader-4-line spin"></i> Минутку…';
    fetchIp()
      .then((ip) => acceptConsent(ip))
      .then(hide, hide);
  });

  document.body.appendChild(bar);
  requestAnimationFrame(() => window.setTimeout(() => bar.classList.add('on'), 60));
}

export function initCookieBanner(): void {
  if (readRaw('sa.cookieOk') === '1') return;
  window.setTimeout(buildBanner, 1200);
}
