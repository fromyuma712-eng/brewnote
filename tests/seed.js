// 合成データ（実在の個人記録は使わない）。ページ内で実行し、台帳の銘柄から記録を作る。
(() => {
  const I = window.__bn.ITEMS, pick = (b, n, f) => I.find((x) => x.brand.includes(b) && x.name.includes(n) && (!f || x.form === f));
  const day = (d, h = 8) => { const t = new Date(); t.setDate(t.getDate() - d); t.setHours(h, 15, 0, 0); t.setMinutes(t.getMinutes() - t.getTimezoneOffset()); return t.toISOString().slice(0, 16); };
  const R = (d, it, o) => { if (!it) return; const id = 's' + Math.random().toString(36).slice(2, 8); window.__bn.S.notes[id] = Object.assign({ id, ts: day(d), brand: it.brand, name: it.name, form: it.form === 'インスタント' ? 'インスタント' : it.form, method: '', stars: 3, taste: {}, tags: [], again: '', price: it.spec && it.spec[1] || null, cups: it.spec && it.spec[2] || null, place: '', note: '', fav: false, upd: Date.now() }, o); };
  R(1, pick('カルディ', 'マイルド', '豆'), { stars: 4, method: 'ペーパードリップ', taste: { aroma: 4, bitter: 2, acid: 3, body: 3 }, tags: ['まろやか', 'すっきり'], again: 'y', note: '朝向き。軽く飲める。', place: '自宅', price: 920, cups: 20 });
  R(3, pick('無印良品', 'オリジナルブレンド ミディアム', 'ドリップバッグ'), { stars: 4, method: 'ドリップバッグ', taste: { aroma: 4, bitter: 3, acid: 2, body: 3 }, tags: ['香ばしい'], again: 'y', price: 390, cups: 8 });
  R(5, pick('ドトール', 'マイルドブレンド', 'ドリップバッグ'), { stars: 3, method: 'ドリップバッグ', taste: { bitter: 2, acid: 2 }, tags: ['軽い'], place: '職場' });
  R(8, pick('AGF', 'スペシャル・ブレンド', '粉'), { stars: 5, method: 'ペーパードリップ', taste: { aroma: 4, bitter: 3, body: 4 }, tags: ['チョコ', '余韻が長い'], again: 'y', fav: true, note: 'コスパを含めて満足。', price: 920, cups: 38 });
  R(10, pick('キーコーヒー', 'ドリップ オン トラジャ', 'ドリップバッグ'), { stars: 4, method: 'ドリップバッグ', tags: ['香ばしい', '重い'], taste: { bitter: 4, body: 4 } });
  R(14, pick('スターバックス', 'ハウス ブレンド', '豆'), { stars: 2, method: 'フレンチプレス', tags: ['苦い'], taste: { bitter: 5, acid: 1 }, again: 'n' });
  R(17, pick('無印良品', 'オリジナルブレンド ライト', '豆'), { stars: 3, tags: ['すっきり', '酸っぱい'], taste: { acid: 4 } });
  R(21, pick('カルディ', 'マイルド', 'ドリップバッグ'), { stars: 4, method: 'ドリップバッグ', tags: ['まろやか'], again: 'y', place: '自宅' });
  R(26, pick('タリーズ', 'ハウスブレンド', '豆'), { stars: 3, method: 'ペーパードリップ', taste: { aroma: 3, bitter: 3 } });
  R(33, pick('UCC', '', '粉'), { stars: 3, method: 'ドリップマシン', place: '職場', tags: ['軽い'] });
  R(40, pick('ドトール', 'ロイヤルクリスタル', '豆'), { stars: 4, method: 'ペーパードリップ', taste: { aroma: 4, body: 4 }, tags: ['華やか'] });
  R(49, pick('キーコーヒー', 'グランドテイスト', 'ドリップバッグ'), { stars: 5, method: 'ドリップバッグ', taste: { bitter: 4, body: 5 }, tags: ['重い', 'チョコ'], again: 'y', fav: true });
  R(58, pick('小川珈琲', 'コーヒーショップブレンド', '豆'), { stars: 4, method: 'ペーパードリップ', tags: ['まろやか'] });
  R(70, pick('AGF', 'プレミアムドリップ', 'ドリップバッグ'), { stars: 3, method: 'ドリップバッグ' });
  window.__bn.save(); window.__bn.render();
})();
