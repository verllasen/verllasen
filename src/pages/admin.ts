import '../styles/index.css';
import { byId, on, escapeHtml } from '../core/dom';
import { initTheme } from '../core/theme';
import { toast } from '../core/toast';
import type { VisitRecord } from '../core/types';
import { startSnow } from '../ui/snow';

const ADMIN_LOGIN = 'arseny';
const ADMIN_PASS = 'sigma2026';

const API = 'https://api.restful-api.dev/objects/ff808181a2289a8e01a29533d7b9593d';
const NAME = 'verllasen_site_visits_v1';
const ONLINE_MS = 5 * 60 * 1000;

interface ApiPayload {
  data?: { visits?: VisitRecord[] };
}

interface Group {
  vid: string;
  count: number;
  first: number;
  last: number;
  lastRec: VisitRecord;
}

function isAuthed(): boolean {
  try {
    return sessionStorage.getItem('sa.admin') === '1';
  } catch {
    return false;
  }
}

function setAuthed(value: boolean): void {
  try {
    if (value) sessionStorage.setItem('sa.admin', '1');
    else sessionStorage.removeItem('sa.admin');
  } catch {
    /* storage unavailable */
  }
}

function device(ua: string): string {
  let os = 'Неизвестно';
  if (/Windows NT 10|Windows NT 11/.test(ua)) os = 'Windows 10/11';
  else if (/Windows NT/.test(ua)) os = 'Windows';
  else if (/Android/.test(ua)) os = 'Android';
  else if (/iPhone|iPad|iPod/.test(ua)) os = 'iOS';
  else if (/Mac OS X/.test(ua)) os = 'macOS';
  else if (/Linux/.test(ua)) os = 'Linux';

  let browser = 'Браузер';
  if (/YaBrowser/.test(ua)) browser = 'Yandex';
  else if (/Edg\//.test(ua)) browser = 'Edge';
  else if (/OPR\/|Opera/.test(ua)) browser = 'Opera';
  else if (/Chrome\//.test(ua)) browser = 'Chrome';
  else if (/Firefox\//.test(ua)) browser = 'Firefox';
  else if (/Safari\//.test(ua)) browser = 'Safari';

  return `${browser} · ${os}`;
}

function formatStamp(timestamp: number): string {
  if (!timestamp) return '—';
  try {
    return new Date(timestamp).toLocaleString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return '—';
  }
}

function relative(timestamp: number): string {
  const diff = Date.now() - timestamp;
  if (diff < 60000) return 'только что';
  if (diff < 3600000) return `${Math.round(diff / 60000)} мин назад`;
  if (diff < 86400000) return `${Math.round(diff / 3600000)} ч назад`;
  return `${Math.round(diff / 86400000)} дн назад`;
}

function setText(id: string, value: string | number): void {
  const node = byId(id);
  if (node) node.textContent = String(value);
}

function showPanel(): void {
  byId('loginScreen')?.classList.add('hidden');
  byId('panelScreen')?.classList.remove('hidden');
  load();
}

function showLogin(): void {
  byId('panelScreen')?.classList.add('hidden');
  byId('loginScreen')?.classList.remove('hidden');
}

function render(visits: VisitRecord[]): void {
  visits.sort((a, b) => (a.t || 0) - (b.t || 0));

  const now = Date.now();
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const todayMs = startOfDay.getTime();

  const byVid: Record<string, Group> = {};
  visits.forEach((visit) => {
    const id = visit.vid || 'anon';
    if (!byVid[id]) {
      byVid[id] = { vid: id, count: 0, first: visit.t, last: visit.t, lastRec: visit };
    }
    const group = byVid[id];
    group.count += 1;
    if ((visit.t || 0) < (group.first || 0)) group.first = visit.t;
    if ((visit.t || 0) >= (group.last || 0)) {
      group.last = visit.t;
      group.lastRec = visit;
    }
  });

  const groups = Object.values(byVid).sort((a, b) => (b.last || 0) - (a.last || 0));
  const online = visits.filter((visit) => now - (visit.t || 0) < ONLINE_MS).length;
  const today = visits.filter((visit) => (visit.t || 0) >= todayMs).length;

  setText('s-total', visits.length);
  setText('s-uniq', groups.length);
  setText('s-today', today);
  setText('s-online', online);

  const visitorsBody = byId('visitorsBody');
  if (visitorsBody) {
    if (!groups.length) {
      visitorsBody.innerHTML =
        '<tr><td colspan="7" class="tbl-empty">Пока никто не заходил. Как только люди откроют сайт — появятся здесь.</td></tr>';
    } else {
      visitorsBody.innerHTML = groups
        .map((group) => {
          const record = group.lastRec || ({} as VisitRecord);
          const isOnline = now - (group.last || 0) < ONLINE_MS;
          const shortId = (group.vid || '').slice(0, 12);
          const ref = record.ref ? record.ref.replace(/^https?:\/\//, '').split('/')[0] : 'напрямую';
          return (
            '<tr>' +
            `<td><span class="vid">${escapeHtml(shortId)}</span></td>` +
            `<td>${escapeHtml(record.ip || '—')}</td>` +
            `<td>${escapeHtml(device(record.ua))}</td>` +
            `<td>${escapeHtml(record.page || '—')}${escapeHtml(record.q ? record.q.slice(0, 24) : '')}</td>` +
            `<td>${escapeHtml(ref)}</td>` +
            `<td>${isOnline ? '<span class="dot"></span>' : ''}${escapeHtml(formatStamp(group.last))} <span class="faint">(${escapeHtml(relative(group.last))})</span></td>` +
            `<td><b>${group.count}</b></td>` +
            '</tr>'
          );
        })
        .join('');
    }
  }

  const recent = visits.slice().sort((a, b) => (b.t || 0) - (a.t || 0)).slice(0, 40);
  const recentBody = byId('recentBody');
  if (recentBody) {
    if (!recent.length) {
      recentBody.innerHTML = '<tr><td colspan="6" class="tbl-empty">Нет данных</td></tr>';
    } else {
      recentBody.innerHTML = recent
        .map((record) => {
          const zone = [record.lang, record.tz].filter(Boolean).join(' · ') || '—';
          return (
            '<tr>' +
            `<td>${escapeHtml(formatStamp(record.t))} <span class="faint">(${escapeHtml(relative(record.t))})</span></td>` +
            `<td><span class="vid">${escapeHtml((record.vid || '').slice(0, 12))}</span></td>` +
            `<td>${escapeHtml(record.ip || '—')}</td>` +
            `<td>${escapeHtml(record.page || '—')}${escapeHtml(record.q ? record.q.slice(0, 24) : '')}</td>` +
            `<td>${escapeHtml(device(record.ua))}</td>` +
            `<td>${escapeHtml(zone)}</td>` +
            '</tr>'
          );
        })
        .join('');
    }
  }
}

function load(): void {
  const visitorsBody = byId('visitorsBody');
  const recentBody = byId('recentBody');
  if (visitorsBody) visitorsBody.innerHTML = '<tr><td colspan="7" class="tbl-empty">Загрузка…</td></tr>';
  if (recentBody) recentBody.innerHTML = '<tr><td colspan="6" class="tbl-empty">Загрузка…</td></tr>';

  fetch(API, { cache: 'no-store' })
    .then((response) => response.json())
    .then((payload: ApiPayload) => {
      const visits = payload?.data?.visits;
      render(Array.isArray(visits) ? visits.slice() : []);
    })
    .catch(() => {
      if (visitorsBody) {
        visitorsBody.innerHTML =
          '<tr><td colspan="7" class="tbl-empty">Не удалось загрузить данные. Проверьте интернет и нажмите «Обновить».</td></tr>';
      }
      if (recentBody) recentBody.innerHTML = '<tr><td colspan="6" class="tbl-empty">—</td></tr>';
    });
}

function clear(): void {
  if (!window.confirm('Очистить всю историю посещений?')) return;
  fetch(API, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify({ name: NAME, data: { visits: [] } })
  })
    .then(() => load())
    .catch(() => toast('Не удалось очистить. Проверьте интернет.'));
}

function init(): void {
  initTheme();
  startSnow();

  on(byId('loginForm'), 'submit', (event) => {
    event.preventDefault();
    const user = byId<HTMLInputElement>('loginUser')?.value.trim() ?? '';
    const pass = byId<HTMLInputElement>('loginPass')?.value ?? '';
    if (user === ADMIN_LOGIN && pass === ADMIN_PASS) {
      byId('loginErr')?.classList.add('hidden');
      setAuthed(true);
      showPanel();
    } else {
      byId('loginErr')?.classList.remove('hidden');
      const passInput = byId<HTMLInputElement>('loginPass');
      if (passInput) passInput.value = '';
    }
  });

  on(byId('logoutBtn'), 'click', () => {
    setAuthed(false);
    const userInput = byId<HTMLInputElement>('loginUser');
    const passInput = byId<HTMLInputElement>('loginPass');
    if (userInput) userInput.value = '';
    if (passInput) passInput.value = '';
    showLogin();
  });

  on(byId('refreshBtn'), 'click', () => load());
  on(byId('clearBtn'), 'click', () => clear());

  if (isAuthed()) showPanel();
  else showLogin();
}

init();
