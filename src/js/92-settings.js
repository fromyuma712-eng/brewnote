/* =====================================================================
   設定・エクスポート
   ===================================================================== */
function renderSettings(){
  const nb=Object.keys(S.beans).length,nr=Object.keys(S.brews).length;
  const last=S.settings.lastBackup?new Date(S.settings.lastBackup).toLocaleDateString('ja-JP'):'なし';
  const where=memOnly?'ブラウザが保存を許可していません。必ずバックアップしてください。':syncState==='cloud'?'この端末とクラウドに保存しています。':'この端末のブラウザ内に保存しています。';
  const li=t=>'<li>'+t+'</li>';
  $('#v-set').innerHTML='<div class="topbar"><button type="button" class="iconbtn" data-act="back" aria-label="戻る"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><h2>設定</h2></div>'
  +'<div class="sec"><h3>保存</h3><p style="margin:0">'+where+'</p><p class="hint mono">豆 '+nb+' · 記録 '+nr+' · 最後のバックアップ '+last+'</p></div>'
  +'<div class="sec"><h3>既定値</h3><div class="grid g2"><div class="field"><label for="s-temp">湯温 (℃)</label><input type="number" id="s-temp" inputmode="decimal" step="0.5" value="'+esc(S.settings.temp)+'"></div>'
  +'<div class="field"><label for="s-budget">月の豆予算 (円)</label><input type="number" id="s-budget" inputmode="numeric" value="'+esc(S.settings.budget||'')+'" placeholder="未設定"></div></div></div>'
  +'<div class="sec"><h3>バックアップ</h3><div class="btns"><button class="btn" data-act="exp-json">JSON で書き出す</button><button class="btn" data-act="exp-csv">CSV で書き出す</button>'
  +'<label class="btn btn-l" for="imp">JSON を読み込む</label><input type="file" id="imp" accept=".json,application/json" hidden></div>'
  +'<p class="hint">読み込みは統合です(同じ記録は新しい方を採用)。</p></div>'
  +'<div class="sec"><h3>データの消去</h3><button class="btn danger" data-act="wipe">すべて削除</button><p class="hint">この端末とクラウドから削除します。元に戻せません。</p></div>'
  +'<div class="opts" style="margin-top:26px"><details class="opt"><summary>採用している基準</summary><ul class="std-list">'
  +li('<b>Golden Cup</b> 濃度比 55 g/L ±10%、TDS 1.15–1.35%、抽出率 18–22%、湯温 90–96℃。対象はハンドドリップ系とドリップマシン。')
  +li('<b>抽出率</b> TDS(%) × 抽出液量(g) ÷ 粉量(g)。抽出液量が空なら 湯量 − 粉量×2 で推定。')
  +li('<b>カッピング</b> SCA カッピングフォーム(2004): 10 項目の合計 − 欠点(テイント×2、フォルト×4)。SCA は 2024 年に CVA を公表しており、この形式は旧来のものです。')
  +li('<b>風味</b> SCA フレーバーホイール(2016)の分類。日本語名は独自訳。')
  +li('<b>焙煎度</b> SCA/Agtron ゴーメットスケール(#95〜#25)。')
  +li('<b>総合評価</b> 1〜9 の個人用の簡易評価。')+'</ul></details>'
  +'<details class="opt"><summary>このアプリについて</summary><ul class="std-list">'
  +li('個人用の記録ツールです。各メーカーとは無関係です。')
  +li('カタログ・レシピ・Tips は '+AS_OF+' 時点の公開情報の要約です。出典リンクで原文を確認できます。')
  +li('スマホはブラウザの「ホーム画面に追加」でアプリのように使えます。データは開いた URL ごとに別々に保存されます。')+'</ul></details></div>';
}
function download(name,text,mime){
  const blob=new Blob([text],{type:mime});
  const viaClaude=async()=>{const dl=await window.claude.use('downloads');if(!dl)return false;await dl.save({filename:name,data:blob});return true;};
  const viaAnchor=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},500);};
  if(window.claude&&window.claude.use){viaClaude().then(ok=>{if(ok)toast('保存を確認してください');else toast('この表示ではファイルを保存できません');}).catch(e=>{if(e&&e.code==='declined')return;toast('保存できませんでした');});}
  else viaAnchor();
}
function markBackup(){S.settings.lastBackup=Date.now();putSettings();}
function exportJson(){markBackup();
  const o={app:'brewnote',version:1,exportedAt:new Date().toISOString(),beans:Object.values(S.beans),brews:Object.values(S.brews),settings:S.settings};
  download('brewnote-'+nowLocal().slice(0,10)+'.json',JSON.stringify(o,null,2),'application/json');
}
function csvCell(v){
  let s=v==null?'':String(v);
  if(/^[=+\-@\t\r]/.test(s)&&isNaN(Number(s)))s="'"+s;   /* 表計算ソフトで数式として実行されないようにする */
  return /[",\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;
}
function exportCsv(){markBackup();
  const head=['date','bean','roaster','origin','process','roast_agtron','roast_date','method','grind','dose_g','water_g','ratio','g_per_l','temp_c','time_s','tds_pct','beverage_g','ey_pct','ey_estimated','rating_1to9','flavors','sca_cup_score','cost_yen','notes'];
  const rows=Object.values(S.brews).sort((a,b)=>a.ts<b.ts?-1:1).map(b=>{
    const bean=S.beans[b.beanId]||{},r=calc(b),cs=cupScore(b.cup),cost=brewCost(b,S.beans[b.beanId]);
    return [b.ts,bean.name,bean.roaster,bean.origin,bean.process,bean.roast,bean.roastDate,METHODS[b.method]?METHODS[b.method].ja:b.method,grindText(b),b.dose,b.water,
      r.ratio!=null?r.ratio.toFixed(3):'',r.gpl!=null?r.gpl.toFixed(2):'',b.temp,b.time,b.tds,r.bev!=null?r.bev.toFixed(1):'',r.ey!=null?r.ey.toFixed(2):'',r.ey!=null?(r.est?1:0):'',b.rating||'',
      (b.tags||[]).map(k=>TAGS[k]?TAGS[k].ja:k).join('|'),cs&&cs.complete?cs.score:'',cost!=null?cost.toFixed(1):'',b.notes].map(csvCell).join(',');
  });
  download('brewnote-'+nowLocal().slice(0,10)+'.csv','﻿'+head.join(',')+'\n'+rows.join('\n'),'text/csv');
}
function importJson(file){
  if(file.size>10*1024*1024){toast('ファイルが大きすぎます(上限 10MB)');return;}
  const rd=new FileReader();
  rd.onload=()=>{
    try{
      const o=JSON.parse(rd.result);
      if(!o||typeof o!=='object'||o.app!=='brewnote'||!Array.isArray(o.beans)||!Array.isArray(o.brews))throw new Error('形式が違います');
      leaveDemo();let nb=0,nr=0;
      const merge=(kind,list,norm)=>list.slice(0,20000).forEach(raw=>{
        const n=norm(raw);if(!n)return;const st=store(kind),cur=st[n.id];
        if(!cur||n.updatedAt>(cur.updatedAt||0)){st[n.id]=n;delete S.deleted[kind+'-'+n.id];pushDoc(kind+'-'+n.id,n);kind==='bean'?nb++:nr++;}
      });
      merge('bean',o.beans,normBean);merge('brew',o.brews,normBrew);
      saveLocal();renderAll();toast('読み込み: 豆 '+nb+' 件、記録 '+nr+' 件');
    }catch(e){toast('読み込めませんでした: '+e.message);}
  };
  rd.readAsText(file);
}

function wipeAll(){
  Object.keys(S.beans).forEach(id=>del('bean',id));Object.keys(S.brews).forEach(id=>del('brew',id));
  leaveDemo();renderAll();toast('すべて削除しました');
}
