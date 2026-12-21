import { getSettings } from './settings';

export type SfxKind = 'correct' | 'wrong' | 'finish' | 'click';

const TONES: Record<SfxKind, [number, number]> = {
  correct: [660, 990],
  wrong: [240, 150],
  finish: [523, 1046],
  click: [520, 620]
};

let context: AudioContext | null = null;

export function sfx(kind: SfxKind): void {
  if (!getSettings().sound) return;
  try {
    context = context ?? new AudioContext();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.connect(gain);
    gain.connect(context.destination);

    const now = context.currentTime;
    const [from, to] = TONES[kind];
    oscillator.type = kind === 'wrong' ? 'sawtooth' : 'sine';
    oscillator.frequency.setValueAtTime(from, now);
    oscillator.frequency.exponentialRampToValueAtTime(to, now + 0.16);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.13, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);

    oscillator.start(now);
    oscillator.stop(now + 0.3);
  } catch {
    /* звук недоступен */
  }
}
