import { load, save } from '../core/storage';
import type { SubjectProgress } from '../core/types';
import { SUBJECTS } from '../data/subjects';

export function emptyProgress(): SubjectProgress {
  return { learned: [], bookmarks: [], best: 0, attempts: 0, history: [] };
}

export function getProgress(key: string): SubjectProgress {
  const stored = load<Partial<SubjectProgress>>('subjects.' + key, {});
  return {
    learned: stored.learned ?? [],
    bookmarks: stored.bookmarks ?? [],
    best: stored.best ?? 0,
    attempts: stored.attempts ?? 0,
    history: stored.history ?? []
  };
}

export function saveProgress(key: string, progress: SubjectProgress): void {
  save('subjects.' + key, progress);
}

export function totalLearned(currentKey: string, current: SubjectProgress): number {
  return SUBJECTS.reduce((sum, subject) => {
    if (subject.key === currentKey) return sum + current.learned.length;
    return sum + getProgress(subject.key).learned.length;
  }, 0);
}

export function totalBookmarks(currentKey: string, current: SubjectProgress): number {
  return SUBJECTS.reduce((sum, subject) => {
    if (subject.key === currentKey) return sum + current.bookmarks.length;
    return sum + getProgress(subject.key).bookmarks.length;
  }, 0);
}

export function accuracy(currentKey: string, current: SubjectProgress): string {
  let solved = 0;
  let attempts = 0;
  SUBJECTS.forEach((subject) => {
    const progress = subject.key === currentKey ? current : getProgress(subject.key);
    progress.history.forEach((record) => {
      solved += record.s;
      attempts += record.t;
    });
  });
  return attempts ? `${Math.round((solved / attempts) * 100)}%` : '0%';
}
