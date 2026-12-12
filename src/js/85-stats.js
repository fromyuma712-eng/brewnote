/* =====================================================================
   分析
   ===================================================================== */
function renderStats(){
  const brews=Object.values(D().brews).sort((a,b)=>a.ts<b.ts?-1:1);
  const withEy=brews.filter(b=>{const r=calc(b);return r.ey!=null&&b.tds>0;});
  const ym=nowLocal().slice(0,7);
  const mon=brews.filter(b=>(b.ts||'').slice(0,7)===ym);
  const monCost=mon.map(b=>brewCost(b,D().beans[b.beanId])).filter(x=>x!=null);
  const bought=Object.values(D().beans).filter(b=>(b.boughtDate||'').slice(0,7)===ym&&b.price>0).reduce((a,b)=>a+b.price,0);
  const budget=S.settings.budget>0?S.settings.budget:0;
  let html='<h2>分析</h2>';
  html+='<div class="sec" style="margin-top:8px"><h3>抽出率 × 濃度 <small>'+withEy.length+' 件</small></h3>'
    +(withEy.length?'<div class="chart" id="ch-ctrl"></div><div class="legend"><span><i style="background:var(--ok)"></i>評価 7–9</span><span><i style="background:var(--warn)"></i>評価 5–6</span><span><i style="background:var(--bad)"></i>評価 1–4</span><span><i style="border:1.5px solid var(--ink-2)"></i>未評価</span><span>緑の枠 = Golden Cup</span></div><p class="hint">点線は濃度比 49.5 / 55 / 60.5 g/L の目安線です。</p>'
      :'<div class="empty"><p>TDS を入れた記録がまだありません。</p></div>')+'</div>';
  const rated=brews.filter(b=>b.rating>0).slice(-30);
  html+='<div class="sec"><h3>評価の推移 <small>直近 '+rated.length+' 件</small></h3>'+(rated.length>1?'<div class="chart" id="ch-trend"></div>':'<div class="empty"><p>評価が 2 件以上たまると推移を表示します。</p></div>')+'</div>';
  html+=heatmapHtml(brews);
  // 豆別
  const rows=Object.values(D().beans).map(b=>{const s=beanStats(b.id);return {b,s};}).filter(x=>x.s.brews.length).sort((a,b)=>b.s.brews.length-a.s.brews.length);
  html+='<div class="sec"><h3>豆別</h3>'+(rows.length?'<div class="tw"><table class="t"><thead><tr><th>豆</th><th class="r">杯数</th><th class="r">平均評価</th><th class="r">平均EY</th><th class="r">円/杯</th></tr></thead><tbody>'
    +rows.map(x=>'<tr><td>'+esc(x.b.name)+'</td><td class="r">'+x.s.brews.length+'</td><td class="r">'+fmt(x.s.avg,1)+'</td><td class="r">'+(x.s.eyAvg!=null?fmt(x.s.eyAvg,1)+'%':'–')+'</td><td class="r">'+(x.s.costAvg!=null?yen(x.s.costAvg):'–')+'</td></tr>').join('')+'</tbody></table></div>':'<div class="empty"><p>記録がありません。</p></div>')+'</div>';
  // 抽出法別
  const mm={};brews.forEach(b=>{(mm[b.method]=mm[b.method]||[]).push(b);});
  const mrows=Object.keys(mm).map(k=>({k,n:mm[k].length,avg:mean(mm[k].filter(b=>b.rating>0).map(b=>b.rating))})).sort((a,b)=>b.n-a.n);
  html+='<div class="sec"><h3>抽出法別</h3>'+(mrows.length?'<div class="tw"><table class="t"><thead><tr><th>抽出法</th><th class="r">杯数</th><th class="r">平均評価</th></tr></thead><tbody>'
    +mrows.map(x=>'<tr><td>'+esc(methodName(x.k))+'</td><td class="r">'+x.n+'</td><td class="r">'+fmt(x.avg,1)+'</td></tr>').join('')+'</tbody></table></div>':'<div class="empty"><p>記録がありません。</p></div>')+'</div>';
  // コスト
  html+='<div class="sec"><h3>今月のコスト</h3><dl class="kv"><dt>記録した杯数</dt><dd>'+mon.length+' 杯</dd>'
    +'<dt>消費額(粉量×g単価)</dt><dd>'+(monCost.length?yen(monCost.reduce((a,x)=>a+x,0)):'–')+'</dd>'
    +'<dt>1杯あたり</dt><dd>'+(monCost.length?yen(mean(monCost)):'–')+'</dd>'
    +'<dt>購入額(豆の購入日が今月)</dt><dd>'+(bought?yen(bought):'–')+'</dd>'
    +(budget?'<dt>月予算 '+yen(budget)+' に対する購入額</dt><dd>残 '+yen(budget-bought)+'</dd>':'')
    +'</dl></div>';
  $('#v-stats').innerHTML=html;
  drawCharts(withEy,rated);
}
function heatmapHtml(brews){
  const weeks=15,today=new Date();today.setHours(0,0,0,0);
  const start=new Date(today);start.setDate(start.getDate()-today.getDay()-(weeks-1)*7);
  const counts={};brews.forEach(b=>{const k=(b.ts||'').slice(0,10);counts[k]=(counts[k]||0)+1;});
  const key=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
  let cells='',days=0;
  for(let w=0;w<weeks;w++)for(let d=0;d<7;d++){
    const dt=new Date(start);dt.setDate(start.getDate()+w*7+d);
    if(dt>today){cells+='<i class="hm none"></i>';continue;}
    const c=counts[key(dt)]||0;if(c)days++;
    cells+='<i class="hm l'+Math.min(c,4)+'" style="--d:'+((w*7+d)*9)+'ms" title="'+key(dt)+' '+c+'杯"></i>';
  }
  let streak=0;const cur=new Date(today);if(!counts[key(cur)])cur.setDate(cur.getDate()-1);
  while(counts[key(cur)]){streak++;cur.setDate(cur.getDate()-1);}
  return '<div class="sec"><h3>記録カレンダー <small>直近 15 週</small></h3><div class="heat" role="img" aria-label="日ごとの杯数">'+cells+'</div>'
    +'<p class="hint">記録した日 '+days+' 日 · 連続 '+streak+' 日</p></div>';
}
function drawCharts(withEy,rated){
  const c1=$('#ch-ctrl');if(c1)c1.innerHTML=controlChart(withEy,c1.clientWidth||340);
  const c2=$('#ch-trend');if(c2)c2.innerHTML=trendChart(rated,c2.clientWidth||340);
}
function controlChart(list,W){
  const H=Math.round(Math.max(260,Math.min(400,W*0.8))),L=44,R=14,T=14,B=38;
  const x0=14,x1=26,y0=0.9,y1=1.7;
  const X=v=>L+(W-L-R)*(v-x0)/(x1-x0),Y=v=>H-B-(H-B-T)*(v-y0)/(y1-y0);
  let s='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="抽出率と濃度の散布図"><defs><clipPath id="clp"><rect x="'+L+'" y="'+T+'" width="'+(W-L-R)+'" height="'+(H-B-T)+'"/></clipPath></defs>';
  for(let v=14;v<=26;v+=2)s+='<line class="gr" x1="'+X(v)+'" x2="'+X(v)+'" y1="'+T+'" y2="'+(H-B)+'"/><text x="'+X(v)+'" y="'+(H-B+16)+'" text-anchor="middle">'+v+'</text>';
  [0.9,1.1,1.3,1.5,1.7].forEach(v=>{s+='<line class="gr" x1="'+L+'" x2="'+(W-R)+'" y1="'+Y(v)+'" y2="'+Y(v)+'"/><text x="'+(L-6)+'" y="'+(Y(v)+4)+'" text-anchor="end">'+v.toFixed(1)+'</text>';});
  s+='<rect class="gc" x="'+X(18)+'" y="'+Y(1.35)+'" width="'+(X(22)-X(18))+'" height="'+(Y(1.15)-Y(1.35))+'"/>';
  s+='<g clip-path="url(#clp)">';
  [STD.gplMin,55,STD.gplMax].forEach(g=>{const k=1/(1000/g-STD.retention);s+='<line class="ln" x1="'+X(x0)+'" y1="'+Y(x0*k)+'" x2="'+X(x1)+'" y2="'+Y(x1*k)+'"/>';});
  s+='</g>';
  [STD.gplMin,55,STD.gplMax].forEach(g=>{const k=1/(1000/g-STD.retention);const xe=Math.min(x1,y1/k);s+='<text x="'+(X(xe)-2)+'" y="'+(Y(xe*k)-5)+'" text-anchor="end">'+g+' g/L</text>';});
  s+='<line class="ax" x1="'+L+'" x2="'+(W-R)+'" y1="'+(H-B)+'" y2="'+(H-B)+'"/><line class="ax" x1="'+L+'" x2="'+L+'" y1="'+T+'" y2="'+(H-B)+'"/>';
  s+='<text x="'+(L+(W-L-R)/2)+'" y="'+(H-4)+'" text-anchor="middle">抽出率 EY (%)</text>';
  s+='<text transform="translate(12 '+(T+(H-B-T)/2)+') rotate(-90)" text-anchor="middle">TDS (%)</text>';
  s+='<text x="'+(X(22)-4)+'" y="'+(Y(1.35)-5)+'" text-anchor="end" style="fill:var(--ok)">Golden Cup</text>';
  s+='<text x="'+(L+6)+'" y="'+(H-B-8)+'">抽出不足</text><text x="'+(W-R-6)+'" y="'+(H-B-8)+'" text-anchor="end">過抽出</text>';
  list.forEach((b,ix)=>{
    const r=calc(b);if(r.ey<x0||r.ey>x1||b.tds<y0||b.tds>y1)return;
    const cls=!b.rating?'un':b.rating>=7?'hi':b.rating>=5?'mid':'lo';
    s+='<circle class="pt '+cls+'" style="--d:'+(0.3+ix*0.09).toFixed(2)+'s" cx="'+X(r.ey).toFixed(1)+'" cy="'+Y(b.tds).toFixed(1)+'" r="'+(cls==='un'?6:7)+'"><title>'+esc(fmtDate(b.ts).a+' '+beanLabel(b.beanId)+' EY '+fmt(r.ey,1)+'% TDS '+fmt(b.tds,2)+(b.rating?' 評価'+b.rating:''))+'</title></circle>';
  });
  return s+'</svg>';
}
function trendChart(list,W){
  const H=200,L=34,R=14,T=12,B=30,n=list.length;
  const X=i=>L+(W-L-R)*(n===1?0.5:i/(n-1)),Y=v=>H-B-(H-B-T)*(v-1)/8;
  let s='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="評価の推移">';
  [1,3,5,7,9].forEach(v=>{s+='<line class="gr" x1="'+L+'" x2="'+(W-R)+'" y1="'+Y(v)+'" y2="'+Y(v)+'"/><text x="'+(L-6)+'" y="'+(Y(v)+4)+'" text-anchor="end">'+v+'</text>';});
  s+='<line class="ax" x1="'+L+'" x2="'+(W-R)+'" y1="'+(H-B)+'" y2="'+(H-B)+'"/>';
  s+='<polyline class="line" pathLength="1" points="'+list.map((b,i)=>X(i).toFixed(1)+','+Y(b.rating).toFixed(1)).join(' ')+'"/>';
  list.forEach((b,i)=>{s+='<circle class="dot" style="--d:'+(0.4+i*0.05).toFixed(2)+'s" cx="'+X(i).toFixed(1)+'" cy="'+Y(b.rating).toFixed(1)+'" r="4.5"><title>'+esc(fmtDate(b.ts).a+' '+beanLabel(b.beanId)+' 評価'+b.rating)+'</title></circle>';});
  s+='<text x="'+L+'" y="'+(H-8)+'">'+esc(fmtDate(list[0].ts).a)+'</text><text x="'+(W-R)+'" y="'+(H-8)+'" text-anchor="end">'+esc(fmtDate(list[n-1].ts).a)+'</text>';
  return s+'</svg>';
}
