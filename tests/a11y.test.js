/* アクセシビリティ: axe-core(WCAG 2.1 AA)、キーボード操作、フォーカス、モーション低減 */
const { serve, suite, newPage, click, chromium, brewCount, openNewest, BREWS } = require('./helpers');
const AXE = require.resolve('axe-core/axe.min.js');
(async () => {
  const t = suite('アクセシビリティ'); const srv = serve({ port: 9108, hook: false }); const br = await chromium.launch(); const url = 'http://localhost:9108/';
  const views = [['ログ', async p => {}], ['記録', async p => { await click(p, '#fab'); await p.evaluate(() => document.querySelectorAll('#f details.opt').forEach(d => d.open = true)); await click(p, '[data-act=cat][data-cat=fruity]'); }],
    ['豆', async p => { await click(p, '[data-tab=beans]'); }], ['カタログ', async p => { await click(p, '[data-tab=beans]'); await click(p, '[data-act=beans-sub][data-s=cat]'); }], ['分析', async p => { await click(p, '[data-tab=stats]'); await p.waitForTimeout(1300); }],
    ['ガイド/レシピ', async p => { await click(p, '[data-tab=guide]'); await p.waitForTimeout(700); }], ['ガイド/Tips', async p => { await click(p, '[data-tab=guide]'); await click(p, '[data-act=g-tab][data-t=tips]'); await p.evaluate(() => document.querySelectorAll('.acc').forEach(a => a.classList.add('open'))); }],
    ['ガイド/診断', async p => { await click(p, '[data-tab=guide]'); await click(p, '[data-act=g-tab][data-t=diag]'); await click(p, '[data-act=diag-pick]'); }], ['ガイド/計算機', async p => { await click(p, '[data-tab=guide]'); await click(p, '[data-act=g-tab][data-t=calc]'); }],
    ['設定', async p => { await click(p, '.gear'); await p.evaluate(() => document.querySelectorAll('#v-set details').forEach(d => d.open = true)); }], ['詳細シート', async p => { await p.locator('#log-list .row').first().dispatchEvent('click'); await p.waitForTimeout(500); }],
    ['豆の登録シート', async p => { await click(p, '[data-tab=beans]'); await click(p, '[data-act=bean-new]'); await p.waitForTimeout(300); }]];
  const all = new Map();
  for (const scheme of ['light', 'dark']) for (const [w, h] of [[390, 844], [1100, 800]]) {
    const { page, ctx } = await newPage(br, url, { colorScheme: scheme, viewport: { width: w, height: h }, reducedMotion: 'reduce' });
    await page.evaluate(() => { const mk = (i, o) => Object.assign({ id: 'r' + i, ts: '2026-11-0' + i + 'T08:00', beanId: 'b1', method: 'v60', dose: 15, water: 250, temp: 93, time: 170, tds: 1.28, yield: 218, rating: 6 + i, tags: ['fruity.berry'], notes: 'メモ', pours: [{ t: 0, w: 50 }, { t: 45, w: 250 }], updatedAt: i }, o || {}); localStorage.setItem('brewnote.v1', JSON.stringify({ beans: { b1: { id: 'b1', name: 'テスト豆', origin: 'エチオピア', roast: 85, roastDate: '2026-10-20', weight: 200, price: 1800, updatedAt: 1 } }, brews: { r1: mk(1), r2: mk(2, { method: 'switch', pours: [{ t: 0, w: 60, v: 'c' }, { t: 60, w: 250, v: 'o' }] }), r3: mk(3, { fav: true, cup: { fragrance: 8, flavor: 8, aftertaste: 8, acidity: 8, body: 8, balance: 8, overall: 8, uniformity: 10, clean: 10, sweetness: 10, taint: 0, fault: 0 } }) }, settings: { budget: 0, temp: 93, updatedAt: 0 }, deleted: {} })); localStorage.setItem('brewnote.demoOff', '1'); });
    await page.reload(); await page.waitForTimeout(250);
    for (const [name, setup] of views) {
      if (name.includes('シート') || name === 'ログ') { await page.reload(); await page.waitForTimeout(200); } await setup(page); await page.waitForTimeout(250);
      await page.addScriptTag({ path: AXE }); const r = await page.evaluate(() => axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] } }));
      for (const v of r.violations) { const k = v.id + '|' + name; if (!all.has(k)) all.set(k, { id: v.id, impact: v.impact, view: name, help: v.help, n: 0, ex: '', ctx: new Set() }); const e = all.get(k); e.n += v.nodes.length; e.ctx.add(`${scheme}/${w}`); if (!e.ex) e.ex = v.nodes[0].target.join(' ') + ' :: ' + (v.nodes[0].any[0] ? v.nodes[0].any[0].message : v.nodes[0].failureSummary).slice(0, 160); }
      await page.keyboard.press('Escape');
    }
    await ctx.close();
  }
  const list = [...all.values()]; const serious = list.filter(v => v.impact === 'serious' || v.impact === 'critical');
  t.ok(serious.length === 0, `axe: 重大(serious/critical)な違反 ${serious.length} 件`); serious.forEach(v => t.note(`[${v.impact}] ${v.id} @${v.view} (${[...v.ctx].join(',')}) ${v.help} :: ${v.ex}`));
  const minor = list.filter(v => !serious.includes(v)); t.ok(minor.length === 0, `axe: 軽微(moderate/minor)な違反 ${minor.length} 件`); minor.forEach(v => t.note(`[${v.impact}] ${v.id} @${v.view} ${v.help} :: ${v.ex}`));
  // キーボード
  { const { page, ctx } = await newPage(br, url); await page.keyboard.press('Tab'); const first = await page.evaluate(() => document.activeElement.tagName + '.' + (document.activeElement.className || '')); 
    const seen = new Set(); for (let i = 0; i < 40; i++) { await page.keyboard.press('Tab'); seen.add(await page.evaluate(() => document.activeElement.getAttribute('data-tab') || document.activeElement.getAttribute('data-act') || document.activeElement.id || document.activeElement.tagName)); }
    t.ok(seen.has('log') && seen.has('stats') && seen.has('guide'), 'Tab キーだけで下部ナビの全タブへ到達できる');
    const outline = await page.evaluate(() => { const b = document.querySelector('#nav button'); b.focus(); const cs = getComputedStyle(b); return cs.outlineStyle + ' ' + cs.outlineWidth; }); t.ok(!/^none/.test(outline), 'フォーカスが見える(outline): ' + outline);
    await page.locator('#log-list .row').first().focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(200); const open = await page.isVisible('#sheet'); const inSheet = await page.evaluate(() => !!document.activeElement.closest('#sheet'));
    t.ok(open && inSheet, 'Enter で詳細を開き、フォーカスがシート内へ移る'); await page.keyboard.press('Escape'); await page.waitForTimeout(100); const back = await page.evaluate(() => document.activeElement.className); t.ok(/row/.test(back), 'Esc で閉じるとフォーカスが元の行へ戻る: ' + back);
    await ctx.close(); }
  // モーション低減
  { const { page, ctx } = await newPage(br, url, { reducedMotion: 'reduce' }); await click(page, '[data-tab=guide]'); await page.waitForTimeout(100);
    const d = await page.evaluate(() => { const el = document.querySelector('.rcp'); const cs = getComputedStyle(el); return parseFloat(cs.animationDuration) * (/ms/.test(cs.animationDuration) ? 1 : 1000); }); t.ok(d <= 1, 'prefers-reduced-motion でアニメーションが実質停止: ' + d + 'ms'); await ctx.close(); }
  // 200% 文字拡大・320px でも操作可能
  { const { page, ctx } = await newPage(br, url, { viewport: { width: 320, height: 640 } }); await page.addStyleTag({ content: 'html{font-size:200% !important}' }); await click(page, '#fab'); await page.waitForTimeout(200);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); t.ok(over <= 0, '文字を 200% に拡大した 320px でも横スクロールが出ない: ' + over); await ctx.close(); }
  await br.close(); srv.close(); const res = t.report(); process.exit(res.fail ? 1 : 0);
})();
