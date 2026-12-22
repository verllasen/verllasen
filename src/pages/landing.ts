import '../styles/index.css';
import { $$, byId, create, escapeHtml, on } from '../core/dom';
import { initTheme } from '../core/theme';
import type { RawQuestion, SubjectDef } from '../core/types';
import { shuffle } from '../core/utils';
import { groupsOf, loadCounts, loadQuestions, loadSubjects, SUBJECTS } from '../data/subjects';
import { getProgress } from '../features/progress';
import { getSettings } from '../features/settings';
import { startVisitTracking } from '../features/visit';
import { initCookieBanner } from '../features/cookie';
import { emojiSvg, hydrateEmoji } from '../ui/emoji';
import { startSnow } from '../ui/snow';
import { initVideos } from '../ui/video';

const FLOAT_EMOJI = ['brain', 'star', 'rocket', 'fire', 'love', 'ghost', 'trophy', 'cool'];

let countsCache: Record<string, number> = {};
let activeGroup = 'all';
let subjects: SubjectDef[] = SUBJECTS;

function setText(id: string, value: string): void {
  const node = byId(id);
  if (node) node.textContent = value;
}

function renderFilters(): void {
  const box = byId('subjectFilters');
  if (!box) return;

  const options = ['all', ...groupsOf(subjects)];
  box.innerHTML = options
    .map((group) => {
      const count = group === 'all' ? subjects.length : subjects.filter((s) => s.group === group).length;
      const label = group === 'all' ? 'Все' : group;
      const cls = group === activeGroup ? 'filter-chip active' : 'filter-chip';
      return `<button type="button" class="${cls}" data-group="${escapeHtml(group)}">${escapeHtml(label)} <span>${count}</span></button>`;
    })
    .join('');

  $$<HTMLButtonElement>('button.filter-chip', box).forEach((button) => {
    on(button, 'click', () => {
      activeGroup = button.dataset.group ?? 'all';
      renderFilters();
      renderSubjects();
    });
  });
}

function spawnFloatEmoji(): void {
  if (!getSettings().anim) return;
  const layer = byId('floatLayer');
  if (!layer) return;
  FLOAT_EMOJI.forEach((name) => {
    const node = create('div', 'float-emoji');
    node.style.left = Math.random() * 94 + 'vw';
    node.style.top = Math.random() * 86 + 'vh';
    node.style.animationDelay = -Math.random() * 20 + 's';
    node.innerHTML = emojiSvg(name, 32 + Math.round(Math.random() * 32));
    layer.appendChild(node);
  });
}

function renderSubjects(): void {
  const grid = byId('subjectsGrid');
  if (!grid) return;

  const counts = countsCache;
  const list = activeGroup === 'all' ? subjects : subjects.filter((subject) => subject.group === activeGroup);

  grid.innerHTML = list.map((subject) => {
    const progress = getProgress(subject.key);
    const total = counts[subject.key] ?? 0;
    const percent = total ? Math.round((progress.learned.length / total) * 100) : 0;
    const status = progress.best
      ? `<i class="ri-trophy-line"></i> лучший ${progress.best}%`
      : progress.attempts
        ? `${progress.attempts} попыток`
        : 'не начато';

    const tags = [
      subject.group ? `<span class="subject-tag subject-tag--group">${escapeHtml(subject.group)}</span>` : '',
      subject.course ? `<span class="subject-tag"><i class="ri-graduation-cap-line"></i> ${escapeHtml(subject.course)}</span>` : ''
    ].join('');

    return `
      <a class="subject-card" href="app.html?subject=${subject.key}">
        <div class="subject-top">
          <span class="subject-emoji" data-emoji="${subject.emoji}" data-emoji-size="52"></span>
          <span class="chip">${total ? total + ' вопросов' : '…'}</span>
        </div>
        <h2>${escapeHtml(subject.title)}</h2>
        ${tags ? `<div class="subject-tags">${tags}</div>` : ''}
        <p class="subject-meta">${escapeHtml(subject.desc)}</p>
        <div class="subject-progress">
          <div class="between">
            <span class="faint tiny">Изучено ${percent}%</span>
            <span class="tiny">${status}</span>
          </div>
          <div class="bar"><i style="width:${percent}%"></i></div>
        </div>
        <div class="subject-cta">
          <span>Начать подготовку</span>
          <i class="ri-arrow-right-line"></i>
        </div>
      </a>`;
  }).join('');

  hydrateEmoji(grid);
}

function updateHomeStats(counts: Record<string, number>): void {
  countsCache = counts;
  const total = Object.values(counts).reduce((sum, value) => sum + value, 0);
  let learned = 0;
  let available = 0;
  subjects.forEach((subject) => {
    learned += getProgress(subject.key).learned.length;
    available += counts[subject.key] ?? 0;
  });

  setText('statSubjects', String(subjects.length));
  setText('statQuestions', total ? String(total) : '—');
  setText('statProgress', `${available ? Math.round((learned / available) * 100) : 0}%`);
  setText('heroCount', `${subjects.length} предметов · ${total} вопросов`);
}

/* берём случайный вопрос из базы и показываем его в превью-карточке героя */
async function renderMockCard(): Promise<void> {
  const questionNode = byId('mockQuestion');
  if (!questionNode) return;

  for (const subject of shuffle(subjects)) {
    let list: RawQuestion[] = [];
    try {
      list = await loadQuestions(subject);
    } catch {
      continue;
    }
    if (!list.length) continue;

    const index = Math.floor(Math.random() * list.length);
    const item = list[index];

    setText('mockIndex', String(index + 1));
    questionNode.textContent = item.question;

    const correct = item.choices.filter((choice) => item.correctAnswers.includes(choice));
    const wrong = shuffle(item.choices.filter((choice) => !item.correctAnswers.includes(choice)));
    const options = shuffle([...correct.slice(0, 1), ...wrong].slice(0, 3));

    const optionsBox = byId('mockOptions');
    if (optionsBox) {
      optionsBox.innerHTML = options
        .map((choice) => {
          const isCorrect = item.correctAnswers.includes(choice);
          const icon = isCorrect ? 'ri-checkbox-circle-fill' : 'ri-checkbox-blank-circle-line';
          return `<div class="mock-opt${isCorrect ? ' correct' : ''}"><i class="${icon}"></i><span>${escapeHtml(choice)}</span></div>`;
        })
        .join('');
    }

    const subjectNode = byId('mockSubject');
    if (subjectNode) subjectNode.innerHTML = `<i class="ri-book-3-line"></i> ${escapeHtml(subject.title)}`;
    return;
  }
}

function bindAccentSheet(): void {
  const sheet = byId('accentSheet');
  const openButton = byId('accentBtn');
  const closeButton = byId('closeAccent');
  on(openButton, 'click', () => sheet?.classList.remove('hidden'));
  on(closeButton, 'click', () => sheet?.classList.add('hidden'));
  on(sheet, 'click', (event) => {
    if (sheet && event.target === sheet) sheet.classList.add('hidden');
  });
}

async function init(): Promise<void> {
  initTheme();
  startSnow();
  initVideos();
  startVisitTracking();
  initCookieBanner();
  spawnFloatEmoji();
  hydrateEmoji(document);
  bindAccentSheet();

  subjects = await loadSubjects();
  renderFilters();
  renderSubjects();

  loadCounts(subjects).then((counts) => {
    countsCache = counts;
    renderSubjects();
    updateHomeStats(counts);
  });

  void renderMockCard();
}

void init();
