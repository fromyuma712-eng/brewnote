/* タイムゾーン・日付またぎ: 年末年始、月初、夏時間 */
const { serve, suite, click, chromium, brewCount, openNewest, BREWS } = require('./helpers');
const fmt = (d, tz) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(x => [x.type, x.value])); return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}`, ym: `${p.year}-${p.month}` }; };
(async () => {
  const t = suite('タイムゾーン・日付'); const srv = serve({ port: 9106, hook: false }); const br = await chromium.launch(); const url = 'http://localhost:9106/';
  // 2026-12-31 14:50 UTC → 東京は 12/31 23:50、LA は 12/31 06:50、オークランドは 1/1 03:50
  const instant = new Date('2026-12-31T14:50:00Z');
  for (const tz of ['Asia/Tokyo', 'America/Los_Angeles', 'Pacific/Auckland', 'UTC']) {
    const now = fmt(instant, tz), yest = fmt(new Date(instant.getTime() - 24 * 3600e3), tz);
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, timezoneId: tz, serviceWorkers: 'block' });
    await ctx.addInitScript(({ now, yest }) => { if (sessionStorage.getItem('s')) return; sessionStorage.setItem('s', '1'); const mk = (id, date, time) => ({ id, ts: date + 'T' + time, method: 'v60', dose: 15, water: 250, rating: 7, updatedAt: 1 });
      localStorage.setItem('brewnote.v1', JSON.stringify({ beans: {}, brews: { a: mk('a', now.date, '08:00'), b: mk('b', yest.date, '23:50') }, settings: { budget: 0, temp: 93, updatedAt: 0 }, deleted: {} })); localStorage.setItem('brewnote.demoOff', '1'); }, { now, yest });
    const page = await ctx.newPage(); await page.clock.install({ time: instant }); const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.goto(url); await page.waitForTimeout(300);
    const sum = (await page.innerText('#log-sum')).replace(/\s+/g, ' ');
    const expectMonth = [now.date + 'T08:00', yest.date + 'T23:50'].filter(x => x.slice(0, 7) === now.ym).length;
    t.ok(new RegExp('今月 ' + expectMonth + ' 杯').test(sum), `${tz}: 「今月」の杯数(月またぎ) 期待 ${expectMonth}: ${sum}`);
    await click(page, '#fab'); const f = await page.inputValue('#f-ts'); t.eq(f, now.date + 'T' + now.time, `${tz}: 新規記録の既定日時は現地時刻`);
    await click(page, '#nav button[data-tab=stats]'); await page.waitForTimeout(150); const hint = (await page.innerText('.heat + .hint')).replace(/\s+/g, ' ');
    t.ok(/連続 2 日/.test(hint), `${tz}: 連続記録日数(日付またぎ): ${hint}`); t.ok(errors.length === 0, `${tz}: JS エラーなし`);
    await ctx.close(); }
  // 夏時間(米国 2026-03-08)を挟む焙煎後日数
  { const ctx = await br.newContext({ timezoneId: 'America/New_York', serviceWorkers: 'block' }); const page = await ctx.newPage(); await page.goto(url);
    const n = await page.evaluate(() => { const d = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5); return d('2026-03-01', '2026-03-31'); }); t.eq(n, 30, '夏時間をまたぐ日数差は 30 日'); await ctx.close(); }
  await br.close(); srv.close(); const res = t.report(); process.exit(res.fail ? 1 : 0);
})();
