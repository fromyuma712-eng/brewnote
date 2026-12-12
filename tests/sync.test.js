/* クラウド同期(Artifact 版)のロジックをモックの db で検証する */
const { serve, suite, newPage, click, chromium, brewCount, openNewest, BREWS } = require('./helpers');
const MOCK = `
(function(){
  const m=window.__mock={docs:new Map(),listeners:[],writes:[],failWrites:false,dbNull:false,fromCache:false,downloads:[]};
  const clone=o=>JSON.parse(JSON.stringify(o));
  const mk=(id,d)=>({id,exists:true,data:()=>clone(d),metadata:{}});
  function snap(changes){const docs=[...m.docs.entries()].map(([id,d])=>mk(id,d));return{docs,size:docs.length,empty:!docs.length,metadata:{fromCache:m.fromCache,hasPendingWrites:false},docChanges:()=>changes||docs.map(d=>({type:'added',doc:d}))};}
  m.emit=(changes)=>m.listeners.forEach(f=>f(snap(changes)));
  const col={
    doc(id){return{id,
      set:async d=>{if(m.failWrites)throw{code:'unavailable'};m.writes.push(['set',id]);const had=m.docs.has(id);m.docs.set(id,clone(d));m.emit([{type:had?'modified':'added',doc:mk(id,d)}]);},
      delete:async()=>{if(m.failWrites)throw{code:'unavailable'};m.writes.push(['delete',id]);const d=m.docs.get(id);m.docs.delete(id);m.emit([{type:'removed',doc:mk(id,d||{})}]);}};},
    onSnapshot(next){m.listeners.push(next);setTimeout(()=>next(snap()),0);return()=>{};}
  };
  window.claude={use:async n=>{if(n==='db')return m.dbNull?null:{collection:()=>col};if(n==='user')return{id:async()=>'u_test',isOwner:async()=>true};
    if(n==='downloads')return{save:async x=>{m.downloads.push(x.filename);return{status:'saved'};}};return null;}};
  const seed=window.__SEED||{};
  if(seed.remote)Object.entries(seed.remote).forEach(([k,v])=>m.docs.set(k,v));
  if(seed.dbNull)m.dbNull=true;
  if(seed.fromCache)m.fromCache=true;
})();`;
const brew = (id, o) => Object.assign({ id, ts: '2026-11-01T08:00', method: 'v60', dose: 15, water: 250, rating: 7, updatedAt: 1000 }, o || {});
const bean = (id, o) => Object.assign({ id, name: 'B-' + id, updatedAt: 1000 }, o || {});
const ls = (o) => ({ beans: {}, brews: {}, settings: { budget: 0, temp: 93, updatedAt: 0 }, deleted: {}, ...o });
async function scenario(br, url, seed, localState) {
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.addInitScript(({ mock, seed, local }) => { if (sessionStorage.getItem('__seeded')) { window.__SEED = {}; } else { sessionStorage.setItem('__seeded', '1'); window.__SEED = seed; if (local) localStorage.setItem('brewnote.v1', JSON.stringify(local)); localStorage.setItem('brewnote.demoOff', '1'); } eval(mock); }, { mock: MOCK, seed: seed || {}, local: localState || null });
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(url); await page.waitForTimeout(700);
  return { ctx, page, errors };
}
const getLocal = page => page.evaluate(() => JSON.parse(localStorage.getItem('brewnote.v1')));
const chip = page => page.evaluate(() => document.querySelector('#sync').dataset.s);
const remoteDocs = page => page.evaluate(() => Object.fromEntries(window.__mock.docs));
(async () => {
  const t = suite('クラウド同期(モック db)'); const srv = serve({ port: 9103, artifact: true, hook: false }); const br = await chromium.launch(); const url = 'http://localhost:9103/artifact';
  { const s = await scenario(br, url, { remote: { 'bean-b1': bean('b1'), 'brew-r1': brew('r1'), 'brew-r2': brew('r2', { dose: 16 }) } }, ls({}));
    const l = await getLocal(s.page);
    t.ok(Object.keys(l.brews).length === 2 && l.beans.b1, 'S1 リモート→ローカル: 初回に取り込む'); t.eq(await chip(s.page), 'cloud', 'S1 同期済み表示');
    t.eq(await brewCount(s.page), 2, 'S1 一覧に反映'); t.ok(s.errors.length === 0, 'S1 JS エラーなし'); await s.ctx.close(); }
  { const s = await scenario(br, url, { remote: {} }, ls({ brews: { L1: brew('L1', { updatedAt: 2000 }) }, beans: { bL: bean('bL') } }));
    const d = await remoteDocs(s.page); t.ok(d['brew-L1'] && d['bean-bL'], 'S2 ローカル→リモート: 未同期のデータを送る'); await s.ctx.close(); }
  { const s = await scenario(br, url, { remote: { 'brew-X': brew('X', { dose: 18, updatedAt: 3000 }) } }, ls({ brews: { X: brew('X', { dose: 15, updatedAt: 1000 }) } }));
    const l = await getLocal(s.page); const w = await s.page.evaluate(() => window.__mock.writes.filter(x => x[1] === 'brew-X').length);
    t.eq(l.brews.X.dose, 18, 'S3 リモートが新しければ採用'); t.eq(w, 0, 'S3 古いローカルでリモートを上書きしない'); await s.ctx.close(); }
  { const s = await scenario(br, url, { remote: { 'brew-X': brew('X', { dose: 18, updatedAt: 3000 }) } }, ls({ brews: { X: brew('X', { dose: 20, updatedAt: 5000 }) } }));
    const d = await remoteDocs(s.page); t.eq(d['brew-X'].dose, 20, 'S4 ローカルが新しければリモートを更新'); await s.ctx.close(); }
  { const s = await scenario(br, url, { fromCache: true, remote: {} }, ls({ brews: { L1: brew('L1', { updatedAt: 2000 }) } }));
    const w1 = await s.page.evaluate(() => window.__mock.writes.length); t.eq(w1, 0, 'S5 キャッシュ由来の不完全なスナップショットでは送信しない'); t.eq(await chip(s.page), 'pending', 'S5 同期中表示');
    await s.page.evaluate(() => { window.__mock.fromCache = false; window.__mock.docs.set('brew-X', { id: 'X', ts: '2026-11-02T08:00', method: 'v60', dose: 18, water: 250, updatedAt: 3000 }); window.__mock.emit(); });
    await s.page.waitForTimeout(300); const l = await getLocal(s.page); const d = await remoteDocs(s.page);
    t.ok(l.brews.X && l.brews.L1, 'S5 確定後に両方がそろう'); t.ok(d['brew-L1'] && d['brew-X'], 'S5 確定後にローカルのみのデータを送信'); await s.ctx.close(); }
  { const s = await scenario(br, url, { remote: { 'brew-r1': brew('r1') } }, ls({}));
    await openNewest(s.page); await click(s.page, '[data-act=del-brew]'); await click(s.page, '[data-act=del-brew]'); await s.page.waitForTimeout(250);
    const d = await remoteDocs(s.page); const l = await getLocal(s.page);
    t.ok(!d['brew-r1'], 'S6 削除がリモートへ反映'); t.ok(l.deleted['brew-r1'] > 0, 'S6 削除の記録(トゥームストーン)が残る');
    await s.page.evaluate(() => window.__mock.docs.set('brew-r1', { id: 'r1', ts: '2026-11-01T08:00', method: 'v60', dose: 15, water: 250, updatedAt: 1000 })); await s.page.evaluate(() => window.__mock.emit());
    await s.page.waitForTimeout(250); t.eq(await brewCount(s.page), 0, 'S6 削除済みの古いリモート版で復活しない'); await s.ctx.close(); }
  { const s = await scenario(br, url, { remote: { 'brew-r1': brew('r1'), 'brew-r2': brew('r2') } }, ls({}));
    await s.page.evaluate(() => { const d = window.__mock.docs.get('brew-r1'); window.__mock.docs.delete('brew-r1'); window.__mock.emit([{ type: 'removed', doc: { id: 'brew-r1', exists: true, data: () => d, metadata: {} } }]); });
    await s.page.waitForTimeout(250); t.eq(await brewCount(s.page), 1, 'S7 他端末での削除をローカルへ反映'); await s.ctx.close(); }
  { const s = await scenario(br, url, { remote: {} }, ls({}));
    await s.page.evaluate(() => { window.__mock.failWrites = true; }); await click(s.page, '#fab');
    await s.page.fill('#f-dose', '15'); await s.page.fill('#f-water', '250'); await click(s.page, '#f button[type=submit]'); await s.page.waitForTimeout(300);
    const l = await getLocal(s.page); t.eq(Object.keys(l.brews).length, 1, 'S8 書き込み失敗でもローカルには保存'); t.eq(await chip(s.page), 'error', 'S8 同期エラーを表示'); t.ok(s.errors.length === 0, 'S8 JS エラーなし'); await s.ctx.close(); }
  { const s = await scenario(br, url, { dbNull: true }, ls({}));
    t.eq(await chip(s.page), 'local', 'S9 db が使えない場合は端末内保存'); await s.ctx.close(); }
  { const s = await scenario(br, url, { remote: { 'brew-h': brew('h', { rating: '<img src=x onerror="window.__xss=1">', tags: ['x', { a: 1 }], pours: [{ t: 1, w: 2, v: 'z" onmouseover="window.__xss=2' }], notes: '<svg onload="window.__xss=3">' }), 'junk': { a: 1 }, 'brew-bad': 'str', 'bean-q': { id: 'q' } } }, ls({}));
    await openNewest(s.page); await s.page.waitForTimeout(150);
    const x = await s.page.evaluate(() => ({ xss: window.__xss, bad: document.querySelectorAll('[onerror],[onload],[onmouseover]').length })); t.ok(x.xss === undefined && x.bad === 0, 'S10 リモートの不正データで任意コードが実行されない');
    t.ok(s.errors.length === 0, 'S10 不正なリモートデータで JS エラーを出さない: ' + s.errors.slice(0, 2).join(' | ')); await s.ctx.close(); }
  { const s = await scenario(br, url, { remote: {} }, ls({ brews: { L: brew('L') } }));
    await click(s.page, '.gear'); await click(s.page, '[data-act=exp-json]'); await s.page.waitForTimeout(200);
    const dls = await s.page.evaluate(() => window.__mock.downloads); t.ok(dls.length === 1 && /^brewnote-.*\.json$/.test(dls[0]), 'S11 書き出しは downloads 機能を使う: ' + dls); await s.ctx.close(); }
  { const s = await scenario(br, url, { remote: { 'brew-Z': brew('Z', { updatedAt: 4000 }) } }, ls({ deleted: { 'brew-Z': 5000 } }));
    const d = await remoteDocs(s.page); const l = await getLocal(s.page); t.ok(!d['brew-Z'] && !l.brews.Z, 'S12 起動時に、削除済みの記録をリモートから消し、復活させない'); await s.ctx.close(); }
  await br.close(); srv.close(); const res = t.report(); process.exit(res.fail ? 1 : 0);
})();
