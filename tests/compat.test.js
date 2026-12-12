/* 互換性: JS 構文の下限、CSS 機能の下限(静的検査)。実ブラウザは Chromium のみ */
const fs = require('fs'), path = require('path'), cp = require('child_process');
const { suite, brewCount, openNewest, BREWS } = require('./helpers');
const t = suite('互換性(静的検査)'); const src = fs.readFileSync(path.join(__dirname, '..', 'dist', 'artifact.html'), 'utf8');
const js = src.slice(src.lastIndexOf('<script>') + 8, src.lastIndexOf('</script>')); const css = src.slice(src.indexOf('<style>'), src.indexOf('</style>'));
const tmp = path.join(require('os').tmpdir(), 'bn-compat.js'); fs.writeFileSync(tmp, js);
try { const dirs = (process.env.NODE_PATH || '').split(path.delimiter).concat([path.join(__dirname, 'node_modules')]); const bin = dirs.map(d => path.join(d, '.bin', 'es-check')).find(f => fs.existsSync(f)); if (!bin) throw new Error('none'); const r = cp.spawnSync(bin, ['es2019', tmp], { encoding: 'utf8' }); t.ok(r.status === 0, 'JS は ES2019 の範囲(旧 Safari 12 以降相当): ' + (r.stdout + r.stderr).trim().slice(0, 160)); } catch (e) { t.note('es-check 未導入のため JS 構文検査を省略'); }
const feats = [['color-mix(', 'Chrome 111 / Safari 16.2 / Firefox 113', true], ['100dvh|92dvh|88dvh|96dvh', 'Chrome 108 / Safari 15.4 / Firefox 101', true], ['aspect-ratio', 'Chrome 88 / Safari 15 / Firefox 89', false], [':focus-visible', 'Chrome 86 / Safari 15.4 / Firefox 85', false],
  ['grid-template-rows:0fr', '0fr→1fr のアニメーション: Chrome 107 / Safari 16 / Firefox 66', true], ['inset:', 'Chrome 87 / Safari 14.1 / Firefox 66', false], ['env(safe-area-inset', 'Safari 11.1 以降', false], ['overscroll-behavior', 'Chrome 63 / Safari 16 / Firefox 59', true]];
feats.forEach(([re, support, soft]) => { if (new RegExp(re.replace(/[()]/g, '\\$&')).test(css)) t.note(`CSS ${re.split('|')[0]} を使用: ${support}${soft ? '(未対応でも劣化するだけで機能は維持)' : ''}`); });
t.ok(!/\?\.|\?\?|\.at\(|structuredClone|replaceAll|Object\.hasOwn|\.flat\(|\.flatMap\(/.test(js), '新しめの API(?. ?? .at() structuredClone replaceAll Object.hasOwn)を使っていない');
t.ok(/\.dvh|dvh/.test(css) && /92vh/.test(css), 'dvh には vh のフォールバックがある');
t.note('Firefox / WebKit は環境にインストールできず、実ブラウザでは未検証(Chromium のみ)');
const res = t.report(); process.exit(res.fail ? 1 : 0);
