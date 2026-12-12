/* 入力検証と操作性: 境界値・異常値・全角入力・Enter キー・二重送信 */
const { serve, suite, newPage, click, chromium, brewCount, openNewest, BREWS } = require('./helpers');
(async () => {
  const t = suite('入力検証と操作性'); const srv = serve({ port: 9107, hook: false }); const br = await chromium.launch(); const url = 'http://localhost:9107/';
  const { page, ctx, errors } = await newPage(br, url); await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForTimeout(200);
  const count = () => page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('brewnote.v1') || '{"brews":{}}').brews).length);
  const fill = async (o) => { await click(page, '#fab'); await page.evaluate(() => document.querySelectorAll('#f details.opt').forEach(d => d.open = true)); for (const [k, v] of Object.entries(o)) await page.fill('#' + k, String(v)); };
  const submit = async () => { await click(page, '#f button[type=submit]'); await page.waitForTimeout(80); };
  await page.evaluate(() => document.querySelectorAll('#f details.opt').forEach(d => d.open = true));
  const cases = [
    ['粉量が空', { 'f-dose': '', 'f-water': 250 }, false], ['粉量 0', { 'f-dose': 0, 'f-water': 250 }, false], ['粉量が負', { 'f-dose': -5, 'f-water': 250 }, false],
    ['湯量 0', { 'f-dose': 15, 'f-water': 0 }, false], ['粉量が巨大(1e9)', { 'f-dose': 1e9, 'f-water': 250 }, false], ['湯量が巨大(1e12)', { 'f-dose': 15, 'f-water': 1e12 }, false],
    ['湯温 500℃', { 'f-dose': 15, 'f-water': 250, 'f-temp': 500 }, false], ['湯温が負', { 'f-dose': 15, 'f-water': 250, 'f-temp': -5 }, false], ['TDS 99%', { 'f-dose': 15, 'f-water': 250, 'f-tds': 99 }, false],
    ['抽出時間 99999 分', { 'f-dose': 15, 'f-water': 250, 'f-time': '99999:00' }, false],
    ['境界: 粉量 0.1 / 湯量 1', { 'f-dose': 0.1, 'f-water': 1 }, true], ['標準', { 'f-dose': 15, 'f-water': 250, 'f-temp': 93, 'f-time': '2:45', 'f-tds': 1.3, 'f-yield': 220 }, true],
    ['全角数字の時間「２:４５」', { 'f-dose': 15, 'f-water': 250, 'f-time': '２:４５' }, true]
  ];
  for (const [name, vals, accept] of cases) {
    const before = await count(); await fill({ 'f-dose': '', 'f-water': '', 'f-temp': 93, 'f-time': '', 'f-tds': '', 'f-yield': '' }); await fill(vals); await submit(); const after = await count();
    t.ok((after - before === 1) === accept, `${name}: ${accept ? '保存できる' : '保存を拒否する'}(保存件数 +${after - before})`);
    if (!accept) await click(page, '[data-act=form-cancel]'); else await click(page, '#nav button[data-tab=log]');
  }
  const times = await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('brewnote.v1')).brews).map(b => b.time).filter(x => x != null));
  t.ok(times.includes(165) && times.every(x => x >= 0), '全角「２:４５」が 165 秒として保存される: ' + times);
  // Enter キー: 注湯の累計入力で Enter を押しても保存されない
  await fill({ 'f-dose': 15, 'f-water': 250 }); await page.evaluate(() => document.querySelector('#opt-timer').open = true); await click(page, '#t-go'); await page.waitForTimeout(400);
  const before = await count(); await page.fill('#ps-w', '45'); await page.press('#ps-w', 'Enter'); await page.waitForTimeout(150);
  const view = await page.evaluate(() => !document.querySelector('#v-form').hidden), steps = await page.locator('#steps li').count();
  t.ok((await count()) === before && view, 'Enter キー(注湯の累計欄)で記録が保存されて画面が閉じない'); t.ok(steps === 1, 'Enter キーで工程が 1 件追加される(実際 ' + steps + ')');
  await click(page, '[data-act=t-reset]'); await click(page, '[data-act=form-cancel]');
  // 二重送信
  await fill({ 'f-dose': 15, 'f-water': 250 }); const c0 = await count(); await page.evaluate(() => { const b = document.querySelector('#f button[type=submit]'); b.click(); b.click(); b.click(); }); await page.waitForTimeout(150);
  t.eq((await count()) - c0, 1, '送信ボタンの連打でも 1 件だけ保存');
  // 長い文字列・絵文字
  await click(page, '#fab'); await click(page, '[data-act=bean-new-from-form]'); const long = '長'.repeat(300) + '☕️🇯🇵'; await page.fill('#b-name', long); await click(page, '#bf button[type=submit]');
  await click(page, '#nav button[data-tab=beans]'); await page.waitForTimeout(100);
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); t.ok(over <= 0, '300 文字の豆名でも横にはみ出さない: ' + over);
  t.ok(errors.length === 0, 'JS エラーなし: ' + errors.slice(0, 2).join(' | '));
  await ctx.close(); await br.close(); srv.close(); const res = t.report(); process.exit(res.fail ? 1 : 0);
})();
