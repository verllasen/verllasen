const fs = require('fs');
const lines = fs.readFileSync('_mdk_text.txt', 'utf8').split('\n').map(l => l.trim()).filter(Boolean);
let firstKey = -1;
for (let i = 0; i < lines.length; i++) { if (/^[a-d]$/.test(lines[i])) { firstKey = i; break; } }
console.log('first single-letter line:', firstKey, JSON.stringify(lines[firstKey]));
// gather contiguous run of single letters from firstKey
let j = firstKey;
while (j < lines.length && /^[a-d]$/.test(lines[j])) j++;
console.log('key run from', firstKey, 'to', j - 1, 'count', j - firstKey);
console.log('before key (context 850..' + (firstKey + 2) + '):');
for (let i = Math.max(0, firstKey - 12); i < firstKey + 3; i++) console.log(' ', i, (lines[i] || '').slice(0, 90));
console.log('after key (context):');
for (let i = j - 2; i < j + 6; i++) console.log(' ', i, (lines[i] || '').slice(0, 90));
