/* ============================================================
   Ответы на зачеты — логика приложения
   ============================================================ */

/* ---------- Реестр предметов ---------- */
const SUBJECTS = {
    math:    { file: 'data/теория-вероятностей.json', title: 'Теория вероятности',            emoji: 'chance',  accent: 'violet', desc: 'Случайные события и вероятность' },
    english: { file: 'data/английский.json',          title: 'Зачёт по английскому',          emoji: 'uk',      accent: 'blue',   desc: 'Лексика и грамматика' },
    mdk0601: { file: 'data/МДК 06.01.json',           title: 'Экзамен 06.01 (4 курс)',        emoji: 'media',   accent: 'violet', desc: 'Проектирование мультимедийных приложений' },
    mdk0103: { file: 'data/0103МДК.json',             title: '01.03 МДК',                     emoji: 'phone',   accent: 'cyan',   desc: 'Разработка мобильных приложений' },
    mdk0502: { file: 'data/МДК_0502.json',            title: '05.02 МДК',                     emoji: 'palette', accent: 'pink',   desc: 'Компьютерная графика и мультимедиа' },
    mdk0301: { file: 'data/03.01МДК.json',            title: '03.01 МДК',                     emoji: 'book',    accent: 'amber',  desc: 'Экзаменационные тестовые задания' },
    mdk0501: { file: 'data/05.01МДК.json',            title: '05.01 МДК',                     emoji: 'scroll',  accent: 'green',  desc: 'Экзаменационные тестовые задания' }
};

const ACCENTS = ['violet', 'cyan', 'pink', 'amber', 'green', 'blue'];
const ACCENT_HEX = { violet: '#7c3aed', cyan: '#0891b2', pink: '#db2777', amber: '#d97706', green: '#059669', blue: '#2563eb' };
const XP_PER_LEVEL = 250;

/* ---------- Состояние ---------- */
let examData = [];
let testQuestions = [];
let userAnswers = {};
let currentIndex = 0;
let currentMode = 'learn';
let subjectKey = 'math';
let subjectMeta = SUBJECTS.math;
let progress = { learned: [], bookmarks: [], best: 0, attempts: 0, history: [] };
let learnFilter = 'all';
let lastWrongIds = [];
let flashAll = [];
let flashList = [];
let flashIndex = 0;
let timerInterval;
let secondsElapsed = 0;
let settings = { sound: true, anim: true, shuffle: true, count: 50 };

/* ---------- Хранилище ---------- */
const Store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem('sa.' + k)); return v === null ? d : v; } catch (e) { return d; } },
    set(k, v) { localStorage.setItem('sa.' + k, JSON.stringify(v)); }
};
const Global = {
    xp() { return Store.get('xp', 0); },
    addXp(n) { Store.set('xp', Math.max(0, this.xp() + n)); updateXP(); },
    stats() { return Store.get('stats', { answered: 0, tests: 0, perfect: 0, subjects: [], streakBest: 0 }); },
    setStats(s) { Store.set('stats', s); },
    achv() { return Store.get('achv', {}); },
    setAchv(a) { Store.set('achv', a); }
};

/* ============================================================
   ИНИЦИАЛИЗАЦИЯ
   ============================================================ */
document.addEventListener('DOMContentLoaded', init);

function init() {
    const loader = document.getElementById('loader');
    const errorEl = document.getElementById('error');

    // настройки
    settings.sound = Store.get('sound', true);
    settings.anim = Store.get('anim', true);
    settings.shuffle = Store.get('shuffle', true);
    settings.count = Store.get('count', 50);

    applyTheme(Store.get('theme', 'dark'));

    const params = new URLSearchParams(window.location.search);
    subjectKey = params.get('subject') || 'math';
    subjectMeta = SUBJECTS[subjectKey] || SUBJECTS.math;

    applyAccent(subjectMeta.accent);
    progress = Store.get('subjects.' + subjectKey, null) || { learned: [], bookmarks: [], best: 0, attempts: 0, history: [] };
    progress.learned = progress.learned || [];
    progress.bookmarks = progress.bookmarks || [];
    progress.history = progress.history || [];

    // заголовок и эмодзи
    document.title = subjectMeta.title + ' — Ответы на зачеты';
    document.getElementById('header-title').textContent = subjectMeta.title;
    document.getElementById('header-sub').textContent = subjectMeta.desc + ' · verllasen';
    const he = document.getElementById('header-emoji');
    he.innerHTML = window.Emoji.svg(subjectMeta.emoji, 40);

    spawnFloatEmoji();
    buildSwatches();
    bindUI();
    updateXP();
    updateSetupLabel();
    window.Emoji.hydrate(document);

    fetch(subjectMeta.file)
        .then(r => { if (!r.ok) throw new Error('Не удалось загрузить файл данных.'); return r.json(); })
        .then(data => {
            examData = data.map((item, i) => ({
                id: 'q-' + i,
                question: item.question,
                choices: settings.shuffle ? shuffleArray([...item.choices]) : [...item.choices],
                correctAnswers: item.correctAnswers,
                hintShown: false
            }));
            loader.classList.add('hidden');
            buildFlashPool();
            switchTab('learn');
        })
        .catch(err => {
            loader.classList.add('hidden');
            errorEl.textContent = err.message;
            errorEl.classList.remove('hidden');
        });
}

function bindUI() {
    document.getElementById('theme-toggle').addEventListener('click', toggleTheme);
    document.getElementById('settings-btn').addEventListener('click', () => toggleSheet(true));
    document.getElementById('close-settings').addEventListener('click', () => toggleSheet(false));
    document.getElementById('settings-sheet').addEventListener('click', e => {
        if (e.target.id === 'settings-sheet') toggleSheet(false);
    });

    document.getElementById('reset-btn').addEventListener('click', resetProgress);

    document.querySelectorAll('#seg-theme button').forEach(b => {
        b.addEventListener('click', () => applyTheme(b.dataset.v));
    });
    document.querySelectorAll('#seg-count button').forEach(b => {
        b.addEventListener('click', () => {
            settings.count = parseInt(b.dataset.v, 10) || 0;
            Store.set('count', settings.count);
            syncSwitches();
            updateSetupLabel();
            toast('Вопросов в тесте: ' + (settings.count || 'все'));
        });
    });
    document.getElementById('sw-sound').addEventListener('click', () => {
        settings.sound = !settings.sound; Store.set('sound', settings.sound); syncSwitches();
        if (settings.sound) sfx('correct');
        toast('Звук: ' + (settings.sound ? 'вкл' : 'выкл'));
    });
    document.getElementById('sw-anim').addEventListener('click', () => {
        settings.anim = !settings.anim; Store.set('anim', settings.anim); syncSwitches();
        toast('Анимации: ' + (settings.anim ? 'вкл' : 'выкл'));
    });
    document.getElementById('sw-shuffle').addEventListener('click', () => {
        settings.shuffle = !settings.shuffle; Store.set('shuffle', settings.shuffle); syncSwitches();
        toast('Перемешивание ответов: ' + (settings.shuffle ? 'вкл' : 'выкл'));
    });

    document.addEventListener('keydown', handleKeys);
    syncSwitches();
}

function syncSwitches() {
    document.getElementById('sw-sound').classList.toggle('on', settings.sound);
    document.getElementById('sw-anim').classList.toggle('on', settings.anim);
    document.getElementById('sw-shuffle').classList.toggle('on', settings.shuffle);
    document.querySelectorAll('#seg-count button').forEach(b =>
        b.classList.toggle('on', (parseInt(b.dataset.v, 10) || 0) === settings.count));
}

function updateSetupLabel() {
    const el = document.getElementById('setup-random-label');
    if (el) el.textContent = settings.count ? 'Случайные ' + settings.count : 'Все случайно';
}

function toggleSheet(open) {
    document.getElementById('settings-sheet').classList.toggle('hidden', !open);
}

/* ============================================================
   ТЕМА / АКЦЕНТ / ЭФФЕКТЫ
   ============================================================ */
function applyTheme(mode) {
    document.documentElement.setAttribute('data-theme', mode);
    Store.set('theme', mode);
    const icon = document.querySelector('#theme-toggle i');
    if (icon) icon.className = mode === 'dark' ? 'ri-sun-line' : 'ri-moon-line';
    document.querySelectorAll('#seg-theme button').forEach(b => b.classList.toggle('on', b.dataset.v === mode));
}

window.toggleTheme = function () {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    toast(next === 'dark' ? 'Тёмная тема' : 'Светлая тема');
};

function applyAccent(name, announce) {
    if (!ACCENTS.includes(name)) name = 'violet';
    document.documentElement.setAttribute('data-accent', name);
    if (announce) Store.set('accent', name);
    document.querySelectorAll('.swatch').forEach(s => s.classList.toggle('on', s.dataset.a === name));
    if (announce) toast('Акцент: ' + name);
}
window.applyAccent = applyAccent;

function buildSwatches() {
    const box = document.getElementById('swatches');
    if (!box) return;
    box.innerHTML = ACCENTS.map(a =>
        `<button class="swatch" data-a="${a}" style="background:${ACCENT_HEX[a]}" title="${a}" onclick="applyAccent('${a}', true)"></button>`
    ).join('');
}

function toast(msg) {
    const wrap = document.getElementById('toasts');
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = '<span data-emoji="happy" data-emoji-size="20"></span><span>' + msg + '</span>';
    wrap.appendChild(el);
    window.Emoji.hydrate(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; }, 1700);
    setTimeout(() => el.remove(), 2200);
}

function spawnFloatEmoji() {
    if (!settings.anim) return;
    const layer = document.getElementById('floatLayer');
    const set = ['brain', 'star', 'rocket', 'fire', 'love', 'ghost', 'trophy', 'cool'];
    for (let i = 0; i < 9; i++) {
        const el = document.createElement('div');
        el.className = 'float-emoji';
        el.style.left = Math.random() * 96 + 'vw';
        el.style.top = Math.random() * 88 + 'vh';
        el.style.animationDelay = (-Math.random() * 20) + 's';
        el.innerHTML = window.Emoji.svg(set[i % set.length], 34 + Math.round(Math.random() * 34));
        layer.appendChild(el);
    }
}

let audioCtx;
function sfx(type) {
    if (!settings.sound) return;
    try {
        audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
        const o = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        o.connect(g); g.connect(audioCtx.destination);
        const now = audioCtx.currentTime;
        const map = { correct: [660, 990], wrong: [240, 150], finish: [523, 1046], click: [520, 620] };
        const pair = map[type] || map.click;
        o.type = type === 'wrong' ? 'sawtooth' : 'sine';
        o.frequency.setValueAtTime(pair[0], now);
        o.frequency.exponentialRampToValueAtTime(pair[1], now + 0.16);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.14, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
        o.start(now); o.stop(now + 0.3);
    } catch (e) { }
}

function confetti() {
    if (!settings.anim) return;
    const box = document.getElementById('confetti');
    const colors = ['#7c3aed', '#c026d3', '#2563eb', '#10b981', '#f59e0b', '#ef4444', '#38bdf8'];
    for (let i = 0; i < 90; i++) {
        const p = document.createElement('i');
        p.style.left = Math.random() * 100 + 'vw';
        p.style.background = colors[i % colors.length];
        p.style.animationDuration = (1.6 + Math.random() * 1.6) + 's';
        p.style.animationDelay = (Math.random() * 0.4) + 's';
        p.style.width = (6 + Math.random() * 8) + 'px';
        p.style.height = (8 + Math.random() * 10) + 'px';
        box.appendChild(p);
        setTimeout(() => p.remove(), 4200);
    }
}

/* ============================================================
   XP И УРОВЕНЬ
   ============================================================ */
function updateXP() {
    const xp = Global.xp();
    const level = Math.floor(xp / XP_PER_LEVEL) + 1;
    const inLevel = xp % XP_PER_LEVEL;
    const lvlEl = document.getElementById('lvl-num');
    const fillEl = document.getElementById('xp-fill');
    if (lvlEl) lvlEl.textContent = level;
    if (fillEl) fillEl.style.width = Math.round((inLevel / XP_PER_LEVEL) * 100) + '%';
}

/* ============================================================
   ВКЛАДКИ И ЭКРАНЫ
   ============================================================ */
window.switchTab = function (tabName) {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    const active = document.getElementById('tab-' + tabName);
    if (active) active.classList.add('active');

    stopTimer();
    document.getElementById('timer-badge').classList.add('hidden');
    currentMode = tabName;

    if (tabName === 'learn') {
        switchView('view-learn');
        renderLearnList();
    } else if (tabName === 'test-single') {
        switchView('view-test-setup');
    } else if (tabName === 'test-list') {
        startTest('list', 'all-ordered');
    } else if (tabName === 'flash') {
        switchView('view-flash');
        renderFlash();
    } else if (tabName === 'stats') {
        switchView('view-stats');
        renderStats();
    }
};

function switchView(viewId) {
    document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
    const v = document.getElementById(viewId);
    if (v) v.classList.remove('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ============================================================
   ШПАРГАЛКА
   ============================================================ */
window.setLearnFilter = function (f) {
    learnFilter = f;
    document.querySelectorAll('.seg-pill').forEach(b => b.classList.toggle('active', b.dataset.filter === f));
    renderLearnList();
};

document.addEventListener('input', e => {
    if (e.target && e.target.id === 'searchInput') renderLearnList();
});

function getFilteredLearn() {
    const q = (document.getElementById('searchInput').value || '').toLowerCase().trim();
    return examData.filter(item => {
        if (learnFilter === 'bookmark' && !progress.bookmarks.includes(item.id)) return false;
        if (learnFilter === 'new' && progress.learned.includes(item.id)) return false;
        if (!q) return true;
        return item.question.toLowerCase().includes(q)
            || item.choices.some(c => c.toLowerCase().includes(q))
            || item.correctAnswers.some(a => a.toLowerCase().includes(q));
    });
}

function renderLearnList() {
    const container = document.getElementById('qaList');
    const emptyState = document.getElementById('emptyState');
    const items = getFilteredLearn();

    document.getElementById('learn-count').textContent = items.length + ' / ' + examData.length;

    if (!items.length) {
        container.innerHTML = '';
        emptyState.classList.remove('hidden');
        return;
    }
    emptyState.classList.add('hidden');
    container.innerHTML = items.map(item => getQuestionHtml(item, 'learn')).join('');
    window.Emoji.hydrate(container);
}

window.toggleAccordion = function (id) {
    const card = document.getElementById('learn-card-' + id);
    const body = document.getElementById('learn-body-' + id);
    const expanded = card.classList.toggle('expanded');
    body.style.maxHeight = expanded ? body.scrollHeight + 'px' : null;
};

window.expandAll = function () {
    document.querySelectorAll('#qaList .card').forEach(c => {
        c.classList.add('expanded');
        const b = c.querySelector('.card-body');
        if (b) b.style.maxHeight = b.scrollHeight + 'px';
    });
};

window.collapseAll = function () {
    document.querySelectorAll('#qaList .card').forEach(c => {
        c.classList.remove('expanded');
        const b = c.querySelector('.card-body');
        if (b) b.style.maxHeight = null;
    });
};

window.toggleBookmark = function (ev, id) {
    if (ev) ev.stopPropagation();
    const i = progress.bookmarks.indexOf(id);
    if (i >= 0) progress.bookmarks.splice(i, 1); else progress.bookmarks.push(id);
    saveProgress();
    sfx('click');
    rerenderLearnCard(id);
    toast(i >= 0 ? 'Убрано из закладок' : 'Добавлено в закладки');
};

window.toggleLearned = function (ev, id) {
    if (ev) ev.stopPropagation();
    const i = progress.learned.indexOf(id);
    if (i >= 0) progress.learned.splice(i, 1); else progress.learned.push(id);
    saveProgress();
    sfx('click');
    rerenderLearnCard(id);
};

function rerenderLearnCard(id) {
    const item = examData.find(q => q.id === id);
    const card = document.getElementById('learn-card-' + id);
    if (!item || !card) return;
    const wasExpanded = card.classList.contains('expanded');
    card.outerHTML = getQuestionHtml(item, 'learn');
    if (wasExpanded) {
        const nc = document.getElementById('learn-card-' + id);
        const nb = document.getElementById('learn-body-' + id);
        if (nc && nb) { nc.classList.add('expanded'); nb.style.maxHeight = nb.scrollHeight + 'px'; }
    }
}

/* ============================================================
   ТАЙМЕР
   ============================================================ */
function startTimer() {
    clearInterval(timerInterval);
    secondsElapsed = 0;
    updateTimerUI();
    document.getElementById('timer-badge').classList.remove('hidden');
    timerInterval = setInterval(() => { secondsElapsed++; updateTimerUI(); }, 1000);
}
function updateTimerUI() {
    const m = Math.floor(secondsElapsed / 60).toString().padStart(2, '0');
    const s = (secondsElapsed % 60).toString().padStart(2, '0');
    document.getElementById('timer-display').textContent = m + ':' + s;
}
function stopTimer() { clearInterval(timerInterval); }
function fmtTime(sec) {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return m + ':' + s;
}

/* ============================================================
   ТЕСТЫ
   ============================================================ */
function shuffleArray(a) {
    const arr = [...a];
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

window.startTest = function (mode, type, customPool) {
    userAnswers = {};
    currentIndex = 0;
    currentMode = mode;
    examData.forEach(q => q.hintShown = false);

    let pool = customPool ? [...customPool] : [...examData];

    if (type === 'random') {
        const n = settings.count || pool.length;
        testQuestions = shuffleArray(pool).slice(0, Math.min(n, pool.length));
    } else if (type === 'all-random') {
        testQuestions = shuffleArray(pool);
    } else if (type === 'bookmarks') {
        if (!progress.bookmarks.length) { toast('Сначала отметьте вопросы закладками'); return; }
        testQuestions = shuffleArray(pool.filter(q => progress.bookmarks.includes(q.id)));
    } else {
        testQuestions = pool;
    }
    if (!testQuestions.length) { toast('Нет вопросов для теста'); return; }

    startTimer();
    if (mode === 'single') {
        switchView('view-test-single');
        renderSingleQuestion();
    } else if (mode === 'list') {
        switchView('view-test-list');
        renderListTest();
    }
};

window.retryWrong = function () {
    const wrong = testQuestions.filter(q => !isCorrect(q));
    if (!wrong.length) { toast('Ошибок нет — отличная работа!'); return; }
    startTest('single', 'all-random', wrong);
};

function isCorrect(item) {
    const correct = [...item.correctAnswers].sort();
    const user = [...(userAnswers[item.id] || [])].sort();
    return JSON.stringify(correct) === JSON.stringify(user);
}

/* ---------- Тест по одному ---------- */
function renderSingleQuestion() {
    const container = document.getElementById('ts-question-container');
    const item = testQuestions[currentIndex];

    document.getElementById('ts-current').textContent = currentIndex + 1;
    document.getElementById('ts-total').textContent = testQuestions.length;
    document.getElementById('ts-progress').style.width = (currentIndex / testQuestions.length) * 100 + '%';

    const answered = testQuestions.filter(q => (userAnswers[q.id] || []).length > 0).length;
    document.getElementById('ts-correct').textContent = answered;

    const bm = document.getElementById('ts-bookmark');
    const on = progress.bookmarks.includes(item.id);
    bm.classList.toggle('on', on);
    bm.innerHTML = `<i class="${on ? 'ri-bookmark-3-fill' : 'ri-bookmark-3-line'}"></i>`;

    container.innerHTML = getQuestionHtml(item, 'test');
    window.Emoji.hydrate(container);

    document.getElementById('ts-prev').style.visibility = currentIndex > 0 ? 'visible' : 'hidden';
    const last = currentIndex === testQuestions.length - 1;
    document.getElementById('ts-next').classList.toggle('hidden', last);
    document.getElementById('ts-finish').classList.toggle('hidden', !last);
}

window.tsNext = function () {
    if (currentIndex < testQuestions.length - 1) { currentIndex++; renderSingleQuestion(); }
};
window.tsPrev = function () {
    if (currentIndex > 0) { currentIndex--; renderSingleQuestion(); }
};
window.showHint = function () {
    const item = testQuestions[currentIndex];
    item.hintShown = true;
    sfx('click');
    renderSingleQuestion();
};
window.toggleBookmarkCurrent = function () {
    const item = testQuestions[currentIndex];
    const i = progress.bookmarks.indexOf(item.id);
    if (i >= 0) progress.bookmarks.splice(i, 1); else progress.bookmarks.push(item.id);
    saveProgress();
    sfx('click');
    renderSingleQuestion();
};

/* ---------- Большой тест ---------- */
function renderListTest() {
    const container = document.getElementById('tl-container');
    container.innerHTML = testQuestions.map(item => getQuestionHtml(item, 'test')).join('');
    window.Emoji.hydrate(container);
    updateListProgress();
}
function updateListProgress() {
    const answered = testQuestions.filter(q => (userAnswers[q.id] || []).length > 0).length;
    document.getElementById('tl-answered').textContent = answered;
    document.getElementById('tl-total').textContent = testQuestions.length;
    document.getElementById('tl-progress').style.width = (testQuestions.length ? answered / testQuestions.length * 100 : 0) + '%';
}

/* ---------- Выбор ответа ---------- */
window.toggleChoice = function (qId, choiceIndex) {
    const item = testQuestions.find(q => q.id === qId);
    if (!item) return;
    if (item.hintShown && currentMode === 'single') return;

    const choice = item.choices[choiceIndex];
    const isMulti = item.correctAnswers.length > 1;
    if (!userAnswers[qId]) userAnswers[qId] = [];

    if (isMulti) {
        userAnswers[qId] = userAnswers[qId].includes(choice)
            ? userAnswers[qId].filter(c => c !== choice)
            : [...userAnswers[qId], choice];
    } else {
        userAnswers[qId] = [choice];
    }
    sfx('click');

    if (currentMode === 'single') {
        renderSingleQuestion();
    } else if (currentMode === 'list') {
        const el = document.getElementById('test-card-' + qId);
        if (el) {
            el.outerHTML = getQuestionHtml(item, 'test');
            updateListProgress();
        }
    }
};

/* ---------- Флеш-карточки ---------- */
function buildFlashPool() {
    flashAll = [...examData];
    flashList = [...flashAll];
    flashIndex = 0;
}
function renderFlash() {
    const card = document.getElementById('flash-card');
    card.classList.remove('flipped');
    if (!flashList.length) return;
    const item = flashList[flashIndex];
    document.getElementById('flash-q').textContent = item.question;
    document.getElementById('flash-a').innerHTML = item.correctAnswers.map(a =>
        '<div>' + a + '</div>').join('');
    document.getElementById('flash-counter').textContent = (flashIndex + 1) + ' / ' + flashList.length;
}
window.flipCard = function () {
    document.getElementById('flash-card').classList.toggle('flipped');
    sfx('click');
};
window.flashNext = function () {
    flashIndex = (flashIndex + 1) % flashList.length;
    renderFlash();
};
window.flashPrev = function () {
    flashIndex = (flashIndex - 1 + flashList.length) % flashList.length;
    renderFlash();
};
window.flashShuffle = function () {
    flashList = shuffleArray(flashList);
    flashIndex = 0;
    renderFlash();
    toast('Карточки перемешаны');
};
window.flashKnow = function () {
    const item = flashList[flashIndex];
    if (!progress.learned.includes(item.id)) { progress.learned.push(item.id); saveProgress(); }
    markLearnedXP();
    flashNext();
};
window.flashDontKnow = function () {
    flashNext();
};

function markLearnedXP() {
    Global.addXp(3);
}

/* ---------- Завершение и результаты ---------- */
window.finishTest = function () {
    stopTimer();
    document.getElementById('timer-badge').classList.add('hidden');

    let correctCount = 0, streak = 0, bestStreak = 0;
    testQuestions.forEach(q => {
        if (isCorrect(q)) {
            correctCount++;
            streak++;
            bestStreak = Math.max(bestStreak, streak);
            if (!progress.learned.includes(q.id)) progress.learned.push(q.id);
        } else {
            streak = 0;
        }
    });

    const total = testQuestions.length;
    const percent = Math.round((correctCount / total) * 100);
    lastWrongIds = testQuestions.filter(q => !isCorrect(q)).map(q => q.id);

    // прогресс предмета
    progress.attempts = (progress.attempts || 0) + 1;
    progress.best = Math.max(progress.best || 0, percent);
    progress.history.unshift({ s: correctCount, t: total, d: new Date().toISOString() });
    progress.history = progress.history.slice(0, 20);
    saveProgress();

    // глобальная статистика
    const st = Global.stats();
    st.answered += total;
    st.tests += 1;
    if (percent === 100) st.perfect += 1;
    if (!st.subjects.includes(subjectKey)) st.subjects.push(subjectKey);
    st.streakBest = Math.max(st.streakBest || 0, bestStreak);
    Global.setStats(st);

    // XP
    const gained = correctCount * 10 + total * 2 + (percent === 100 ? 50 : 0);
    Global.addXp(gained);

    // экран результатов
    document.getElementById('res-percent').textContent = percent + '%';
    document.getElementById('res-fraction').textContent = correctCount + ' / ' + total;
    document.getElementById('res-time').textContent = fmtTime(secondsElapsed);
    document.getElementById('res-xp').style.display = 'inline-flex';
    document.getElementById('res-xp').innerHTML = '<i class="ri-flashlight-fill"></i> +' + gained + ' XP';

    // кольцо
    const r = 72, circ = 2 * Math.PI * r;
    const ring = document.getElementById('ring-fill');
    ring.style.strokeDasharray = circ;
    ring.style.strokeDashoffset = circ;
    requestAnimationFrame(() => { ring.style.strokeDashoffset = circ * (1 - percent / 100); });

    // оценка и эмодзи
    let emoji = 'sad', title = 'Можно лучше', grade = 'Стоит повторить материал';
    if (percent >= 90) { emoji = 'trophy'; title = 'Великолепно!'; grade = 'Превосходный результат'; }
    else if (percent >= 75) { emoji = 'fire'; title = 'Отлично!'; grade = 'Хороший уровень подготовки'; }
    else if (percent >= 50) { emoji = 'cool'; title = 'Неплохо!'; grade = 'Есть куда расти'; }
    document.getElementById('res-emoji').innerHTML = window.Emoji.svg(emoji, 76);
    document.getElementById('res-title').textContent = title;
    document.getElementById('res-grade').textContent = grade;

    document.getElementById('retry-wrong').style.display = lastWrongIds.length ? 'inline-flex' : 'none';
    document.getElementById('errors-container').classList.add('hidden');

    switchView('view-results');
    sfx('finish');
    if (percent >= 75) confetti();
    checkAchievements(true);
};

window.showErrors = function () {
    const container = document.getElementById('errors-list');
    container.innerHTML = testQuestions.map(item => getQuestionHtml(item, 'result')).join('');
    window.Emoji.hydrate(container);
    document.getElementById('errors-container').classList.remove('hidden');
    document.getElementById('errors-container').scrollIntoView({ behavior: 'smooth' });
};

/* ============================================================
   СТАТИСТИКА
   ============================================================ */
const ACHIEVEMENTS = [
    { id: 'first', emoji: 'star', name: 'Первый шаг', desc: 'Пройти первый тест', test: s => s.tests >= 1 },
    { id: 'perfect', emoji: 'trophy', name: 'Идеально!', desc: 'Ответить на 100% в тесте', test: s => s.perfect >= 1 },
    { id: 'grinder', emoji: 'fire', name: 'Марафонец', desc: 'Дать 500 ответов', test: s => s.answered >= 500 },
    { id: 'scholar', emoji: 'brain', name: 'Эрудит', desc: 'Освоить 100 вопросов', test: () => totalLearned() >= 100 },
    { id: 'explorer', emoji: 'rocket', name: 'Первооткрыватель', desc: 'Попробовать все предметы', test: s => s.subjects.length >= Object.keys(SUBJECTS).length },
    { id: 'sniper', emoji: 'cool', name: 'Снайпер', desc: '10 правильных подряд', test: s => (s.streakBest || 0) >= 10 },
    { id: 'bookworm', emoji: 'book', name: 'Книжный червь', desc: '25 вопросов в закладках', test: () => totalBookmarks() >= 25 },
    { id: 'veteran', emoji: 'ghost', name: 'Ветеран', desc: 'Пройти 10 тестов', test: s => s.tests >= 10 }
];

function totalLearned() {
    let n = progress.learned.length;
    Object.keys(SUBJECTS).forEach(k => {
        if (k === subjectKey) return;
        const p = Store.get('subjects.' + k, null);
        if (p && p.learned) n += p.learned.length;
    });
    return n;
}
function totalBookmarks() {
    let n = progress.bookmarks.length;
    Object.keys(SUBJECTS).forEach(k => {
        if (k === subjectKey) return;
        const p = Store.get('subjects.' + k, null);
        if (p && p.bookmarks) n += p.bookmarks.length;
    });
    return n;
}

function checkAchievements(announce) {
    const s = Global.stats();
    const earned = Global.achv();
    ACHIEVEMENTS.forEach(a => {
        if (!earned[a.id] && a.test(s)) {
            earned[a.id] = true;
            if (announce) { toast('Достижение: ' + a.name); sfx('finish'); }
        }
    });
    Global.setAchv(earned);
}

function renderStats() {
    const s = Global.stats();
    document.getElementById('st-xp').textContent = Global.xp();
    document.getElementById('st-level').textContent = Math.floor(Global.xp() / XP_PER_LEVEL) + 1;
    document.getElementById('st-answered').textContent = s.answered;
    document.getElementById('st-accuracy').textContent = accuracyLabel();
    document.getElementById('st-subject-name').textContent = subjectMeta.title;
    const pct = examData.length ? Math.round(progress.learned.length / examData.length * 100) : 0;
    document.getElementById('st-learned-pct').textContent = pct + '%';
    document.getElementById('st-learned-bar').style.width = pct + '%';
    document.getElementById('st-bookmarks').textContent = progress.bookmarks.length;
    document.getElementById('st-learned').textContent = progress.learned.length;
    document.getElementById('st-best').textContent = progress.best || 0;

    // достижения
    const earned = Global.achv();
    document.getElementById('achievements').innerHTML = ACHIEVEMENTS.map(a => `
        <div class="achv ${earned[a.id] ? '' : 'locked'}">
            <span data-emoji="${a.emoji}" data-emoji-size="34"></span>
            <div>
                <div class="achv-name">${a.name}</div>
                <div class="achv-desc">${a.desc}</div>
            </div>
            ${earned[a.id] ? '<i class="ri-check-double-fill" style="margin-left:auto;color:var(--accent);font-size:20px"></i>' : '<i class="ri-lock-line" style="margin-left:auto;font-size:18px"></i>'}
        </div>`).join('');

    // история
    const hist = progress.history;
    document.getElementById('history').innerHTML = hist.length
        ? hist.map(h => {
            const p = Math.round(h.s / h.t * 100);
            const d = new Date(h.d);
            const date = d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
            return `<div class="hist-row">
                <span style="min-width:104px;font-weight:700">${date}</span>
                <span class="hist-bar"><i style="width:${p}%"></i></span>
                <span style="min-width:74px;text-align:right;font-weight:800;color:var(--accent)">${h.s}/${h.t} · ${p}%</span>
            </div>`;
        }).join('')
        : '<p class="muted" style="padding:10px 0">Пока нет пройденных тестов.</p>';

    window.Emoji.hydrate(document.getElementById('achievements'));
    checkAchievements(false);
}

function accuracyLabel() {
    const s = Global.stats();
    if (!s.answered) return '0%';
    // средняя точность по истории всех предметов недоступна точно — используем прогресс предмета
    let solved = 0, att = 0;
    Object.keys(SUBJECTS).forEach(k => {
        const p = k === subjectKey ? progress : Store.get('subjects.' + k, null);
        if (p && p.history) p.history.forEach(h => { solved += h.s; att += h.t; });
    });
    return att ? Math.round(solved / att * 100) + '%' : '0%';
}

/* ============================================================
   СОХРАНЕНИЕ / СБРОС
   ============================================================ */
function saveProgress() {
    Store.set('subjects.' + subjectKey, progress);
}

function resetProgress() {
    progress = { learned: [], bookmarks: [], best: 0, attempts: 0, history: [] };
    saveProgress();
    toggleSheet(false);
    toast('Прогресс предмета сброшен');
    if (currentMode === 'learn') renderLearnList();
    if (currentMode === 'stats') renderStats();
}

/* ============================================================
   ГОРЯЧИЕ КЛАВИШИ
   ============================================================ */
function handleKeys(e) {
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea') return;

    if (currentMode === 'flash') {
        if (e.key === 'ArrowRight') { flashNext(); }
        else if (e.key === 'ArrowLeft') { flashPrev(); }
        else if (e.key === ' ') { e.preventDefault(); flipCard(); }
        return;
    }
    if (currentMode !== 'single') return;

    const item = testQuestions[currentIndex];
    if (!item) return;

    if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); tsNext(); }
    else if (e.key === 'ArrowLeft') { tsPrev(); }
    else if (e.key.toLowerCase() === 'h') { showHint(); }
    else if (/^[1-9]$/.test(e.key)) {
        const idx = parseInt(e.key, 10) - 1;
        if (idx < item.choices.length) toggleChoice(item.id, idx);
    }
}

/* ============================================================
   РЕНДЕР ВОПРОСА
   ============================================================ */
function getQuestionHtml(item, mode) {
    const isMulti = item.correctAnswers.length > 1;
    const uAns = userAnswers[item.id] || [];
    const bookmarked = progress.bookmarks.includes(item.id);
    const learned = progress.learned.includes(item.id);

    let choicesHtml = '';
    item.choices.forEach((choice, idx) => {
        let cls = 'choice';
        let icon = isMulti ? 'ri-checkbox-blank-line' : 'ri-checkbox-blank-circle-line';

        if (mode === 'learn') {
            const ok = item.correctAnswers.includes(choice);
            cls += ok ? ' correct' : ' neutral';
            icon = ok ? 'ri-checkbox-circle-fill' : icon;
        } else if (mode === 'test') {
            cls += ' selectable';
            const sel = uAns.includes(choice);
            if (sel) { cls += ' selected'; icon = isMulti ? 'ri-checkbox-fill' : 'ri-radio-button-fill'; }
            if (item.hintShown) {
                if (item.correctAnswers.includes(choice)) { cls += ' correct'; icon = 'ri-checkbox-circle-fill'; }
                else if (sel) { cls += ' incorrect'; icon = 'ri-close-circle-fill'; }
                cls = cls.replace('selectable', '');
            }
        } else if (mode === 'result') {
            const ok = item.correctAnswers.includes(choice);
            const sel = uAns.includes(choice);
            if (ok && sel) { cls += ' correct'; icon = 'ri-checkbox-circle-fill'; }
            else if (ok && !sel) { cls += ' missed'; icon = 'ri-error-warning-fill'; }
            else if (!ok && sel) { cls += ' incorrect'; icon = 'ri-close-circle-fill'; }
            else { cls += ' neutral'; }
        }

        const click = (mode === 'test' && !item.hintShown) ? `onclick="toggleChoice('${item.id}', ${idx})"` : '';
        const num = (mode === 'test' && !item.hintShown) ? `<span class="opt-num">${idx + 1}</span>` : '';
        choicesHtml += `<div class="${cls}" ${click}>${num}<i class="${icon}"></i><span>${choice}</span></div>`;
    });

    if (mode === 'learn') {
        return `
        <div class="card" id="learn-card-${item.id}">
            <div class="card-head">
                <button class="card-header" onclick="toggleAccordion('${item.id}')">
                    <span class="card-title">${item.question}</span>
                    <i class="ri-arrow-down-s-line chevron"></i>
                </button>
                <div class="card-tools">
                    <button class="mini-btn ${bookmarked ? 'on' : ''}" title="Закладка" onclick="toggleBookmark(event,'${item.id}')">
                        <i class="${bookmarked ? 'ri-bookmark-3-fill' : 'ri-bookmark-3-line'}"></i>
                    </button>
                    <button class="mini-btn ${learned ? 'on' : ''}" style="${learned ? 'color:#10b981' : ''}" title="Освоено" onclick="toggleLearned(event,'${item.id}')">
                        <i class="${learned ? 'ri-checkbox-circle-fill' : 'ri-checkbox-circle-line'}"></i>
                    </button>
                </div>
            </div>
            <div class="card-body" id="learn-body-${item.id}">
                <div class="card-content">
                    <div class="divider"></div>
                    <div class="choices-container">${choicesHtml}</div>
                </div>
            </div>
        </div>`;
    }

    const prefix = mode === 'result' ? 'result-card-' : 'test-card-';
    return `
    <div class="card open-card" id="${prefix}${item.id}">
        <div class="card-header">
            <span class="card-title">${item.question}</span>
            ${isMulti ? '<span class="badge">Несколько вариантов ответа</span>' : ''}
        </div>
        <div class="card-content">
            <div class="choices-container">${choicesHtml}</div>
        </div>
    </div>`;
}
