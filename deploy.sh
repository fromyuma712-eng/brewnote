#!/usr/bin/env bash
# BrewNote を Vercel にデプロイする(public/ フォルダを本番へ)。
#
# 使い方(トークン不要):
#   ./deploy.sh            … 初回はブラウザでログインを求められます
#
# 自動化したい場合だけ、トークンを環境変数で渡せます(ファイルには書かない):
#   read -s VERCEL_TOKEN && export VERCEL_TOKEN && ./deploy.sh
set -euo pipefail
cd "$(dirname "$0")"
command -v npx >/dev/null || { echo "Node.js が必要です: https://nodejs.org"; exit 1; }
cp vercel.json public/vercel.json
# Vercel CLI 65 以降は、--yes 付きだと未ログインでもログイン画面を出さずに失敗する。先にログインする。
if [ -z "${VERCEL_TOKEN:-}" ] && ! npx --yes vercel@latest whoami >/dev/null 2>&1; then
  echo "Vercel にログインします。表示される案内に従い、ブラウザでログインしてください。"
  npx --yes vercel@latest login
fi
if [ -n "${VERCEL_TOKEN:-}" ]; then
  npx --yes vercel@latest deploy public --prod --yes --token "$VERCEL_TOKEN" --name brewnote
else
  npx --yes vercel@latest deploy public --prod --yes --name brewnote
fi
