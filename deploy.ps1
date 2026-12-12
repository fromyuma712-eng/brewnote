# BrewNote を Vercel にデプロイする(Windows / PowerShell 用)。public\ フォルダを本番へ出す。
#
# 使い方(トークン不要):
#   deploy.bat をダブルクリック        … いちばん簡単。初回はブラウザでログインを求められます
#   または PowerShell で  .\deploy.ps1
#
# 自動化したい場合だけ、トークンを環境変数で渡せます(ファイルには書かない):
#   $env:VERCEL_TOKEN = Read-Host "token"; .\deploy.ps1
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot

# Node.js の確認(npx.cmd を直接呼ぶ。npx.ps1 は実行ポリシーで止まることがある)
if (-not (Get-Command npx.cmd -ErrorAction SilentlyContinue)) {
  Write-Host 'Node.js が見つかりません。https://nodejs.org から LTS を入れるか、次を実行してください:'
  Write-Host '  winget install OpenJS.NodeJS.LTS'
  Write-Host '入れたあと、PowerShell を開き直してもう一度実行してください。'
  exit 1
}
if (-not (Test-Path -LiteralPath 'public\index.html')) {
  Write-Host 'public\index.html がありません。zip を解凍したフォルダの中で実行しているか確認してください。'
  exit 1
}

Copy-Item -LiteralPath 'vercel.json' -Destination 'public\vercel.json' -Force

# ログイン確認。Vercel CLI 65 以降は、--yes 付きだと未ログインでもログイン画面を出さずに失敗する。
# そのため、未ログインならここで先にログインする(ブラウザが開く)。
if (-not $env:VERCEL_TOKEN) {
  & npx.cmd --yes vercel@latest whoami *> $null
  if ($LASTEXITCODE -ne 0) {
    Write-Host 'Vercel にログインします。表示される案内に従い、ブラウザでログインしてください。'
    & npx.cmd --yes vercel@latest login
    if ($LASTEXITCODE -ne 0) { Write-Host 'ログインに失敗しました。'; exit $LASTEXITCODE }
  }
}

$deployArgs = @('--yes', 'vercel@latest', 'deploy', 'public', '--prod', '--yes', '--name', 'brewnote')
if ($env:VERCEL_TOKEN) { $deployArgs += @('--token', $env:VERCEL_TOKEN) }

& npx.cmd @deployArgs
if ($LASTEXITCODE -ne 0) {
  Write-Host ''
  Write-Host "デプロイに失敗しました(終了コード $LASTEXITCODE)。上のメッセージを確認してください。"
  exit $LASTEXITCODE
}
Write-Host ''
Write-Host '完了。表示された https://...vercel.app をスマホで開き、「ホーム画面に追加」してください。'
