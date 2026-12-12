# BrewNote デプロイ手順

## 何が入っているか

| 場所 | 内容 |
|---|---|
| `public/` | **デプロイするフォルダ**(この中身がそのままサイトになります) |
| `deploy.sh` | デプロイ用スクリプト(Mac / Linux) |
| `deploy.bat` `deploy.ps1` | デプロイ用スクリプト(Windows)。`deploy.bat` をダブルクリックする |
| `vercel.json` | キャッシュ設定 |
| `src/` | ソース(画面・スタイル・ロジック・データ) |
| `tests/` | 自動テスト(結果は `docs/QA_REPORT.md`) |
| `build.py` | `src/` から `public/` を作り直す(Python 3) |
| `index.html` | `public/index.html` のコピー(ダブルクリックで動作確認できます) |

## 手順(Mac のターミナル)

1. この zip を解凍する(Finder でダブルクリック)。解凍されたフォルダ `brewnote` を **デスクトップ** に置く。
2. ターミナルで次を実行する。
   ```bash
   cd ~/Desktop/brewnote
   ./deploy.sh
   ```
3. 初回は「Vercel にログインします」と出る。表示される案内に従い、ブラウザで Vercel にログインする。
4. 完了すると `https://brewnote-xxxx.vercel.app` が表示される。スマホでその URL を開き、「ホーム画面に追加」する。

`permission denied` と出たら、先に `chmod +x deploy.sh` を実行する。

## 手順(Windows 10 / 11)

準備は最初の 1 回だけ。**Node.js(LTS 版)** を入れる。

1. PowerShell またはコマンドプロンプトで `node -v` を実行する。`v20.…` のように番号が出れば入っているので手順 2 へ。「認識されません」と出たら、次のどちらかで入れる。
   ```powershell
   winget install OpenJS.NodeJS.LTS
   ```
   または https://nodejs.org から LTS をダウンロードして入れる。**入れたあとは、開いている PowerShell をいったん閉じる**(PATH が更新されないため)。
2. ダウンロードした `brewnote.zip` を右クリック →「すべて展開」。展開先はデスクトップなど、パスに日本語を含まない場所が無難。
3. 展開された `brewnote` フォルダを開き、**`deploy.bat` をダブルクリック**する。
   - 「Windows によって PC が保護されました」(SmartScreen)と出たら、「詳細情報」→「実行」を選ぶ。zip にインターネット由来の印が付くために出る。
   - 黒い画面が開き、初回は先に Vercel のログインを求められる。表示される案内に従い、ブラウザで Vercel にログインする(矢印キーで方法を選び Enter)。
4. 完了すると `https://brewnote-xxxx.vercel.app` が表示される。スマホでその URL を開き、「ホーム画面に追加」する。終了後は `deploy.bat` が `pause` で止まるので、何かキーを押すと閉じる。

PowerShell から実行する場合:

```powershell
cd $HOME\Desktop\brewnote
.\deploy.bat
```

`.\deploy.ps1` を直接実行すると「スクリプトの実行が無効」と出ることがある。その場合は `deploy.bat` を使う(実行ポリシーをこの 1 回だけ緩めて呼ぶ)。

| 症状 | 原因と対処 |
|---|---|
| `Node.js が見つかりません` | Node.js が未導入、または PowerShell を開き直していない。上の手順 1 をやり直す |
| 黒い画面がすぐ消える | `deploy.bat` を使わず `deploy.ps1` を右クリック実行した可能性。`deploy.bat` を使う |
| 日本語が化ける | 表示だけの問題で、デプロイには影響しない |
| `No existing credentials found` | 未ログインのまま進んだ(旧版のスクリプト)。最新の zip を使うか、先に `npx vercel@latest login` を実行する |
| ログイン画面が出ない | 黒い画面に表示された URL を、手でブラウザに貼る |
| 会社・学校の PC で失敗する | 管理者がスクリプトや外部通信を制限している場合がある。下の「ブラウザだけで」を使う |

## ブラウザだけでデプロイする方法(ターミナル不要)

Mac でも Windows でも使える。Vercel のダッシュボード(https://vercel.com/new)で、`public` フォルダをドラッグ&ドロップする。

## 注意

- トークン(`vcp_...`)は不要です。チャットやコマンドに貼らないでください。貼った場合は Vercel の Account Settings → Tokens から失効させてください。
- Windows 用スクリプトは、作成環境に Windows がないため**実機で実行していない**。構文と構成の静的検査のみ行っている。動かなければ「ブラウザだけで」の方法を使う。
- データは開いた URL ごとに端末内(ブラウザ)に保存されます。定期的に設定の「JSON で書き出す」でバックアップしてください。
