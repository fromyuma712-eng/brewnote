# テスト

`public/index.html`(と `dist/artifact.html`)を Chromium で検査する。

| ファイル | 内容 |
|---|---|
| `unit.test.js` | 計算ロジックの単体テスト |
| `security.test.js` | XSS、不正 JSON、CSV インジェクション、CSP |
| `sync.test.js` | クラウド同期(モック db) |
| `resilience.test.js` | 保存不可・破損データ・オフライン |
| `form.test.js` | 入力検証・Enter・連打 |
| `tz.test.js` | タイムゾーン・日付またぎ |
| `perf.test.js` | 3,000 件の性能 |
| `design.test.js` | 配色のコントラスト、ホームの構成、前回レシピの再現、書体 |
| `layout.test.js` | 8 サイズ × 全画面のはみ出しと小さい操作部 |
| `a11y.test.js` | axe-core、キーボード、モーション低減 |
| `compat.test.js` | JS/CSS の対応下限(静的) |
| `release.test.js` | 成果物・データ・設定の整合 |

実行: `npm install && npx playwright install chromium && npm test`(先に `python3 ../build.py` で成果物を最新にする)
