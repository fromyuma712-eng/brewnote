#!/usr/bin/env python3
"""BrewNote のビルド。src/ の部品をつないで配布物を作る。

  src/index.html       画面の骨組み(スタイルとスクリプトの差し込み口つき)
  src/styles/*.css     スタイル(番号順に連結)
  src/js/*.js          ロジック(番号順に連結。1 つの関数スコープに入る)
  src/data/*.json      データ(カタログ・レシピ・Tips・風味ホイールなど)
  src/pwa/             Service Worker・manifest・アイコン

出力:
  public/              静的ホスティング用(Vercel などにそのまま置ける)
  dist/artifact.html   Claude Artifact 用の断片
  index.html           public/index.html のコピー(ローカルで開く用)
"""
import json, pathlib, shutil

ROOT = pathlib.Path(__file__).parent
SRC = ROOT / 'src'


def read(p):
    return p.read_text(encoding='utf-8')


def concat(folder, suffix):
    files = sorted((SRC / folder).glob('*' + suffix))
    return '\n'.join(read(f).rstrip('\n') for f in files) + '\n'


def data_consts():
    d = SRC / 'data'
    meta = json.loads(read(d / 'meta.json'))
    names = {'catalog': 'CATALOG', 'recipes': 'RECIPES', 'tips': 'TIPS', 'diag': 'DIAG', 'glossary': 'GLOSSARY', 'wheel': 'WHEEL_SRC'}
    out = ['/* データ(src/data/*.json から生成) */', 'const AS_OF=%s;' % json.dumps(meta['asOf'], ensure_ascii=False),
           'const MAKERS=%s;' % json.dumps(meta['makers'], ensure_ascii=False)]
    for f, const in names.items():
        out.append('const %s=%s;' % (const, json.dumps(json.loads(read(d / (f + '.json'))), ensure_ascii=False, separators=(',', ':'))))
    return '\n'.join(out) + '\n'


def build_fragment():
    tpl = read(SRC / 'index.html')
    for marker in ('/*@STYLES@*/', '/*@DATA@*/', '/*@SCRIPT@*/'):
        assert marker in tpl, marker
    return (tpl.replace('/*@STYLES@*/', concat('styles', '.css'))
               .replace('/*@DATA@*/', data_consts())
               .replace('/*@SCRIPT@*/', concat('js', '.js')))


WEB_HEAD = '''<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#F3F4F2">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="BrewNote">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" type="image/svg+xml" href="icons/icon.svg">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<style>
:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}
body{margin:0}
[hidden]{display:none!important}
</style>
</head>
<body>
'''


def main():
    frag = build_fragment()
    (ROOT / 'dist').mkdir(exist_ok=True)
    (ROOT / 'dist' / 'artifact.html').write_text(frag, encoding='utf-8')
    pub = ROOT / 'public'
    (pub / 'icons').mkdir(parents=True, exist_ok=True)
    (pub / 'index.html').write_text(WEB_HEAD + frag + '\n</body>\n</html>\n', encoding='utf-8')
    pwa = SRC / 'pwa'
    shutil.copy(pwa / 'sw.js', pub / 'sw.js')
    shutil.copy(pwa / 'manifest.webmanifest', pub / 'manifest.webmanifest')
    shutil.copy(pwa / 'icon.svg', pub / 'icons' / 'icon.svg')
    shutil.copy(pub / 'index.html', ROOT / 'index.html')
    print('built public/index.html %d bytes, dist/artifact.html %d bytes' % ((pub / 'index.html').stat().st_size, (ROOT / 'dist' / 'artifact.html').stat().st_size))


if __name__ == '__main__':
    main()
