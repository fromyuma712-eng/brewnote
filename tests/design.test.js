/* デザイン検査: 配色のコントラスト、ホームの構成、操作のしやすさ(小さい画面)、使用書体 */
const fs = require('fs'), path = require('path');
const { serve, suite, newPage, click, brewCount, chromium } = require('./helpers');
const R = p => path.join(__dirname, '..', p);
const lum = h => { h = h.replace('#', ''); const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(c => c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const cr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const SEED = () => { const mk = (i, o) => Object.assign({ id: 'r' + i, ts: '2026-11-0' + i + 'T07:40', beanId: 'b1', method: 'v60', dose: 15, water: 250, temp: 93, time: 168, tds: 1.28, yield: 218, rating: 5 + i, tags: [], notes: '', pours: [], updatedAt: i }, o || {});
  localStorage.setItem('brewnote.v1', JSON.stringify({ beans: { b1: { id: 'b1', name: 'テスト豆', roast: 85, weight: 200, price: 1800, updatedAt: 1 } }, brews: { r1: mk(1), r2: mk(2), r3: mk(3) }, settings: { budget: 0, temp: 93, updatedAt: 0 }, deleted: {} })); localStorage.setItem('brewnote.demoOff', '1'); };
(async () => {
  const t = suite('デザイン(北欧風・小さい画面)');
  // 1) トークンのコントラスト(ライト/ダーク)
  const css = fs.readFileSync(R('src/styles/10-tokens.css'), 'utf8');
  const block = re => Object.fromEntries([...(css.match(re) || [''])[0].matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})/g)].map(m => [m[1], m[2]]));
  const light = block(/:root\{[\s\S]*?\n\}/), dark = block(/:root\[data-theme="dark"\]\{[\s\S]*?\n\}/);
  const text = [['ink', 'paper'], ['ink', 'surface'], ['ink-2', 'paper'], ['ink-2', 'surface'], ['accent', 'paper'], ['accent', 'surface'], ['accent-ink', 'accent'], ['accent-deep', 'accent-soft'], ['ok', 'ok-soft'], ['warn', 'warn-soft'], ['bad', 'bad-soft'], ['ok', 'surface'], ['warn', 'surface'], ['bad', 'surface'], ['ink-2', 'seg-bg'], ['ink', 'seg-bg']];
  const ui = [['field', 'surface'], ['field', 'paper'], ['brew', 'surface'], ['star', 'surface']];
  for (const [name, P] of [['ライト', light], ['ダーク', dark]]) {
    text.forEach(([a, b]) => t.ok(P[a] && P[b] && cr(P[a], P[b]) >= 4.5, `${name}: 文字 ${a} / ${b} が 4.5:1 以上(${P[a] && P[b] ? cr(P[a], P[b]).toFixed(2) : '未定義'})`));
    ui.forEach(([a, b]) => t.ok(P[a] && P[b] && cr(P[a], P[b]) >= 3, `${name}: 部品 ${a} / ${b} が 3:1 以上(${P[a] && P[b] ? cr(P[a], P[b]).toFixed(2) : '未定義'})`));
  }
  // 2) 書体・外部リソース
  const html = fs.readFileSync(R('public/index.html'), 'utf8'); const fonts = (html.match(/family=[^&"]+/g) || []).map(x => x.replace('family=', '').split(':')[0]);
  t.eq(fonts.sort(), ['Jost', 'Zen+Kaku+Gothic+New'], '読み込む書体は Jost と Zen Kaku Gothic New の 2 種類だけ');
  // 3) 画面
  const srv = serve({ port: 9112, hook: false }); const br = await chromium.launch(); const url = 'http://localhost:9112/';
  { const { page, ctx, errors } = await newPage(br, url, { hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    // 3a) 空の状態: 最初の一杯への誘導が 1 つ
    await page.evaluate(() => { localStorage.setItem('brewnote.demoOff', '1'); }); await page.reload(); await page.waitForTimeout(300);
    t.ok((await page.innerText('#hero')).includes('最初の一杯'), '空の状態: ホームに「最初の一杯を記録しましょう」を出す');
    t.eq(await page.locator('#find').isHidden(), true, '空の状態: 検索欄を出さない');
    // 3b) データあり
    await page.evaluate(SEED); await page.reload(); await page.waitForTimeout(400);
    t.eq(await page.locator('#nav button').count(), 4, '下部ナビは 4 つ(履歴・豆・分析・ガイド)');
    t.eq(await brewCount(page), 3, '3 件の記録がホーム(前回カード + 一覧)に出る'); t.eq(await page.locator('#log-list .row').count(), 2, '最新の 1 件は前回カードだけに出し、一覧と重複しない');
    t.eq(await page.locator('#find').isHidden(), true, '記録が 5 件以下のときは検索欄を出さない');
    const first = await page.evaluate(() => { const h = document.querySelector('#hero .btn.pri').getBoundingClientRect(), f = document.querySelector('#fab').getBoundingClientRect(), n = document.querySelector('#nav').getBoundingClientRect(); return { heroBtnBottom: h.bottom, vh: innerHeight, primaries: [...document.querySelectorAll('.btn.pri')].filter(b => { const r = b.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && b.offsetParent; }).length, fabAboveNav: f.bottom <= n.top + 1, fabH: f.height, navH: n.height, btnH: h.height }; });
    t.ok(first.heroBtnBottom < first.vh, '「同じレシピで淹れる」が最初の画面に収まる(画面高 ' + first.vh + 'px、ボタン下端 ' + Math.round(first.heroBtnBottom) + 'px)');
    t.eq(first.primaries, 1, '最初の画面の主要ボタンは 1 つだけ'); t.ok(first.fabAboveNav, '浮かぶボタンは下部ナビに重ならない'); t.ok(first.fabH >= 44 && first.btnH >= 44, `主要ボタンの高さが 44px 以上(FAB ${first.fabH}px / ボタン ${first.btnH}px)`);
    // 3c) ワンタップ: 同じレシピで淹れる → フォームに前回の値
    await click(page, '#hero [data-act=dup-brew]'); await page.waitForTimeout(250);
    t.eq([await page.inputValue('#f-dose'), await page.inputValue('#f-water'), await page.inputValue('#f-temp')], ['15', '250', '93'], '「同じレシピで淹れる」で前回の粉量・湯量・湯温が入る');
    t.eq(await page.locator('#nav').isHidden(), true, '記録中は下部ナビを隠して集中させる'); t.eq(await page.evaluate(() => document.querySelector('.app').dataset.view), 'form', '記録中の画面表示');
    t.ok((await page.textContent('#fab-t')) === '記録を続ける', '記録の途中で別画面へ出ると、ボタンが「記録を続ける」になる(下で確認)');
    await click(page, '[data-act=form-cancel]'); await page.waitForTimeout(150);
    // 3d) 途中で離れても続けられる
    await click(page, '#fab'); await page.fill('#f-dose', '16'); await click(page, '#nav button[data-tab=beans]'); await page.waitForTimeout(150);
    t.eq(await page.textContent('#fab-t'), '記録を続ける', '入力途中で離れると、ボタンが「記録を続ける」になる'); await click(page, '#fab'); t.eq(await page.inputValue('#f-dose'), '16', '「記録を続ける」で入力が残っている'); await click(page, '[data-act=form-cancel]');
    // 3e) 設定は戻れる・同期表示は通常出さない
    await click(page, '.gear'); t.eq(await page.locator('#v-set .iconbtn').count(), 1, '設定に戻るボタンがある'); await click(page, '[data-act=back]'); t.eq(await page.evaluate(() => document.querySelector('.app').dataset.view), 'log', '戻るでホームへ');
    t.eq(await page.locator('#sync').isVisible(), false, '同期の表示は、問題がないときは出さない');
    // 3f) 書体
    const ff = await page.evaluate(() => getComputedStyle(document.body).fontFamily); t.ok(/Jost/.test(ff) && /Zen Kaku/.test(ff), '本文の書体に Jost と Zen Kaku Gothic New: ' + ff.slice(0, 60));
    t.ok(errors.length === 0, 'JS エラーなし: ' + errors.slice(0, 2).join(' | ')); await ctx.close(); }
  // 4) 6 件以上で検索欄が出る
  { const { page, ctx } = await newPage(br, url); await page.evaluate(() => { const mk = i => ({ id: 'r' + i, ts: '2026-10-' + String(10 + i) + 'T07:40', method: 'v60', dose: 15, water: 250, updatedAt: i }); const o = { beans: {}, brews: {}, settings: { budget: 0, temp: 93, updatedAt: 0 }, deleted: {} }; for (let i = 0; i < 8; i++) o.brews['r' + i] = mk(i); localStorage.setItem('brewnote.v1', JSON.stringify(o)); localStorage.setItem('brewnote.demoOff', '1'); });
    await page.reload(); await page.waitForTimeout(300); t.eq(await page.locator('#find').isVisible(), true, '記録が 6 件以上で検索欄を出す'); await ctx.close(); }
  // 5) 同期エラーのときだけ表示
  { const { page, ctx } = await newPage(br, url); await page.evaluate(() => { document.querySelector('#sync').dataset.s = 'error'; }); t.eq(await page.locator('#sync').isVisible(), true, '同期エラー時は表示する'); await ctx.close(); }
  await br.close(); srv.close(); const res = t.report(); process.exit(res.fail ? 1 : 0);
})();
