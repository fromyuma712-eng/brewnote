/* すべての検査を順に実行して集計する: node run-all.js */
const cp = require('child_process'); const suites = ['unit', 'security', 'sync', 'resilience', 'form', 'tz', 'perf', 'design', 'catalog', 'layout', 'a11y', 'compat', 'release'];
let failed = 0; const t0 = Date.now();
for (const s of suites) { const r = cp.spawnSync('node', [`${__dirname}/${s}.test.js`], { stdio: 'inherit', env: process.env }); if (r.status !== 0) failed++; }
console.log(`\n==== ${suites.length - failed}/${suites.length} 群が成功(${Math.round((Date.now() - t0) / 1000)} 秒) ====`); process.exit(failed ? 1 : 0);
