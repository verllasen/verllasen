const fs = require('fs');
const html = fs.readFileSync('МДК 06.01_dump.html', 'utf8');

// Count strong tags
console.log('strong count:', (html.match(/<strong>/g) || []).length);

// Split into blocks in document order and print first N pieces with strong flag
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
console.log('frags:', frags.length);

// find 'Ключ' fragment indices
const keyIdx = [];
frags.forEach((f, i) => { if (/^Ключ$/i.test(f.text)) keyIdx.push(i); });
console.log('Ключ at frag idx:', keyIdx);

// Count strongs per region
for (let k = 0; k < keyIdx.length; k++) {
  const start = keyIdx[k], end = keyIdx[k + 1] !== undefined ? keyIdx[k + 1] : frags.length;
  console.log(`region ${k}: frags ${start}..${end} strongs=${frags.slice(start, end).filter(f => f.strong).length}`);
}

// Show region 0 strong fragments
const region0 = frags.slice(0, keyIdx[0]);
console.log('--- region0 strong samples ---');
region0.filter(f => f.strong).slice(0, 10).forEach(f => console.log('  *', f.text.slice(0, 70)));
console.log('region0 strong total:', region0.filter(f => f.strong).length);

// region between key0 and key1 (should be Тема2 body)
if (keyIdx.length > 1) {
  const region1 = frags.slice(keyIdx[0], keyIdx[1]);
  console.log('--- region1 (Тема2 body) strong total:', region1.filter(f => f.strong).length);
  region1.filter(f => f.strong).slice(0, 10).forEach(f => console.log('  *', f.text.slice(0, 70)));
}
