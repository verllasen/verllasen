import { load, save } from '../core/storage';
import type { GlobalStats } from '../core/types';

const EMPTY: GlobalStats = {
  answered: 0,
  tests: 0,
  perfect: 0,
  subjects: [],
  streakBest: 0
};

export function getStats(): GlobalStats {
  const stored = load<Partial<GlobalStats>>('stats', {});
  return {
    answered: stored.answered ?? EMPTY.answered,
    tests: stored.tests ?? EMPTY.tests,
    perfect: stored.perfect ?? EMPTY.perfect,
    subjects: stored.subjects ?? [],
    streakBest: stored.streakBest ?? 0
  };
}

export function setStats(stats: GlobalStats): void {
  save('stats', stats);
}
