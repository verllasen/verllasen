const mammoth = require('mammoth');
const fs = require('fs');

const files = ['английский.docx', 'МДК 06.01.docx'];

(async () => {
  for (const file of files) {
    const result = await mammoth.convertToHtml({ path: file });
    const out = file.replace('.docx', '') + '_dump.html';
    fs.writeFileSync(out, result.value, 'utf8');
    console.log('WROTE', out, 'len=', result.value.length);
  }
})();
