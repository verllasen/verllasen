const fs = require('fs');
const html = fs.readFileSync('МДК 06.01_dump.html', 'utf8');
function decode(s){return s.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,'&').replace(/&#160;/g,' ');}
function stripTags(s){return decode(s.replace(/<[^>]+>/g,'')).replace(/\s+/g,' ').trim();}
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
function show(from, to){
  console.log('===== frags', from, '..', to, '=====');
  for(let i=from;i<=to && i<frags.length;i++){
    const f=frags[i];
    console.log(i, `[${f.tag}${f.strong?'*':''}]`, f.text.slice(0,90));
  }
}
// locate 'Какова главная цель интервьюирования'
const a = frags.findIndex(f=>/Какова главная цель интервьюирования/.test(f.text));
show(a-1, a+14);
const b = frags.findIndex(f=>/Какая диаграмма визуализирует функции системы/.test(f.text));
show(b, b+12);
const c = frags.findIndex(f=>/Что такое «глубина цвета»/.test(f.text));
show(c, c+6);
