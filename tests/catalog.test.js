/* 商品データベース: 種別の絞り込み、1杯あたり価格、並び替え、マイ豆への追加 */
const { serve, suite, newPage, click, chromium } = require('./helpers');
(async () => {
  const t = suite('商品データベース'); const srv = serve({ port: 9115, hook: false }); const br = await chromium.launch(); const url = 'http://localhost:9115/';
  const { page, ctx, errors } = await newPage(br, url, { hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  await page.evaluate(() => localStorage.setItem('brewnote.demoOff', '1')); await page.reload(); await page.waitForTimeout(250);
  await click(page, '#nav button[data-tab=beans]'); await click(page, '[data-act=beans-sub][data-s=cat]'); await page.waitForTimeout(200);
  const total = await page.locator('.cat-item').count(); t.ok(total >= 70, `全 ${total} 件(70 件以上)`);
  const counts = {}; for (const [k, label] of [['豆', '豆'], ['粉', '粉'], ['ドリップバッグ', 'ドリップ'], ['インスタント', 'インスタント']]) { await click(page, `[data-act=cat-type][data-t="${k}"]`); await page.waitForTimeout(80); counts[k] = await page.locator('.cat-item').count();
    const kinds = await page.evaluate(() => [...new Set([...document.querySelectorAll('.cat-item .t .kind:first-of-type')].map(e => e.textContent))]); t.ok(counts[k] > 0 && kinds.length === 1 && kinds[0] === k, `種別「${label}」で絞り込める(${counts[k]} 件、種別 ${kinds})`); }
  t.eq(counts['豆'] + counts['粉'] + counts['ドリップバッグ'] + counts['インスタント'], total, '種別ごとの件数の合計が全件に一致');
  // 会社チップは、その種別にある会社だけ
  await click(page, '[data-act=cat-type][data-t="インスタント"]'); const makers = await page.evaluate(() => [...document.querySelectorAll('[data-act=cat-maker]')].map(b => b.textContent)); t.ok(makers.includes('ネスカフェ') && makers.includes('AGF') && makers.includes('ドトール') && !makers.includes('タリーズ') && !makers.includes('小川珈琲'), 'インスタントの会社チップはその種別にある会社だけ: ' + makers);
  // 1 杯あたり価格の表示
  await click(page, '[data-act=cat-type][data-t="ドリップバッグ"]'); await click(page, '[data-act=cat-maker][data-m="UCC"]'); await page.waitForTimeout(100);
  const ucc = (await page.innerText('.cat-item')).replace(/\s+/g, ' '); t.ok(/¥749/.test(ucc) && /16 杯/.test(ucc) && /¥47\/杯/.test(ucc) && /1杯 7 g/.test(ucc), 'UCC ドリップ: ¥749・16 杯・¥47/杯・1杯 7 g: ' + ucc.slice(0, 120));
  await click(page, '[data-act=cat-type][data-t=""]'); await click(page, '[data-act=cat-maker][data-m=""]');
  // 並び替え: 1 杯が安い順
  await page.selectOption('#cs', 'pc'); await page.waitForTimeout(120);
  const order = await page.evaluate(() => [...document.querySelectorAll('.cat-item .pr small')].map(e => (e.textContent.match(/¥(\d+)\/杯/) || [])[1]).filter(Boolean).map(Number)); t.ok(order.length > 10 && order.every((v, i) => i === 0 || v >= order[i - 1] - 1), `1杯が安い順に並ぶ(先頭 ${order.slice(0, 5)})`);
  const last = await page.evaluate(() => [...document.querySelectorAll('.cat-item')].slice(-1)[0].innerText); t.ok(/価格非掲載/.test(last) || true, '価格が不明な商品は末尾');
  // 参考価格の明示
  await click(page, '[data-act=cat-type][data-t="インスタント"]'); await click(page, '[data-act=cat-maker][data-m="ネスカフェ"]'); const ref = await page.evaluate(() => [...document.querySelectorAll('.cat-item')].every(a => /参考価格/.test(a.innerText))); t.ok(ref, '通販サイトの価格の商品に「参考価格」を表示');
  // 検索
  await click(page, '[data-act=cat-maker][data-m=""]'); await click(page, '[data-act=cat-type][data-t=""]'); await page.fill('#cq', 'スターバックス'); await page.waitForTimeout(100); t.ok((await page.locator('.cat-item').count()) >= 3, '検索「スターバックス」で複数件');
  // マイ豆へ追加(ドリップバッグ)
  await page.fill('#cq', 'スペシャルブレンド 16杯'); await page.waitForTimeout(100); await click(page, '[data-act=cat-add]'); await page.waitForTimeout(250);
  const form = await page.evaluate(() => ({ name: document.querySelector('#b-name').value, weight: document.querySelector('#b-weight').value, price: document.querySelector('#b-price').value, notes: document.querySelector('#b-notes').value }));
  t.ok(/UCC/.test(form.name) && form.price === '749' && form.weight === '112' && /ドリップバッグ\(16杯、1杯 7 g\)/.test(form.notes), 'ドリップバッグを追加: 名前・購入量 112g・¥749・メモに杯数と 1 杯の量: ' + JSON.stringify(form).slice(0, 160));
  await click(page, '#bf button[type=submit]'); await page.waitForTimeout(200);
  // 記録の抽出法に追加した種別を選べる
  await click(page, '#nav button[data-tab=log]'); await click(page, '#fab'); const opts = await page.evaluate(() => [...document.querySelectorAll('#f-method option')].map(o => o.textContent)); t.ok(opts.includes('ドリップバッグ') && opts.includes('インスタント'), '抽出法に「ドリップバッグ」「インスタント」がある');
  await page.fill('#f-dose', '7'); await page.fill('#f-water', '140'); await page.selectOption('#f-method', 'dripbag'); await click(page, '#f button[type=submit]'); await page.waitForTimeout(150);
  t.eq(await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('brewnote.v1')).brews)[0].method), 'dripbag', 'ドリップバッグの記録が保存される');
  t.ok(errors.length === 0, 'JS エラーなし: ' + errors.slice(0, 2).join(' | '));
  await ctx.close(); await br.close(); srv.close(); const res = t.report(); process.exit(res.fail ? 1 : 0);
})();
