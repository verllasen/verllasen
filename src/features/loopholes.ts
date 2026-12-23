import type { RawQuestion } from '../core/types';

export interface LoopholeRow {
  label: string;
  hits: number;
  total: number;
  percent: number;
  examples: { question: string; choice: string; correct: boolean }[];
}

export interface NumberStat {
  index: number;
  count: number;
  percent: number;
}

export interface LoopholeReport {
  questions: number;
  singleAnswerQuestions: number;
  multiAnswerQuestions: number;
  repeatedQuestionGroups: number;
  invalidAnswers: number;
  rows: LoopholeRow[];
  numbers: NumberStat[];
}

const ALL_CORRECT =
  /все варианты верн|все ответы верн|верны все|верно все|все вышеперечисленн|все утверждения верн|все указанные|оба варианта|верны оба/i;
const NO_ANSWER = /ни один из вариантов|нет правильного ответа|нет верного ответа|ни один ответ/i;

function words(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function uniqueIndex(values: number[]): number | null {
  if (!values.length) return null;
  const best = Math.max(...values);
  const matches = values.flatMap((value, index) => (value === best ? [index] : []));
  return matches.length === 1 ? matches[0] : null;
}

function uniqueMinIndex(values: number[]): number | null {
  if (!values.length) return null;
  const best = Math.min(...values);
  const matches = values.flatMap((value, index) => (value === best ? [index] : []));
  return matches.length === 1 ? matches[0] : null;
}

function uniqueMatch(choices: string[], test: (choice: string) => boolean): number | null {
  const matches = choices.flatMap((choice, index) => (test(choice) ? [index] : []));
  return matches.length === 1 ? matches[0] : null;
}

function isCorrectIndex(item: RawQuestion, index: number): boolean {
  return item.correctAnswers.includes(item.choices[index]);
}

function percent(hits: number, total: number): number {
  if (!total) return 0;
  return Math.round((hits / total) * 1000) / 10;
}

export function formatPercent(value: number): string {
  if (Number.isInteger(value)) return `${value}%`;
  return `${value.toFixed(1).replace('.', ',')}%`;
}

export function analyzeLoopholes(items: readonly RawQuestion[]): LoopholeReport {
  const features: { label: string; pick: (item: RawQuestion) => number | null }[] = [
    {
      label: 'Единственный вариант с запятой',
      pick: (item) => uniqueMatch(item.choices, (choice) => choice.includes(','))
    },
    {
      label: 'Единственный вариант со скобками',
      pick: (item) => uniqueMatch(item.choices, (choice) => /[()]/.test(choice))
    },
    {
      label: 'Вариант с наибольшим количеством слов',
      pick: (item) => uniqueIndex(item.choices.map(words))
    },
    {
      label: 'Самый длинный вариант по символам',
      pick: (item) => uniqueIndex(item.choices.map((choice) => choice.length))
    },
    {
      label: '«Все варианты верны» и аналоги',
      pick: (item) => uniqueMatch(item.choices, (choice) => ALL_CORRECT.test(choice))
    },
    {
      label: '«Ни один вариант / нет правильного ответа»',
      pick: (item) => uniqueMatch(item.choices, (choice) => NO_ANSWER.test(choice))
    },
    {
      label: 'Самый короткий вариант',
      pick: (item) => uniqueMinIndex(item.choices.map((choice) => choice.length))
    },
    {
      label: 'Единственный вариант со словом «только»',
      pick: (item) => uniqueMatch(item.choices, (choice) => /(^|[^а-яёa-z])только([^а-яёa-z]|$)/i.test(choice))
    }
  ];

  const rows: LoopholeRow[] = features
    .map((feature) => {
      let hits = 0;
      let total = 0;
      const examples: LoopholeRow['examples'] = [];
      for (const item of items) {
        if (item.choices.length < 2) continue;
        const index = feature.pick(item);
        if (index === null) continue;
        total += 1;
        const correct = isCorrectIndex(item, index);
        if (correct) hits += 1;
        if (examples.length < 5) {
          examples.push({ question: item.question, choice: item.choices[index], correct });
        }
      }
      return { label: feature.label, hits, total, percent: percent(hits, total), examples };
    })
    .filter((row) => row.total > 0)
    .sort((a, b) => b.percent - a.percent || b.total - a.total);

  const singleAnswerQuestions = items.filter((item) => item.correctAnswers.length === 1).length;
  const multiAnswerQuestions = items.filter((item) => item.correctAnswers.length > 1).length;
  const repeatedQuestionGroups = [...items.reduce((counts, item) => {
    const key = item.question.trim().toLocaleLowerCase();
    counts.set(key, (counts.get(key) ?? 0) + 1);
    return counts;
  }, new Map<string, number>()).values()].filter((count) => count > 1).length;
  const invalidAnswers = items.reduce(
    (count, item) => count + item.correctAnswers.filter((answer) => !item.choices.includes(answer)).length,
    0
  );

  const maxChoices = items.reduce((max, item) => Math.max(max, item.choices.length), 0);
  const counts = Array.from({ length: maxChoices }, () => 0);
  let numbered = 0;
  for (const item of items) {
    if (item.correctAnswers.length !== 1) continue;
    const index = item.choices.indexOf(item.correctAnswers[0]);
    if (index < 0) continue;
    counts[index] += 1;
    numbered += 1;
  }

  const numbers: NumberStat[] = counts
    .map((count, index) => ({
      index: index + 1,
      count,
      percent: percent(count, numbered)
    }))
    .filter((row) => row.count > 0);

  return {
    questions: items.length,
    singleAnswerQuestions,
    multiAnswerQuestions,
    repeatedQuestionGroups,
    invalidAnswers,
    rows,
    numbers
  };
}

export function loopholesHtml(report: LoopholeReport, escapeHtml: (value: string) => string): string {
  if (!report.questions) return '';

  const rows = report.rows.length
    ? report.rows
        .map(
          (row) => `
            <details class="loop-row">
              <summary>
                <span>${escapeHtml(row.label)}</span>
                <b>${formatPercent(row.percent)}</b>
                <span class="loop-n">${row.hits} из ${row.total}</span>
              </summary>
              <ul>${row.examples
                .map(
                  (example) => `<li class="${example.correct ? 'is-hit' : 'is-miss'}">
                    <span>${escapeHtml(example.question)}</span>
                    <small>Подсказка: «${escapeHtml(example.choice)}» — ${example.correct ? 'совпало с ключом' : 'не совпало с ключом'}</small>
                  </li>`
                )
                .join('')}</ul>
            </details>`
        )
        .join('')
    : '<p class="muted">В вопросах этого предмета не нашлось таких повторяющихся признаков.</p>';

  const maxPercent = Math.max(0, ...report.numbers.map((row) => row.percent));
  const numbers = report.numbers.length
    ? report.numbers
        .map((row) => {
          const top = row.percent === maxPercent && maxPercent > 0;
          return `
            <div class="loop-num${top ? ' top' : ''}">
              <span>№ ${row.index}</span>
              <span class="loop-bar"><i style="width:${Math.max(row.percent, 1.5)}%"></i></span>
              <b>${formatPercent(row.percent)}</b>
            </div>`;
        })
        .join('')
    : '<p class="muted">Недостаточно вопросов с одним правильным вариантом.</p>';

  return `
    <details class="loopholes" open>
      <summary>
        <i class="ri-lightbulb-flash-line"></i>
        Лазейки в тесте
        <span class="pill">${report.questions} вопр.</span>
      </summary>
      <p class="loop-lead">Анализ ${report.questions} вопросов по текущему ключу. Это статистические совпадения, а не гарантия правильного ответа; проверяйте смысл вопроса.</p>
      <div class="loop-summary">
        <span><b>${report.singleAnswerQuestions}</b> один ответ</span>
        <span><b>${report.multiAnswerQuestions}</b> несколько ответов</span>
        <span><b>${report.repeatedQuestionGroups}</b> повторов</span>
      </div>
      ${report.invalidAnswers ? `<p class="loop-warning">В данных найдено ответов, которых нет среди вариантов: ${report.invalidAnswers}. Ключ нужно проверить.</p>` : ''}
      <div class="loop-patterns"><h3>Подсказки по формулировкам</h3>${rows}</div>
      <div class="loop-nums">
        <h3>Распределение верных позиций</h3>
        <p class="loop-n">Только вопросы с одним ответом · ${report.singleAnswerQuestions} вопросов</p>
        ${numbers}
      </div>
    </details>`;
}
