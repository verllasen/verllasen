export interface RawQuestion {
  question: string;
  choices: string[];
  correctAnswers: string[];
}

export interface Question extends RawQuestion {
  id: string;
  hintShown: boolean;
  answerRevealed?: boolean;
}

export interface SubjectDef {
  key: string;
  file: string;
  title: string;
  emoji: string;
  accent: Accent;
  desc: string;
  group?: string;
  course?: string;
  questions?: RawQuestion[];
}

export type Accent =
  | 'violet'
  | 'indigo'
  | 'blue'
  | 'teal'
  | 'emerald'
  | 'rose'
  | 'amber'
  | 'slate';

export type ThemeMode = 'light' | 'dark';

export interface AttemptRecord {
  s: number;
  t: number;
  d: string;
}

export interface SubjectProgress {
  learned: string[];
  bookmarks: string[];
  best: number;
  attempts: number;
  history: AttemptRecord[];
}

export interface GlobalStats {
  answered: number;
  tests: number;
  perfect: number;
  subjects: string[];
  streakBest: number;
}

export interface Settings {
  sound: boolean;
  anim: boolean;
  count: number;
}

export interface VisitRecord {
  vid: string;
  t: number;
  page: string;
  q: string;
  ref: string;
  ua: string;
  lang: string;
  scr: string;
  tz: string;
  ip: string;
  consent: number;
}
