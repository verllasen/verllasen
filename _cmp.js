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
const optPrefix = t => /^[a-dа-яA-D]\)\s*\S/.test(t);
const isNumbered = t => /^\d{1,3}[.)]\s+\S/.test(t) && !/^\d+\.\d/.test(t);
const isHeading = t => /^Тема\s+\d/i.test(t) || /^(ПЕРЕЧЕНЬ|СОГЛАСОВ|РАССМОТР|УТВЕРЖ)/i.test(t);
const letterIdx = ch => ({a:0,b:1,c:2,d:3,'а':0,'с':2}[ch.toLowerCase()]);

// find key sections start
const keyStarts = [];
frags.forEach((f,i)=>{ if(/^Ключ$/i.test(f.text)) keyStarts.push(i); });
console.log('keyStarts:', keyStarts);

// Split doc into segments: body0 [0..key0), key0 [key0..body1), body1 [..key1), key1
// We'll parse questions in each body segment, and letters in each key segment.
function parseQuestions(from, to){
  const seg = frags.slice(from, to);
  const out = [];
  let cur=null;
  const flush=()=>{ if(cur){ const ch=cur.choices.filter(c=>c.text); if(ch.length>=2) out.push({...cur}); } cur=null; };
  const start=t=>{ cur={question:(t||'').replace(/^\d{1,3}[.)]\s+/,''),choices:[]}; };
  for(let i=0;i<seg.length;i++){
    const f=seg[i]; const next=seg[i+1];
    if(isHeading(f.text)){flush();continue;}
    if(isNumbered(f.text)){flush();start(f.text);continue;}
    if(optPrefix(f.text)){ if(!cur)start(''); cur.choices.push({text:f.text.replace(/^[a-dа-яA-D]\)\s*/,'').trim(),strong:f.strong}); continue;}
    if(f.tag==='li'){
      if(cur&&cur.choices.length>0&&next&&next.tag!=='li'&&optPrefix(next.text)){flush();start(f.text);}
      else if(cur){cur.choices.push({text:f.text,strong:f.strong});}
      else start(f.text);
      continue;
    }
    if(cur&&cur.choices.length===0){cur.question+=' '+f.text;} else {flush();start(f.text);}
  }
  flush();
  return out;
}
function parseKey(from, to){
  const out=[];
  for(let i=from;i<to;i++){ const t=frags[i].text; if(/^[a-dа-яA-D]$/.test(t)) out.push(letterIdx(t)); }
  return out;
}

// segment boundaries
const k0=keyStarts[0], k1=keyStarts[1];
// end of key0 letters
function keyEnd(s){ let i=s; while(i<frags.length && (/^(Ключ|№|ответ)$/i.test(frags[i].text)||/^[a-dа-яA-D]$/.test(frags[i].text))) i++; return i; }
const ke0=keyEnd(k0), ke1=keyEnd(k1);

const q1 = parseQuestions(0, k0);
const q2 = parseQuestions(ke0, k1);
const key1 = parseKey(k0, ke0);
const key2 = parseKey(k1, ke1);
console.log('q1:', q1.length, 'key1:', key1.length, '| q2:', q2.length, 'key2:', key2.length);

function cmp(qs, keys, label){
  console.log('--- '+label+' ---');
  let mism=0, strongNone=0;
  for(let i=0;i<qs.length;i++){
    const si = qs[i].choices.findIndex(c=>c.strong);
    const ki = keys[i];
    if(si!==ki){
      mism++;
      if(mism<=15) console.log('  #'+(i+1), 'strong='+si, 'key='+ki, '|', qs[i].question.slice(0,50), '| choices:', qs[i].choices.map((c,j)=>(j===si?'*':'')+c.text.slice(0,22)));
    }
  }
  console.log('  mismatches:', mism, '/', qs.length);
}
cmp(q1, key1, 'Тема1');
cmp(q2, key2, 'Тема2');
