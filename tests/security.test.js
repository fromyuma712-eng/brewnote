/* セキュリティ: XSS(画面入力・不正な読み込みデータ)、CSV インジェクション、CSP、外部リンク */
const fs = require('fs');
const { serve, suite, newPage, click, chromium, brewCount, openNewest, BREWS } = require('./helpers');
const CSP = JSON.parse(fs.readFileSync(require('path').join(__dirname, '..', 'vercel.json'), 'utf8')).headers[0].headers.find(h => h.key === 'Content-Security-Policy').value;
const PAY = ['<img src=x onerror="window.__xss=1">', '"><svg onload="window.__xss=2">', '</script><script>window.__xss=3</script>', "'+(window.__xss=4)+'", '${window.__xss=5}', '" onmouseover="window.__xss=6" x="'];
async function tour(page) {
  /* すべての画面とシートを巡回する */
  for (const sel of ['#nav button[data-tab=log]', '#fab', '#nav button[data-tab=beans]', '#nav button[data-tab=stats]', '#nav button[data-tab=guide]']) { await click(page, sel); await page.waitForTimeout(80); }
  await click(page, '#nav button[data-tab=beans]'); await click(page, '[data-act=beans-sub][data-s=mine]');
  const bean = page.locator('.bean').first(); if (await bean.count()) { await bean.dispatchEvent('click'); await page.waitForTimeout(80); await click(page, '[data-act=bean-edit]').catch(() => {}); await page.keyboard.press('Escape'); }
  await click(page, '#nav button[data-tab=log]'); const n = await page.locator(BREWS).count();
  for (let i = 0; i < Math.min(n, 6); i++) { await page.locator(BREWS).nth(i).dispatchEvent('click'); await page.waitForTimeout(60); await page.keyboard.press('Escape'); }
  await click(page, '.gear'); await page.waitForTimeout(60);
}
const dom = page => page.evaluate(() => ({ xss: window.__xss, attrs: document.querySelectorAll('[onerror],[onload],[onmouseover],[onclick],[onfocus]').length, imgs: document.querySelectorAll('img').length, scripts: document.querySelectorAll('script').length }));
function parseCsv(text) { const rows = []; let row = [], cell = '', q = false; for (let i = 0; i < text.length; i++) { const c = text[i]; if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; } else if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else cell += c; } if (cell || row.length) { row.push(cell); rows.push(row); } return rows; }
(async () => {
  const t = suite('セキュリティ'); const br = await chromium.launch();
  const srv = serve({ port: 9102, headers: { 'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' }, hook: false });
  const url = 'http://localhost:9102/';
  // 1) 画面からの入力(全フィールドに攻撃文字列)
  { const { page, ctx, errors } = await newPage(br, url, { acceptDownloads: true });
    await page.evaluate(() => localStorage.clear());
    const base = await dom(page);
    await click(page, '#fab'); await click(page, '[data-act=bean-new-from-form]');
    await page.fill('#b-name', PAY[0]); await page.fill('#b-roaster', PAY[1]); await page.fill('#b-origin', PAY[2]); await page.fill('#b-process', PAY[3]); await page.fill('#b-notes', PAY[4]);
    await click(page, '#bf button[type=submit]');
    for (let i = 0; i < PAY.length; i++) {
      await page.fill('#f-dose', '15'); await page.fill('#f-water', '250'); await page.fill('#f-grind', PAY[i]); await page.fill('#f-notes', PAY[(i + 1) % PAY.length]);
      await click(page, '[data-act=rate][data-n="7"]'); await click(page, '#f button[type=submit]'); await page.waitForTimeout(80); await click(page, '#fab');
    }
    await tour(page); const d = await dom(page);
    t.ok(d.xss === undefined, 'XSS: 画面入力から任意コードが実行されない'); t.ok(d.attrs === 0 && d.imgs === 0 && d.scripts === base.scripts, 'XSS: DOM に on* 属性・img・script が注入されない');
    t.ok(errors.length === 0, 'CSP 下でコンソールエラーなし: ' + errors.join(' | '));
    // 2) CSV インジェクション
    await page.fill('#q', '').catch(() => {});
    await click(page, '#fab'); await click(page, '[data-act=bean-new-from-form]');
    await page.fill('#b-name', '=HYPERLINK("http://evil","x")'); await page.fill('#b-roaster', '+cmd|\' /C calc\'!A0'); await page.fill('#b-origin', '-2+3'); await page.fill('#b-process', '@SUM(1)'); await click(page, '#bf button[type=submit]');
    await page.fill('#f-dose', '15'); await page.fill('#f-water', '250'); await page.fill('#f-grind', '=1+1'); await page.fill('#f-notes', '\t=2+2'); await click(page, '#f button[type=submit]'); await page.waitForTimeout(100);
    await click(page, '.gear'); const [dl] = await Promise.all([page.waitForEvent('download'), click(page, '[data-act=exp-csv]')]);
    const csv = fs.readFileSync(await dl.path(), 'utf8').replace(/^﻿/, ''); const rows = parseCsv(csv); const bad = [];
    rows.slice(1).forEach(r => r.forEach(c => { if (/^[=+\-@\t\r]/.test(c) && isNaN(Number(c))) bad.push(c); }));
    t.ok(bad.length === 0, 'CSV: 数式として解釈される先頭文字(= + - @ タブ)を無害化: ' + JSON.stringify(bad.slice(0, 4)));
    await ctx.close(); }
  // 3) 不正な読み込みデータ
  { const { page, ctx, errors } = await newPage(br, url); await page.evaluate(() => localStorage.clear());
    const hostile = { app: 'brewnote', version: 1,
      beans: [{ id: 'b"1', name: PAY[0], roaster: PAY[1], origin: { a: 1 }, roast: '<b>', weight: '１２３', price: -5, notes: PAY[2], roastDate: PAY[3] }, { id: '__proto__', name: 'proto' }, { id: 'constructor', name: 'ctor' }, { id: 5, name: 'num id' }, { name: 'no id' }, null, 7, 'x'],
      brews: [{ id: 'r1', ts: PAY[0], beanId: 'b"1', method: '__proto__', dose: '15', water: 250, temp: 'hot', rating: PAY[0], tags: [PAY[1], 'fruity.berry', 5, null], notes: PAY[2], grind: PAY[3],
               pours: [{ t: 'a', w: 'b', v: 'c" onmouseover="window.__xss=7' }, null, 5, { t: 10, w: 20, v: PAY[1] }], cup: { fragrance: PAY[0], taint: PAY[1] }, tds: PAY[4], yield: 'x', time: PAY[5] },
              { id: 'r2', ts: '2026-11-01T08:00', method: 'v60', dose: 1e308, water: -1, rating: 99, pours: 'notarray', tags: 'str' },
              { id: 'r3', ts: '2026-11-02T08:00', method: 'v60', dose: 15, water: 250, rating: 7, tds: 1.3, yield: 220, pours: Array.from({ length: 5000 }, (_, i) => ({ t: i, w: i })) },
              { id: '__proto__', ts: '2026-11-03T08:00', dose: 1, water: 1 }, { constructor: { prototype: { polluted: 1 } } }, [], 'x', null],
      settings: { temp: PAY[0], budget: 'abc', __proto__: { polluted: 2 } } };
    await click(page, '.gear'); await page.setInputFiles('#imp', { name: 'evil.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(hostile).replace('"__proto__":{"polluted":2}', '"__proto__":{"polluted":2}')) });
    await page.waitForTimeout(300);
    await tour(page); await click(page, '#nav button[data-tab=stats]'); await page.waitForTimeout(150);
    for (const th of ['guide']) await click(page, `#nav button[data-tab=${th}]`);
    const d = await dom(page); const polluted = await page.evaluate(() => ({}).polluted);
    t.ok(d.xss === undefined && d.attrs === 0 && d.imgs === 0, 'XSS: 不正な JSON を読み込んでも任意コードが実行されない');
    t.ok(polluted === undefined, 'プロトタイプ汚染なし');
    t.ok(errors.length === 0, '不正な JSON を読み込んでも画面が壊れない(JS エラーなし): ' + errors.slice(0, 3).join(' | '));
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('brewnote.v1') || '{}'));
    const rating = stored.brews && stored.brews.r1 ? stored.brews.r1.rating : 'n/a';
    t.ok(rating === 'n/a' || typeof rating === 'number', '保存時に評価を数値へ正規化(実際: ' + JSON.stringify(rating) + ')');
    t.ok(!(stored.brews && stored.brews.r3 && stored.brews.r3.pours.length > 200), '工程の件数を制限(実際: ' + (stored.brews && stored.brews.r3 ? stored.brews.r3.pours.length : 'n/a') + ')');
    await ctx.close(); }
  // 4) 外部リンク
  { const { page, ctx } = await newPage(br, url);
    const bad = [];
    for (const tab of ['guide', 'beans']) { await click(page, `#nav button[data-tab=${tab}]`); if (tab === 'beans') await click(page, '[data-act=beans-sub][data-s=cat]'); for (const g of ['recipes', 'tips']) { if (tab === 'guide') await click(page, `[data-act=g-tab][data-t=${g}]`); if (tab === 'guide' && g === 'tips') await page.evaluate(() => document.querySelectorAll('.acc').forEach(a => a.classList.add('open'))); const l = await page.evaluate(() => [...document.querySelectorAll('a[href^="http"]')].filter(a => a.target !== '_blank' || !/noopener/.test(a.rel) || !/noreferrer/.test(a.rel)).map(a => a.href)); bad.push(...l); } }
    const hosts = await page.evaluate(() => [...new Set([...document.querySelectorAll('a[href^="http"]')].map(a => new URL(a.href).protocol))]);
    t.ok(bad.length === 0, '外部リンクに target=_blank と rel=noopener noreferrer: ' + bad.slice(0, 3)); t.ok(hosts.every(h => h === 'https:'), '外部リンクはすべて https');
    await ctx.close(); }
  // 5) ソースの静的検査
  { const src = fs.readFileSync(require('path').join(__dirname, '..', 'dist', 'artifact.html'), 'utf8');
    t.ok(!/\beval\s*\(|new Function\s*\(|document\.write\s*\(/.test(src.slice(src.lastIndexOf('<script>'))), 'eval / new Function / document.write を使っていない');
    t.ok(!/vcp_[A-Za-z0-9]{10,}|sk-[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{12,}/.test(src), 'ソースに秘密情報が含まれていない'); }
  await br.close(); srv.close(); const res = t.report(); process.exit(res.fail ? 1 : 0);
})();
