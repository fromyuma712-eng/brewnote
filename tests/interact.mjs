// 操作の通し検査（合成データ・file://）
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import { launch, sleep } from './cdp.mjs';
const url = pathToFileURL(new URL('../public/index.html', import.meta.url).pathname).href;
const c = await launch({ port: 9361, extraArgs: [] });
const errs = [], out = [], outside = [];
await c.send('Network.enable'); c.on('Network.requestWillBeSent', (e) => { if (!/^(file|data|blob|about):/.test(e.request.url)) outside.push(e.request.url); });
await c.send('Page.enable'); await c.send('Runtime.enable'); await c.send('Log.enable');
c.on('Runtime.exceptionThrown', (e) => errs.push('EXC ' + (e.exceptionDetails.exception?.description || '').slice(0, 200)));
c.on('Log.entryAdded', (e) => { if (e.entry.level === 'error' && !/manifest|ERR_FAILED/.test(e.entry.text)) errs.push('LOG ' + e.entry.text.slice(0, 160)); });
await c.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
const ck = (n, ok, extra = '') => out.push((ok ? 'PASS ' : 'FAIL ') + n + (extra ? ' ' + extra : ''));
const ev = (s) => c.eval(s);
const wait = (ms = 250) => sleep(ms);
const click = async (sel) => { await ev(`document.querySelector(${JSON.stringify(sel)}).click()`); await wait(); };
async function fresh(pre) { let l = c.once('Page.loadEventFired'); await c.send('Page.navigate', { url: url + '?' + Date.now() }); await l; await ev('localStorage.clear()'); if (pre) await ev(pre); l = c.once('Page.loadEventFired'); await c.send('Page.reload'); await l; await wait(300); }
// 1. 新規記録
await fresh(); ck('空の状態', (await ev(`document.querySelector('.empty h2')?.textContent`)) === '最初の一杯を記録しましょう');
await ev(`location.hash='#/new'`); await wait(400);
await ev(`(()=>{const q=document.getElementById('f-q');q.value='マイルド カルディ';q.dispatchEvent(new Event('input',{bubbles:true}))})()`); await wait();
ck('検索候補', (await ev(`document.querySelectorAll('#sugs .sug').length`)) > 0);
await click('[data-act=pick-cat]');
ck('銘柄が選ばれる', (await ev(`document.querySelector('.picked b')?.textContent`)).includes('マイルド'));
await click('[data-act=star][data-v="4"]'); await click('[data-act=taste][data-k=bitter][data-v="2"]'); await click('[data-act=tag][data-v="まろやか"]'); await click('[data-act=again][data-v=y]'); await click('[data-act=set-method][data-v="ペーパードリップ"]');
await ev(`(()=>{const n=document.getElementById('f-note');n.value='朝に良い';})()`);
await ev(`document.getElementById('f').requestSubmit()`); await wait(500);
const rec = await ev(`JSON.stringify(Object.values(window.__bn.S.notes))`); const n0 = JSON.parse(rec)[0];
ck('保存された', JSON.parse(rec).length === 1 && n0.stars === 4 && n0.taste.bitter === 2 && n0.again === 'y' && n0.note === '朝に良い' && n0.method === 'ペーパードリップ', JSON.stringify({ b: n0.brand, f: n0.form, p: n0.price, c: n0.cups }));
ck('詳細へ遷移', location_ok(await ev('location.hash')));
function location_ok(h) { return h.startsWith('#/n/'); }
// 2. 手入力
await ev(`location.hash='#/new'`); await wait(400); await click('[data-act=manual]');
await ev(`(()=>{document.getElementById('f-brand').value='テスト社';document.getElementById('f-name').value='手入力ブレンド';})()`);
await click('[data-act=set-form][data-v="ドリップバッグ"]'); await click('[data-act=star][data-v="5"]');
ck('入力が保持される', (await ev(`document.getElementById('f-name')?.value`)) === '手入力ブレンド');
await ev(`document.getElementById('f').requestSubmit()`); await wait(400);
ck('2件', (await ev(`Object.keys(window.__bn.S.notes).length`)) === 2);
// 空の商品名は拒否
await ev(`location.hash='#/new'`); await wait(300); await click('[data-act=manual]'); await ev(`document.getElementById('f').requestSubmit()`); await wait(300);
ck('商品名なしは保存しない', (await ev(`Object.keys(window.__bn.S.notes).length`)) === 2 && (await ev(`!document.getElementById('toast').hidden`)));
// 3. 「もう一杯」
await ev(`location.hash='#/'`); await wait(300); await click('.hero .btn.pri');
ck('もう一杯で銘柄が引き継がれる', (await ev(`document.querySelector('.picked b')?.textContent`)) !== null);
// 4. 削除→元に戻す
await ev(`location.hash='#/n/'+window.__bn.notes()[0].id`); await wait(300); await click('[data-act=del]');
ck('削除', (await ev(`Object.keys(window.__bn.S.notes).length`)) === 1); await click('[data-act=undo]');
ck('元に戻す', (await ev(`Object.keys(window.__bn.S.notes).length`)) === 2);
// 5. 書き出し→全削除→取り込み
const exp = await ev(`JSON.stringify({app:'brewnote',v:2,notes:window.__bn.notes()})`);
await ev(`window.__bn.S.notes={};window.__bn.save()`); await ev(`location.hash='#/data'`); await wait(300);
await ev(`(()=>{const f=new File([${JSON.stringify(exp)}],'b.json',{type:'application/json'});const dt=new DataTransfer();dt.items.add(f);const i=document.getElementById('imp');i.files=dt.files;i.dispatchEvent(new Event('change',{bubbles:true}))})()`); await wait(600);
ck('取り込み', (await ev(`Object.keys(window.__bn.S.notes).length`)) === 2);
// 6. 旧版の引き継ぎ（合成データ）
const oldData = { beans: { b1: { id: 'b1', name: 'テスト豆', roaster: '旧焙煎所', weight: 200 } }, brews: { r1: { id: 'r1', ts: '2026-11-01T08:00', beanId: 'b1', method: 'v60', dose: 15, water: 250, rating: 7, notes: '旧記録', updatedAt: 1 } } };
await fresh(`localStorage.setItem('brewnote.v1', ${JSON.stringify(JSON.stringify(oldData))})`);
ck('旧データのカード', (await ev(`document.querySelector('.mig h3')?.textContent`)).includes('1 件'));
await click('[data-act=mig-old]');
const mig = JSON.parse(await ev(`JSON.stringify(Object.values(window.__bn.S.notes))`))[0];
ck('旧データ変換', mig && mig.brand === '旧焙煎所' && mig.name === 'テスト豆' && mig.stars === 4 && mig.method === 'ペーパードリップ' && mig.brew.dose === 15, JSON.stringify(mig && { s: mig.stars, f: mig.form }));
ck('旧データは残る', (await ev(`localStorage.getItem('brewnote.v1')!==null`)));
// 7. 外観・キー・検索
await click('[data-act=theme-cycle]'); ck('外観切替', (await ev(`document.documentElement.dataset.theme`)) === 'light');
await ev(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'2'}))`); await wait(300); ck('キー2=銘柄', (await ev('location.hash')) === '#/brands');
await click('[data-act=bview][data-v=cat]'); await ev(`(()=>{const q=document.getElementById('bq');q.value='カルディ';q.dispatchEvent(new Event('input',{bubbles:true}))})()`); await wait(300);
ck('台帳検索', (await ev(`document.querySelectorAll('#bbody .row').length`)) > 2 && (await ev(`[...document.querySelectorAll('#bbody .row small')].every((e) => e.textContent === 'カルディ')`)));
await ev(`location.hash='#/new'`); await sleep(900);
ck('保存の帯が画面の下に固定', await ev(`(()=>{const b=document.querySelector('.savebar').getBoundingClientRect();return Math.abs(b.bottom-innerHeight)<2&&b.top>0})()`));
ck('画面全体は送られない', await ev(`(()=>{document.body.scrollTop=1e6;window.scrollTo(0,1e6);const y=scrollY;window.scrollTo(0,0);document.body.scrollTop=0;return y===0})()`));
await ev(`location.hash='#/'`); await sleep(600);
const hs = await ev(`(()=>{const o=document.documentElement.scrollWidth-document.documentElement.clientWidth;return o})()`); ck('横はみ出しなし', hs <= 0, String(hs));
ck('世評の表示なし', !(await ev(`document.getElementById('view').textContent.includes('世評')`)));
ck('外部への通信なし', outside.length === 0, outside.slice(0, 3).join(' '));
console.log(out.join('\n'));
if (errs.length || out.some((l) => l.startsWith('FAIL'))) process.exitCode = 1; console.log(errs.length ? errs.join('\n') : 'errs []'); await c.close();
