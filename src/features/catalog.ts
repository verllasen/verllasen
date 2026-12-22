import baseSubjects from '../data/subjects.json';
import { readRaw, writeRaw } from '../core/storage';
import type { Accent, RawQuestion, SubjectDef } from '../core/types';

const API = 'https://api.restful-api.dev/objects/ff808181a2289a8e01a29b1195f3212f';
const NAME = 'verllasen_site_catalog_v1';
const CACHE_KEY = 'sa.catalog';
const CACHE_TTL = 30 * 60 * 1000;

const MAX_SUBJECTS = 200;
const MAX_QUESTIONS = 2000;
const ACCENTS: Accent[] = ['violet', 'indigo', 'blue', 'teal', 'emerald', 'rose', 'amber', 'slate'];

export const DEFAULT_SUBJECTS: SubjectDef[] = baseSubjects as unknown as SubjectDef[];
export const ACCENT_LIST: Accent[] = ACCENTS;

interface ApiPayload {
  data?: { subjects?: unknown };
}

interface CacheShape {
  t: number;
  seeded: boolean;
  subjects: SubjectDef[];
}

function text(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function cleanQuestions(value: unknown): RawQuestion[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const list: RawQuestion[] = [];
  value.slice(0, MAX_QUESTIONS).forEach((entry) => {
    if (!entry || typeof entry !== 'object') return;
    const item = entry as Record<string, unknown>;
    const question = text(item.question).trim();
    const choices = Array.isArray(item.choices)
      ? item.choices.filter((choice): choice is string => typeof choice === 'string')
      : [];
    const correctAnswers = Array.isArray(item.correctAnswers)
      ? item.correctAnswers.filter((answer): answer is string => typeof answer === 'string')
      : [];
    if (question && choices.length && correctAnswers.length) {
      list.push({ question, choices, correctAnswers });
    }
  });
  return list.length ? list : undefined;
}

function normalizeSubject(raw: unknown): SubjectDef | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  const key = text(item.key).trim().slice(0, 60);
  const title = text(item.title).trim().slice(0, 120);
  if (!key || !title) return null;

  const accent = text(item.accent) as Accent;
  const questions = cleanQuestions(item.questions);

  return {
    key,
    file: text(item.file).trim().slice(0, 300),
    title,
    emoji: text(item.emoji, 'book').trim().slice(0, 40) || 'book',
    accent: ACCENTS.includes(accent) ? accent : 'violet',
    desc: text(item.desc).trim().slice(0, 200),
    group: text(item.group).trim().slice(0, 40) || undefined,
    course: text(item.course).trim().slice(0, 40) || undefined,
    questions
  };
}

function normalizeList(raw: unknown): SubjectDef[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const list: SubjectDef[] = [];
  raw.slice(0, MAX_SUBJECTS).forEach((entry) => {
    const subject = normalizeSubject(entry);
    if (subject && !seen.has(subject.key)) {
      seen.add(subject.key);
      list.push(subject);
    }
  });
  return list;
}

function readCache(): CacheShape | null {
  try {
    const parsed = JSON.parse(readRaw(CACHE_KEY) ?? 'null') as CacheShape | null;
    if (parsed && Array.isArray(parsed.subjects) && Date.now() - parsed.t < CACHE_TTL) {
      return parsed;
    }
  } catch {
    /* повреждённый кэш */
  }
  return null;
}

function writeCache(seeded: boolean, subjects: SubjectDef[]): void {
  writeRaw(CACHE_KEY, JSON.stringify({ t: Date.now(), seeded, subjects }));
}

/* Свежий запрос к API. null — сервер ещё не заполнялся, бросит ошибку при сбое сети. */
export async function fetchRemoteCatalog(): Promise<SubjectDef[] | null> {
  const response = await fetch(API, { cache: 'no-store' });
  if (!response.ok) throw new Error('Не удалось получить список тестов');
  const payload = (await response.json()) as ApiPayload;
  const data = payload?.data ?? {};
  if (!Object.prototype.hasOwnProperty.call(data, 'subjects')) return null;
  return normalizeList(data.subjects);
}

/* Список для публичных страниц: сначала кэш, затем API, затем стандартный набор. */
export async function loadCatalog(): Promise<SubjectDef[]> {
  const cached = readCache();
  if (cached) return cached.seeded ? cached.subjects : DEFAULT_SUBJECTS;

  try {
    const remote = await fetchRemoteCatalog();
    if (remote) {
      writeCache(true, remote);
      return remote;
    }
    writeCache(false, []);
    return DEFAULT_SUBJECTS;
  } catch {
    return DEFAULT_SUBJECTS;
  }
}

export async function saveCatalog(subjects: SubjectDef[]): Promise<void> {
  const list = normalizeList(subjects);
  const response = await fetch(API, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify({ name: NAME, data: { subjects: list } })
  });
  if (!response.ok) throw new Error('Не удалось сохранить список тестов');
  writeCache(true, list);
}

export function cloneDefaults(): SubjectDef[] {
  return DEFAULT_SUBJECTS.map((subject) => ({ ...subject }));
}
