/* 画面幅: 8 サイズ × 全画面で、横はみ出しと小さすぎる操作部(32px 未満)を検査する */
const { serve, suite, chromium, click } = require('./helpers');
const SEED = () => { const mk = (i, o) => Object.assign({ id: 'r' + i, ts: '2026-11-0' + i + 'T07:40', beanId: 'b1', method: 'v60', dose: 15, water: 250, temp: 93, time: 168, tds: 1.28, yield: 218, rating: 5 + i, tags: ['fruity.blueberry', 'floral.jasmine'], notes: 'メモ', pours: [{ t: 0, w: 50 }, { t: 45, w: 250 }], updatedAt: i }, o || {});
  localStorage.setItem('brewnote.v1', JSON.stringify({ beans: { b1: { id: 'b1', name: 'エチオピア イルガチェフェ G1(長い名前のテスト用)', origin: 'エチオピア', process: 'ナチュラル', roast: 85, roastDate: '2026-10-20', weight: 200, price: 1900, updatedAt: 1 } }, brews: { r1: mk(1), r2: mk(2, { method: 'switch', pours: [{ t: 0, w: 60, v: 'c' }, { t: 60, w: 250, v: 'o' }] }), r3: mk(3), r4: mk(4, { fav: true }) }, settings: { budget: 0, temp: 93, updatedAt: 0 }, deleted: {} })); localStorage.setItem('brewnote.demoOff', '1'); };
const CHECK = () => { const vw = document.documentElement.clientWidth, out = [], small = [];
  document.querySelectorAll('body *').forEach(el => { if (el.closest('[hidden]') || (el.closest('svg') && el.tagName !== 'svg')) return; const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') return; const b = el.getBoundingClientRect(); if (!b.width || !b.height) return;
    if (b.right > vw + 1 || b.left < -1) { let p = el.parentElement, ok = false; while (p) { const o = getComputedStyle(p).overflowX; if ((o === 'auto' || o === 'scroll') && p.scrollWidth > p.clientWidth) { ok = true; break; } p = p.parentElement; } if (!ok && !el.closest('.top')) out.push((el.id ? '#' + el.id : el.tagName.toLowerCase() + '.' + String(el.className).split(' ')[0]) + ' r=' + Math.round(b.right)); } });
  document.querySelectorAll('button,a,input:not([type=hidden]):not([type=checkbox]),select,textarea,summary').forEach(el => { if (el.closest('[hidden]')) return; const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || (el.tagName === 'A' && cs.display === 'inline')) return; const b = el.getBoundingClientRect(); if (b.width && (b.height < 32 || b.width < 32)) small.push((el.id ? '#' + el.id : el.tagName.toLowerCase() + '.' + String(el.className).split(' ')[0]) + ' ' + Math.round(b.width) + 'x' + Math.round(b.height)); });
  return { over: document.documentElement.scrollWidth - vw, out: [...new Set(out)].slice(0, 5), small: [...new Set(small)].slice(0, 5) }; };
(async () => {
  const t = suite('画面幅(8 サイズ × 全画面)'); const srv = serve({ port: 9114, hook: false }); const br = await chromium.launch(); let checks = 0;
  for (const [w, h] of [[320, 568], [360, 640], [390, 844], [430, 932], [568, 320], [768, 1024], [1024, 768], [1440, 900]]) {
    const ctx = await br.newContext({ viewport: { width: w, height: h }, hasTouch: w < 800, isMobile: w < 800, serviceWorkers: 'block', reducedMotion: 'reduce' }); const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
    await page.goto('http://localhost:9114/'); await page.evaluate(SEED); await page.reload(); await page.waitForTimeout(300);
    const check = async label => { await page.waitForTimeout(120); const r = await page.evaluate(CHECK); checks++; t.ok(r.over <= 0 && !r.out.length && !r.small.length, `${w}x${h} ${label}: はみ出し ${r.over}px ${r.out} / 小さい操作部 ${r.small}`); };
    await check('ホーム'); await click(page, '#hero .hero-top'); await page.waitForTimeout(300); await check('記録の詳細'); await page.keyboard.press('Escape');
    await click(page, '#hero [data-act=dup-brew]'); await page.evaluate(() => document.querySelectorAll('#f details.opt').forEach(d => d.open = true)); await click(page, '[data-act=cat][data-cat=fruity]'); await check('記録フォーム(全展開)'); await click(page, '[data-act=form-cancel]');
    await click(page, '#nav button[data-tab=beans]'); await check('豆'); await click(page, '.bean'); await page.waitForTimeout(300); await check('豆の詳細'); await page.keyboard.press('Escape');
    await click(page, '[data-act=bean-new]'); await page.waitForTimeout(300); await check('豆の登録'); await page.keyboard.press('Escape');
    await click(page, '[data-act=beans-sub][data-s=cat]'); await check('カタログ');
    await click(page, '#nav button[data-tab=stats]'); await page.waitForTimeout(900); await check('分析');
    await click(page, '#nav button[data-tab=guide]'); await page.waitForTimeout(400); await check('ガイド/レシピ');
    for (const g of ['tips', 'diag', 'calc']) { await click(page, `[data-act=g-tab][data-t=${g}]`); if (g === 'diag') await click(page, '[data-act=diag-pick]'); await check('ガイド/' + g); }
    await click(page, '.gear'); await page.evaluate(() => document.querySelectorAll('#v-set details').forEach(d => d.open = true)); await check('設定');
    t.ok(errs.length === 0, `${w}x${h}: JS エラーなし ${errs.slice(0, 2)}`); await ctx.close(); }
  t.note(`${checks} 画面を検査`); await br.close(); srv.close(); const res = t.report(); process.exit(res.fail ? 1 : 0);
})();
