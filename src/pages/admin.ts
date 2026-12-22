import '../styles/index.css';
import { byId, on, escapeHtml } from '../core/dom';
import { initTheme } from '../core/theme';
import { toast } from '../core/toast';
import type { RawQuestion, SubjectDef, VisitRecord } from '../core/types';
import { cloneDefaults, fetchRemoteCatalog, saveCatalog } from '../features/catalog';
import { startSnow } from '../ui/snow';

const ADMIN_LOGIN = 'arseny';
const ADMIN_PASS = 'sigma2026';

const API = 'https://api.restful-api.dev/objects/ff808181a2289a8e01a29533d7b9593d';
const NAME = 'verllasen_site_visits_v1';
const ONLINE_MS = 5 * 60 * 1000;

const SESSION_MS = 30 * 60 * 1000;
const LOCK_KEY = 'sa.adminLock';
const MAX_TRIES = 5;
const LOCK_MS = 5 * 60 * 1000;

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
    if (sessionStorage.getItem('sa.admin') !== '1') return false;
    const at = Number(sessionStorage.getItem('sa.adminAt') ?? 0);
    if (!at || Date.now() - at > SESSION_MS) {
      setAuthed(false);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function setAuthed(value: boolean): void {
  try {
    if (value) {
      sessionStorage.setItem('sa.admin', '1');
      sessionStorage.setItem('sa.adminAt', String(Date.now()));
    } else {
      sessionStorage.removeItem('sa.admin');
      sessionStorage.removeItem('sa.adminAt');
    }
  } catch {
    /* storage unavailable */
  }
}

function touchSession(): void {
  try {
    if (sessionStorage.getItem('sa.admin') === '1') {
      sessionStorage.setItem('sa.adminAt', String(Date.now()));
    }
  } catch {
    /* storage unavailable */
  }
}

function readLock(): { tries: number; until: number } {
  try {
    const raw = localStorage.getItem(LOCK_KEY);
    if (raw) return JSON.parse(raw) as { tries: number; until: number };
  } catch {
    /* ignore */
  }
  return { tries: 0, until: 0 };
}

function writeLock(value: { tries: number; until: number }): void {
  try {
    localStorage.setItem(LOCK_KEY, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}

function lockRemaining(): number {
  const lock = readLock();
  return lock.until > Date.now() ? lock.until - Date.now() : 0;
}

function registerFailure(): number {
  const lock = readLock();
  const tries = lock.tries + 1;
  if (tries >= MAX_TRIES) {
    writeLock({ tries: 0, until: Date.now() + LOCK_MS });
    return LOCK_MS;
  }
  writeLock({ tries, until: 0 });
  return 0;
}

function clearLock(): void {
  writeLock({ tries: 0, until: 0 });
}

function showLoginError(message: string): void {
  const node = byId('loginErr');
  if (!node) return;
  node.textContent = message;
  node.classList.remove('hidden');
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

/* ---------------- посетители ---------------- */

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

/* ---------------- тесты ---------------- */

let catalogSubjects: SubjectDef[] = [];
let catalogSeeded = false;

function setTestsStatus(text: string): void {
  setText('testsStatus', text);
}

function questionCountLabel(subject: SubjectDef): string {
  if (subject.questions?.length) return String(subject.questions.length);
  return subject.file ? 'файл' : '—';
}

function renderTests(): void {
  const body = byId('testsBody');
  if (!body) return;

  if (!catalogSubjects.length) {
    body.innerHTML = '<tr><td colspan="5" class="tbl-empty">Список пуст. Нажмите «Добавить тест».</td></tr>';
  } else {
    body.innerHTML = catalogSubjects
      .map(
        (subject) =>
          '<tr>' +
          `<td><b>${escapeHtml(subject.title)}</b><div class="faint tiny">${escapeHtml(subject.key)}</div></td>` +
          `<td>${escapeHtml(subject.group || '—')}</td>` +
          `<td>${escapeHtml(subject.course || '—')}</td>` +
          `<td>${escapeHtml(questionCountLabel(subject))}</td>` +
          `<td><button class="btn-text danger" type="button" data-remove="${escapeHtml(subject.key)}"><i class="ri-delete-bin-6-line"></i> Убрать</button></td>` +
          '</tr>'
      )
      .join('');
  }

  setTestsStatus(`${catalogSubjects.length} тестов · ${catalogSeeded ? 'свой список' : 'стандартный список'}`);
}

async function loadTests(): Promise<void> {
  setTestsStatus('Загрузка…');
  try {
    const remote = await fetchRemoteCatalog();
    if (remote) {
      catalogSubjects = remote;
      catalogSeeded = true;
    } else {
      catalogSubjects = cloneDefaults();
      catalogSeeded = false;
    }
  } catch {
    catalogSubjects = cloneDefaults();
    catalogSeeded = false;
    toast('Не удалось загрузить список — показан стандартный.');
  }
  renderTests();
}

async function persistTests(): Promise<void> {
  setTestsStatus('Сохранение…');
  try {
    await saveCatalog(catalogSubjects);
    catalogSeeded = true;
    renderTests();
    toast('Список тестов сохранён');
  } catch {
    setTestsStatus('Ошибка сохранения');
    toast('Не удалось сохранить. Проверьте интернет.');
  }
}

function showTestError(message: string): void {
  const node = byId('tfErr');
  if (!node) return;
  node.textContent = message;
  node.classList.remove('hidden');
}

function resetTestForm(): void {
  ['tfTitle', 'tfGroup', 'tfCourse', 'tfDesc', 'tfEmoji', 'tfFile', 'tfQuestions'].forEach((id) => {
    const node = byId<HTMLInputElement | HTMLTextAreaElement>(id);
    if (node) node.value = '';
  });
  const accent = byId<HTMLSelectElement>('tfAccent');
  if (accent) accent.value = 'violet';
  byId('tfErr')?.classList.add('hidden');
  byId('testForm')?.classList.add('hidden');
}

function addTest(): void {
  const title = (byId<HTMLInputElement>('tfTitle')?.value ?? '').trim();
  if (!title) {
    showTestError('Введите название теста.');
    return;
  }

  const filePath = (byId<HTMLInputElement>('tfFile')?.value ?? '').trim();
  const raw = (byId<HTMLTextAreaElement>('tfQuestions')?.value ?? '').trim();

  let questions: RawQuestion[] | undefined;
  if (raw) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) throw new Error('not array');
      questions = parsed as RawQuestion[];
    } catch {
      showTestError('Вопросы должны быть JSON-массивом. Проверьте формат.');
      return;
    }
    if (!questions.length) {
      showTestError('Массив вопросов пуст.');
      return;
    }
  }

  if (!questions?.length && !filePath) {
    showTestError('Вставьте вопросы в JSON или укажите путь к файлу.');
    return;
  }

  const key = 'u-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const accentValue = byId<HTMLSelectElement>('tfAccent')?.value as SubjectDef['accent'];

  catalogSubjects.push({
    key,
    file: filePath,
    title,
    emoji: (byId<HTMLInputElement>('tfEmoji')?.value ?? '').trim() || 'book',
    accent: accentValue || 'violet',
    desc: (byId<HTMLInputElement>('tfDesc')?.value ?? '').trim() || 'Новый тест',
    group: (byId<HTMLInputElement>('tfGroup')?.value ?? '').trim() || undefined,
    course: (byId<HTMLInputElement>('tfCourse')?.value ?? '').trim() || undefined,
    questions
  });

  resetTestForm();
  void persistTests();
}

function removeTest(key: string): void {
  const subject = catalogSubjects.find((item) => item.key === key);
  if (!subject) return;
  if (!window.confirm(`Убрать тест «${subject.title}» с сайта?`)) return;
  catalogSubjects = catalogSubjects.filter((item) => item.key !== key);
  renderTests();
  void persistTests();
}

/* ---------------- экраны ---------------- */

function showPanel(): void {
  byId('loginScreen')?.classList.add('hidden');
  byId('panelScreen')?.classList.remove('hidden');
  touchSession();
  load();
  void loadTests();
}

function showLogin(): void {
  byId('panelScreen')?.classList.add('hidden');
  byId('loginScreen')?.classList.remove('hidden');
}

function init(): void {
  initTheme();
  startSnow();

  on(byId('loginForm'), 'submit', (event) => {
    event.preventDefault();
    const user = byId<HTMLInputElement>('loginUser')?.value.trim() ?? '';
    const pass = byId<HTMLInputElement>('loginPass')?.value ?? '';

    const wait = lockRemaining();
    if (wait > 0) {
      showLoginError(`Вход заблокирован после нескольких попыток. Подождите ${Math.ceil(wait / 60000)} мин.`);
      return;
    }

    if (user === ADMIN_LOGIN && pass === ADMIN_PASS) {
      clearLock();
      byId('loginErr')?.classList.add('hidden');
      setAuthed(true);
      showPanel();
      return;
    }

    const blocked = registerFailure();
    showLoginError(
      blocked > 0
        ? `Неверно. Вход заблокирован на ${Math.ceil(blocked / 60000)} мин.`
        : 'Неверный логин или пароль'
    );
    const passInput = byId<HTMLInputElement>('loginPass');
    if (passInput) passInput.value = '';
  });

  on(byId('logoutBtn'), 'click', () => {
    setAuthed(false);
    const userInput = byId<HTMLInputElement>('loginUser');
    const passInput = byId<HTMLInputElement>('loginPass');
    if (userInput) userInput.value = '';
    if (passInput) passInput.value = '';
    showLogin();
  });

  on(byId('refreshBtn'), 'click', () => {
    touchSession();
    load();
  });
  on(byId('clearBtn'), 'click', () => {
    touchSession();
    clear();
  });

  on(byId('addTestBtn'), 'click', () => {
    touchSession();
    byId('testForm')?.classList.remove('hidden');
  });
  on(byId('tfCancel'), 'click', () => resetTestForm());
  on(byId('testForm'), 'submit', (event) => {
    event.preventDefault();
    touchSession();
    addTest();
  });
  on(byId('seedTestsBtn'), 'click', () => {
    touchSession();
    if (!window.confirm('Заменить список стандартным набором из репозитория?')) return;
    catalogSubjects = cloneDefaults();
    renderTests();
    void persistTests();
  });
  on(byId('testsBody'), 'click', (event) => {
    const button = (event.target as HTMLElement).closest<HTMLElement>('[data-remove]');
    if (button?.dataset.remove) {
      touchSession();
      removeTest(button.dataset.remove);
    }
  });

  window.setInterval(() => {
    const panel = byId('panelScreen');
    if (panel && !panel.classList.contains('hidden') && !isAuthed()) showLogin();
  }, 60000);

  if (isAuthed()) showPanel();
  else showLogin();
}

init();
