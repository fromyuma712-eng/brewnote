/* 性能: 大量データ(3,000 件)での起動・検索・分析・保存容量 */
const { serve, suite, newPage, click, chromium, brewCount, openNewest, BREWS } = require('./helpers');
(async () => {
  const t = suite('性能(3,000 件)'); const srv = serve({ port: 9105, hook: false }); const br = await chromium.launch(); const url = 'http://localhost:9105/';
  const N = 3000;
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.addInitScript((N) => { if (sessionStorage.getItem('s')) return; sessionStorage.setItem('s', '1');
    const beans = {}, brews = {}; for (let i = 0; i < 120; i++) beans['b' + i] = { id: 'b' + i, name: '豆 ' + i, price: 1500, weight: 200, updatedAt: 1, roast: 65 };
    for (let i = 0; i < N; i++) { const d = new Date(2024, 0, 1 + Math.floor(i / 3)); const ts = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + 'T0' + (6 + i % 3) + ':00';
      brews['r' + i] = { id: 'r' + i, ts, beanId: 'b' + (i % 120), method: i % 5 ? 'v60' : 'switch', dose: 15, water: 250, temp: 93, time: 170, tds: 1.2 + (i % 20) / 100, yield: 215, rating: 1 + i % 9, tags: ['fruity.berry'], notes: 'メモ ' + i, pours: [{ t: 0, w: 50 }, { t: 45, w: 150 }, { t: 90, w: 250 }], updatedAt: 1 }; }
    localStorage.setItem('brewnote.v1', JSON.stringify({ beans, brews, settings: { budget: 0, temp: 93, updatedAt: 0 }, deleted: {} })); localStorage.setItem('brewnote.demoOff', '1'); }, N);
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', e => errors.push(e.message));
  const t0 = Date.now(); await page.goto(url); await page.waitForSelector('#log-list .row'); const load = Date.now() - t0;
  const nav = await page.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; return { dcl: Math.round(n.domContentLoadedEventEnd), size: Math.round(n.encodedBodySize / 1024) }; });
  const rows = await page.locator('#log-list .row').count(); const dom = await page.evaluate(() => document.getElementsByTagName('*').length);
  const search = await page.evaluate(() => { const q = document.querySelector('#q'); const ts = []; for (const v of ['メ', 'メモ', 'メモ 1', 'メモ 12']) { q.value = v; const s = performance.now(); q.dispatchEvent(new Event('input', { bubbles: true })); ts.push(performance.now() - s); } return Math.max(...ts); });
  const tab = async name => { const s = Date.now(); await click(page, `#nav button[data-tab=${name}]`); await page.waitForTimeout(30); return Date.now() - s; };
  const stats = await tab('stats'); const beans = await tab('beans'); const guide = await tab('guide');
  const lsKB = await page.evaluate(() => Math.round(localStorage.getItem('brewnote.v1').length / 1024));
  t.note(`読み込み ${load}ms / DOMContentLoaded ${nav.dcl}ms / HTML ${nav.size}KB / 一覧の行 ${rows} / DOM 要素 ${dom} / 検索 1 キー最大 ${Math.round(search)}ms / 分析 ${stats}ms / 豆 ${beans}ms / 保存容量 ${lsKB}KB`);
  t.ok(nav.dcl < 1500, `起動(DOMContentLoaded)が 1.5 秒未満: ${nav.dcl}ms`); t.ok(search < 150, `検索 1 キーの描画が 150ms 未満: ${Math.round(search)}ms`);
  t.ok(stats < 800, `分析画面の表示が 0.8 秒未満: ${stats}ms`); t.ok(rows <= 300, `一覧の描画行数を制限(実際 ${rows})`); t.ok(errors.length === 0, 'JS エラーなし');
  t.ok(lsKB < 4096, `保存容量が上限(約 5MB)の 80% 未満: ${lsKB}KB`);
  await ctx.close(); await br.close(); srv.close(); const res = t.report(); process.exit(res.fail ? 1 : 0);
})();
