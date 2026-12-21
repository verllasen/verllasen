import { load, save } from '../core/storage';
import { toast } from '../core/toast';
import type { GlobalStats, SubjectProgress } from '../core/types';
import { SUBJECTS } from '../data/subjects';
import { totalBookmarks, totalLearned } from './progress';
import { sfx } from './sound';
import { getStats } from './stats';

export interface Achievement {
  id: string;
  emoji: string;
  name: string;
  desc: string;
  test: (stats: GlobalStats) => boolean;
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first', emoji: 'star', name: 'Первый шаг', desc: 'Пройти первый тест', test: (s) => s.tests >= 1 },
  { id: 'perfect', emoji: 'trophy', name: 'Идеально!', desc: 'Ответить на 100% в тесте', test: (s) => s.perfect >= 1 },
  { id: 'grinder', emoji: 'fire', name: 'Марафонец', desc: 'Дать 500 ответов', test: (s) => s.answered >= 500 },
  { id: 'scholar', emoji: 'brain', name: 'Эрудит', desc: 'Освоить 100 вопросов', test: () => true },
  { id: 'explorer', emoji: 'rocket', name: 'Первооткрыватель', desc: 'Попробовать все предметы', test: (s) => s.subjects.length >= SUBJECTS.length },
  { id: 'sniper', emoji: 'cool', name: 'Снайпер', desc: '10 правильных подряд', test: (s) => (s.streakBest ?? 0) >= 10 },
  { id: 'bookworm', emoji: 'book', name: 'Книжный червь', desc: '25 вопросов в закладках', test: () => true },
  { id: 'veteran', emoji: 'ghost', name: 'Ветеран', desc: 'Пройти 10 тестов', test: (s) => s.tests >= 10 }
];

function earnedState(): Record<string, boolean> {
  return load<Record<string, boolean>>('achv', {});
}

export function earnedAchievements(): Record<string, boolean> {
  return earnedState();
}

export function checkAchievements(
  currentKey: string,
  current: SubjectProgress,
  announce: boolean
): void {
  const stats = getStats();
  const earned = earnedState();
  let changed = false;

  ACHIEVEMENTS.forEach((achievement) => {
    if (earned[achievement.id]) return;
    const passed =
      achievement.id === 'scholar'
        ? totalLearned(currentKey, current) >= 100
        : achievement.id === 'bookworm'
          ? totalBookmarks(currentKey, current) >= 25
          : achievement.test(stats);
    if (!passed) return;
    earned[achievement.id] = true;
    changed = true;
    if (announce) {
      toast('Достижение: ' + achievement.name);
      sfx('finish');
    }
  });

  if (changed) save('achv', earned);
}
