# 変更履歴

形式は [Keep a Changelog](https://keepachangelog.com/ja/1.1.0/)、版番号は [Semantic Versioning](https://semver.org/lang/ja/) に従います。

## [Unreleased]

### Fixed
- 記録の入力画面で、保存のボタンを画面の下に固定する

## [2.0.0] - 2027-01-02

### Changed
- 抽出の数値を記録するアプリから、飲んだ銘柄を残すノートに作り直した（意匠・画面・保存の形）
- 旧版の記録（`brewnote.v1`）は読み取って引き継げる。旧版のデータは書き換えない

### Removed
- タイマー、TDS と抽出率の計算、SCA カッピング、レシピ集（`v1.0.0` に残る）

## [1.0.0] - 2026-12-13

- 抽出記録アプリとして公開

[2.0.0]: https://github.com/fromyuma712-eng/brewnote/releases/tag/v2.0.0
[1.0.0]: https://github.com/fromyuma712-eng/brewnote/tree/v1.0.0
