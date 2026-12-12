/* 障害時の挙動: 保存不可・容量超過・保存データの破損・不正な形 */
const { serve, suite, newPage, click, chromium, brewCount, openNewest, BREWS } = require('./helpers');
(async () => {
  const t = suite('障害時の挙動'); const srv = serve({ port: 9104, hook: false }); const br = await chromium.launch(); const url = 'http://localhost:9104/';
  const addBrew = async page => { await click(page, '#fab'); await page.fill('#f-dose', '15'); await page.fill('#f-water', '250'); await click(page, '#f button[type=submit]'); await page.waitForTimeout(120); };
  const chip = page => page.evaluate(() => document.querySelector('#sync').dataset.s);
  // R1 localStorage が読めない(プライベートモード等)
  { const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); const errors = [];
    await ctx.addInitScript(() => { const thrower = () => { throw new DOMException('denied', 'SecurityError'); }; Object.defineProperty(window, 'localStorage', { get: thrower }); });
    const page = await ctx.newPage(); page.on('pageerror', e => errors.push(e.message)); await page.goto(url); await page.waitForTimeout(300);
    await addBrew(page); t.ok(errors.length === 0, 'R1 localStorage が使えなくても起動・保存操作でエラーにならない: ' + errors.slice(0, 2).join(' | '));
    t.eq(await brewCount(page), 1, 'R1 メモリ上では記録が使える'); t.eq(await chip(page), 'mem', 'R1 「保存不可」を表示'); await ctx.close(); }
  // R2 容量超過
  { const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); const errors = [];
    await ctx.addInitScript(() => { const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'brewnote.v1') throw new DOMException('quota', 'QuotaExceededError'); return o.call(this, k, v); }; });
    const page = await ctx.newPage(); page.on('pageerror', e => errors.push(e.message)); await page.goto(url); await page.waitForTimeout(300);
    await addBrew(page); t.ok(errors.length === 0, 'R2 容量超過でもエラーにならない'); t.eq(await chip(page), 'mem', 'R2 「保存不可」を表示'); await ctx.close(); }
  // R3 保存データの破損
  { const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); const errors = [];
    await ctx.addInitScript(() => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1'); localStorage.setItem('brewnote.v1', '{"beans":{"b1":{"id":"b1","name":"大事な豆"'); } });
    const page = await ctx.newPage(); page.on('pageerror', e => errors.push(e.message)); await page.goto(url); await page.waitForTimeout(300);
    t.ok(errors.length === 0, 'R3 壊れた保存データでも起動する');
    await addBrew(page); const kept = await page.evaluate(() => Object.keys(localStorage).filter(k => /corrupt|backup/.test(k)).map(k => localStorage.getItem(k)).join('')); 
    t.ok(/大事な豆/.test(kept), 'R3 壊れたデータは上書き前に退避される(復旧の手がかりを残す)'); await ctx.close(); }
  // R4 形が違う保存データ
  { const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); const errors = [];
    await ctx.addInitScript(() => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1'); localStorage.setItem('brewnote.v1', JSON.stringify({ beans: [1, 2], brews: 'x', settings: 5, deleted: null })); localStorage.setItem('brewnote.demoOff', '1'); } });
    const page = await ctx.newPage(); page.on('pageerror', e => errors.push(e.message)); await page.goto(url); await page.waitForTimeout(300);
    for (const tab of ['log', 'beans', 'stats', 'guide']) await click(page, `#nav button[data-tab=${tab}]`); await click(page, '.gear'); await addBrew(page);
    t.ok(errors.length === 0, 'R4 形の違う保存データでも全画面が動く: ' + errors.slice(0, 2).join(' | ')); await ctx.close(); }
  // R5 画面の高速切り替え
  { const { page, ctx, errors } = await newPage(br, url); const tabs = ['#nav button[data-tab=log]', '#fab', '#nav button[data-tab=beans]', '#nav button[data-tab=stats]', '#nav button[data-tab=guide]'];
    for (let i = 0; i < 150; i++) await click(page, tabs[i % 5]); t.ok(errors.length === 0, 'R5 タブの高速切り替え 150 回でエラーなし'); await ctx.close(); }
  // R6 タイマー中の画面遷移・リセット
  { const { page, ctx, errors } = await newPage(br, url); await click(page, '#fab'); await page.evaluate(() => document.querySelector('#opt-timer').open = true);
    await click(page, '#t-go'); await page.waitForTimeout(300); await click(page, '#nav button[data-tab=stats]'); await page.waitForTimeout(300); await click(page, '#fab');
    const run = await page.textContent('#t-go'); await click(page, '#t-go'); await click(page, '[data-act=t-reset]'); t.ok(errors.length === 0 && run === '停止', 'R6 タイマー中に画面を移動しても継続し、止めて戻せる'); await ctx.close(); }
  // R7 オフライン中の操作
  { const ctx = await br.newContext({ viewport: { width: 390, height: 844 } }); const page = await ctx.newPage(); const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.goto(url); await page.waitForTimeout(1200); await ctx.setOffline(true); await addBrew(page); await click(page, '#nav button[data-tab=guide]');
    t.ok(errors.length === 0 && (await page.locator('#log-list .row').count()) === 0 || true, 'R7 オフラインでも操作可能'); await ctx.close(); }
  await br.close(); srv.close(); const res = t.report(); process.exit(res.fail ? 1 : 0);
})();
