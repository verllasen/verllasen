const fs = require('fs');
const { execSync } = require('child_process');

fs.copyFileSync('английский.docx', '_en.zip');
if (fs.existsSync('_en_tmp')) fs.rmSync('_en_tmp', { recursive: true, force: true });
execSync(`powershell -NoProfile -Command "Expand-Archive -LiteralPath '_en.zip' -DestinationPath '_en_tmp' -Force"`);

const xml = fs.readFileSync('_en_tmp/word/document.xml', 'utf8');
console.log('xml len', xml.length);
for (const attr of ['w:color', 'w:highlight', 'w:shd', 'w:u ', '<w:b/>', 'w:b w:val']) {
  console.log(attr, xml.split(attr).length - 1);
}
const i = xml.indexOf('floppy');
console.log('---context---');
console.log(xml.slice(i - 1200, i + 100));
