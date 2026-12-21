import { load, save } from '../core/storage';

export const XP_PER_LEVEL = 250;

export function getXp(): number {
  return load<number>('xp', 0);
}

export function addXp(amount: number): void {
  save('xp', Math.max(0, getXp() + amount));
}

export function levelOf(xp: number): number {
  return Math.floor(xp / XP_PER_LEVEL) + 1;
}

export function levelPercent(xp: number): number {
  return Math.round(((xp % XP_PER_LEVEL) / XP_PER_LEVEL) * 100);
}
