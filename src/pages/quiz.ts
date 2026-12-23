import '../styles/index.css';
import { byId, $$, escapeHtml, on, param } from '../core/dom';
import { initTheme } from '../core/theme';
import { toast } from '../core/toast';
import type { Question, SubjectDef, SubjectProgress } from '../core/types';
import { formatDate, formatTime, shuffle } from '../core/utils';
import { SUBJECTS, loadQuestions, loadSubjects, subjectByKey } from '../data/subjects';
import { analyzeLoopholes, loopholesHtml } from '../features/loopholes';
import { ACHIEVEMENTS, checkAchievements, earnedAchievements } from '../features/achievements';
import { initCookieBanner } from '../features/cookie';
import {
  accuracy,
  emptyProgress,
  getProgress,
  saveProgress
} from '../features/progress';
import { getSettings, updateSetting } from '../features/settings';
import { sfx } from '../features/sound';
import { getStats, setStats } from '../features/stats';
import { startVisitTracking } from '../features/visit';
import { addXp, getXp, levelOf, levelPercent } from '../features/xp';
import { emojiSvg, hydrateEmoji } from '../ui/emoji';
import { initVideos } from '../ui/video';

type Mode = 'learn' | 'single' | 'list' | 'flash' | 'stats';
type LearnFilter = 'all' | 'bookmark' | 'new';
type TestType = 'random' | 'all-ordered' | 'bookmarks';
type QuestionMode = 'learn' | 'test' | 'result';

let examData: Question[] = [];
let testQuestions: Question[] = [];
let userAnswers: Record<string, string[]> = {};
let currentIndex = 0;
let currentMode: Mode = 'learn';
let subjectKey = 'math';
let subject: SubjectDef = SUBJECTS[0];
let progress: SubjectProgress = emptyProgress();
let learnFilter: LearnFilter = 'all';
let lastWrongIds: string[] = [];
let flashList: Question[] = [];
let flashIndex = 0;
let timerId = 0;
let secondsElapsed = 0;
let settings = getSettings();

const EXPANDED = new Set<string>();

function setText(id: string, value: string): void {
  const node = byId(id);
  if (node) node.textContent = value;
}

function setWidth(id: string, percent: number): void {
  const node = byId(id);
  if (node) node.style.width = `${percent}%`;
}

/* ---------------- question rendering ---------------- */

function choicesHtml(item: Question, mode: QuestionMode): string {
  const multi = item.correctAnswers.length > 1;
  const answers = userAnswers[item.id] ?? [];

  return item.choices
    .map((choice, index) => {
      let className = 'choice';
      let icon = multi ? 'ri-checkbox-blank-line' : 'ri-checkbox-blank-circle-line';

      if (mode === 'learn') {
        const correct = item.correctAnswers.includes(choice);
        className += correct ? ' correct' : ' neutral';
        icon = correct ? 'ri-checkbox-circle-fill' : icon;
      } else if (mode === 'test') {
        className += ' selectable';
        const selected = answers.includes(choice);
        if (selected) {
          className += ' selected';
          icon = multi ? 'ri-checkbox-fill' : 'ri-radio-button-fill';
        }
        if (item.hintShown) {
          if (item.correctAnswers.includes(choice)) {
            className += ' correct';
            icon = 'ri-checkbox-circle-fill';
          } else if (selected) {
            className += ' incorrect';
            icon = 'ri-close-circle-fill';
          }
          className = className.replace('selectable', '');
        }
      } else {
        const correct = item.correctAnswers.includes(choice);
        const selected = answers.includes(choice);
        if (correct && selected) {
          className += ' correct';
          icon = 'ri-checkbox-circle-fill';
        } else if (correct && !selected) {
          className += ' missed';
          icon = 'ri-error-warning-fill';
        } else if (!correct && selected) {
          className += ' incorrect';
          icon = 'ri-close-circle-fill';
        } else {
          className += ' neutral';
        }
      }

      const interactive = mode === 'test' && !item.hintShown;
      const attr = interactive ? ` data-choice="${index}"` : '';
      const number = `<span class="opt-num">${index + 1}</span>`;

      return `<div class="${className}"${attr}>${number}<i class="${icon}"></i><span>${escapeHtml(choice)}</span></div>`;
    })
    .join('');
}

function learnCardHtml(item: Question): string {
  const bookmarked = progress.bookmarks.includes(item.id);
  const learned = progress.learned.includes(item.id);
  const expanded = EXPANDED.has(item.id);

  return `
    <div class="card${expanded ? ' expanded' : ''}" data-card="${item.id}">
      <div class="card-head">
        <button class="card-header" type="button" data-accordion="${item.id}">
          <span class="card-title">${escapeHtml(item.question)}</span>
          <i class="ri-arrow-down-s-line chevron"></i>
        </button>
        <div class="card-tools">
          <button class="mini-btn${bookmarked ? ' on' : ''}" type="button" data-bookmark="${item.id}" title="Закладка">
            <i class="${bookmarked ? 'ri-bookmark-3-fill' : 'ri-bookmark-3-line'}"></i>
          </button>
          <button class="mini-btn" type="button" data-learned="${item.id}" title="Освоено"${learned ? ' style="color:var(--ok)"' : ''}>
            <i class="${learned ? 'ri-checkbox-circle-fill' : 'ri-checkbox-circle-line'}"></i>
          </button>
        </div>
      </div>
      <div class="card-body" data-body="${item.id}">
        <div class="card-content">
          <div class="divider"></div>
          <div class="choices">${choicesHtml(item, 'learn')}</div>
        </div>
      </div>
    </div>`;
}

function openCardHtml(item: Question, mode: QuestionMode): string {
  const multi = item.correctAnswers.length > 1;
  const attribute = mode === 'result' ? 'data-result-card' : 'data-test-card';
  return `
    <div class="card open-card" ${attribute}="${item.id}">
      <div class="card-header">
        <span class="card-title">${escapeHtml(item.question)}</span>
        ${multi ? '<span class="badge">Несколько вариантов ответа</span>' : ''}
      </div>
      <div class="card-content">
        <div class="choices">${choicesHtml(item, mode)}</div>
      </div>
    </div>`;
}

/* ---------------- learning view ---------------- */

function filteredLearn(): Question[] {
  const query = (byId<HTMLInputElement>('searchInput')?.value ?? '').toLowerCase().trim();
  return examData.filter((item) => {
    if (learnFilter === 'bookmark' && !progress.bookmarks.includes(item.id)) return false;
    if (learnFilter === 'new' && progress.learned.includes(item.id)) return false;
    if (!query) return true;
    return (
      item.question.toLowerCase().includes(query) ||
      item.choices.some((choice) => choice.toLowerCase().includes(query)) ||
      item.correctAnswers.some((answer) => answer.toLowerCase().includes(query))
    );
  });
}

function renderLoopholes(): void {
  const panel = byId('loopholesPanel');
  if (!panel) return;
  panel.innerHTML = loopholesHtml(analyzeLoopholes(examData), escapeHtml);
}

function renderLearnList(): void {
  const container = byId('qaList');
  const emptyState = byId('emptyState');
  if (!container) return;

  const items = filteredLearn();
  setText('learnCount', `${items.length} / ${examData.length}`);

  if (!items.length) {
    container.innerHTML = '';
    emptyState?.classList.remove('hidden');
    return;
  }

  emptyState?.classList.add('hidden');
  container.innerHTML = items.map(learnCardHtml).join('');
  hydrateEmoji(container);

  items.forEach((item) => {
    if (!EXPANDED.has(item.id)) return;
    const body = container.querySelector<HTMLElement>(`[data-body="${item.id}"]`);
    if (body) body.style.maxHeight = `${body.scrollHeight}px`;
  });
}

function toggleAccordion(id: string): void {
  const card = byId(`qaList`)?.querySelector<HTMLElement>(`[data-card="${id}"]`);
  const body = card?.querySelector<HTMLElement>(`[data-body="${id}"]`);
  if (!card || !body) return;

  const expanded = card.classList.toggle('expanded');
  if (expanded) {
    EXPANDED.add(id);
    body.style.maxHeight = `${body.scrollHeight}px`;
  } else {
    EXPANDED.delete(id);
    body.style.maxHeight = '';
  }
}

function toggleBookmark(id: string): void {
  const index = progress.bookmarks.indexOf(id);
  if (index >= 0) progress.bookmarks.splice(index, 1);
  else progress.bookmarks.push(id);
  saveProgress(subjectKey, progress);
  sfx('click');
  rerenderLearnCard(id);
  toast(index >= 0 ? 'Убрано из закладок' : 'Добавлено в закладки');
}

function toggleLearned(id: string): void {
  const index = progress.learned.indexOf(id);
  if (index >= 0) progress.learned.splice(index, 1);
  else progress.learned.push(id);
  saveProgress(subjectKey, progress);
  sfx('click');
  rerenderLearnCard(id);
}

function rerenderLearnCard(id: string): void {
  const item = examData.find((question) => question.id === id);
  const card = byId('qaList')?.querySelector<HTMLElement>(`[data-card="${id}"]`);
  if (!item || !card) return;

  card.outerHTML = learnCardHtml(item);
  const fresh = byId('qaList')?.querySelector<HTMLElement>(`[data-card="${id}"]`);
  const body = fresh?.querySelector<HTMLElement>(`[data-body="${id}"]`);
  if (fresh && body && EXPANDED.has(id)) {
    fresh.classList.add('expanded');
    body.style.maxHeight = `${body.scrollHeight}px`;
  }
}

function setLearnFilter(filter: LearnFilter): void {
  learnFilter = filter;
  $$<HTMLElement>('[data-filter]').forEach((button) => {
    button.classList.toggle('active', button.dataset.filter === filter);
  });
  renderLearnList();
}

/* ---------------- timer ---------------- */

function updateTimer(): void {
  setText('timerDisplay', formatTime(secondsElapsed));
}

function startTimer(): void {
  window.clearInterval(timerId);
  secondsElapsed = 0;
  updateTimer();
  byId('timerBadge')?.classList.remove('hidden');
  timerId = window.setInterval(() => {
    secondsElapsed += 1;
    updateTimer();
  }, 1000);
}

function stopTimer(): void {
  window.clearInterval(timerId);
  byId('timerBadge')?.classList.add('hidden');
}

/* ---------------- xp ---------------- */

function updateXp(): void {
  const xp = getXp();
  setText('levelNumber', String(levelOf(xp)));
  setWidth('xpFill', levelPercent(xp));
}

/* ---------------- tests ---------------- */

function isCorrect(item: Question): boolean {
  const correct = [...item.correctAnswers].sort();
  const given = [...(userAnswers[item.id] ?? [])].sort();
  return JSON.stringify(correct) === JSON.stringify(given);
}

function startTest(mode: 'single' | 'list', type: TestType, customPool?: Question[]): void {
  userAnswers = {};
  currentIndex = 0;
  currentMode = mode;
  examData.forEach((item) => {
    item.hintShown = false;
  });

  const pool = customPool ? [...customPool] : [...examData];
  let selected: Question[];
  if (type === 'random') {
    const size = settings.count || pool.length;
    const chosen = new Set(shuffle(pool).slice(0, Math.min(size, pool.length)).map((item) => item.id));
    selected = pool.filter((item) => chosen.has(item.id));
  } else if (type === 'bookmarks') {
    if (!progress.bookmarks.length) {
      toast('Сначала отметьте вопросы закладками');
      return;
    }
    selected = pool.filter((item) => progress.bookmarks.includes(item.id));
  } else {
    selected = pool;
  }

  testQuestions = selected.map((item) => ({
    ...item,
    choices: [...item.choices],
    hintShown: false
  }));

  if (!testQuestions.length) {
    toast('Нет вопросов для теста');
    return;
  }

  startTimer();
  if (mode === 'single') {
    switchView('viewSingle');
    renderSingle();
  } else {
    switchView('viewList');
    renderList();
  }
}

function renderSingle(): void {
  const container = byId('singleQuestion');
  const item = testQuestions[currentIndex];
  if (!container || !item) return;

  setText('singleCurrent', String(currentIndex + 1));
  setText('singleTotal', String(testQuestions.length));
  setWidth('singleProgress', (currentIndex / testQuestions.length) * 100);

  const answered = testQuestions.filter((question) => (userAnswers[question.id] ?? []).length > 0).length;
  setText('singleAnswered', String(answered));

  const bookmark = byId('singleBookmark');
  const active = progress.bookmarks.includes(item.id);
  bookmark?.classList.toggle('on', active);
  if (bookmark) bookmark.innerHTML = `<i class="${active ? 'ri-bookmark-3-fill' : 'ri-bookmark-3-line'}"></i>`;

  container.innerHTML = openCardHtml(item, 'test');
  hydrateEmoji(container);

  const prev = byId('singlePrev');
  if (prev) prev.style.visibility = currentIndex > 0 ? 'visible' : 'hidden';
  const last = currentIndex === testQuestions.length - 1;
  byId('singleNext')?.classList.toggle('hidden', last);
  byId('singleFinish')?.classList.toggle('hidden', !last);
}

function renderList(): void {
  const container = byId('listQuestions');
  if (!container) return;
  container.innerHTML = testQuestions.map((item) => openCardHtml(item, 'test')).join('');
  hydrateEmoji(container);
  updateListProgress();
}

function updateListProgress(): void {
  const answered = testQuestions.filter((question) => (userAnswers[question.id] ?? []).length > 0).length;
  setText('listAnswered', String(answered));
  setText('listTotal', String(testQuestions.length));
  setWidth('listProgress', testQuestions.length ? (answered / testQuestions.length) * 100 : 0);
}

function toggleChoice(questionId: string, choiceIndex: number): void {
  const item = testQuestions.find((question) => question.id === questionId);
  if (!item) return;
  if (item.hintShown && currentMode === 'single') return;

  const choice = item.choices[choiceIndex];
  const multi = item.correctAnswers.length > 1;
  const current = userAnswers[questionId] ?? [];

  if (multi) {
    userAnswers[questionId] = current.includes(choice)
      ? current.filter((answer) => answer !== choice)
      : [...current, choice];
  } else {
    userAnswers[questionId] = [choice];
  }
  sfx('click');

  if (currentMode === 'single') {
    renderSingle();
  } else if (currentMode === 'list') {
    const card = byId('listQuestions')?.querySelector<HTMLElement>(`[data-test-card="${questionId}"]`);
    if (card) {
      card.outerHTML = openCardHtml(item, 'test');
      updateListProgress();
    }
  }
}

function finishTest(): void {
  stopTimer();

  let correctCount = 0;
  let streak = 0;
  let bestStreak = 0;

  testQuestions.forEach((item) => {
    if (isCorrect(item)) {
      correctCount += 1;
      streak += 1;
      bestStreak = Math.max(bestStreak, streak);
      if (!progress.learned.includes(item.id)) progress.learned.push(item.id);
    } else {
      streak = 0;
    }
  });

  const total = testQuestions.length;
  const percent = total ? Math.round((correctCount / total) * 100) : 0;
  lastWrongIds = testQuestions.filter((item) => !isCorrect(item)).map((item) => item.id);

  progress.attempts += 1;
  progress.best = Math.max(progress.best, percent);
  progress.history.unshift({ s: correctCount, t: total, d: new Date().toISOString() });
  progress.history = progress.history.slice(0, 20);
  saveProgress(subjectKey, progress);

  const stats = getStats();
  stats.answered += total;
  stats.tests += 1;
  if (percent === 100) stats.perfect += 1;
  if (!stats.subjects.includes(subjectKey)) stats.subjects.push(subjectKey);
  stats.streakBest = Math.max(stats.streakBest, bestStreak);
  setStats(stats);

  const gained = correctCount * 10 + total * 2 + (percent === 100 ? 50 : 0);
  addXp(gained);
  updateXp();

  setText('resultPercent', `${percent}%`);
  setText('resultFraction', `${correctCount} / ${total}`);
  setText('resultTime', formatTime(secondsElapsed));

  const xpNode = byId('resultXp');
  if (xpNode) {
    xpNode.style.display = 'inline-flex';
    xpNode.innerHTML = `<i class="ri-flashlight-fill"></i> +${gained} XP`;
  }

  const radius = 72;
  const circumference = 2 * Math.PI * radius;
  const ring = byId<HTMLElement>('ringFill');
  if (ring) {
    ring.style.strokeDasharray = String(circumference);
    ring.style.strokeDashoffset = String(circumference);
    requestAnimationFrame(() => {
      ring.style.strokeDashoffset = String(circumference * (1 - percent / 100));
    });
  }

  let emoji = 'sad';
  let title = 'Можно лучше';
  let grade = 'Стоит повторить материал';
  if (percent >= 90) {
    emoji = 'trophy';
    title = 'Великолепно!';
    grade = 'Превосходный результат';
  } else if (percent >= 75) {
    emoji = 'fire';
    title = 'Отлично!';
    grade = 'Хороший уровень подготовки';
  } else if (percent >= 50) {
    emoji = 'cool';
    title = 'Неплохо!';
    grade = 'Есть куда расти';
  }

  const emojiNode = byId('resultEmoji');
  if (emojiNode) emojiNode.innerHTML = emojiSvg(emoji, 76);
  setText('resultTitle', title);
  setText('resultGrade', grade);

  const retry = byId('retryWrong');
  if (retry) retry.style.display = lastWrongIds.length ? 'inline-flex' : 'none';
  byId('errorsBlock')?.classList.add('hidden');

  switchView('viewResults');
  sfx('finish');
  if (percent >= 75) confetti();
  checkAchievements(subjectKey, progress, true);
}

function confetti(): void {
  if (!settings.anim) return;
  const box = byId('confetti');
  if (!box) return;
  const colors = ['#6d4aff', '#a855f7', '#2563eb', '#10b981', '#f59e0b', '#ef4444', '#38bdf8'];
  for (let index = 0; index < 90; index += 1) {
    const piece = document.createElement('i');
    piece.style.left = `${Math.random() * 100}vw`;
    piece.style.background = colors[index % colors.length];
    piece.style.animationDuration = `${1.6 + Math.random() * 1.6}s`;
    piece.style.animationDelay = `${Math.random() * 0.4}s`;
    piece.style.width = `${6 + Math.random() * 8}px`;
    piece.style.height = `${8 + Math.random() * 10}px`;
    box.appendChild(piece);
    window.setTimeout(() => piece.remove(), 4200);
  }
}

/* ---------------- flashcards ---------------- */

function renderFlash(): void {
  const card = byId('flashCard');
  card?.classList.remove('flipped');
  const item = flashList[flashIndex];
  if (!item) return;
  setText('flashQuestion', item.question);
  const answer = byId('flashAnswer');
  if (answer) answer.innerHTML = item.correctAnswers.map((value) => `<div>${escapeHtml(value)}</div>`).join('');
  setText('flashCounter', `${flashIndex + 1} / ${flashList.length}`);
}

function flashNext(): void {
  flashIndex = (flashIndex + 1) % flashList.length;
  renderFlash();
}

function flashPrev(): void {
  flashIndex = (flashIndex - 1 + flashList.length) % flashList.length;
  renderFlash();
}

/* ---------------- statistics ---------------- */

function renderStats(): void {
  const stats = getStats();
  const xp = getXp();

  setText('statsXp', String(xp));
  setText('statsLevel', String(levelOf(xp)));
  setText('statsAnswered', String(stats.answered));
  setText('statsAccuracy', accuracy(subjectKey, progress));
  setText('statsSubjectName', subject.title);

  const percent = examData.length ? Math.round((progress.learned.length / examData.length) * 100) : 0;
  setText('statsLearnedPercent', `${percent}%`);
  setWidth('statsLearnedBar', percent);
  setText('statsBookmarks', String(progress.bookmarks.length));
  setText('statsLearned', String(progress.learned.length));
  setText('statsBest', String(progress.best));

  const earned = earnedAchievements();
  const container = byId('achievements');
  if (container) {
    container.innerHTML = ACHIEVEMENTS.map(
      (achievement) => `
        <div class="achv${earned[achievement.id] ? '' : ' locked'}">
          <span data-emoji="${achievement.emoji}" data-emoji-size="34"></span>
          <div>
            <div class="achv-name">${escapeHtml(achievement.name)}</div>
            <div class="achv-desc">${escapeHtml(achievement.desc)}</div>
          </div>
          ${earned[achievement.id] ? '<i class="ri-check-double-fill achv-check"></i>' : '<i class="ri-lock-line achv-lock"></i>'}
        </div>`
    ).join('');
    hydrateEmoji(container);
  }

  const history = byId('history');
  if (history) {
    history.innerHTML = progress.history.length
      ? progress.history
          .map((record) => {
            const value = Math.round((record.s / record.t) * 100);
            return `
              <div class="hist-row">
                <span class="hist-date">${formatDate(record.d)}</span>
                <span class="hist-bar"><i style="width:${value}%"></i></span>
                <span class="hist-score">${record.s}/${record.t} · ${value}%</span>
              </div>`;
          })
          .join('')
      : '<p class="muted" style="padding:10px 0">Пока нет пройденных тестов.</p>';
  }

  checkAchievements(subjectKey, progress, false);
}

/* ---------------- navigation ---------------- */

function switchView(viewId: string): void {
  $$<HTMLElement>('.view').forEach((view) => view.classList.add('hidden'));
  byId(viewId)?.classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function switchTab(tab: string): void {
  $$<HTMLElement>('[data-tab]').forEach((button) => {
    button.classList.toggle('active', button.dataset.tab === tab);
  });

  stopTimer();

  if (tab === 'learn') {
    currentMode = 'learn';
    switchView('viewLearn');
    renderLearnList();
  } else if (tab === 'test') {
    currentMode = 'single';
    switchView('viewSetup');
  } else if (tab === 'list') {
    startTest('list', 'all-ordered');
  } else if (tab === 'flash') {
    currentMode = 'flash';
    switchView('viewFlash');
    renderFlash();
  } else if (tab === 'stats') {
    currentMode = 'stats';
    switchView('viewStats');
    renderStats();
  }
}

/* ---------------- settings ---------------- */

function syncSettings(): void {
  byId('swSound')?.classList.toggle('on', settings.sound);
  byId('swAnim')?.classList.toggle('on', settings.anim);
  $$<HTMLElement>('[data-count]').forEach((button) => {
    button.classList.toggle('on', Number(button.dataset.count) === settings.count);
  });
}

function toggleSheet(open: boolean): void {
  byId('settingsSheet')?.classList.toggle('hidden', !open);
}

function bindSettings(): void {
  on(byId('settingsBtn'), 'click', () => toggleSheet(true));
  on(byId('closeSettings'), 'click', () => toggleSheet(false));
  const sheet = byId('settingsSheet');
  on(sheet, 'click', (event) => {
    if (event.target === sheet) toggleSheet(false);
  });

  on(byId('swSound'), 'click', () => {
    settings = updateSetting('sound', !settings.sound);
    syncSettings();
    if (settings.sound) sfx('correct');
    toast(`Звук: ${settings.sound ? 'вкл' : 'выкл'}`);
  });
  on(byId('swAnim'), 'click', () => {
    settings = updateSetting('anim', !settings.anim);
    syncSettings();
    toast(`Анимации: ${settings.anim ? 'вкл' : 'выкл'}`);
  });
  $$<HTMLElement>('[data-count]').forEach((button) => {
    button.addEventListener('click', () => {
      settings = updateSetting('count', Number(button.dataset.count) || 0);
      syncSettings();
      toast(`Вопросов в тесте: ${settings.count || 'все'}`);
    });
  });
  on(byId('resetProgress'), 'click', () => {
    progress = emptyProgress();
    saveProgress(subjectKey, progress);
    EXPANDED.clear();
    toggleSheet(false);
    toast('Прогресс предмета сброшен');
    if (currentMode === 'learn') renderLearnList();
    if (currentMode === 'stats') renderStats();
  });
}

/* ---------------- keyboard ---------------- */

function handleKeys(event: KeyboardEvent): void {
  const tag = (event.target as HTMLElement | null)?.tagName.toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

  if (currentMode === 'flash') {
    if (event.key === 'ArrowRight') flashNext();
    else if (event.key === 'ArrowLeft') flashPrev();
    else if (event.key === ' ') {
      event.preventDefault();
      byId('flashCard')?.classList.toggle('flipped');
    }
    return;
  }

  if (currentMode !== 'single') return;
  const item = testQuestions[currentIndex];
  if (!item) return;

  if (event.key === 'ArrowRight' || event.key === ' ') {
    event.preventDefault();
    if (currentIndex < testQuestions.length - 1) {
      currentIndex += 1;
      renderSingle();
    }
  } else if (event.key === 'ArrowLeft') {
    if (currentIndex > 0) {
      currentIndex -= 1;
      renderSingle();
    }
  } else if (event.key.toLowerCase() === 'h') {
    item.hintShown = true;
    sfx('click');
    renderSingle();
  } else if (/^[1-9]$/.test(event.key)) {
    const index = Number(event.key) - 1;
    if (index < item.choices.length) toggleChoice(item.id, index);
  }
}

/* ---------------- events ---------------- */

function bindEvents(): void {
  $$<HTMLElement>('[data-tab]').forEach((button) => {
    button.addEventListener('click', () => switchTab(button.dataset.tab ?? 'learn'));
  });

  $$<HTMLElement>('[data-filter]').forEach((button) => {
    button.addEventListener('click', () => setLearnFilter((button.dataset.filter as LearnFilter) ?? 'all'));
  });

  on(byId('searchInput'), 'input', () => renderLearnList());
  on(byId('expandAll'), 'click', () => {
    $$<HTMLElement>('[data-card]').forEach((card) => {
      const id = card.dataset.card;
      if (!id) return;
      card.classList.add('expanded');
      EXPANDED.add(id);
      const body = card.querySelector<HTMLElement>(`[data-body="${id}"]`);
      if (body) body.style.maxHeight = `${body.scrollHeight}px`;
    });
  });
  on(byId('collapseAll'), 'click', () => {
    $$<HTMLElement>('[data-card]').forEach((card) => {
      const id = card.dataset.card;
      if (!id) return;
      card.classList.remove('expanded');
      EXPANDED.delete(id);
      const body = card.querySelector<HTMLElement>(`[data-body="${id}"]`);
      if (body) body.style.maxHeight = '';
    });
  });

  on(byId('qaList'), 'click', (event) => {
    const target = event.target as HTMLElement;
    const accordion = target.closest<HTMLElement>('[data-accordion]');
    if (accordion?.dataset.accordion) return toggleAccordion(accordion.dataset.accordion);

    const bookmark = target.closest<HTMLElement>('[data-bookmark]');
    if (bookmark?.dataset.bookmark) {
      event.stopPropagation();
      return toggleBookmark(bookmark.dataset.bookmark);
    }

    const learned = target.closest<HTMLElement>('[data-learned]');
    if (learned?.dataset.learned) {
      event.stopPropagation();
      return toggleLearned(learned.dataset.learned);
    }
  });

  $$<HTMLElement>('[data-start]').forEach((button) => {
    button.addEventListener('click', () => startTest('single', (button.dataset.start as TestType) ?? 'random'));
  });

  on(byId('singlePrev'), 'click', () => {
    if (currentIndex > 0) {
      currentIndex -= 1;
      renderSingle();
    }
  });
  on(byId('singleNext'), 'click', () => {
    if (currentIndex < testQuestions.length - 1) {
      currentIndex += 1;
      renderSingle();
    }
  });
  on(byId('singleFinish'), 'click', () => finishTest());
  on(byId('singleBookmark'), 'click', () => {
    const item = testQuestions[currentIndex];
    if (!item) return;
    const index = progress.bookmarks.indexOf(item.id);
    if (index >= 0) progress.bookmarks.splice(index, 1);
    else progress.bookmarks.push(item.id);
    saveProgress(subjectKey, progress);
    sfx('click');
    renderSingle();
  });

  const hintButton = byId('hintBtn');
  on(hintButton, 'click', () => {
    const item = testQuestions[currentIndex];
    if (!item) return;
    item.hintShown = true;
    sfx('click');
    renderSingle();
  });

  on(byId('singleQuestion'), 'click', (event) => {
    const choice = (event.target as HTMLElement).closest<HTMLElement>('[data-choice]');
    if (!choice) return;
    const card = choice.closest<HTMLElement>('[data-test-card]');
    const questionId = card?.dataset.testCard;
    if (!questionId) return;
    toggleChoice(questionId, Number(choice.dataset.choice));
  });

  on(byId('listQuestions'), 'click', (event) => {
    const choice = (event.target as HTMLElement).closest<HTMLElement>('[data-choice]');
    if (!choice) return;
    const card = choice.closest<HTMLElement>('[data-test-card]');
    const questionId = card?.dataset.testCard;
    if (!questionId) return;
    toggleChoice(questionId, Number(choice.dataset.choice));
  });

  $$<HTMLElement>('[data-finish]').forEach((button) => {
    button.addEventListener('click', () => finishTest());
  });

  on(byId('flashCard'), 'click', () => {
    byId('flashCard')?.classList.toggle('flipped');
    sfx('click');
  });
  $$<HTMLElement>('[data-flash]').forEach((button) => {
    button.addEventListener('click', () => {
      const action = button.dataset.flash;
      if (action === 'next') flashNext();
      else if (action === 'prev') flashPrev();
      else if (action === 'shuffle') {
        flashList = shuffle(flashList);
        flashIndex = 0;
        renderFlash();
        toast('Карточки перемешаны');
      } else if (action === 'know') {
        const item = flashList[flashIndex];
        if (item && !progress.learned.includes(item.id)) {
          progress.learned.push(item.id);
          saveProgress(subjectKey, progress);
        }
        addXp(3);
        updateXp();
        flashNext();
      } else if (action === 'dont-know') {
        flashNext();
      }
    });
  });

  on(byId('retryWrong'), 'click', () => {
    const wrong = testQuestions.filter((item) => !isCorrect(item));
    if (!wrong.length) {
      toast('Ошибок нет — отличная работа!');
      return;
    }
    startTest('single', 'all-ordered', wrong);
  });

  on(byId('showErrors'), 'click', () => {
    const container = byId('errorsList');
    if (!container) return;
    container.innerHTML = testQuestions.map((item) => openCardHtml(item, 'result')).join('');
    hydrateEmoji(container);
    byId('errorsBlock')?.classList.remove('hidden');
    byId('errorsBlock')?.scrollIntoView({ behavior: 'smooth' });
  });

  on(byId('newTest'), 'click', () => switchTab('test'));
  on(byId('scrollTop'), 'click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

  document.addEventListener('keydown', handleKeys);
}

/* ---------------- init ---------------- */

function buildQuestions(raw: { question: string; choices: string[]; correctAnswers: string[] }[]): Question[] {
  return raw.map((item, index) => ({
    id: `q-${index}`,
    question: item.question,
    choices: [...item.choices],
    correctAnswers: item.correctAnswers,
    hintShown: false
  }));
}

async function init(): Promise<void> {
  subjectKey = param('subject') ?? 'math';
  settings = getSettings();

  initTheme();
  if (window.matchMedia('(prefers-color-scheme: light)').matches && !localStorage.getItem('sa.theme')) {
    document.documentElement.setAttribute('data-theme', 'light');
  }

  const list = await loadSubjects();
  subject = subjectByKey(subjectKey, list);
  progress = getProgress(subjectKey);

  document.documentElement.setAttribute('data-accent', subject.accent);
  initVideos();
  startVisitTracking();
  initCookieBanner();
  hydrateEmoji(document);

  document.title = `${subject.title} — Ответы на зачёты`;
  setText('headerTitle', subject.title);
  setText('headerSub', `${subject.desc} · verllasen`);
  const headerEmoji = byId('headerEmoji');
  if (headerEmoji) headerEmoji.innerHTML = emojiSvg(subject.emoji, 38);

  syncSettings();
  bindSettings();
  bindEvents();
  updateXp();

  loadQuestions(subject)
    .then((raw) => {
      examData = buildQuestions(raw);
      byId('loader')?.classList.add('hidden');
      flashList = [...examData];
      flashIndex = 0;
      renderLoopholes();
      switchTab('learn');
    })
    .catch(() => {
      byId('loader')?.classList.add('hidden');
      const error = byId('errorBox');
      if (error) {
        error.textContent = 'Не удалось загрузить вопросы. Проверьте подключение и обновите страницу.';
        error.classList.remove('hidden');
      }
    });
}

void init();
