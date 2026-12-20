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
const keyIdx = [];
frags.forEach((f, i) => { if (/^Ключ$/i.test(f.text)) keyIdx.push(i); });

// Region A = Тема1 body (0..key0), Region B = Тема2 body (after key0 letters .. key1)
// find end of key0 letters: from key0, first frag that is NOT single letter a-d and not header
function keyEnd(start){
  let i = start;
  const headers = /^(Ключ|№|ответ)$/i;
  while (i < frags.length && (headers.test(frags[i].text) || /^[a-dа-я]$/i.test(frags[i].text))) i++;
  return i;
}
const ke0 = keyEnd(keyIdx[0]);
const ke1 = keyEnd(keyIdx[1]);
console.log('key0 at', keyIdx[0], 'key0 letters end', ke0, 'count', ke0 - keyIdx[0]);
console.log('key1 at', keyIdx[1], 'key1 letters end', ke1, 'count', ke1 - keyIdx[1]);
console.log('frags total', frags.length);

const tema2 = frags.slice(ke0, keyIdx[1]);
console.log('--- Тема2 body frags:', tema2.length, 'strongs:', tema2.filter(f=>f.strong).length);
const t2strong = tema2.filter(f=>f.strong);
console.log('sample strong frags in Тема2:');
t2strong.slice(0,15).forEach((f,i)=>console.log('  ',i,f.text.slice(0,75)));
console.log('...');
t2strong.slice(-10).forEach((f,i)=>console.log('  -',i,f.text.slice(0,75)));

// Long strong frags in tema2 (likely answers)
console.log('tema2 strong with len>25:', t2strong.filter(f=>f.text.length>25).length);
