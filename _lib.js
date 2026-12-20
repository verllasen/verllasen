const fs = require('fs');
const { execSync } = require('child_process');

function extractXml(docx, tmp) {
  const zip = tmp + '.zip';
  fs.copyFileSync(docx, zip);
  if (fs.existsSync(tmp)) fs.rmSync(tmp, { recursive: true, force: true });
  execSync(`powershell -NoProfile -Command "Expand-Archive -LiteralPath '${zip}' -DestinationPath '${tmp}' -Force"`);
  return fs.readFileSync(tmp + '/word/document.xml', 'utf8');
}

function unescapeXml(s) {
  return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
}

// Возвращает массив параграфов: {text, red}
function getParagraphs(xml) {
  const paras = [];
  const pRegex = /<w:p[ >][\s\S]*?<\/w:p>/g;
  let m;
  while ((m = pRegex.exec(xml)) !== null) {
    const p = m[0];
    let text = '';
    let red = false;
    const rRegex = /<w:r[ >][\s\S]*?<\/w:r>/g;
    let r;
    while ((r = rRegex.exec(p)) !== null) {
      const run = r[0];
      const rPrMatch = run.match(/<w:rPr>[\s\S]*?<\/w:rPr>/);
      const rPr = rPrMatch ? rPrMatch[0] : '';
      const isRed = /w:color\s+w:val="([0-9A-Fa-f]{6})"/.test(rPr) &&
        !/w:color\s+w:val="(000000|auto)"/i.test(rPr);
      const tRegex = /<w:t[^>]*>([\s\S]*?)<\/w:t>/g;
      let t;
      while ((t = tRegex.exec(run)) !== null) {
        text += unescapeXml(t[1]);
        if (isRed) red = true;
      }
    }
    paras.push({ text: text.replace(/\u00a0/g, ' '), red });
  }
  return paras;
}

module.exports = { extractXml, getParagraphs };
