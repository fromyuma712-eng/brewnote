/* =====================================================================
   豆
   ===================================================================== */
function beanStats(id){
  const brews=Object.values(D().brews).filter(b=>b.beanId===id);
  const used=brews.reduce((a,b)=>a+(b.dose||0),0),bean=D().beans[id];
  const rated=brews.filter(b=>b.rating>0);
  const best=rated.slice().sort((a,b)=>b.rating-a.rating||(b.ts<a.ts?-1:1))[0]||null;
  return {brews,used,remain:bean&&bean.weight>0?bean.weight-used:null,avg:mean(rated.map(b=>b.rating)),best,
    eyAvg:mean(brews.map(b=>calc(b).ey).filter(x=>x!=null)),costAvg:mean(brews.map(b=>brewCost(b,bean)).filter(x=>x!=null))};
}
function roastLabel(n){const r=ROAST.find(x=>x[0]===n);return r?r[1]+'(#'+n+')':'';}
const BV={sub:'mine',type:'',maker:'',q:'',sort:'def'};
const CAT_TYPES=[['','すべて'],['豆','豆'],['粉','粉'],['ドリップバッグ','ドリップ'],['インスタント','インスタント']];
function renderBeans(){
  $('#v-beans').innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:14px"><h2>豆</h2>'+(BV.sub==='mine'?'<button class="btn pri sm" data-act="bean-new">＋豆を登録</button>':'')+'</div>'
    +'<div class="subnav"><div class="seg">'+[['mine','マイ豆'],['cat','メーカーカタログ']].map(x=>'<button type="button" data-act="beans-sub" data-s="'+x[0]+'" aria-pressed="'+(BV.sub===x[0])+'">'+x[1]+'</button>').join('')+'</div></div><div id="beans-body"></div>';
  if(BV.sub==='mine')renderMine();else renderCatalog();
}
function renderMine(){
  const list=Object.values(D().beans).sort((a,b)=>(a.archived?1:0)-(b.archived?1:0)||((b.boughtDate||'')<(a.boughtDate||'')?-1:1));
  let html='';
  if(!list.length){html+='<div class="empty"><p><b>豆が登録されていません</b></p><p>「＋豆を登録」か、メーカーカタログから追加します。</p></div>';}
  html+=list.map((b,i)=>{
    const st=beanStats(b.id),pct=b.weight>0&&st.remain!=null?Math.max(0,Math.min(100,st.remain/b.weight*100)):null;
    const sub=[b.origin,b.region,b.process,roastLabel(b.roast)].filter(Boolean).join(' · ');
    const rest=b.roastDate?daysBetween(b.roastDate,nowLocal()):null;
    return '<button type="button" class="bean" style="--i:'+i+'" data-act="open-bean" data-id="'+esc(b.id)+'"><div class="t">'+esc(b.name)+(b.archived?' <span class="chip">アーカイブ</span>':'')+'</div>'
      +'<div class="r">'+(st.avg!=null?'★'+fmt(st.avg,1):'')+'<br>'+st.brews.length+' 杯</div>'
      +'<div class="s">'+esc(sub||'詳細未入力')+(rest!=null?' · 焙煎後 '+rest+' 日':'')+(b.price>0&&b.weight>0?' · ¥'+fmt(b.price/b.weight,1)+'/g':'')+'</div>'
      +(pct!=null?'<div style="grid-column:1/-1"><div class="s mono">残り約 '+fmt(Math.max(0,st.remain),0)+' g / '+b.weight+' g</div><div class="bar"><i style="width:'+pct+'%"></i></div></div>':'')
      +'</button>';
  }).join('');
  $('#beans-body').innerHTML=html;
}
function renderCatalog(){
  const makers=MAKERS.filter(m=>CATALOG.some(c=>c.maker===m&&(!BV.type||c.type===BV.type)));
  if(BV.maker&&makers.indexOf(BV.maker)<0)BV.maker='';
  const chip=(act,attr,val,label,on)=>'<button type="button" class="chip'+(on?' on':'')+'" style="--h:195" data-act="'+act+'" '+attr+'="'+esc(val)+'" aria-pressed="'+on+'">'+esc(label)+'</button>';
  $('#beans-body').innerHTML='<p class="lede">公式ページ等から '+AS_OF+' に取得。税込価格は店舗や時期で変わります。Agtron は表記からの目安です。</p>'
    +'<div class="chips scroll" style="margin-bottom:8px">'+CAT_TYPES.map(t=>chip('cat-type','data-t',t[0],t[1],BV.type===t[0])).join('')+'</div>'
    +'<div class="chips scroll" style="margin-bottom:12px">'+chip('cat-maker','data-m','','すべての会社',BV.maker==='')+makers.map(m=>chip('cat-maker','data-m',m,m,BV.maker===m)).join('')+'</div>'
    +'<div class="grid g2" style="margin-bottom:6px"><div class="field"><label for="cq">検索</label><input type="search" id="cq" value="'+esc(BV.q)+'" placeholder="商品名・産地"></div>'
    +'<div class="field"><label for="cs">並び順</label><select id="cs"><option value="def"'+(BV.sort==='def'?' selected':'')+'>会社順</option><option value="pc"'+(BV.sort==='pc'?' selected':'')+'>1杯が安い順</option></select></div></div>'
    +'<div id="cat-list"></div>';
  renderCatalogList();
}
function renderCatalogList(){
  let list=CATALOG.filter(c=>(!BV.type||c.type===BV.type)&&(!BV.maker||c.maker===BV.maker));
  const q=BV.q.trim().toLowerCase();
  if(q)list=list.filter(c=>(c.maker+' '+c.name+' '+c.origin+' '+c.roastText).toLowerCase().indexOf(q)>-1);
  if(BV.sort==='pc'){const k=c=>{const v=catPerCup(c);return v==null?Infinity:v;};list=list.slice().sort((a,b)=>k(a)-k(b));}
  $('#cat-list').innerHTML=list.length?list.map((c,i)=>{
    const solid=c.type==='豆'||c.type==='粉',pc=catPerCup(c);
    const sub=solid?[c.g+' g',c.price>0?'¥'+(c.price/c.g).toFixed(1)+'/g':''].filter(Boolean).join(' · ')
                    :[c.cups?c.cups+' 杯':'',pc!=null?'¥'+Math.round(pc)+'/杯':'',!c.cups&&c.g?c.g+' g':''].filter(Boolean).join(' · ');
    const detail=[c.origin&&'産地: '+esc(c.origin),c.roastText&&'焙煎: '+esc(c.roastText),c.taste&&esc(c.taste),
      solid?(pc!=null&&'15 g あたり '+yen(pc)):(c.gPer?'1杯 '+c.gPer+' g':''),!solid&&c.g&&c.cups?'計 '+c.g+' g':'',c.note&&esc(c.note)].filter(Boolean).join(' / ');
    return '<article class="cat-item" style="--i:'+i+'"><div class="hd"><div><div class="mk">'+esc(c.maker)+'</div><div class="t">'+esc(c.name)+'<span class="kind'+(c.type==='粉'?' pw':'')+'">'+esc(c.type)+'</span>'+(c.ref?'<span class="kind pw">参考価格</span>':'')+'</div></div>'
      +'<div class="pr">'+(c.price>0?yen(c.price):'価格非掲載')+'<small>'+esc(sub)+'</small></div></div>'
      +'<div class="d">'+detail+'</div>'
      +'<div class="btns"><button class="btn sm" data-act="cat-add" data-id="'+esc(c.id)+'">マイ豆に追加</button><a href="'+esc(c.url)+'" target="_blank" rel="noopener noreferrer">公式ページ</a></div></article>';
  }).join(''):'<div class="empty"><p>条件に合う商品がありません。</p></div>';
}
function catAdd(id){
  const c=CATALOG.find(x=>x.id===id);if(!c)return;
  const solid=c.type==='豆'||c.type==='粉';
  openBeanForm(null,false,{name:c.maker+' '+c.name,roaster:c.maker,origin:c.origin,roast:c.roast,weight:c.g,price:c.price,
    notes:[c.type==='粉'?'粉タイプ(挽き済み)':'',!solid?c.type+(c.cups?'('+c.cups+'杯':'(')+(c.gPer?'、1杯 '+c.gPer+' g':'')+')':'',c.roastText&&'メーカー表記の焙煎: '+c.roastText,
      c.ref?'カタログの価格は通販サイトの参考価格です。':'カタログ('+AS_OF+' 取得)の価格。','実際の購入価格に直してください。'].filter(Boolean).join('\n')});
}
function openBean(id){
  const b=D().beans[id];if(!b)return;const st=beanStats(id),demo=isDemo();
  const rest=b.roastDate?daysBetween(b.roastDate,nowLocal()):null;
  const kv=[];const add=(k,v)=>{if(v!=null&&v!=='')kv.push('<dt>'+k+'</dt><dd>'+v+'</dd>');};
  add('ロースター',esc(b.roaster));add('産地',esc([b.origin,b.region].filter(Boolean).join(' / ')));add('生産者',esc(b.producer));add('品種',esc(b.variety));
  add('精製',esc(b.process));add('標高',b.altitude?b.altitude+' m':'');add('焙煎度',esc(roastLabel(b.roast)));add('焙煎日',esc(b.roastDate)+(rest!=null?'('+rest+' 日経過)':''));
  add('購入',b.price>0?yen(b.price)+' / '+(b.weight||'–')+' g'+(b.weight>0?'(¥'+fmt(b.price/b.weight,2)+'/g)':''):'');
  add('粉量15gのコスト',beanCostPerG(b)!=null?yen(beanCostPerG(b)*15):'');
  add('使用量(記録)',st.used?fmt(st.used,0)+' g':'');add('残量(推定)',st.remain!=null?fmt(Math.max(0,st.remain),0)+' g':'');
  add('平均評価',st.avg!=null?fmt(st.avg,2):'');add('平均抽出率',st.eyAvg!=null?fmt(st.eyAvg,1)+' %':'');
  let best='';
  if(st.best){const r=calc(st.best);best='<div class="sec"><h3>ベストレシピ <small>評価 '+st.best.rating+' / 9</small></h3><p class="mono" style="margin:0">'+esc(methodName(st.best.method))+' · '+fmt(st.best.dose,1)+' g → '+fmt(st.best.water,0)+' g · '+(r.ratio?'1:'+fmt(r.ratio,1)+' · ':'')+(st.best.temp!=null?fmt(st.best.temp,0)+'℃ · ':'')+esc(grindText(st.best))+(st.best.time!=null?' · '+fmtTime(st.best.time):'')+'</p>'
    +(demo?'':'<div class="btns" style="margin-top:8px"><button class="btn sm" data-act="dup-brew" data-id="'+esc(st.best.id)+'">このレシピで淹れる</button></div>')+'</div>';}
  const acts=demo?'<div class="btns"><button class="btn" data-act="close">閉じる</button></div>'
    :'<div class="btns"><button class="btn" data-act="bean-edit" data-id="'+esc(id)+'">編集</button><button class="btn danger" data-act="bean-del" data-id="'+esc(id)+'">削除</button><button class="btn ghost" data-act="close">閉じる</button></div><p class="hint">豆を削除しても、この豆で淹れた記録は残ります(豆は「未選択」表示になります)。</p>';
  const ring=rest!=null&&rest>=0?'<div class="ring" style="--c:'+(2*Math.PI*26).toFixed(1)+';--o:'+(2*Math.PI*26*(1-Math.min(rest,28)/28)).toFixed(1)+'"><svg viewBox="0 0 64 64"><circle class="bg" cx="32" cy="32" r="26"/><circle class="fg" cx="32" cy="32" r="26"/></svg><b><span>'+rest+'<small>日</small></span></b></div>':'';
  openSheet('<div class="sheet-head"><div><div class="eyebrow">豆'+(rest!=null?' · 焙煎後':'')+'</div><h2>'+esc(b.name)+'</h2></div>'+ring+'</div><dl class="kv">'+kv.join('')+'</dl>'+(b.notes?'<p style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(b.notes)+'</p>':'')+best+'<div style="margin-top:22px">'+acts+'</div>');
}
let beanReturn=false;
const BEAN_F=[['name','名前','text'],['roaster','ロースター','text'],['origin','産地','text'],['process','精製','text'],['roast','焙煎度','roast'],
  ['roastDate','焙煎日','date'],['boughtDate','購入日','date'],['weight','購入量 (g)','number'],['price','価格 (円)','number']];
function openBeanForm(id,fromForm,preset){
  if(isDemo()){leaveDemo();renderAll();}
  beanReturn=!!fromForm;
  const b=id?S.beans[id]:Object.assign({boughtDate:todayStr()},preset||{});
  const input=([k,label,type])=>{
    const v=b[k]==null?'':esc(b[k]);let el;
    if(type==='roast')el='<select id="b-roast"><option value="">不明</option>'+ROAST.map(r=>'<option value="'+r[0]+'"'+(b.roast===r[0]?' selected':'')+'>'+r[1]+' #'+r[0]+'</option>').join('')+'</select>';
    else el='<input type="'+type+'" id="b-'+k+'" value="'+v+'"'+(type==='number'?' inputmode="decimal"':'')+(k==='process'?' list="dl-proc"':'')+'>';
    return '<div class="field"><label for="b-'+k+'">'+label+'</label>'+el+'</div>';
  };
  openSheet('<div class="sheet-head"><h2>'+(id?'豆を編集':'豆を登録')+'</h2></div>'
    +'<form id="bf" class="stack" autocomplete="off" novalidate><input type="hidden" id="b-id" value="'+esc(id||'')+'">'
    +input(BEAN_F[0])+'<div class="grid g2">'+BEAN_F.slice(1).map(input).join('')+'</div>'
    +'<datalist id="dl-proc">'+PROCESS.map(p=>'<option value="'+p+'">').join('')+'</datalist>'
    +'<div class="field"><label for="b-notes">メモ</label><textarea id="b-notes" rows="2">'+esc(b.notes||'')+'</textarea></div>'
    +'<label class="check"><input type="checkbox" id="b-arch"'+(b.archived?' checked':'')+'> アーカイブ(選択肢に出さない)</label>'
    +'<div class="btns"><button type="submit" class="btn pri">保存</button><button type="button" class="btn" data-act="close">キャンセル</button></div></form>');
}
function saveBean(){
  if($('#sheet').hidden)return;
  const g=id=>$('#b-'+id).value,name=g('name').trim();
  if(!name){toast('豆の名前を入力してください');return;}
  const id=g('id')||uid(),old=S.beans[id]||{};
  const b=Object.assign({},old,{id,name,roaster:g('roaster').trim(),origin:g('origin').trim(),process:g('process').trim(),roast:num(g('roast')),
    roastDate:g('roastDate'),boughtDate:g('boughtDate'),weight:num(g('weight')),price:num(g('price')),notes:g('notes').trim(),archived:$('#b-arch').checked});
  if(!b.createdAt)b.createdAt=Date.now();
  put('bean',b);closeSheet();toast('豆を保存しました');
  if(beanReturn){fillBeanSelects(id);beanReturn=false;go('form');$('#f-bean').value=id;}
  else renderAll();
}
