#!/usr/bin/env python3
"""src/ から public/（単一の index.html と PWA 一式）を作る。外部通信はしない。"""
import base64, pathlib, shutil
ROOT = pathlib.Path(__file__).resolve().parent
SRC, TP, OUT = ROOT / 'src', ROOT / 'third_party', ROOT / 'public'
rd = lambda p: p.read_text(encoding='utf-8')
font = ('@font-face{font-family:"Archivo";font-weight:100 900;font-stretch:62% 125%;font-display:swap;unicode-range:U+20-7E;src:url(data:font/woff2;base64,'
        + base64.b64encode((TP / 'Archivo-Variable.woff2').read_bytes()).decode() + ') format("woff2")}\n')
html = rd(SRC / 'index.tpl.html').replace('/*@STYLES@*/', font + rd(SRC / 'app.css'))
html = html.replace('/*@LICENSE@*/', rd(TP / 'astro-structural-LICENSE.txt').replace('--', '- -'))
js = rd(SRC / 'app.js').replace('/*@CATALOG@*/', rd(SRC / 'catalog.json'))
assert '</script' not in js
html = html.replace('/*@SCRIPT@*/', js)
OUT.mkdir(exist_ok=True)
(OUT / 'index.html').write_text(html, encoding='utf-8')
shutil.copytree(SRC / 'pwa', OUT, dirs_exist_ok=True)
print('OK', len(html) // 1024, 'KB')
