/* BrewNote QA 共通ヘルパー: 静的サーバー(テスト用フック・任意ヘッダー付き)、検査用の小さなテストランナー */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..', 'public');
const ARTIFACT = path.join(__dirname, '..', 'dist', 'artifact.html');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' };
/* 単体テスト用: IIFE の末尾に、検査対象の純関数を公開するフックを差し込む(出荷物には含めない) */
const HOOK = "window.__t={calc,golden,cupScore,parseTime,fmtTime,fmtTimeFloor,daysBetween,brewCost,advice,band,grindText,STD,esc,S,catPerCup,normBrew:typeof normBrew==='function'?normBrew:null,normBean:typeof normBean==='function'?normBean:null};";

function serve({ port, headers = {}, hook = true, artifact = false }) {
  const srv = http.createServer((q, r) => {
    let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith(path.sep)) f = path.join(f, 'index.html');
    if (artifact && q.url.split('?')[0] === '/artifact') f = ARTIFACT;
    fs.readFile(f, (e, d) => {
      if (e) { r.writeHead(404); r.end(); return; }
      let body = d;
      if (hook && (f.endsWith('index.html'))) { let s = d.toString('utf8'); const i = s.lastIndexOf('\n})();'); if (i > 0) s = s.slice(0, i) + '\n' + HOOK + s.slice(i); body = s; }
      r.writeHead(200, Object.assign({ 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }, headers)); r.end(body);
    });
  }).listen(port);
  return srv;
}

/* 最小のテストランナー */
function suite(name) {
  const res = { name, pass: 0, fail: 0, fails: [], notes: [] };
  const ok = (cond, msg) => { if (cond) res.pass++; else { res.fail++; res.fails.push(msg); } };
  const eq = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), `${msg} — 期待 ${JSON.stringify(b)} / 実際 ${JSON.stringify(a)}`);
  const near = (a, b, tol, msg) => ok(typeof a === 'number' && Math.abs(a - b) <= tol, `${msg} — 期待 ${b}±${tol} / 実際 ${a}`);
  const note = t => res.notes.push(t);
  const report = () => {
    console.log(`\n■ ${name}: ${res.pass} 件成功 / ${res.fail} 件失敗`);
    res.fails.forEach(f => console.log('   ✗ ' + f)); res.notes.forEach(n => console.log('   · ' + n));
    return res;
  };
  return { ok, eq, near, note, report, res };
}
async function newPage(browser, url, opts = {}) {
  const ctx = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }, opts));
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/fonts\.g|Failed to load resource|ERR_/.test(m.text())) errors.push('console: ' + m.text()); });
  await page.goto(url); await page.waitForTimeout(250);
  return { ctx, page, errors };
}
const click = (page, sel) => page.locator(sel).first().dispatchEvent('click');
/* ホームは最新の 1 件を「前回」カードに、残りを一覧に出す。記録の総数と、最新の記録を開く操作 */
const brewCount = async page => (await page.locator('#hero .hero-top').count()) + (await page.locator('#log-list .row').count());
const openNewest = page => click(page, '#hero .hero-top');
const BREWS = '#hero .hero-top, #log-list .row';
module.exports = { serve, suite, newPage, click, brewCount, openNewest, BREWS, chromium, ROOT, ARTIFACT };
