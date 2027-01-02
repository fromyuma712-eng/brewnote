/* =====================================================================
   ログ
   ===================================================================== */
const LOG_PAGE=100;
const F={q:'',bean:'',method:'',sort:'new',fav:false,limit:LOG_PAGE};
function beanLabel(id){const b=D().beans[id];return b?b.name:'(豆未選択)';}
function filteredBrews(){
  let list=Object.values(D().brews);
  const q=F.q.trim().toLowerCase();
  if(F.bean)list=list.filter(b=>b.beanId===F.bean);
  if(F.fav)list=list.filter(b=>b.fav);
  if(F.method)list=list.filter(b=>b.method===F.method);
  if(q)list=list.filter(b=>{
    const hay=[beanLabel(b.beanId),b.notes,b.gear,b.grinder,methodName(b.method)].concat((b.tags||[]).map(k=>TAGS[k]?TAGS[k].ja:'')).join(' ').toLowerCase();
    return hay.indexOf(q)>-1;
  });
  const ey=b=>{const r=calc(b);return r.ey==null?-1:r.ey;};
  const sorts={new:(a,b)=>b.ts<a.ts?-1:1,old:(a,b)=>a.ts<b.ts?-1:1,rate:(a,b)=>(b.rating||0)-(a.rating||0)||(b.ts<a.ts?-1:1),ey:(a,b)=>ey(b)-ey(a)};
  return list.sort(sorts[F.sort]||sorts.new);
}
/* 「今日」「昨日」など、日付の相対表示 */
function relDay(ts){
  const n=daysBetween(ts.slice(0,10),todayStr());
  return n===0?'今日':n===1?'昨日':n===2?'一昨日':(n!=null&&n>2&&n<=6)?n+'日前':fmtDate(ts).a;
}
/* ホームの「前回」カード: ワンタップで同じレシピを淹れる */
function renderHero(){
  const el=$('#hero'),b=Object.values(D().brews).sort((x,y)=>y.ts<x.ts?-1:1)[0];
  if(!b){
    el.innerHTML='<div class="hero empty-hero"><h2>最初の一杯を記録しましょう</h2><p>粉量・湯量・湯温を入れるだけ。味は後から足せます。</p><button type="button" class="btn pri lg" data-act="new-brew">新しく記録</button></div>';
    return;
  }
  const bean=D().beans[b.beanId],r=calc(b),g=golden(b,r);
  const recipe=[fmt(b.dose,1)+' g → '+fmt(b.water,0)+' g',r.ratio?'1:'+fmt(r.ratio,1):null,b.temp!=null?fmt(b.temp,0)+'℃':null,b.time!=null?fmtTime(b.time):null].filter(Boolean).join(' · ');
  const badges=[];
  if(r.ey!=null)badges.push(badgeHtml('EY '+fmt(r.ey,1)+'%'+(r.est?'*':''),g?band(r.ey,STD.eyMin,STD.eyMax):'na'));
  const tag=(b.tags||[]).slice(0,2).map(tagChip).join('');
  el.innerHTML='<div class="hero">'
    +'<button type="button" class="hero-top row-reset" data-act="open-brew" data-id="'+esc(b.id)+'"><div><div class="eyebrow">前回 · '+esc(relDay(b.ts)+' '+b.ts.slice(11,16))+'</div><div class="hero-name">'+esc(bean?bean.name:'(豆未選択)')+'</div></div><div class="hero-score">'+(b.rating||'–')+'</div></button>'
    +'<div class="hero-recipe">'+esc(recipe)+'</div>'
    +((badges.length||tag)?'<div class="hero-badges">'+badges.join('')+tag+'</div>':'')
    +(isDemo()?'<button type="button" class="btn pri lg" data-act="start-real">自分の記録を始める</button>':'<button type="button" class="btn pri lg" data-act="dup-brew" data-id="'+esc(b.id)+'">同じレシピで淹れる</button>')
    +'</div>';
}
function renderLog(){
  const sel=(id,opts,val,first)=>{$(id).innerHTML='<option value="">'+first+'</option>'+opts.map(o=>'<option value="'+esc(o[0])+'"'+(o[0]===val?' selected':'')+'>'+esc(o[1])+'</option>').join('');};
  sel('#fb',Object.values(D().beans).map(b=>[b.id,b.name]),F.bean,'全ての豆');
  sel('#fm',Object.keys(METHODS).map(k=>[k,METHODS[k].ja]),F.method,'全抽出法');
  const filtering=!!(F.q.trim()||F.bean||F.method||F.fav);
  $('#find').hidden=!filtering&&Object.keys(D().brews).length<6;
  renderHero();renderSummary();renderLogList();
}
function renderSummary(){
  const all=Object.values(D().brews),ym=nowLocal().slice(0,7);
  const mon=all.filter(b=>(b.ts||'').slice(0,7)===ym);
  const rated=mon.map(b=>b.rating).filter(x=>x>0);
  const costs=mon.map(b=>brewCost(b,D().beans[b.beanId])).filter(x=>x!=null);
  const parts=['<span>今月 <b data-n="'+mon.length+'">'+mon.length+'</b> 杯</span>'];
  if(rated.length)parts.push('<span>平均評価 <b data-n="'+mean(rated).toFixed(1)+'" data-d="1">'+fmt(mean(rated),1)+'</b></span>');
  if(costs.length)parts.push('<span>平均コスト <b data-n="'+Math.round(mean(costs))+'" data-p="¥">'+yen(mean(costs))+'</b>/杯</span>');
  $('#log-sum').innerHTML=parts.join('');runCounts($('#log-sum'));
  /* バックアップの案内(実データが5件以上で、14日以上書き出していない場合) */
  const bk=$('#bk'),last=S.settings.lastBackup||0,real=Object.keys(S.brews).length;
  const days=last?Math.floor((Date.now()-last)/864e5):null;
  const need=!isDemo()&&real>=5&&(days==null||days>=14);
  bk.hidden=!need;
  if(need)$('#bk-t').textContent=days==null?'まだバックアップがありません。端末のデータが消えても戻せるよう、JSON を書き出してください。':'最後のバックアップから '+days+' 日経っています。';
}
function renderLogList(){
  const box=$('#log-list'),filtering=!!(F.q.trim()||F.bean||F.method||F.fav);
  let list=filteredBrews();
  if(!filtering&&F.sort==='new')list=list.slice(1);          /* 最新の 1 件は「前回」カードに出ている */
  $('#ff').setAttribute('aria-pressed',F.fav);
  $('#list-head').hidden=!filtering&&!list.length;
  if(!list.length){
    box.innerHTML=filtering?'<div class="empty"><p><b>条件に合う記録がありません</b></p></div>':'';
    return;
  }
  const shown=list.slice(0,F.limit);
  box.innerHTML=shown.map((b,i)=>{
    const bean=D().beans[b.beanId],r=calc(b),g=golden(b,r),d=fmtDate(b.ts);
    const recipe=[fmt(b.dose,1)+' g → '+fmt(b.water,0)+' g',r.ratio?'1:'+fmt(r.ratio,1):null,b.temp!=null?fmt(b.temp,0)+'℃':null,b.time!=null?fmtTime(b.time):null].filter(Boolean).join(' · ');
    const badges=[];
    if(r.ey!=null)badges.push(badgeHtml('EY '+fmt(r.ey,1)+'%'+(r.est?'*':''),g?band(r.ey,STD.eyMin,STD.eyMax):'na'));
    if(b.tds!=null)badges.push(badgeHtml('TDS '+fmt(b.tds,2),g?band(b.tds,STD.tdsMin,STD.tdsMax):'na'));
    const cs=cupScore(b.cup);if(cs&&cs.complete)badges.push(badgeHtml('SCA '+fmt(cs.score,2),'na'));
    const tags=(b.tags||[]).slice(0,4).map(tagChip).join('');
    return '<button type="button" class="row" style="--i:'+i+'" data-act="open-brew" data-id="'+esc(b.id)+'">'
      +'<div class="d">'+(d.y?'<i>'+d.y+'</i>':'')+'<b>'+esc(d.md)+'</b>'+esc(d.b)+'</div>'
      +'<div><div class="t">'+esc(bean?bean.name:'(豆未選択)')+'<small>'+esc(methodName(b.method))+'</small>'+(b.fav?'<span class="star" aria-label="お気に入り">★</span>':'')+'</div><div class="rc">'+esc(recipe)+'</div></div>'
      +'<div class="rt">'+(b.rating?b.rating:'–')+'<small>/ 9</small></div>'
      +((badges.length||tags)?'<div class="meta">'+badges.join('')+tags+'</div>':'')
      +'</button>';
  }).join('')+(list.length>shown.length?'<div class="btns" style="justify-content:center;padding:16px 0"><button type="button" class="btn" data-act="more">さらに表示(残り '+(list.length-shown.length)+' 件)</button></div>':'');
}

/* 詳細シート */
function pourChart(b){
  const p=(b.pours||[]).slice().sort((x,y)=>x.t-y.t);if(!p.length)return '';
  const W=320,H=140,L=34,R=10,T=12,B=26;
  const tmax=Math.max.apply(null,p.map(x=>x.t).concat([b.time||0,30])),wmax=Math.max.apply(null,p.map(x=>x.w).concat([b.water||0]));
  const X=t=>L+(W-L-R)*t/tmax,Y=w=>H-B-(H-B-T)*w/wmax;
  const pts=[[0,0]].concat(p.map(x=>[x.t,x.w]));
  let path='M'+X(0).toFixed(1)+' '+Y(0).toFixed(1);
  for(let i=1;i<pts.length;i++){path+=' L'+X(pts[i][0]).toFixed(1)+' '+Y(pts[i-1][1]).toFixed(1)+' L'+X(pts[i][0]).toFixed(1)+' '+Y(pts[i][1]).toFixed(1);}
  const endT=Math.max(b.time||0,p[p.length-1].t);
  if(endT>p[p.length-1].t)path+=' L'+X(endT).toFixed(1)+' '+Y(p[p.length-1].w).toFixed(1);
  const hasValve=p.some(x=>x.v);
  let shade='';
  if(hasValve){p.forEach((x,i)=>{if(x.v!=='c')return;const t1=i<p.length-1?p[i+1].t:endT;if(t1>x.t)shade+='<rect class="vc" x="'+X(x.t).toFixed(1)+'" y="'+T+'" width="'+(X(t1)-X(x.t)).toFixed(1)+'" height="'+(H-B-T)+'"/>';});}
  const yt=[0,Math.round(wmax/2),Math.round(wmax)];
  return '<div class="chart"><svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="注湯の累計グラフ">'
    +yt.map(v=>'<line class="gr" x1="'+L+'" x2="'+(W-R)+'" y1="'+Y(v)+'" y2="'+Y(v)+'"/><text x="'+(L-4)+'" y="'+(Y(v)+4)+'" text-anchor="end">'+v+'</text>').join('')
    +shade
    +'<line class="ax" x1="'+L+'" x2="'+(W-R)+'" y1="'+(H-B)+'" y2="'+(H-B)+'"/>'
    +[0,0.5,1].map(f=>'<text x="'+X(tmax*f)+'" y="'+(H-8)+'" text-anchor="'+(f===0?'start':f===1?'end':'middle')+'">'+fmtTime(tmax*f)+'</text>').join('')
    +'<path class="line" pathLength="1" d="'+path+'"/>'
    +pts.slice(1).map((q,i)=>'<circle class="dot" style="--d:'+(0.5+i*0.12).toFixed(2)+'s" cx="'+X(q[0]).toFixed(1)+'" cy="'+Y(q[1]).toFixed(1)+'" r="3.5"/>').join('')
    +'</svg>'+(hasValve?'<div class="legend"><span><i style="background:var(--accent);opacity:.3;border-radius:2px"></i>バルブ閉(浸漬)</span><span>白地=開(ドリップ)</span></div>':'')+'</div>';
}
function openBrew(id){
  const b=D().brews[id];if(!b)return;
  const bean=D().beans[b.beanId],r=calc(b),g=golden(b,r),d=fmtDate(b.ts),demo=isDemo();
  const cost=brewCost(b,bean);
  const rest=bean&&bean.roastDate?daysBetween(bean.roastDate,b.ts):null;
  const kv=[];
  const add=(k,v)=>{if(v!=null&&v!=='')kv.push('<dt>'+k+'</dt><dd>'+v+'</dd>');};
  add('抽出法',esc(methodName(b.method)));add('挽き目',esc(grindText(b)));
  add('粉量 / 湯量',fmt(b.dose,1)+' g / '+fmt(b.water,0)+' g'+(r.ratio?'(1:'+fmt(r.ratio,1)+')':''));
  add('湯温',b.temp!=null?fmt(b.temp,1)+' ℃':'');add('抽出時間',b.time!=null?fmtTime(b.time):'');
  add('焙煎後日数',rest!=null?rest+' 日':'');add('このカップの豆代',cost!=null?yen(cost):'');
  let diag='';
  if(g){
    diag='<div class="sec"><h3>Golden Cup 基準</h3><div class="diag" style="margin-top:0"><table>'+g.map(x=>'<tr><th>'+x.k+'</th><td>'+esc(x.v)+'</td><td class="std">'+x.std+'</td><td class="st-'+x.s+'">'+SYM[x.s]+'</td></tr>').join('')+'</table>'
      +(r.est?'<p class="hint">* 抽出液量が未入力のため推定値(湯量 − 粉量×2)で計算。</p>':'')
      +'<p class="adv">'+esc(advice(b,r))+'</p></div></div>';
  }else if(r.ey!=null){
    diag='<div class="sec"><h3>計測値</h3><p class="mono">TDS '+fmt(b.tds,2)+' % · EY '+fmt(r.ey,1)+' %'+(r.est?'*':'')+'</p><p class="hint">この抽出法は Golden Cup 基準の対象外のため、判定は行いません。</p></div>';
  }
  const cs=cupScore(b.cup);let cup='';
  if(cs&&cs.complete){
    cup='<div class="sec"><h3>SCA カッピング</h3><p class="mono" style="margin:0">'+fmt(cs.sum,2)+(cs.def?' − 欠点 '+cs.def:'')+' = <b>'+fmt(cs.score,2)+'</b> 点(<span style="font-family:var(--font-body)">'+esc(cs.grade)+'</span>)</p>'
      +'<dl class="kv" style="margin-top:8px">'+CUP_ATTR.concat(CUP_CUPS).map(a=>'<dt>'+a[1]+'</dt><dd>'+fmt(b.cup[a[0]],2)+'</dd>').join('')+'</dl></div>';
  }
  const steps=(b.pours||[]).length?'<div class="sec"><h3>注湯</h3>'+pourChart(b)+'<ul class="steps">'+b.pours.map((p,i)=>'<li><span>'+fmtTime(p.t)+(p.v?'<span class="vtag '+p.v+'">'+(p.v==='c'?'閉':'開')+'</span>':'')+'</span><span>'+fmt(p.w,0)+' g'+(i?'(+'+fmt(p.w-b.pours[i-1].w,0)+')':'')+'</span></li>').join('')+'</ul></div>':'';
  const tags=(b.tags||[]).length?'<div class="chips" style="margin-top:10px">'+b.tags.map(tagChip).join('')+'</div>':'';
  const acts=demo?'<div class="btns"><button class="btn" data-act="close">閉じる</button></div>'
    :'<div class="btns"><button class="btn pri" data-act="dup-brew" data-id="'+esc(id)+'">同じレシピで淹れる</button><button class="btn" data-act="fav" data-id="'+esc(id)+'">'+(b.fav?'★ お気に入り解除':'☆ お気に入り')+'</button><button class="btn" data-act="edit-brew" data-id="'+esc(id)+'">編集</button><button class="btn danger" data-act="del-brew" data-id="'+esc(id)+'">削除</button><button class="btn ghost" data-act="close">閉じる</button></div>';
  openSheet('<div class="sheet-head"><div><div class="eyebrow">'+esc(d.a+' '+d.b)+'</div><h2>'+esc(bean?bean.name:'(豆未選択)')+'</h2></div><div class="big-ratio">'+(b.rating?b.rating:'–')+'<small>/ 9</small></div></div>'
    +'<dl class="kv">'+kv.join('')+'</dl>'+tags+diag+steps+cup
    +(b.notes?'<div class="sec"><h3>メモ</h3><p style="margin:0;white-space:pre-wrap;overflow-wrap:anywhere">'+esc(b.notes)+'</p></div>':'')
    +'<div style="margin-top:22px">'+acts+'</div>');
}
