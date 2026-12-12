/* =====================================================================
   基準値(SCA)
   - Golden Cup: 濃度比 55 g/L ±10%、TDS 1.15–1.35%、抽出率 18–22%、湯温 90–96℃
   - 抽出液量の推定: 粉が保持する水を 2 g/g と仮定(推定値)
   ===================================================================== */
const STD={gplMin:49.5,gplMax:60.5,tdsMin:1.15,tdsMax:1.35,eyMin:18,eyMax:22,tMin:90,tMax:96,retention:2};

const METHODS={
  v60:{ja:'V60',g:1},switch:{ja:'ハリオ スイッチ',g:0,sw:1},kalita:{ja:'カリタウェーブ',g:1},chemex:{ja:'ケメックス',g:1},hand:{ja:'ハンドドリップ(その他)',g:1},
  machine:{ja:'ドリップマシン',g:1},aeropress:{ja:'エアロプレス',g:0},press:{ja:'フレンチプレス',g:0},siphon:{ja:'サイフォン',g:0},
  dripbag:{ja:'ドリップバッグ',g:0},instant:{ja:'インスタント',g:0},espresso:{ja:'エスプレッソ',g:0},moka:{ja:'モカポット',g:0},cold:{ja:'水出し',g:0},other:{ja:'その他',g:0}
};
/* SCA/Agtron ガーメント(ゴーメット)スケール */
const ROAST=[[95,'極浅煎り'],[85,'浅煎り'],[75,'やや浅煎り'],[65,'中浅煎り'],[55,'中煎り'],[45,'中深煎り'],[35,'深煎り'],[25,'極深煎り']];
const PROCESS=['ウォッシュド','ナチュラル','ハニー','アナエロビック','カーボニックマセレーション','その他'];

/* SCA フレーバーホイール(2016)の分類。日本語名は本アプリ独自の訳 */
const WHEEL=[],TAGS={};
WHEEL_SRC.forEach(c=>{
  const cat={id:c[0],ja:c[1],h:c[2],g:[]};
  c[3].forEach(g=>{
    const grp={id:g[0],ja:g[1],kids:(g[2]||[]).map(k=>({key:c[0]+'.'+k[0],id:k[0],ja:k[1]}))};
    if(!grp.kids.length){grp.key=c[0]+'.'+g[0];TAGS[grp.key]={ja:g[1],h:c[2]};}
    grp.kids.forEach(k=>{TAGS[k.key]={ja:k.ja,h:c[2]};});
    cat.g.push(grp);
  });
  WHEEL.push(cat);
});

/* SCA カッピングフォーム(2004)の項目 */
const CUP_ATTR=[['fragrance','フレグランス/アロマ'],['flavor','フレーバー'],['aftertaste','アフターテイスト'],['acidity','酸の質'],['body','ボディ'],['balance','バランス'],['overall','オーバーオール']];
const CUP_CUPS=[['uniformity','均一性'],['clean','クリーンカップ'],['sweetness','甘さ']];
