#!/usr/bin/env python3
"""data/catalog.json（各社の案内にある内容量・価格・味の5段階）から、画面に埋め込む src/catalog.json を作る。
形式：{items: [[会社, 商品名, 形態, [内容量g, 価格円, 杯数, {aroma, bitter, acid, body}, 公式URL, 注記]]]}"""
import json, pathlib, re
ROOT = pathlib.Path(__file__).resolve().parent.parent
FORMS = ('豆', '粉', 'ドリップバッグ', 'インスタント')
def taste(t):
    d = {}
    for k, key in (('香り', 'aroma'), ('苦み', 'bitter'), ('酸味', 'acid'), ('コク', 'body')):
        m = re.search(k + r'\s*([0-5])', t or '')
        if m: d[key] = int(m.group(1))
    return d
def strip_brand(brand, name):
    for pre in (brand, brand.split('(')[0]):
        if pre and name.startswith(pre): return name[len(pre):].strip(' 　・') or name
    return name
items, seen = [], set()
for s in json.loads((ROOT / 'data/catalog.json').read_text('utf-8')):
    form = s['type'] if s['type'] in FORMS else 'その他'
    key = (s['maker'], strip_brand(s['maker'], s['name']), form)
    if key in seen: continue
    seen.add(key)
    items.append([*key, [s.get('g') or 0, s.get('price') or 0, s.get('cups') or 0, taste(s.get('taste')), s.get('url') or '', s.get('note') or '']])
items.sort(key=lambda i: (i[0], i[1]))
(ROOT / 'src/catalog.json').write_text(json.dumps({'items': items}, ensure_ascii=False, separators=(',', ':')), 'utf-8')
print('items', len(items))
