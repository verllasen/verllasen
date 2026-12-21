import type { RawQuestion, SubjectDef } from '../core/types';

export const SUBJECTS: SubjectDef[] = [
  {
    key: 'math',
    file: 'data/theory-probability.json',
    title: 'Теория вероятности',
    emoji: 'chance',
    accent: 'violet',
    desc: 'Случайные события, вероятность, комбинаторика'
  },
  {
    key: 'english',
    file: 'data/english.json',
    title: 'Зачёт по английскому',
    emoji: 'uk',
    accent: 'blue',
    desc: 'Лексика, грамматика и деловой английский'
  },
  {
    key: 'mdk0601',
    file: 'data/mdk-0601.json',
    title: 'Экзамен 06.01 (4 курс)',
    emoji: 'media',
    accent: 'indigo',
    desc: 'Проектирование мультимедийных приложений'
  },
  {
    key: 'mdk0602',
    file: 'data/mdk-0602.json',
    title: 'МДК 06.02',
    emoji: 'lock',
    accent: 'slate',
    desc: 'Мультимедийные приложения: оптимизация и безопасность'
  },
  {
    key: 'mdk0103',
    file: 'data/mdk-0103.json',
    title: '01.03 МДК',
    emoji: 'phone',
    accent: 'teal',
    desc: 'Разработка мобильных приложений'
  },
  {
    key: 'mdk0502',
    file: 'data/mdk-0502.json',
    title: '05.02 МДК',
    emoji: 'palette',
    accent: 'rose',
    desc: 'Компьютерная графика и мультимедиа'
  },
  {
    key: 'mdk0301',
    file: 'data/mdk-0301.json',
    title: '03.01 МДК',
    emoji: 'book',
    accent: 'amber',
    desc: 'Экзаменационные тестовые задания'
  },
  {
    key: 'mdk0501',
    file: 'data/mdk-0501.json',
    title: '05.01 МДК',
    emoji: 'scroll',
    accent: 'emerald',
    desc: 'Экзаменационные тестовые задания'
  }
];

export function subjectByKey(key: string | null): SubjectDef {
  return SUBJECTS.find((subject) => subject.key === key) ?? SUBJECTS[0];
}

export async function loadQuestions(subject: SubjectDef): Promise<RawQuestion[]> {
  const response = await fetch(subject.file, { cache: 'no-store' });
  if (!response.ok) throw new Error('Не удалось загрузить вопросы предмета');
  const data: unknown = await response.json();
  if (!Array.isArray(data)) return [];
  return data as RawQuestion[];
}

export async function loadCounts(): Promise<Record<string, number>> {
  const entries = await Promise.all(
    SUBJECTS.map(async (subject): Promise<[string, number]> => {
      try {
        return [subject.key, (await loadQuestions(subject)).length];
      } catch {
        return [subject.key, 0];
      }
    })
  );
  return Object.fromEntries(entries);
}
