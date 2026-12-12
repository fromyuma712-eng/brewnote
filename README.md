# BrewNote

[![test](https://github.com/fromyuma712-eng/brewnote/actions/workflows/test.yml/badge.svg)](https://github.com/fromyuma712-eng/brewnote/actions/workflows/test.yml)

コーヒーの抽出記録アプリ。SCA の基準(Golden Cup・カッピング・フレーバーホイール)に沿って、記録・分析・レシピ・豆の管理をする。外部サービスなしで動き、スマホのホーム画面に追加できる。

## できること

- **履歴**: 前回のレシピをワンタップで再現。評価・抽出率・風味を残す
- **記録**: 粉量・湯量・湯温・時間・挽き目。タイマー(注湯とハリオ スイッチのバルブ工程)、TDS から抽出率、風味、SCA カッピング
- **豆**: 残量・焙煎後日数・カップ単価。商品データベース(10 社 107 商品: 豆・粉・ドリップバッグ・インスタント。1 杯あたりの価格つき)
- **分析**: 抽出率×濃度のチャート、評価の推移、記録カレンダー、費用
- **ガイド**: レシピ 7 種、Tips、味の診断、計算(出典つき)

## フォルダ

```
brewnote/
├─ README.md
├─ docs/            DESIGN.md(デザイン)  DEPLOY.md(デプロイ手順)  QA_REPORT.md(検査結果)
├─ src/
│  ├─ index.html    画面の骨組み
│  ├─ styles/       10-tokens → 20-base → 30-layout → 40-components → 50-screens → 60-motion
│  ├─ js/           00-constants … 99-boot(番号順に連結。計算・正規化・保存と同期・各画面・イベント)
│  ├─ data/         catalog.json(商品) recipes.json(レシピ) tips.json diag.json glossary.json wheel.json(風味) meta.json
│  └─ pwa/          sw.js  manifest.webmanifest  icon.svg
├─ tests/           自動テスト 13 群(`npm test`)
├─ build.py         src/ から public/ と dist/artifact.html を作る
├─ deploy.sh        Vercel へのデプロイ(Mac / Linux)
├─ deploy.bat       同(Windows。ダブルクリック)  deploy.ps1 を呼ぶ
├─ vercel.json      セキュリティヘッダー・キャッシュ
├─ public/          生成物。デプロイ対象
└─ index.html       public/index.html のコピー(ダブルクリックで動作確認)
```

## 変更の仕方

| 変えたいこと | 場所 |
|---|---|
| 色・角・書体 | `src/styles/10-tokens.css` |
| 商品データベース・レシピ・Tips | `src/data/*.json`(`meta.json` に取得日) |
| 計算・判定の基準 | `src/js/00-constants.js`、`20-calc.js` |
| 画面の文言・構造 | `src/index.html`、`src/js/` の各画面 |

変更後は `python3 build.py` で `public/` を作り直し、`cd tests && npm test` で検査する。

## 採用基準

- Golden Cup: 濃度比 55 g/L ±10%、TDS 1.15–1.35%、抽出率 18–22%、湯温 90–96℃(ハンドドリップ系とドリップマシン)
- 抽出率: `EY% = TDS% × 抽出液量(g) ÷ 粉量(g)`。抽出液量が空なら 湯量 − 粉量×2 で推定
- カッピング: SCA カッピングフォーム(2004)。風味: SCA フレーバーホイール(2016)

## データ

JSON と CSV で書き出せる(設定)。CSV は UTF-8(BOM 付き)で、pandas で読める。

```python
import pandas as pd
df = pd.read_csv("brewnote.csv", encoding="utf-8-sig", parse_dates=["date"])
print(df.groupby("bean")["rating_1to9"].agg(["count", "mean"]))
```

## 制限

- Golden Cup の判定対象はハンドドリップ系とドリップマシン。エスプレッソ・エアロプレス・スイッチ等は値のみ表示する。
- データはブラウザ内(localStorage)に保存される。ブラウザのデータ消去で消えるため、定期的に JSON を書き出す。

## 商品データベースの項目

`src/data/catalog.json` の 1 商品 = 1 行。

| 項目 | 内容 |
|---|---|
| `type` | 豆 / 粉 / ドリップバッグ / インスタント |
| `g` | 内容量(g)。ドリップバッグで不明な場合は `null` |
| `cups`, `gPer` | 杯数、1 杯の粉量(g)。ドリップバッグ・インスタントで使う。`g = cups × gPer` が成り立つ |
| `price` | 税込価格。公式に価格がなければ `null` |
| `ref` | `true` なら通販サイトの参考価格(公式は価格非掲載) |
| `url`, `note` | 出典ページ、補足 |

1 杯あたり価格は、ドリップバッグ・インスタントは `price ÷ cups`、豆・粉は 15 g あたりで計算する。商品を足すときは、公式ページの値だけを入れ、不明な項目は `null` にする。

## 試験

`tests/` に 13 群の自動試験がある(計算・セキュリティ・同期・耐障害・入力・時刻帯・性能・意匠・商品データ・配置・アクセシビリティ・互換性・配信物)。push と pull request のたびに GitHub Actions で全群を実行する([.github/workflows/test.yml](.github/workflows/test.yml))。直近の検査記録は [docs/QA_REPORT.md](docs/QA_REPORT.md)。

## AI の使用について

コードと試験の大半は、生成 AI(Anthropic の Claude)に書かせた。作者は、記録したい項目と採用する基準(SCA の Golden Cup・カッピング・フレーバーホイール)、商品データに入れる範囲、画面の採否を決め、実際の抽出で使って確かめた。

## ライセンス

コードは MIT License([LICENSE](LICENSE))。商品データベースの商品名・価格は各社の公式ページ(`url` に記載)から取得した事実の記録で、取得日は `src/data/meta.json` にある。価格は変わるため、購入時は公式ページを確認すること。Tips の文章は出典の要旨を自分の言葉でまとめたもので、出典は各項目に付けている。

