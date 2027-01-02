/* BrewNote 銘柄ノート — 会社の豆・粉・ドリップバッグなどを「飲んだ」記録として残す。
   保存：localStorage 'brewnote.v2'（端末内のみ。通信しない）。旧 'brewnote.v1'（抽出記録版）は読み取るだけで書き換えない。 */
(() => {
'use strict';
const CAT = /*@CATALOG@*/;
const KEY = 'brewnote.v2', OLD = 'brewnote.v1';
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const N = (s) => String(s || '').normalize('NFKC').toLowerCase().replace(/[\s　・\-ー()（）]/g, '');
const FORMS = ['粉', 'ドリップバッグ', '豆', 'インスタント', 'カプセル', 'ボトル・缶', '店で', 'その他'];
const METHODS = ['ペーパードリップ', 'ドリップバッグ', 'ドリップマシン', 'フレンチプレス', 'エスプレッソ', '水出し', '湯に溶かす', '店・カフェ', 'その他'];
const AXES = [['aroma', '香り'], ['bitter', '苦み'], ['acid', '酸味'], ['body', 'コク']];
const TAGS = ['すっきり', 'まろやか', '香ばしい', 'ナッツ', 'チョコ', 'フルーティ', '華やか', '酸っぱい', '苦い', '甘い', '軽い', '重い', '水っぽい', '雑味', '余韻が長い', 'ミルク向き', 'またリピート'];
const AGAIN = [['y', 'また買う'], ['m', 'どちらでも'], ['n', '買わない']];
const MAX_NOTES = 20000;

/* ---------- 保存 ---------- */
let S = { v: 2, notes: {}, theme: 'auto', lastBackup: 0 }, memOnly = false;
const clampN = (v, a, b) => { if (v === null || v === undefined || v === '') return null; v = Number(v); return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : null; };
const sIn = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
const okId = (s) => typeof s === 'string' && /^[\w-]{1,40}$/.test(s);
function normNote(o) {
  if (!o || typeof o !== 'object' || !okId(o.id)) return null;
  const name = sIn(o.name, 120).trim(); if (!name) return null;
  const ts = typeof o.ts === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(o.ts) ? o.ts.slice(0, 16) : null; if (!ts) return null;
  const taste = {}; AXES.forEach(([k]) => { const v = clampN(o.taste && o.taste[k], 1, 5); if (v) taste[k] = Math.round(v); });
  const n = {
    id: o.id, ts, brand: sIn(o.brand, 80).trim(), name, form: FORMS.includes(o.form) ? o.form : 'その他', method: METHODS.includes(o.method) ? o.method : '',
    stars: Math.round(clampN(o.stars, 0, 5) || 0), taste, tags: (Array.isArray(o.tags) ? o.tags : []).filter((t) => typeof t === 'string').map((t) => t.slice(0, 20)).slice(0, 20),
    again: ['y', 'm', 'n'].includes(o.again) ? o.again : '', price: clampN(o.price, 0, 1e6), cups: clampN(o.cups, 0, 1000), place: sIn(o.place, 60), note: sIn(o.note, 2000),
    fav: o.fav === true, upd: clampN(o.upd, 0, 1e15) || 0
  };
  if (o.brew && typeof o.brew === 'object') { const b = {}; ['dose', 'water', 'temp', 'time'].forEach((k) => { const v = clampN(o.brew[k], 0, 99999); if (v != null) b[k] = v; }); if (Object.keys(b).length) n.brew = b; }
  return n;
}
function load() {
  try {
    const raw = localStorage.getItem(KEY); seen = raw;
    if (raw) {
      let o = null;
      try { o = JSON.parse(raw); } catch (e) { try { localStorage.setItem(KEY + '.corrupt', raw); } catch (x) { /* noop */ } }
      if (o && typeof o === 'object') {
        (Array.isArray(o.notes) ? o.notes : Object.values(o.notes || {})).slice(0, MAX_NOTES).forEach((x) => { const n = normNote(x); if (n) S.notes[n.id] = n; });
        if (['auto', 'light', 'dark'].includes(o.theme)) S.theme = o.theme;
        S.lastBackup = clampN(o.lastBackup, 0, 1e15) || 0;
      }
    }
  } catch (e) { memOnly = true; }
}
/* 複数の画面（2026-12-28）：保存のたびに、最後に見た内容（seen）と比べて、ほかの画面が足した・直した・消した記録を取り込む。
   両方で直した記録は、後に直した方を残す。 */
let seen = null;
function parseStore(raw) {
  try {
    const o = JSON.parse(raw); if (!o || typeof o !== 'object') return null;
    const m = {}; (Array.isArray(o.notes) ? o.notes : Object.values(o.notes || {})).forEach((x) => { const n = normNote(x); if (n) m[n.id] = n; });
    return { notes: m, theme: ['auto', 'light', 'dark'].includes(o.theme) ? o.theme : 'auto', lastBackup: clampN(o.lastBackup, 0, 1e15) || 0 };
  } catch (e) { return null; }
}
function absorb() {
  let raw = null; try { raw = localStorage.getItem(KEY); } catch (e) { return false; }
  if (raw === null || raw === seen) return false;
  const disk = parseStore(raw); if (!disk) return false;
  const base = (seen && parseStore(seen)) || { notes: {}, theme: 'auto', lastBackup: 0 };
  const J = (n) => (n ? JSON.stringify(normNote(n)) : '');
  new Set([...Object.keys(disk.notes), ...Object.keys(S.notes)]).forEach((id) => {
    const d = disk.notes[id], m = S.notes[id], b = base.notes[id], jb = J(b);
    if (J(m) === jb) { if (d) S.notes[id] = d; else delete S.notes[id]; }   // こちらは変えていない → 保存済みに合わせる
    else if (J(d) !== jb && d && (!m || d.upd > m.upd)) S.notes[id] = d;     // 両方で変えた → 新しい方（消した記録も、向こうで直されていれば残す）
  });
  if (S.theme === base.theme) S.theme = disk.theme;
  S.lastBackup = Math.max(S.lastBackup, disk.lastBackup);
  seen = raw; return true;
}
function save() { absorb(); try { const t = JSON.stringify(S); localStorage.setItem(KEY, t); seen = t; memOnly = false; } catch (e) { memOnly = true; } }
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const notes = () => Object.values(S.notes).sort((a, b) => (a.ts < b.ts ? 1 : a.ts > b.ts ? -1 : 0));

/* ---------- 台帳（カタログ） ---------- */
const ITEMS = CAT.items.map((it, i) => ({ i, brand: it[0], name: it[1], form: it[2], spec: it[3] || null }));
const keyOf = (b, n, f) => [b, n, f].join('|');
const catIndex = new Map(ITEMS.map((it) => [keyOf(it.brand, it.name, it.form), it]));
const catByN = ITEMS.map((it) => N(it.brand + it.name));
function catFor(n) { return catIndex.get(keyOf(n.brand, n.name, n.form)) || null; }

/* ---------- 部品 ---------- */
const fmtDate = (ts) => { const d = new Date(ts); return Number.isNaN(+d) ? ts.slice(0, 10) : (d.getMonth() + 1) + '/' + d.getDate(); };
const ago = (ts) => { const d = Math.floor((Date.now() - new Date(ts)) / 864e5); return d <= 0 ? '今日' : d === 1 ? '昨日' : d < 14 ? d + '日前' : d < 60 ? Math.floor(d / 7) + '週間前' : Math.floor(d / 30) + 'か月前'; };
const monthKey = (ts) => ts.slice(0, 7);
const nowLocal = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
const yen = (v) => '¥' + Math.round(v).toLocaleString('ja-JP');
const avg = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
/* カップ：上から見た一杯。縁は同じ大きさ、中は評価の大きさ。評価なしは縁だけ */
const cup = (n, cls) => '<svg class="cup' + (cls ? ' ' + cls : '') + '" viewBox="0 0 40 40" aria-hidden="true"><circle class="rim" cx="20" cy="20" r="18.5"/>' + (n ? '<circle class="cof" cx="20" cy="20" r="' + (3.1 * n + 0.5).toFixed(1) + '"/>' : '') + '</svg>';
const nameSize = (t) => { const n = [...String(t)].reduce((a, c) => a + (c.charCodeAt(0) < 256 ? 0.6 : 1), 0); return n <= 8 ? ' a' : n <= 14 ? ' b' : ''; };   // 短い名前ほど大きく
function starsBadge(n) { return n ? '<span class="stars mono" aria-label="評価 ' + n + ' / 5"><b>' + n + '</b><small>/5</small></span>' : '<span class="stars none" aria-label="評価なし">—</span>'; }
const perCup = (n) => (n.price && n.cups ? n.price / n.cups : 0);
const ext = (u, label) => u ? '<a class="ext" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + esc(label) + ' <span aria-hidden="true">↗</span><span class="sr"> （外部サイト）</span></a>' : '';
function toast(msg, undo) {
  const t = $('#toast'); t.innerHTML = '<span>' + esc(msg) + '</span>' + (undo ? '<button type="button" data-act="undo">元に戻す</button>' : ''); t.hidden = false;
  t.classList.remove('on'); void t.offsetWidth; t.classList.add('on'); clearTimeout(toast.t); toast.u = undo || null; toast.t = setTimeout(() => { t.hidden = true; toast.u = null; }, undo ? 7000 : 2800);
}

/* ---------- 画面 ---------- */
const V = { q: '', form: 'all', fav: false, bq: '', bform: 'all', bview: 'mine', bsort: 'recent', bmore: 60, bbrand: '' };
let route = { name: 'log' }, form = null;
function parseHash() {
  const h = (location.hash || '#/').replace(/^#/, ''), [path, qs] = h.split('?'), p = path.split('/').filter(Boolean), q = new URLSearchParams(qs || '');
  const n0 = p[0] || '';
  if (n0 === 'new') return { name: 'new', c: q.get('c'), from: q.get('from') };
  if (n0 === 'edit' && p[1]) return { name: 'edit', id: p[1] };
  if (n0 === 'n' && p[1]) return { name: 'note', id: p[1] };
  if (n0 === 'p' && p[1]) return { name: 'prod', key: decodeURIComponent(p.slice(1).join('/')) };
  if (['brands', 'stats', 'data'].includes(n0)) return { name: n0 };
  return { name: 'log' };
}
const go = (h) => { location.hash = h; };
function render(keepScroll) {
  route = parseHash();
  const tab = { log: 'log', note: 'log', new: 'log', edit: 'log', brands: 'brands', prod: 'brands', stats: 'stats', data: 'data' }[route.name];
  $$('#nav [data-tab]').forEach((b) => b.setAttribute('aria-current', b.dataset.tab === tab ? 'page' : 'false'));
  document.body.dataset.view = route.name;
  const v = $('#view'); v.innerHTML = '';
  const r = { log: viewLog, note: viewNote, new: viewForm, edit: viewForm, brands: viewBrands, prod: viewProd, stats: viewStats, data: viewData }[route.name];
  r(v);
  const titles = { log: 'ノート', note: '記録', new: '飲んだ', edit: '記録を直す', brands: '銘柄', prod: '銘柄', stats: '傾向', data: '保管' };
  document.title = titles[route.name] + '｜BrewNote';
  if (!keepScroll) { window.scrollTo(0, 0); document.body.scrollTop = 0; }
  v.classList.remove('rise'); void v.offsetWidth; v.classList.add('rise');
}

/* ---- ノート（ホーム） ---- */
function summaryOf(list) {
  const rated = list.filter((n) => n.stars), mon = monthKey(nowLocal());
  const pc = list.map(perCup).filter(Boolean);
  const keys = new Set(list.filter((n) => n.again === 'y').map((n) => keyOf(n.brand, n.name, n.form)));
  return { cups: list.length, month: list.filter((n) => monthKey(n.ts) === mon).length, avg: avg(rated.map((n) => n.stars)), again: keys.size, pc: avg(pc) };
}
function noteRow(n) {
  const meta = [n.form, n.method && n.method !== n.form ? n.method : '', fmtDate(n.ts)].filter(Boolean).join('・');
  return '<a class="row" href="#/n/' + esc(n.id) + '">' + cup(n.stars) + '<span class="r-main"><small>' + esc(n.brand || '会社未設定') + '</small><b>' + esc(n.name) + '</b><span class="r-meta">' + esc(meta) + (n.again === 'y' ? ' ・ <span class="again">また買う</span>' : '') + (n.fav ? ' ・ <span class="favm" aria-label="お気に入り">♥</span>' : '') + '</span></span>' + starsBadge(n.stars) + '</a>';
}
function viewLog(v) {
  const all = notes();
  if (!all.length) return emptyHome(v);
  const last = all[0], sm = summaryOf(all);
  const bk = backupBanner(all);
  const q = N(V.q);
  let list = all.filter((n) => (V.form === 'all' || n.form === V.form) && (!V.fav || n.fav) && (!q || N(n.brand + n.name + n.note + n.tags.join('') + n.place).includes(q)));
  const forms = FORMS.filter((f) => all.some((n) => n.form === f));
  const html = heroCard(last, all) + '<div class="home-b"><div class="home-l"><dl class="sum" aria-label="集計">'
    + '<div><dt>今月</dt><dd>' + sm.month + '<small>杯</small></dd></div>'
    + '<div><dt>平均評価</dt><dd>' + (sm.avg ? sm.avg.toFixed(1) : '—') + '</dd></div>'
    + '<div><dt>また買う</dt><dd>' + sm.again + '<small>銘柄</small></dd></div>'
    + '<div><dt>1杯あたり</dt><dd>' + (sm.pc ? yen(sm.pc) : '—') + '</dd></div></dl>' + bk + '</div>'
    + '<div class="home-r"><h3 class="h3">これまでの記録</h3><div class="find"><label class="sr" for="q">ノートを検索</label><input id="q" type="search" placeholder="会社・商品名・メモで探す" value="' + esc(V.q) + '" autocomplete="off">'
    + '<button type="button" class="favbtn" data-act="fav" aria-pressed="' + V.fav + '" aria-label="お気に入りだけ表示">♥</button></div>'
    + '<div class="chips scroll" role="group" aria-label="形態で絞り込み"><button type="button" class="chip" data-act="form" data-v="all" aria-pressed="' + (V.form === 'all') + '">すべて</button>'
    + forms.map((f) => '<button type="button" class="chip" data-act="form" data-v="' + esc(f) + '" aria-pressed="' + (V.form === f) + '">' + esc(f) + '</button>').join('') + '</div>'
    + '<p class="count" aria-live="polite">' + list.length + ' 件</p><div id="list">' + listHtml(list) + '</div></div></div>';
  v.innerHTML = html;
}
function listHtml(list) {
  if (!list.length) return '<div class="empty-s"><p>該当する記録がありません。</p></div>';
  let cur = '', out = '';
  list.forEach((n) => { const m = monthKey(n.ts); if (m !== cur) { if (cur) out += '</div>'; cur = m; out += '<h3 class="mh mono">' + m.slice(0, 4) + '年' + +m.slice(5) + '月' + '</h3><div class="rows">'; } out += noteRow(n); });
  return out + '</div>';
}
/* これまでの杯：左上が最新。1杯＝カップ1つ。下の一覧と同じ内容なので、読み上げと Tab 移動からは外す */
function cells(all, max) {
  const l = all.slice(0, max), rest = Math.max(0, max - l.length);
  return '<div class="cells" aria-hidden="true">' + l.map((n, i) => '<a href="#/n/' + esc(n.id) + '" tabindex="-1" title="' + esc(n.name) + '">' + cup(n.stars, i ? '' : 'now') + '</a>').join('') + '<i></i>'.repeat(rest) + '</div>';
}
function heroCard(n, all) {
  const facts = [n.form, n.method && n.method !== n.form ? n.method : ''].filter(Boolean).join('・');
  return '<section class="hero" aria-labelledby="hero-h"><p class="when"><span>前回の一杯</span><span>' + ago(n.ts) + '</span></p><h2 id="hero-h" class="nm' + nameSize(n.name) + '">' + esc(n.name) + '</h2>'
    + '<div class="h-side"><div class="facts"><p><b>' + esc(n.brand || '会社未設定') + '</b></p><p>' + esc(facts) + '</p><p>' + (n.stars ? '評価 ' + n.stars + ' / 5' : '評価なし') + (n.tags.length ? '。' + esc(n.tags.slice(0, 4).join('、')) : '') + '</p></div>'
    + (n.note ? '<p class="h-note">' + esc(n.note.length > 80 ? n.note.slice(0, 80) + '…' : n.note) + '</p>' : '')
    + '<div class="h-act"><a class="btn pri" href="#/new?from=' + esc(n.id) + '">もう一杯</a><a class="btn ghost" href="#/n/' + esc(n.id) + '">開く</a></div></div>'
    + '<figure class="field">' + cells(all, 28) + '<figcaption class="cap"><span>中が大きいほど、高い評価</span><span>' + (all.length > 28 ? '最近の28杯' : all.length + '杯') + '</span></figcaption></figure></section>';
}
function backupBanner(all) {
  if (all.length < 5 || Date.now() - S.lastBackup < 30 * 864e5) return '';
  return '<div class="banner"><span><b>バックアップがありません。</b>記録はこの端末のブラウザ内だけにあります。</span><a class="linkbtn" href="#/data">保管へ</a></div>';
}
function emptyHome(v) {
  const old = oldCount();
  v.innerHTML = '<div class="empty">' + cells([], 7)
    + '<h2>最初の一杯を記録しましょう</h2><p>カルディ、無印良品、UCC、AGF など、会社の粉・ドリップバッグ・豆を飲んだときに、銘柄・評価・味の印象を残すノートです。会社と商品は、台帳（' + ITEMS.length + ' 銘柄）から選べます。</p>'
    + '<div class="h-act"><a class="btn pri" href="#/new">飲んだ銘柄を記録する</a><a class="btn ghost" href="#/brands" data-act="show-catalog">台帳の銘柄を見る</a></div></div>' + (old ? oldCard(old) : importCard());
}

/* ---- 旧データ（抽出記録版）の引き継ぎ ---- */
const OLD_METHOD = { v60: 'ペーパードリップ', switch: 'ペーパードリップ', kalita: 'ペーパードリップ', chemex: 'ペーパードリップ', hand: 'ペーパードリップ', machine: 'ドリップマシン', press: 'フレンチプレス', dripbag: 'ドリップバッグ', instant: '湯に溶かす', espresso: 'エスプレッソ', moka: 'エスプレッソ', cold: '水出し' };
function convertOld(o) {
  const beans = Array.isArray(o.beans) ? o.beans : Object.values(o.beans || {}), brews = Array.isArray(o.brews) ? o.brews : Object.values(o.brews || {});
  const bm = Object.fromEntries(beans.filter((b) => b && b.id).map((b) => [b.id, b]));
  const out = [];
  brews.forEach((b) => {
    if (!b || !okId(b.id) || typeof b.ts !== 'string') return;
    const bean = bm[b.beanId]; const name = sIn(bean && bean.name, 120).trim(); if (!name) return;
    const r = clampN(b.rating, 0, 9) || 0;
    out.push(normNote({ id: 'o' + b.id, ts: b.ts, brand: sIn(bean.roaster, 80), name, form: bean.weight && bean.weight < 60 ? 'ドリップバッグ' : '豆', method: OLD_METHOD[b.method] || '', stars: r ? Math.max(1, Math.round((r / 9) * 5)) : 0, note: sIn(b.notes, 2000), fav: b.fav === true, price: null, cups: null, brew: { dose: b.dose, water: b.water, temp: b.temp, time: b.time }, upd: b.updatedAt }));
  });
  return out.filter(Boolean);
}
function oldRaw() { try { const r = localStorage.getItem(OLD); return r ? JSON.parse(r) : null; } catch (e) { return null; } }
function oldCount() { const o = oldRaw(); if (!o || (localStorage.getItem(KEY + '.mig') === '1')) return 0; return convertOld(o).filter((n) => !S.notes[n.id]).length; }
function oldCard(n) {
  return '<section class="card mig"><h3>旧 BrewNote の記録が ' + n + ' 件あります</h3><p>このブラウザに残っている抽出記録版のデータを、銘柄ノートの形に変換して取り込めます。元のデータは書き換えません。会社名は豆の「焙煎所」欄から、評価は 9 段階を 5 段階に換算して引き継ぎます。</p><div class="h-act"><button type="button" class="btn pri" data-act="mig-old">取り込む</button><button type="button" class="btn ghost" data-act="mig-skip">いまは使わない</button></div></section>';
}
const importCard = () => '<section class="card mig"><h3>別の端末・旧サイトの記録がある場合</h3><p>旧 BrewNote の「JSON を書き出す」で保存したファイルを、保管の画面から取り込めます。</p><div class="h-act"><a class="btn ghost" href="#/data">保管を開く</a></div></section>';

/* ---- 記録フォーム ---- */
function blankForm(init) { return Object.assign({ id: '', ts: nowLocal(), brand: '', name: '', form: '粉', method: '', stars: 0, taste: {}, tags: [], again: '', price: '', cups: '', place: '', note: '', fav: false, cat: null, mode: 'search', q: '' }, init); }
function viewForm(v) {
  const prev = form;
  if (route.name === 'edit') {
    const n = S.notes[route.id]; if (!n) { go('#/'); return; }
    if (!prev || prev.id !== n.id) form = blankForm({ ...n, price: n.price ?? '', cups: n.cups ?? '', cat: catFor(n), mode: 'picked' });
  } else if (!prev || prev.id || prev.stamp !== location.hash) {
    let init = {};
    if (route.c != null && ITEMS[+route.c]) init = fromCat(ITEMS[+route.c]);
    else if (route.from && S.notes[route.from]) { const n = S.notes[route.from]; init = { brand: n.brand, name: n.name, form: n.form, method: n.method, price: n.price ?? '', cups: n.cups ?? '', place: n.place, cat: catFor(n), mode: 'picked' }; }
    form = blankForm(init); form.stamp = location.hash;
  }
  paintForm(v);
}
function fromCat(it) { const sp = it.spec; return { brand: it.brand, name: it.name, form: FORMS.includes(it.form) ? it.form : 'その他', price: sp && sp.length && sp[1] ? sp[1] : '', cups: sp && sp[2] ? sp[2] : '', cat: it, mode: 'picked', method: it.form === 'ドリップバッグ' ? 'ドリップバッグ' : it.form === 'インスタント' ? '湯に溶かす' : '' }; }
function suggest(q) {
  const t = N(q); if (!t) {
    const seen = new Set(), rec = [];
    notes().forEach((n) => { const k = keyOf(n.brand, n.name, n.form); if (!seen.has(k) && rec.length < 6) { seen.add(k); rec.push({ mine: n }); } });
    return rec;
  }
  const toks = String(q).normalize('NFKC').toLowerCase().split(/[\s　]+/).filter(Boolean).map(N);
  const mine = [], seen = new Set();
  notes().forEach((n) => { const k = keyOf(n.brand, n.name, n.form), h = N(n.brand + n.name); if (!seen.has(k) && toks.every((x) => h.includes(x))) { seen.add(k); mine.push({ mine: n }); } });
  const cat = []; catByN.forEach((h, i) => { if (toks.every((x) => h.includes(x)) && !seen.has(keyOf(ITEMS[i].brand, ITEMS[i].name, ITEMS[i].form))) cat.push({ cat: ITEMS[i] }); });
  return mine.slice(0, 4).concat(cat.slice(0, 8 - Math.min(4, mine.length)));
}
function sugRow(s) {
  if (s.mine) { const n = s.mine; return '<button type="button" class="sug" data-act="pick-mine" data-id="' + esc(n.id) + '">' + cup(n.stars) + '<span class="r-main"><small>' + esc(n.brand || '会社未設定') + '</small><b>' + esc(n.name) + '</b><span class="r-meta">' + esc(n.form) + ' ・ 前回 ' + fmtDate(n.ts) + '</span></span><span class="badge">前に飲んだ</span></button>'; }
  const it = s.cat; return '<button type="button" class="sug" data-act="pick-cat" data-i="' + it.i + '">' + '<span class="r-main"><small>' + esc(it.brand) + '</small><b>' + esc(it.name) + '</b><span class="r-meta">' + esc(it.form) + (it.spec && it.spec[1] ? ' ・ ' + yen(it.spec[1]) : '') + '</span></span>' + '</button>';
}
function paintForm(v) {
  const f = form, edit = !!f.id;
  const picked = f.mode === 'picked' && f.name;
  const tasteRows = AXES.map(([k, l]) => {
    const sp = f.cat && f.cat.spec && f.cat.spec[3] && f.cat.spec[3][k];
    return '<div class="axis" role="radiogroup" aria-label="' + l + '"><span class="ax-l">' + l + '</span><span class="dots">' + [1, 2, 3, 4, 5].map((i) => '<button type="button" class="dot' + (f.taste[k] === i ? ' on' : '') + (sp === i ? ' mk' : '') + '" data-act="taste" data-k="' + k + '" data-v="' + i + '" role="radio" aria-checked="' + (f.taste[k] === i) + '" aria-label="' + l + ' ' + i + (sp === i ? '（メーカー表示）' : '') + '"><span>' + i + '</span></button>').join('') + '</span></div>';
  }).join('');
  const sp = f.cat && f.cat.spec;
  v.innerHTML = '<form id="f" class="form" autocomplete="off" novalidate><div class="topbar"><button type="button" class="iconbtn" data-act="close" aria-label="閉じる">✕</button><h2>' + (edit ? '記録を直す' : '飲んだ銘柄を記録') + '</h2></div>'
    + '<section class="f-sec"><h3 class="f-h">銘柄</h3>'
    + (picked ? '<div class="picked">' + '<span class="r-main"><small>' + esc(f.brand || '会社未設定') + '</small><b>' + esc(f.name) + '</b>' + '</span><button type="button" class="btn sm" data-act="repick">変える</button></div>'
      : f.mode === 'manual' ? '<div class="grid2"><div class="field-i"><label for="f-brand">会社</label><input id="f-brand" type="text" maxlength="80" value="' + esc(f.brand) + '" placeholder="例：カルディ"></div><div class="field-i"><label for="f-name">商品名</label><input id="f-name" type="text" maxlength="120" value="' + esc(f.name) + '" placeholder="例：マイルドカルディ" required></div></div><button type="button" class="linkbtn" data-act="search-mode">台帳から探す</button>'
      : '<div class="field-i"><label for="f-q">会社名・商品名で探す</label><input id="f-q" type="search" value="' + esc(f.q) + '" placeholder="例：カルディ マイルド" autocomplete="off"></div><div id="sugs" class="sugs">' + suggest(f.q).map(sugRow).join('') + '</div>' + (f.q ? '<p class="hint">一覧にない場合は、手入力で記録できます。</p>' : '') + '<button type="button" class="linkbtn" data-act="manual">台帳にない銘柄を手入力する</button>')
    + '</section>'
    + '<section class="f-sec"><h3 class="f-h">形態と淹れ方</h3><p class="sub-l">形態</p><div class="chips" role="radiogroup" aria-label="形態">' + FORMS.map((x) => '<button type="button" class="chip" data-act="set-form" data-v="' + esc(x) + '" role="radio" aria-checked="' + (f.form === x) + '" aria-pressed="' + (f.form === x) + '">' + esc(x) + '</button>').join('') + '</div>'
    + '<p class="sub-l">淹れ方（任意）</p><div class="chips" role="radiogroup" aria-label="淹れ方">' + METHODS.map((x) => '<button type="button" class="chip soft" data-act="set-method" data-v="' + esc(x) + '" role="radio" aria-checked="' + (f.method === x) + '" aria-pressed="' + (f.method === x) + '">' + esc(x) + '</button>').join('') + '</div></section>'
    + '<section class="f-sec"><h3 class="f-h">評価</h3><div class="starrow" role="radiogroup" aria-label="評価">' + [1, 2, 3, 4, 5].map((i) => '<button type="button" class="star' + '" data-act="star" data-v="' + i + '" role="radio" aria-checked="' + (f.stars === i) + '" aria-label="' + i + ' / 5">' + cup(i) + i + '</button>').join('') + '</div>'
    + '<div class="chips" role="radiogroup" aria-label="また買うか">' + AGAIN.map(([k, l]) => '<button type="button" class="chip" data-act="again" data-v="' + k + '" role="radio" aria-checked="' + (f.again === k) + '" aria-pressed="' + (f.again === k) + '">' + l + '</button>').join('') + '</div></section>'
    + '<section class="f-sec"><h3 class="f-h">味の印象</h3>' + tasteRows + (sp && sp[3] && Object.keys(sp[3]).length ? '<p class="hint"><span class="mkdot" aria-hidden="true"></span>線のある数字は、メーカー表示の5段階です。感じた強さと比べられます。</p>' : '<p class="hint">感じた強さを 1（弱い）〜5（強い）で。分からない軸は空白で構いません。</p>')
    + '<div class="chips" role="group" aria-label="風味">' + TAGS.map((t) => '<button type="button" class="chip soft" data-act="tag" data-v="' + esc(t) + '" aria-pressed="' + f.tags.includes(t) + '">' + esc(t) + '</button>').join('') + '</div></section>'
    + '<section class="f-sec"><h3 class="f-h">メモ</h3><div class="field-i"><label class="sr" for="f-note">メモ</label><textarea id="f-note" rows="3" maxlength="2000" placeholder="気づいたこと（任意）">' + esc(f.note) + '</textarea></div>'
    + '<details class="more"' + (f.price || f.cups || f.place ? ' open' : '') + '><summary>日時・価格・場所</summary><div class="grid2"><div class="field-i"><label for="f-ts">日時</label><input id="f-ts" type="datetime-local" value="' + esc(f.ts) + '"></div><div class="field-i"><label for="f-place">場所</label><input id="f-place" type="text" maxlength="60" value="' + esc(f.place) + '" placeholder="自宅・職場など"></div>'
    + '<div class="field-i"><label for="f-price">購入価格（円）</label><input id="f-price" type="number" inputmode="numeric" min="0" step="1" value="' + esc(f.price) + '"></div><div class="field-i"><label for="f-cups">取れる杯数</label><input id="f-cups" type="number" inputmode="numeric" min="0" step="1" value="' + esc(f.cups) + '"></div></div><p class="hint mono" id="pc-out" aria-live="polite">' + pcText(f) + '</p></details></section>'
    + '<div class="savebar"><button type="button" class="btn ghost" data-act="fav-f" aria-pressed="' + f.fav + '" aria-label="お気に入り">' + (f.fav ? '♥' : '♡') + '</button><button type="submit" class="btn pri wide" id="save-btn">' + (edit ? '変更を保存' : '記録する') + '</button></div></form>';
}
const pcText = (f) => (Number(f.price) > 0 && Number(f.cups) > 0 ? '1杯あたり ' + yen(f.price / f.cups) : '');
function syncFormInputs() {
  const g = (id) => { const e = $(id); return e ? e.value : null; };
  if (g('#f-brand') != null) form.brand = g('#f-brand'); if (g('#f-name') != null) form.name = g('#f-name');
  if (g('#f-q') != null) form.q = g('#f-q'); if (g('#f-note') != null) form.note = g('#f-note');
  if (g('#f-ts') != null) form.ts = g('#f-ts'); if (g('#f-place') != null) form.place = g('#f-place');
  if (g('#f-price') != null) form.price = g('#f-price'); if (g('#f-cups') != null) form.cups = g('#f-cups');
}
function saveForm() {
  syncFormInputs();
  const f = form;
  if (!f.name.trim()) { toast('商品名を入れてください'); const e = $('#f-name') || $('#f-q'); if (e) e.focus(); return; }
  const n = normNote({ id: f.id || uid(), ts: f.ts || nowLocal(), brand: f.brand, name: f.name, form: f.form, method: f.method, stars: f.stars, taste: f.taste, tags: f.tags, again: f.again, price: f.price === '' ? null : f.price, cups: f.cups === '' ? null : f.cups, place: f.place, note: f.note, fav: f.fav, brew: f.brew, upd: Date.now() });
  if (!n) { toast('保存できませんでした。日時を確認してください'); return; }
  S.notes[n.id] = n; save(); form = null; toast(f.id ? '変更を保存しました' : '記録しました'); go('#/n/' + n.id);
}

/* ---- 記録の詳細 ---- */
function tasteBars(taste, spec) {
  const rows = AXES.filter(([k]) => taste[k] || (spec && spec[k]));
  if (!rows.length) return '';
  return '<div class="tbars" role="table" aria-label="味の印象">' + rows.map(([k, l]) => '<div class="tb" role="row"><span class="ax-l" role="rowheader">' + l + '</span><span class="track" aria-hidden="true">' + [1, 2, 3, 4, 5].map((i) => '<i class="' + (taste[k] >= i ? 'on' : '') + (spec && spec[k] === i ? ' mk' : '') + '"></i>').join('') + '</span><span class="tb-v mono" role="cell">' + (taste[k] ? taste[k] : '—') + (spec && spec[k] ? '<small>メーカー ' + spec[k] + '</small>' : '') + '</span></div>').join('') + '</div>';
}
function viewNote(v) {
  const n = S.notes[route.id]; if (!n) { v.innerHTML = '<div class="empty-s"><p>この記録は見つかりません。</p><a class="btn" href="#/">ノートへ</a></div>'; return; }
  const it = catFor(n), k = keyOf(n.brand, n.name, n.form), pc = perCup(n);
  const meta = [['日時', n.ts.replace('T', ' ')], ['形態', n.form], ['淹れ方', n.method], ['場所', n.place], ['1杯あたり', pc ? yen(pc) : ''], ['購入', n.price ? yen(n.price) + (n.cups ? '（' + n.cups + '杯）' : '') : ''], ['また買う', (AGAIN.find((a) => a[0] === n.again) || [0, ''])[1]]].filter((m) => m[1]);
  v.innerHTML = '<div class="detail"><div class="topbar"><a class="iconbtn" href="#/" aria-label="ノートへ戻る">←</a><h2>記録</h2><button type="button" class="iconbtn" data-act="fav-n" data-id="' + esc(n.id) + '" aria-pressed="' + n.fav + '" aria-label="お気に入り">' + (n.fav ? '♥' : '♡') + '</button></div>'
    + '<section class="head"><div><p>' + esc(n.brand || '会社未設定') + '</p><h2 class="nm' + nameSize(n.name) + '">' + esc(n.name) + '</h2></div><p class="score">' + cup(n.stars) + (n.stars ? '<span><b>' + n.stars + '</b><small> / 5</small></span>' : '<small>評価なし</small>') + '</p>'
    + (n.note || n.tags.length ? '<div>' + (n.note ? '<p class="h-note">' + esc(n.note).replace(/\n/g, '<br>') + '</p>' : '') + (n.tags.length ? '<p class="hint">' + esc(n.tags.join('、')) + '</p>' : '') + '</div>' : '') + '</section>'
    + (tasteBars(n.taste, it && it.spec && it.spec[3]) ? '<section class="card"><h3>味の印象</h3>' + tasteBars(n.taste, it && it.spec && it.spec[3]) + '</section>' : '')
    + '<section class="card"><h3>記録の内容</h3><dl class="kv">' + meta.map((m) => '<div><dt>' + m[0] + '</dt><dd class="' + (m[0] === '日時' || m[0] === '1杯あたり' || m[0] === '購入' ? 'mono' : '') + '">' + esc(m[1]) + '</dd></div>').join('') + '</dl>'
    + (n.brew ? '<p class="hint mono">旧版の抽出記録：' + ['dose:粉 g', 'water:湯 g', 'temp:湯温 ℃', 'time:秒'].map((s) => s.split(':')).filter(([kk]) => n.brew[kk] != null).map(([kk, l]) => l.replace(/ .*/, '') + ' ' + n.brew[kk] + l.replace(/^[^ ]+/, '')).join(' ／ ') + '</p>' : '') + '</section>'
    + '<div class="h-act stick"><a class="btn pri" href="#/new?from=' + esc(n.id) + '">もう一杯</a><a class="btn ghost" href="#/p/' + encodeURIComponent(k) + '">この銘柄の記録</a><a class="btn ghost" href="#/edit/' + esc(n.id) + '">直す</a><button type="button" class="btn danger" data-act="del" data-id="' + esc(n.id) + '">削除</button></div></div>';
}

/* ---- 銘柄 ---- */
function mineGroups() {
  const m = new Map();
  notes().forEach((n) => { const k = keyOf(n.brand, n.name, n.form); if (!m.has(k)) m.set(k, { key: k, brand: n.brand, name: n.name, form: n.form, list: [] }); m.get(k).list.push(n); });
  return [...m.values()].map((g) => { const r = g.list.filter((n) => n.stars); return { ...g, cnt: g.list.length, avg: avg(r.map((n) => n.stars)), last: g.list[0].ts, again: g.list.some((n) => n.again === 'y'), cat: catIndex.get(g.key) || null }; });
}
function viewBrands(v) {
  const seg = '<div class="seg" role="group" aria-label="表示"><button type="button" data-act="bview" data-v="mine" aria-pressed="' + (V.bview === 'mine') + '">自分の銘柄</button><button type="button" data-act="bview" data-v="cat" aria-pressed="' + (V.bview === 'cat') + '">台帳</button></div>';
  v.innerHTML = '<div class="page"><h2 class="ph">銘柄</h2>' + seg + '<div id="bbody"></div></div>'; paintBrands();
}
function paintBrands() {
  const el = $('#bbody'); if (!el) return;
  if (V.bview === 'mine') {
    let g = mineGroups(); const q = N(V.bq);
    if (q) g = g.filter((x) => N(x.brand + x.name).includes(q));
    const sorts = { recent: (a, b) => (a.last < b.last ? 1 : -1), avg: (a, b) => b.avg - a.avg || b.cnt - a.cnt, cnt: (a, b) => b.cnt - a.cnt };
    g.sort(sorts[V.bsort]);
    el.innerHTML = '<div class="find"><label class="sr" for="bq">自分の銘柄を検索</label><input id="bq" type="search" placeholder="会社・商品名で探す" value="' + esc(V.bq) + '"></div>'
      + '<div class="chips scroll" role="group" aria-label="並び順">' + [['recent', '最近'], ['avg', '評価順'], ['cnt', '回数順']].map(([k, l]) => '<button type="button" class="chip" data-act="bsort" data-v="' + k + '" aria-pressed="' + (V.bsort === k) + '">' + l + '</button>').join('') + '</div>'
      + (g.length ? '<div class="rows">' + g.map((x) => '<a class="row" href="#/p/' + encodeURIComponent(x.key) + '">' + cup(Math.round(x.avg)) + '<span class="r-main"><small>' + esc(x.brand || '会社未設定') + '</small><b>' + esc(x.name) + '</b><span class="r-meta">' + esc(x.form) + ' ・ ' + x.cnt + '杯 ・ 最後 ' + fmtDate(x.last) + (x.again ? ' ・ <span class="again">また買う</span>' : '') + '</span></span>' + starsBadge(Math.round(x.avg)) + '</a>').join('') + '</div>'
        : '<div class="empty-s"><p>' + (q ? '該当する銘柄がありません。' : 'まだ記録がありません。') + '</p><a class="btn pri" href="#/new">飲んだ銘柄を記録する</a></div>');
    return;
  }
  const q = N(V.bq), mineK = new Set(mineGroups().map((x) => x.key));
  let items = ITEMS.filter((it) => (V.bform === 'all' || it.form === V.bform) && (!q || catByN[it.i].includes(q) || N(it.brand).includes(q)));
  items.sort((a, b) => a.brand.localeCompare(b.brand, 'ja') || a.name.localeCompare(b.name, 'ja'));
  const shown = items.slice(0, V.bmore), forms = ['粉', 'ドリップバッグ', '豆', 'インスタント', 'その他'];
  el.innerHTML = '<p class="hint">各社の案内にある内容量・価格・味の5段階をまとめた台帳です。</p>'
    + '<div class="find"><label class="sr" for="bq">台帳を検索</label><input id="bq" type="search" placeholder="会社・商品名で探す（例：カルディ）" value="' + esc(V.bq) + '"></div>'
    + '<div class="chips scroll" role="group" aria-label="形態で絞り込み"><button type="button" class="chip" data-act="bform" data-v="all" aria-pressed="' + (V.bform === 'all') + '">すべて</button>' + forms.map((f) => '<button type="button" class="chip" data-act="bform" data-v="' + f + '" aria-pressed="' + (V.bform === f) + '">' + f + '</button>').join('') + '</div>'
    + '<p class="count" aria-live="polite">' + items.length + ' 銘柄</p>'
    + '<div class="rows">' + shown.map((it) => '<a class="row" href="#/p/' + encodeURIComponent(keyOf(it.brand, it.name, it.form)) + '">' + '<span class="r-main"><small>' + esc(it.brand) + '</small><b>' + esc(it.name) + '</b><span class="r-meta">' + esc(it.form) + (it.spec && it.spec[1] ? ' ・ ' + yen(it.spec[1]) : '') + (mineK.has(keyOf(it.brand, it.name, it.form)) ? ' ・ <span class="again">記録あり</span>' : '') + '</span></span>' + '</a>').join('') + '</div>'
    + (items.length > shown.length ? '<button type="button" class="btn wide" data-act="bmore">さらに表示（残り ' + (items.length - shown.length) + '）</button>' : '');
}

/* ---- 銘柄ページ ---- */
function viewProd(v) {
  const [brand, name, form] = route.key.split('|'), it = catIndex.get(route.key) || null;
  const mine = notes().filter((n) => keyOf(n.brand, n.name, n.form) === route.key);
  if (!it && !mine.length) { v.innerHTML = '<div class="empty-s"><p>この銘柄は見つかりません。</p><a class="btn" href="#/brands">銘柄へ</a></div>'; return; }
  const rated = mine.filter((n) => n.stars), sp = it && it.spec;
  const cta = it ? '#/new?c=' + it.i : '#/new?from=' + mine[0].id;
  const spec = sp ? '<section class="card"><h3>メーカー表示</h3>' + (tasteBars({}, sp[3]) || '') + '<dl class="kv">' + [['内容量', sp[0] ? sp[0] + ' g' : ''], ['価格', sp[1] ? yen(sp[1]) : ''], ['杯数', sp[2] ? sp[2] + ' 杯' : ''], ['注記', sp[5]]].filter((m) => m[1]).map((m) => '<div><dt>' + m[0] + '</dt><dd class="' + (m[0] === '注記' ? '' : 'mono') + '">' + esc(m[1]) + '</dd></div>').join('') + '</dl>' + ext(sp[4], 'メーカーの案内') + '</section>' : '';
  v.innerHTML = '<div class="detail"><div class="topbar"><a class="iconbtn" href="#/brands" aria-label="銘柄へ戻る">←</a><h2>銘柄</h2></div><section class="head"><div><p>' + esc(brand || '会社未設定') + '</p><h2 class="nm' + nameSize(name) + '">' + esc(name) + '</h2><p class="hint">' + esc(form) + (mine.length ? '・' + mine.length + '杯・最後 ' + fmtDate(mine[0].ts) : '・まだ記録がありません') + '</p></div>'
    + (mine.length ? '<p class="score">' + cup(rated.length ? Math.round(avg(rated.map((n) => n.stars))) : 0) + (rated.length ? '<span><b>' + avg(rated.map((n) => n.stars)).toFixed(1) + '</b><small> / 5</small></span>' : '<small>評価なし</small>') + '</p>' : '')
    + '<div class="h-act"><a class="btn pri" href="' + cta + '">' + (mine.length ? 'もう一杯' : 'この銘柄を記録') + '</a>' + (ITEMS.some((x) => x.brand === brand) ? '<a class="btn ghost" href="#/brands" data-act="brand-filter" data-b="' + esc(brand) + '">' + esc(brand) + ' の銘柄</a>' : '') + '</div></section>'
    + spec + (mine.length ? '<section class="card"><h3>自分の記録</h3><div class="rows">' + mine.map(noteRow).join('') + '</div></section>' : '') + '</div>';
}

/* ---- 傾向 ---- */
function radar(series) {
  const cx = 110, cy = 110, R = 78, pts = (vals) => AXES.map(([k], i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 4, r = (R * (vals[k] || 0)) / 5; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
  const grid = [1, 2, 3, 4, 5].map((l) => '<polygon points="' + AXES.map((_, i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 4; return (cx + ((R * l) / 5) * Math.cos(a)).toFixed(1) + ',' + (cy + ((R * l) / 5) * Math.sin(a)).toFixed(1); }).join(' ') + '" class="rg"/>').join('');
  const axes = AXES.map(([, l], i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 4, x = cx + (R + 18) * Math.cos(a), y = cy + (R + 18) * Math.sin(a); return '<line x1="' + cx + '" y1="' + cy + '" x2="' + (cx + R * Math.cos(a)).toFixed(1) + '" y2="' + (cy + R * Math.sin(a)).toFixed(1) + '" class="ra"/><text x="' + x.toFixed(1) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="middle" class="rt">' + l + '</text>'; }).join('');
  const poly = series.map((s) => '<polygon points="' + pts(s.v).map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ') + '" class="rp ' + s.c + '"/>').join('');
  return '<svg viewBox="0 0 220 220" class="radar" role="img" aria-label="味の輪郭。' + series.map((s) => s.name + '：' + AXES.map(([k, l]) => l + ' ' + (s.v[k] ? s.v[k].toFixed(1) : '—')).join('、')).join('。') + '">' + grid + axes + poly + '</svg>';
}
function viewStats(v) {
  const all = notes();
  if (all.length < 3) { v.innerHTML = '<div class="page"><h2 class="ph">傾向</h2><div class="empty-s"><p>記録が 3 件以上になると、傾向が表示されます。（現在 ' + all.length + ' 件）</p><a class="btn pri" href="#/new">飲んだ銘柄を記録する</a></div></div>'; return; }
  const sm = summaryOf(all), rated = all.filter((n) => n.stars);
  const byForm = FORMS.map((f) => { const l = all.filter((n) => n.form === f), r = l.filter((n) => n.stars); return { f, c: l.length, a: avg(r.map((n) => n.stars)), hi: r.filter((n) => n.stars >= 4).length }; }).filter((x) => x.c);
  const topF = [...byForm].sort((a, b) => b.hi - a.hi || b.a - a.a)[0];
  const hiTags = {}; rated.filter((n) => n.stars >= 4).forEach((n) => n.tags.forEach((t) => { hiTags[t] = (hiTags[t] || 0) + 1; }));
  const topTags = Object.entries(hiTags).sort((a, b) => b[1] - a[1]).slice(0, 3).map((x) => x[0]);
  const lead = topF && topF.hi ? '高い評価は、' + topF.f + 'に多い。' : '記録が増えると、好みが見えてきます。';
  const note = all.length + '杯の平均は ' + sm.avg.toFixed(1) + '。' + (topF && topF.hi ? '4以上が付いた' + topF.f + 'は' + topF.hi + '杯。' : '') + (topTags.length ? '高評価に多い印象は「' + topTags.join('」「') + '」。' : '');
  const dist = [5, 4, 3, 2, 1].map((s) => ({ s, c: rated.filter((n) => n.stars === s).length })), maxD = Math.max(1, ...dist.map((d) => d.c));
  const maxF = Math.max(1, ...byForm.map((x) => x.c));
  const tAvg = (list) => { const o = {}; AXES.forEach(([k]) => { const a = list.map((n) => n.taste[k]).filter(Boolean); if (a.length) o[k] = avg(a); }); return o; };
  const tAll = tAvg(all), tHi = tAvg(all.filter((n) => n.stars >= 4)), hasT = Object.keys(tAll).length >= 2;
  const mons = []; { const d = new Date(); d.setDate(1); for (let i = 11; i >= 0; i--) { const x = new Date(d.getFullYear(), d.getMonth() - i, 1); mons.push(x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0')); } }
  const first = monthKey(all[all.length - 1].ts), from = Math.min(Math.max(0, mons.indexOf(first)), 6); mons.splice(0, from < 0 ? 0 : from);
  const mc = mons.map((m) => all.filter((n) => monthKey(n.ts) === m).length), maxM = Math.max(1, ...mc);
  const gs = mineGroups().filter((g) => g.avg && g.cnt >= 1), brandAvg = {};
  gs.forEach((g) => { if (g.brand) (brandAvg[g.brand] = brandAvg[g.brand] || []).push(...g.list.filter((n) => n.stars).map((n) => n.stars)); });
  const brandRank = Object.entries(brandAvg).map(([b, a]) => ({ b, a: avg(a), n: a.length })).filter((x) => x.n >= 2).sort((x, y) => y.a - x.a || y.n - x.n).slice(0, 6);
  v.innerHTML = '<div class="page"><h2 class="ph">傾向</h2><p class="lead">' + esc(lead) + '</p><p class="h-note">' + esc(note) + '</p><div class="stat-grid">'
    + '<section class="card"><h3>評価の分布</h3><div class="hbars">' + dist.map((d) => '<div class="hb"><span><span class="sr">評価 ' + d.s + '</span>' + cup(d.s) + '</span><span class="bar"><i style="width:' + (d.c / maxD) * 100 + '%"></i></span><span class="mono n">' + d.c + '</span></div>').join('') + '</div></section>'
    + '<section class="card"><h3>形態ごとの杯数と平均評価</h3><div class="hbars">' + byForm.map((x) => '<div class="hb wide"><span>' + esc(x.f) + '</span><span class="bar"><i style="width:' + (x.c / maxF) * 100 + '%"></i></span><span class="mono n">' + x.c + '杯 ・ ' + (x.a ? x.a.toFixed(1) : '—') + '</span></div>').join('') + '</div></section>'
    + (hasT ? '<section class="card"><h3>味の輪郭</h3>' + radar([{ name: '全体', v: tAll, c: 'all' }].concat(Object.keys(tHi).length ? [{ name: '★4以上', v: tHi, c: 'hi' }] : [])) + '<p class="legend"><span class="lgd all"></span>全体 <span class="lgd hi"></span>★4 以上</p></section>' : '')
    + '<section class="card"><h3>月ごとの杯数</h3><svg viewBox="0 0 330 130" class="months" role="img" aria-label="直近12か月の杯数">' + mc.map((c, i) => { const bw = Math.min(30, 300 / mons.length - 6), h = (c / maxM) * 80, x = (330 - mons.length * (bw + 6)) / 2 + i * (bw + 6); return '<rect x="' + x + '" y="' + (95 - h).toFixed(1) + '" width="' + bw + '" height="' + h.toFixed(1) + '" class="mb' + (i === mons.length - 1 ? ' cur' : '') + '"/>' + (c ? '<text x="' + (x + bw / 2) + '" y="' + (90 - h).toFixed(1) + '" text-anchor="middle" class="rt">' + c + '</text>' : '') + '<text x="' + (x + bw / 2) + '" y="113" text-anchor="middle" class="rt">' + +mons[i].slice(5) + '</text>'; }).join('') + '</svg></section>'
    + (brandRank.length ? '<section class="card"><h3>会社ごとの平均評価（2杯以上）</h3><div class="hbars">' + brandRank.map((x) => '<div class="hb wide"><span>' + esc(x.b) + '</span><span class="bar"><i style="width:' + (x.a / 5) * 100 + '%"></i></span><span class="mono n">' + x.a.toFixed(1) + ' ・ ' + x.n + '杯</span></div>').join('') + '</div></section>' : '')
    + '</div></div>';
}

/* ---- 保管 ---- */
function viewData(v) {
  const n = Object.keys(S.notes).length, old = oldCount();
  v.innerHTML = '<div class="page"><h2 class="ph">保管</h2>'
    + '<section class="card"><h3>外観</h3><div class="seg" role="group" aria-label="外観">' + [['auto', '自動'], ['light', 'ライト'], ['dark', 'ダーク']].map(([k, l]) => '<button type="button" data-act="theme" data-v="' + k + '" aria-pressed="' + (S.theme === k) + '">' + l + '</button>').join('') + '</div></section>'
    + '<section class="card"><h3>バックアップ</h3><p>記録はこの端末のブラウザ内だけに保存されています（通信はしません）。端末の入れ替えやブラウザのデータ削除に備え、JSON を書き出して保管してください。' + (S.lastBackup ? ' 最後の書き出し：' + new Date(S.lastBackup).toLocaleDateString('ja-JP') + '。' : ' まだ書き出していません。') + '</p><div class="h-act"><button type="button" class="btn pri" data-act="export"' + (n ? '' : ' disabled') + '>JSON を書き出す（' + n + ' 件）</button><label class="btn ghost filebtn" for="imp">JSON を取り込む</label><input id="imp" type="file" accept="application/json,.json" hidden></div><p class="hint">取り込みは、この版の書き出しと、旧 BrewNote（抽出記録版）の書き出しの両方に対応します。同じ記録は新しい方を残します。</p></section>'
    + (old ? oldCard(old) : '')
    + '<section class="card"><h3>台帳について</h3><p>台帳 ' + ITEMS.length + ' 銘柄。メーカー表示は 2026-11-04〜05 に各社の案内で確認した値で、改定されている場合があります。台帳にない銘柄は手入力で記録できます。</p></section>'
    + '<section class="card danger-z"><h3>すべて削除</h3><p>この端末の記録をすべて消します。元に戻せません。先にバックアップを。</p><button type="button" class="btn danger" data-act="wipe"' + (n ? '' : ' disabled') + '>すべて削除する</button></section>'
    + '<p class="foot mono">BrewNote ・ yuma</p></div>';
}
function exportJson() {
  const blob = new Blob([JSON.stringify({ app: 'brewnote', v: 2, exportedAt: new Date().toISOString(), notes: notes() }, null, 1)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'brewnote-' + nowLocal().slice(0, 10) + '.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  S.lastBackup = Date.now(); save(); toast('書き出しました'); render(true);
}
function mergeNotes(list) {
  let c = 0; list.forEach((n) => { if (!n) return; const cur = S.notes[n.id]; if (!cur || (n.upd || 0) > (cur.upd || 0)) { S.notes[n.id] = n; c++; } }); save(); return c;
}
function importFile(file) {
  if (file.size > 10 * 1024 * 1024) { toast('ファイルが大きすぎます（上限 10MB）'); return; }
  const rd = new FileReader();
  rd.onload = () => {
    try {
      const o = JSON.parse(rd.result); if (!o || typeof o !== 'object' || o.app !== 'brewnote') throw new Error('形式が違います');
      let list, kind;
      if (o.v === 2 && Array.isArray(o.notes)) { list = o.notes.slice(0, MAX_NOTES).map(normNote); kind = '記録'; }
      else if (Array.isArray(o.beans) && Array.isArray(o.brews)) { list = convertOld(o); kind = '旧版の記録を変換して'; }
      else throw new Error('形式が違います');
      const c = mergeNotes(list); toast(kind + ' ' + c + ' 件を取り込みました'); render(true);
    } catch (e) { toast('読み込めませんでした：' + e.message); }
  };
  rd.readAsText(file);
}
function applyTheme() { const t = S.theme; if (t === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.dataset.theme = t; const m = $('meta[name="theme-color"]'); if (m) m.content = getComputedStyle(document.body).backgroundColor || '#E7E4DE'; }

/* ---------- 操作 ---------- */
let lastDeleted = null;
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-act]'); if (!t) return;
  const act = t.dataset.act, v = t.dataset.v;
  const again = () => { syncFormInputs(); render(true); };
  switch (act) {
    case 'form': V.form = v; render(true); break;
    case 'fav': V.fav = !V.fav; render(true); break;
    case 'bview': V.bview = v; V.bsort = 'recent'; V.bq = ''; V.bmore = 60; paintBrands(); $$('[data-act="bview"]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === V.bview)); break;
    case 'bsort': V.bsort = v; paintBrands(); break;
    case 'bform': V.bform = v; V.bmore = 60; paintBrands(); break;
    case 'bmore': V.bmore += 80; paintBrands(); break;
    case 'brand-filter': V.bview = 'cat'; V.bq = t.dataset.b; V.bform = 'all'; V.bmore = 60; break;
    case 'show-catalog': V.bview = 'cat'; V.bq = ''; V.bform = 'all'; V.bmore = 60; break;
    case 'close': syncFormInputs(); form = null; history.length > 1 ? history.back() : go('#/'); break;
    case 'pick-mine': { const n = S.notes[t.dataset.id]; syncFormInputs(); Object.assign(form, { brand: n.brand, name: n.name, form: n.form, method: n.method || form.method, price: n.price ?? '', cups: n.cups ?? '', place: n.place || form.place, cat: catFor(n), mode: 'picked' }); render(true); break; }
    case 'pick-cat': syncFormInputs(); Object.assign(form, fromCat(ITEMS[+t.dataset.i])); render(true); break;
    case 'repick': syncFormInputs(); form.mode = 'search'; form.q = form.name; form.cat = null; render(true); setTimeout(() => { const q = $('#f-q'); if (q) q.focus(); }, 0); break;
    case 'manual': syncFormInputs(); form.mode = 'manual'; form.cat = null; render(true); setTimeout(() => { const q = $('#f-name'); if (q) q.focus(); }, 0); break;
    case 'search-mode': syncFormInputs(); form.mode = 'search'; render(true); break;
    case 'set-form': syncFormInputs(); form.form = v; again(); break;
    case 'set-method': syncFormInputs(); form.method = form.method === v ? '' : v; again(); break;
    case 'star': syncFormInputs(); form.stars = form.stars === +v ? 0 : +v; again(); break;
    case 'again': syncFormInputs(); form.again = form.again === v ? '' : v; again(); break;
    case 'taste': { syncFormInputs(); const k = t.dataset.k, x = +v; if (form.taste[k] === x) delete form.taste[k]; else form.taste[k] = x; again(); break; }
    case 'tag': syncFormInputs(); form.tags = form.tags.includes(v) ? form.tags.filter((x) => x !== v) : form.tags.concat(v); again(); break;
    case 'fav-f': syncFormInputs(); form.fav = !form.fav; again(); break;
    case 'fav-n': { const n = S.notes[t.dataset.id]; n.fav = !n.fav; n.upd = Date.now(); save(); render(true); break; }
    case 'del': { const n = S.notes[t.dataset.id]; if (!n) break; lastDeleted = n; delete S.notes[n.id]; save(); toast('記録を削除しました', true); go('#/'); break; }
    case 'undo': if (lastDeleted) { S.notes[lastDeleted.id] = lastDeleted; save(); lastDeleted = null; $('#toast').hidden = true; render(true); } break;
    case 'theme': S.theme = v; save(); applyTheme(); render(true); break;
    case 'theme-cycle': S.theme = S.theme === 'auto' ? 'light' : S.theme === 'light' ? 'dark' : 'auto'; save(); applyTheme(); toast('外観：' + { auto: '自動', light: 'ライト', dark: 'ダーク' }[S.theme]); if (route.name === 'data') render(true); break;
    case 'export': exportJson(); break;
    case 'mig-old': { const c = mergeNotes(convertOld(oldRaw() || {})); toast('旧版の記録 ' + c + ' 件を取り込みました'); render(true); break; }
    case 'mig-skip': try { localStorage.setItem(KEY + '.mig', '1'); } catch (x) { /* noop */ } render(true); break;
    case 'wipe': if (confirm('この端末の記録をすべて削除します。元に戻せません。よろしいですか？')) { S.notes = {}; save(); toast('すべて削除しました'); render(true); } break;
    default: break;
  }
});
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'q') { V.q = t.value; const q = N(V.q), all = notes(); $('#list').innerHTML = listHtml(all.filter((n) => (V.form === 'all' || n.form === V.form) && (!V.fav || n.fav) && (!q || N(n.brand + n.name + n.note + n.tags.join('') + n.place).includes(q)))); }
  else if (t.id === 'bq') { V.bq = t.value; V.bmore = 60; const pos = t.selectionStart; paintBrands(); const nq = $('#bq'); if (nq) { nq.focus(); nq.setSelectionRange(pos, pos); } }
  else if (t.id === 'f-q') { form.q = t.value; $('#sugs').innerHTML = suggest(form.q).map(sugRow).join(''); }
  else if (t.id === 'f-price' || t.id === 'f-cups') { syncFormInputs(); const o = $('#pc-out'); if (o) o.textContent = pcText(form); }
});
document.addEventListener('change', (e) => { if (e.target.id === 'imp' && e.target.files[0]) { importFile(e.target.files[0]); e.target.value = ''; } });
document.addEventListener('submit', (e) => { if (e.target.id === 'f') { e.preventDefault(); saveForm(); } });
document.addEventListener('keydown', (e) => {
  const tag = (e.target.tagName || '').toLowerCase(); if (['input', 'textarea', 'select'].includes(tag) || e.metaKey || e.ctrlKey || e.altKey) return;
  const m = { n: '#/new', 1: '#/', 2: '#/brands', 3: '#/stats', 4: '#/data' }[e.key];
  if (m) { e.preventDefault(); go(m); } else if (e.key === '/') { const q = $('#q') || $('#bq') || $('#f-q'); if (q) { e.preventDefault(); q.focus(); } }
});
window.addEventListener('hashchange', () => { if (parseHash().name === 'brands' && !V.__k) { /* 保持 */ } render(); });

load(); applyTheme();
window.addEventListener('storage', (e) => {
  if (e.key !== KEY || !absorb()) return;
  applyTheme(); if (route.name !== 'new' && route.name !== 'edit') render(true);   // 入力中の画面は描き直さない
});
if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
render();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
window.__bn = { S, notes: () => notes(), save, render, ITEMS };
})();
