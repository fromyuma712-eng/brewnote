/* リリース検査: 成果物の整合・設定・データの構造・秘密情報 */
const fs = require('fs'), path = require('path'), cp = require('child_process');
const { suite, brewCount, openNewest, BREWS } = require('./helpers');
const R = p => path.join(__dirname, '..', p);
const t = suite('リリース検査');
const sh = (cmd) => { try { return { ok: true, out: cp.execSync(cmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }) }; } catch (e) { return { ok: false, out: String(e.stderr || e.message) }; } };
// 構文・設定
t.ok(sh(`bash -n ${R('deploy.sh')}`).ok, 'deploy.sh の構文');
t.ok(/whoami/.test(fs.readFileSync(R('deploy.sh'), 'utf8')) && /login/.test(fs.readFileSync(R('deploy.sh'), 'utf8')) && /whoami/.test(fs.readFileSync(R('deploy.ps1'), 'utf8')) && /vercel@latest login/.test(fs.readFileSync(R('deploy.ps1'), 'utf8')), 'deploy: 未ログインなら先に login(Vercel CLI 65 は --yes だと自動ログインしない)');
t.ok((fs.statSync(R('deploy.sh')).mode & 0o111) !== 0, 'deploy.sh に実行権限');
// Windows 用(この環境に PowerShell がないため、実行ではなく静的な検査のみ)
{ const ps = fs.readFileSync(R('deploy.ps1')), bt = fs.readFileSync(R('deploy.bat'));
  const pst = ps.toString('utf8');
  t.ok(ps[0] === 0xEF && ps[1] === 0xBB && ps[2] === 0xBF, 'deploy.ps1: UTF-8 BOM あり(Windows PowerShell 5.1 で日本語が化けない)');
  t.ok(!/[^\r]\n/.test(pst.replace(/\r\n/g, '')) && /\r\n/.test(pst), 'deploy.ps1: 改行が CRLF');
  t.ok(/npx\.cmd/.test(pst) && /Set-Location -LiteralPath \$PSScriptRoot/.test(pst) && /\$env:VERCEL_TOKEN/.test(pst) && !/vcp_|--token\s+['"]?[A-Za-z0-9_]{20,}/.test(pst), 'deploy.ps1: npx.cmd・自身の場所へ移動・トークンは環境変数のみ');
  t.ok(((pst.match(/\(/g) || []).length === (pst.match(/\)/g) || []).length) && ((pst.match(/\{/g) || []).length === (pst.match(/\}/g) || []).length), 'deploy.ps1: 括弧の対応');
  t.ok(/^[\x00-\x7F]*$/.test(bt.toString('latin1')) && /\r\n/.test(bt.toString()) && /-ExecutionPolicy Bypass -File "%~dp0deploy\.ps1"/.test(bt.toString()) && /pause/.test(bt.toString()), 'deploy.bat: ASCII のみ・CRLF・ps1 を呼ぶ・終了時に pause'); }
let vj; try { vj = JSON.parse(fs.readFileSync(R('vercel.json'), 'utf8')); t.ok(true, ''); } catch (e) { t.ok(false, 'vercel.json が JSON として不正'); vj = { headers: [] }; }
const hk = k => (vj.headers.flatMap(h => h.headers).find(h => h.key === k) || {}).value || '';
t.ok(/frame-ancestors 'none'/.test(hk('Content-Security-Policy')) && /object-src 'none'/.test(hk('Content-Security-Policy')) && !/script-src[^;]*https?:/.test(hk('Content-Security-Policy')), 'CSP: 外部スクリプト不可・埋め込み拒否');
t.ok(hk('X-Content-Type-Options') === 'nosniff' && hk('Referrer-Policy') === 'no-referrer', 'セキュリティヘッダー(nosniff / Referrer-Policy)');
// PWA
const mf = JSON.parse(fs.readFileSync(R('public/manifest.webmanifest'), 'utf8'));
t.ok(mf.name && mf.short_name && mf.start_url && mf.display === 'standalone' && mf.theme_color && mf.background_color, 'manifest: 必須項目');
const png = f => { const b = fs.readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
(mf.icons || []).forEach(i => { const f = R('public/' + i.src); const ok = fs.existsSync(f); t.ok(ok, 'アイコンが存在: ' + i.src); if (ok) t.eq(png(f), i.sizes.split('x').map(Number), 'アイコンの寸法: ' + i.src); });
t.ok((mf.icons || []).some(i => i.sizes === '192x192') && (mf.icons || []).some(i => i.sizes === '512x512') && (mf.icons || []).some(i => i.purpose === 'maskable'), 'manifest: 192 / 512 / maskable');
const sw = fs.readFileSync(R('public/sw.js'), 'utf8'); const core = (sw.match(/const CORE = \[([^\]]*)\]/) || [, ''])[1].match(/'[^']+'/g) || [];
core.forEach(c => { const f = c.replace(/'/g, ''); if (f !== './') t.ok(fs.existsSync(R('public/' + f)), 'Service Worker のキャッシュ対象が存在: ' + f); });
// HTML
const html = fs.readFileSync(R('public/index.html'), 'utf8');
t.ok(/<html lang="ja"/.test(html) && /name="viewport"/.test(html) && /rel="manifest"/.test(html) && /rel="apple-touch-icon"/.test(html), 'index.html: lang / viewport / manifest / apple-touch-icon');
t.ok(!/<script[^>]+src=/.test(html), '外部スクリプトを読み込んでいない'); t.ok(html.length < 200 * 1024, `index.html が 200KB 未満(${Math.round(html.length / 1024)}KB)`);
t.ok(fs.readFileSync(R('index.html'), 'utf8') === html, '直下の index.html が public/ と一致'); t.ok(fs.readFileSync(R('dist/artifact.html'), 'utf8').includes('<h1>BrewNote</h1>'), 'dist/artifact.html が最新ビルド');
// データの構造
const J = f => JSON.parse(fs.readFileSync(R('src/data/' + f + '.json'), 'utf8')); const meta = J('meta'); const D = { CATALOG: J('catalog'), RECIPES: J('recipes'), TIPS: J('tips'), MAKERS: meta.makers, DIAG: J('diag'), GLOSSARY: J('glossary'), AS_OF: meta.asOf };
const ids = D.CATALOG.map(c => c.id); t.ok(new Set(ids).size === ids.length, `カタログの ID が一意(${ids.length} 件)`);
const TYPES = ['豆', '粉', 'ドリップバッグ', 'インスタント'];
D.CATALOG.forEach(c => { const bad = []; if (!D.MAKERS.includes(c.maker)) bad.push('maker'); if (!TYPES.includes(c.type)) bad.push('type'); const solid = c.type === '豆' || c.type === '粉';
  if (solid ? !(c.g > 0) : !((c.g === null || c.g > 0) && (c.cups === null || c.cups > 0) && (c.type !== 'ドリップバッグ' || c.cups > 0))) bad.push('g/cups'); if (c.g && c.cups && c.gPer && Math.abs(c.g - c.cups * c.gPer) > 0.01) bad.push('g≠cups×gPer');
  if (!(c.price === null || c.price > 0)) bad.push('price'); if (!/^https:\/\//.test(c.url)) bad.push('url'); if (!(c.roast === null || [95, 85, 75, 65, 55, 45, 35, 25].includes(c.roast))) bad.push('roast'); if (!c.name) bad.push('name'); if (c.ref !== undefined && c.ref !== true) bad.push('ref'); t.ok(!bad.length, `カタログ ${c.id}: 項目の妥当性 ${bad}`); });
const perg = D.CATALOG.filter(c => c.price && c.g).map(c => c.price / c.g); t.ok(perg.every(x => x > 2 && x < 40), `1g あたり価格が妥当な範囲(${Math.min(...perg).toFixed(1)}〜${Math.max(...perg).toFixed(1)} 円/g)`);
D.RECIPES.forEach(r => { const p = r.pours; const sorted = p.every((x, i) => i === 0 || (x.t >= p[i - 1].t && x.w >= p[i - 1].w)); const last = p[p.length - 1];
  const ratio = (r.water + (r.ice || 0)) / r.dose; t.ok(r.dose > 0 && ratio >= 10 && ratio <= 20, `レシピ ${r.id}: 比率(氷込み) 1:${ratio.toFixed(1)} が 10〜20`); t.ok(sorted, `レシピ ${r.id}: 工程の時刻・累計が単調増加`); t.ok(last.w <= r.water, `レシピ ${r.id}: 最終累計 ${last.w} が湯量 ${r.water} 以下`);
  t.ok(p.every(x => !x.v || x.v === 'c' || x.v === 'o') && (r.method !== 'switch' || p.every(x => x.v)), `レシピ ${r.id}: バルブ表記`); t.ok(/^https:\/\//.test(r.src.url), `レシピ ${r.id}: 出典 URL`); });
D.TIPS.forEach((x, i) => t.ok(x.t && x.b && /^https:\/\//.test(x.s.u), `Tips ${i + 1}: 本文と出典`));
// 配布物
// 配布用の brewnote.zip は手元で作る成果物で、リポジトリには含めない。在る時だけ検査する(CI では省略)。
if (fs.existsSync(R('brewnote.zip'))) {
const z = sh(`cd ${R('')} && unzip -tq brewnote.zip`); t.ok(z.ok && /No errors/.test(z.out), 'zip の整合性');
const list = sh(`cd ${R('')} && unzip -Z1 brewnote.zip`).out; t.ok(/public\/index\.html/.test(list) && /deploy\.sh/.test(list) && /deploy\.ps1/.test(list) && /deploy\.bat/.test(list) && !/node_modules|\.git\//.test(list), 'zip の内容(必要ファイルあり・不要物なし)');
const secrets = sh(`cd ${R('')} && unzip -p brewnote.zip | grep -aEc "vcp_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{12,}|ghp_[A-Za-z0-9]{20,}"`); t.ok(secrets.out.trim() === '0' || !secrets.ok, 'zip に秘密情報(トークン等)が含まれない');
} else { t.note('brewnote.zip が無いため、zip の検査は省略(配布物を作った時だけ検査する)'); }
t.note('デプロイ(Vercel)と実機の確認は、この検査の対象外');
const res = t.report(); process.exit(res.fail ? 1 : 0);
