const fs = require('fs');

function decode(s) {
  return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'").replace(/&amp;/g, '&').replace(/&#160;/g, ' ');
}

/* ============ ENGLISH (зачёт) ============ */
function xmlParas(xml) {
  const paras = xml.split('</w:p>');
  const out = [];
  for (const p of paras) {
    const runs = [...p.matchAll(/<w:r(?: [^>]*)?>([\s\S]*?)<\/w:r>/g)].map(m => m[1]);
    let text = '';
    const flags = [];
    for (const r of runs) {
      let t = [...r.matchAll(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g)].map(m => decode(m[1])).join('');
      if (/<w:br\s*\/>|<w:tab\s*\/>/.test(r)) t += ' ';
      if (!t) continue;
      const isRed = /w:color w:val="(FF0000|EE0000)"/.test(r);
      const isBold = /<w:b\/>|<w:b w:val="(1|true|on)"/.test(r);
      for (const ch of t) { text += ch; flags.push({ red: isRed, bold: isBold }); }
    }
    const flat = text.trim();
    if (flat) out.push({ text: flat, flags });
  }
  return out;
}

function parseOptions(text) {
  const re = /(=?)([a-d])\)\s*/g;
  const marks = [...text.matchAll(re)];
  if (!marks.length) return null;
  const opts = [];
  for (let i = 0; i < marks.length; i++) {
    const m = marks[i];
    const start = m.index + m[0].length;
    const end = i + 1 < marks.length ? marks[i + 1].index : text.length;
    opts.push({ eq: m[1] === '=', start, end, letter: m[2] });
  }
  return { firstMark: marks[0], opts };
}

function buildEnglish() {
  const xml = fs.readFileSync('_en_tmp/word/document.xml', 'utf8');
  const paras = xmlParas(xml).filter(l => !/^(Раздел|Грамматика)/.test(l.text));

  const questions = [];
  let curQ = null, curParts = [];

  const flush = () => {
    if (curQ && curParts.length >= 2) {
      const choices = curParts.map(p => p.text);
      const byEq = curParts.filter(p => p.eq);
      const byRed = curParts.filter(p => p.red);
      const byBold = curParts.filter(p => p.bold);
      let chosen = [], method = '';
      if (byEq.length) { chosen = byEq; method = 'eq'; }
      else if (byRed.length) { chosen = byRed; method = 'red'; }
      else if (byBold.length) { chosen = byBold; method = 'bold'; }
      questions.push({
        question: (curQ || '').replace(/\s+/g, ' ').trim(),
        choices: choices.map(c => c.replace(/\s+/g, ' ').trim()),
        correctAnswers: chosen.map(c => c.text.replace(/\s+/g, ' ').trim()),
        _method: method,
      });
    }
    curQ = null; curParts = [];
  };

  for (const line of paras) {
    const txt = line.text, flags = line.flags;
    const numbered = /^\d{1,3}\)\s*/.test(txt);
    const po = parseOptions(txt);
    const makeParts = () => po.opts.map(o => {
      const seg = flags.slice(o.start, o.end);
      return { text: txt.slice(o.start, o.end), eq: o.eq, red: seg.some(f => f.red), bold: seg.some(f => f.bold) };
    });
    if (numbered) { flush(); curQ = txt.replace(/^\d{1,3}\)\s*/, ''); }
    else if (po) {
      if (!curQ) { curQ = txt.slice(0, po.firstMark.index).trim(); curParts = makeParts(); flush(); }
      else { curParts = curParts.concat(makeParts()); }
    } else if (curQ) { curQ += ' ' + txt; }
  }
  flush();
  return questions;
}

const en = buildEnglish();
console.log('EN questions:', en.length);
console.log('  by method:', ['eq', 'red', 'bold', ''].map(m => m + ':' + en.filter(q => q._method === m).length).join('  '));
const badEN = en.filter(q => q.correctAnswers.length !== 1);
console.log('  EN with != 1 correct:', badEN.length);
fs.writeFileSync('английский.json', JSON.stringify(en.map(({ _method, ...q }) => q), null, 2), 'utf8');

/* ============ MDK 06.01 ============ */
const html = fs.readFileSync('МДК 06.01_dump.html', 'utf8');
function stripTags(s) { return decode(s.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim(); }

// Linear fragments {text, strong, tag}
const frags = [];
const blockRe = /<(p|li|h1|h2|h3)\b[^>]*>([\s\S]*?)<\/\1>/gi;
let bm;
while ((bm = blockRe.exec(html)) !== null) {
  for (const piece of bm[2].split(/<br\s*\/?>/i)) {
    const strong = /<strong>/i.test(piece);
    const text = stripTags(piece);
    if (text) frags.push({ text, strong, tag: bm[1] });
  }
}

// Null out answer-key sections: from a "Ключ" header until first non-(header|single-letter)
const isHeaderWord = t => /^(Ключ|№|ответ)$/i.test(t);
const isSingleLetter = t => /^[a-dа-яA-D]$/.test(t);
for (let i = 0; i < frags.length; i++) {
  if (/^Ключ$/i.test(frags[i].text)) {
    let j = i;
    while (j < frags.length && (isHeaderWord(frags[j].text) || isSingleLetter(frags[j].text))) { frags[j] = null; j++; }
    i = j - 1;
  }
}
const clean = frags.filter(Boolean);

const isNumbered = t => /^\d{1,3}[.)]\s+\S/.test(t) && !/^\d+\.\d/.test(t);
const isHeading = t => /^Тема\s+\d/i.test(t) || /^(ПЕРЕЧЕНЬ|СОГЛАСОВ|РАССМОТР|УТВЕРЖ)/i.test(t);
const isPrefixedOption = () => false;
const optPrefix = t => /^[a-dа-яA-D]\)\s*\S/.test(t);

const mdk = [];
let cur = null;
const flush = () => {
  if (cur) {
    const choices = cur.choices.map(c => c.text).filter(Boolean);
    const correct = cur.choices.filter(c => c.strong && c.text).map(c => c.text);
    if (choices.length >= 2) mdk.push({ question: cur.question.replace(/\s+/g, ' ').trim(), choices, correctAnswers: correct });
  }
  cur = null;
};
const startQ = t => { cur = { question: (t || '').replace(/^\d{1,3}[.)]\s+/, ''), choices: [] }; };

for (let i = 0; i < clean.length; i++) {
  const f = clean[i];
  if (isHeading(f.text)) { flush(); continue; }
  if (isNumbered(f.text)) { flush(); startQ(f.text); continue; }
  if (optPrefix(f.text)) {
    if (!cur) startQ('');
    cur.choices.push({ text: f.text.replace(/^[a-dа-яA-D]\)\s*/, '').trim(), strong: f.strong });
    continue;
  }
  if (f.tag === 'li') {
    const next = clean[i + 1];
    // an <li> following a question that already has choices, and itself followed
    // by "a) ..." paragraph-options, is actually the text of a NEW unnumbered question
    if (cur && cur.choices.length > 0 && next && next.tag !== 'li' && optPrefix(next.text)) {
      flush(); startQ(f.text);
    } else if (cur) {
      cur.choices.push({ text: f.text, strong: f.strong });
    } else {
      startQ(f.text);
    }
    continue;
  }
  // plain <p>: continuation or new unnumbered question
  if (cur && cur.choices.length === 0) { cur.question += ' ' + f.text; }
  else { flush(); startQ(f.text); }
}
flush();

// Source anomaly: this question has 3 spurious <strong> marks (a/c/d). Correct answer is b).
const anom = mdk.find(q => /глубина цвета/i.test(q.question));
if (anom) {
  const b = anom.choices.find(c => /Количество бит/i.test(c));
  if (b) anom.correctAnswers = [b];
}

console.log('\nMDK questions:', mdk.length);
console.log('  choicelen hist:', [2, 3, 4, 5, 6].map(n => n + ':' + mdk.filter(q => q.choices.length === n).length).join(' '));
console.log('  choices>6:', mdk.filter(q => q.choices.length > 6).length);
const badMDK = mdk.filter(q => q.correctAnswers.length < 1);
const multiMDK = mdk.filter(q => q.correctAnswers.length > 1);
console.log('  MDK 0 correct:', badMDK.length);
console.log('  MDK >1 correct:', multiMDK.length);
multiMDK.slice(0, 20).forEach(q => console.log('   !', q.question.slice(0, 55), '| n=' + q.choices.length, '=>', JSON.stringify(q.correctAnswers.map(a => a.slice(0, 30)))));
badMDK.slice(0, 20).forEach(q => console.log('   ~', q.question.slice(0, 55), '| n=' + q.choices.length));
mdk.filter(q => q.choices.length > 6).slice(0, 5).forEach(q => console.log('   BIG', q.question.slice(0, 40), 'n=' + q.choices.length));
fs.writeFileSync('МДК 06.01.json', JSON.stringify(mdk, null, 2), 'utf8');
