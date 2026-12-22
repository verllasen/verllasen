import baseSubjects from './subjects.json';
import type { RawQuestion, SubjectDef } from '../core/types';
import { loadCatalog } from '../features/catalog';

/* Стандартный набор предметов из subjects.json — используется как запасной вариант. */
export const SUBJECTS: SubjectDef[] = baseSubjects as unknown as SubjectDef[];

/* порядок групп для фильтра на лендинге — берётся из порядка предметов */
export function groupsOf(list: SubjectDef[]): string[] {
  return Array.from(
    new Set(list.map((subject) => subject.group).filter((group): group is string => Boolean(group)))
  );
}

export const GROUPS: string[] = groupsOf(SUBJECTS);

/* Актуальный список: переопределение из общего API, иначе стандартный набор. */
export async function loadSubjects(): Promise<SubjectDef[]> {
  const list = await loadCatalog();
  return list.length ? list : SUBJECTS;
}

export function subjectByKey(key: string | null, list: SubjectDef[] = SUBJECTS): SubjectDef {
  return list.find((subject) => subject.key === key) ?? list[0] ?? SUBJECTS[0];
}

export async function loadQuestions(subject: SubjectDef): Promise<RawQuestion[]> {
  if (Array.isArray(subject.questions) && subject.questions.length) return subject.questions;
  const response = await fetch(subject.file, { cache: 'no-store' });
  if (!response.ok) throw new Error('Не удалось загрузить вопросы предмета');
  const data: unknown = await response.json();
  if (!Array.isArray(data)) return [];
  return data as RawQuestion[];
}

export async function loadCounts(list: SubjectDef[] = SUBJECTS): Promise<Record<string, number>> {
  const entries = await Promise.all(
    list.map(async (subject): Promise<[string, number]> => {
      try {
        return [subject.key, (await loadQuestions(subject)).length];
      } catch {
        return [subject.key, 0];
      }
    })
  );
  return Object.fromEntries(entries);
}
