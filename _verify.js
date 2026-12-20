const http = require('http');
const fs = require('fs');
const path = require('path');
const root = __dirname;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p === '/') p = '/index.html';
    fs.readFile(path.join(root, p), (e, d) => {
        if (e) { res.writeHead(404); res.end('nf'); return; }
        res.writeHead(200, { 'Content-Type': types[path.extname(p).toLowerCase()] || 'application/octet-stream' });
        res.end(d);
    });
});
server.listen(8125, async () => {
    const puppeteer = require('puppeteer');
    const outDir = path.join(root, '_shots');
    fs.mkdirSync(outDir, { recursive: true });
    const browser = await puppeteer.launch();
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 1000 });
    const errs = [];
    page.on('pageerror', e => errs.push('[pageerror] ' + e.message));
    const wait = ms => new Promise(r => setTimeout(r, ms));

    // чёрная главная (по умолчанию) + снег
    await page.goto('http://localhost:8125/index.html', { waitUntil: 'networkidle0' });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'networkidle0' });
    await wait(1200);
    await page.screenshot({ path: path.join(outDir, '11-home-black.png') });
    console.log('home theme:', await page.evaluate(() => document.documentElement.getAttribute('data-theme')));
    console.log('home bg:', await page.evaluate(() => getComputedStyle(document.body).backgroundColor));
    console.log('snow canvas:', await page.evaluate(() => { const c = document.getElementById('snow'); return c ? c.width + 'x' + c.height : 'MISSING'; }));
    console.log('aurora present:', await page.evaluate(() => !!document.querySelector('.bg-aurora')));

    // приложение на чёрном
    await page.goto('http://localhost:8125/app.html?subject=mdk0601', { waitUntil: 'networkidle0' });
    await wait(900);
    await page.screenshot({ path: path.join(outDir, '12-app-black.png') });

    // светлая тема — снег виден серым
    await page.evaluate(() => { localStorage.setItem('sa.theme', '"light"'); });
    await page.reload({ waitUntil: 'networkidle0' });
    await wait(700);
    await page.screenshot({ path: path.join(outDir, '13-app-light.png') });

    console.log('ERRORS:', errs.length ? JSON.stringify(errs) : 'none');
    await browser.close();
    server.close();
});
