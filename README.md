# BrewNote 銘柄ノート

[![test](https://github.com/fromyuma712-eng/brewnote/actions/workflows/test.yml/badge.svg)](https://github.com/fromyuma712-eng/brewnote/actions/workflows/test.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![platform: web](https://img.shields.io/badge/platform-web-lightgrey.svg)

日本語 | [English](README.en.md)

会社の粉・ドリップバッグ・豆を飲んだときに、銘柄・評価・味の印象を残すノート。単一の HTML で動き、記録は端末の中だけに保存する。外部との通信はしない。

![携帯の画面（見本の記録）](docs/screen.png)

## 特徴

- **選んで記録**：会社と商品を台帳（10社・107銘柄）から選び、評価（5段階）、味の4項目、印象の言葉、メモを残す。台帳にない銘柄は手入力する
- **もう一杯**：前回の一杯から、銘柄と淹れ方を引き継いで記録する
- **カップの図**：一杯を上から見たカップで表し、中の大きさが評価を示す
- **傾向**：評価の分布、形態ごとの杯数、味の輪郭、月ごとの杯数、会社ごとの平均
- **持ち出せる**：JSON の書き出しと取り込み。旧版（抽出記録版）の記録は引き継げる
- **オフラインで動く**：ホーム画面に追加できる

## 必要なもの

使うだけなら現行のブラウザ。作り直すには Python 3、試験には Node.js 22 以上と Google Chrome。依存パッケージはない。

## 導入

```bash
git clone https://github.com/fromyuma712-eng/brewnote.git
cd brewnote
python3 build.py
```

`public/` をそのまま静的ホスティングに置く。`public/index.html` を直接開いても動く。

## 使い方

「飲んだ銘柄を記録する」から会社名か商品名を入れ、候補を選んで評価を付ける。記録はブラウザのデータを消すと失われるため、「保管」から定期的に JSON を書き出す。

## 開発

| 変えたいもの | 場所 |
|---|---|
| 画面の動き・文言 | `src/app.js`、`src/index.tpl.html` |
| 見た目 | `src/app.css` |
| 台帳 | `data/catalog.json` を直して `python3 tools/make_catalog.py` |

```bash
python3 build.py
node tests/interact.mjs
```

Chrome の場所は環境変数 `CHROME` で指定できる（既定は macOS の Google Chrome）。

## 台帳のデータ

内容量・価格・味の5段階は、各社の公式の案内に載る事実の記録である（取得は 2026-11-04〜05）。価格や仕様は変わるため、購入時は公式の頁を確認すること。

## 旧版

2026年12月までの版は、粉量・湯温・TDS・抽出率を記録する「抽出記録アプリ」だった。タグ [`v1.0.0`](https://github.com/fromyuma712-eng/brewnote/tree/v1.0.0) に残している。

## 制限

- 同期はしない。端末の間は書き出しと取り込みで移す。
- 実機の Safari と Android での確認は一部にとどまる。

## 貢献

不具合の報告や提案は [Issues](../../issues) へお願いします。手順は [CONTRIBUTING.md](CONTRIBUTING.md)、脆弱性の報告は [SECURITY.md](SECURITY.md) を見てください。版ごとの変更は [CHANGELOG.md](CHANGELOG.md) にまとめています。

## AI の使用について

コードと試験の大半は、生成 AI（Anthropic の Claude）に書かせた。作者は、記録したい項目、台帳に入れる範囲、画面の採否を決めた。

## ライセンス

コードは MIT License（[LICENSE](LICENSE)）。土台の CSS は [Astro Structural](third_party/astro-structural-LICENSE.txt)（MIT）、数字の書体 Archivo は [SIL Open Font License 1.1](third_party/Archivo-OFL.txt)。商品名は各社の商標で、各社との提携はない。
