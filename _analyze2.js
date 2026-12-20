const fs = require('fs');
const html = fs.readFileSync('МДК 06.01_dump.html', 'utf8');
for (const t of ['<table', '<p>', '<td', '<tr', '<strong>', '<em>', '<ol>', '<li>', '<h1>', '<h2>']) {
  console.log(t, html.split(t).length - 1);
}
// find red color spans? mammoth default ignores color. print first 800 chars
console.log('---head---');
console.log(html.slice(0, 800));
