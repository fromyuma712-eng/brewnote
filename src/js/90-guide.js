/* =====================================================================
   ガイド(レシピ・Tips・診断・計算機)
   ===================================================================== */
const G={tab:'recipes',rf:'all',open:{},diag:''};
function renderGuide(){
  const tabs=[['recipes','レシピ'],['tips','Tips'],['diag','味の診断'],['calc','計算機']];
  $('#v-guide').innerHTML='<h2>ガイド</h2>'
    +'<div class="subnav"><div class="seg scroll">'+tabs.map(t=>'<button type="button" data-act="g-tab" data-t="'+t[0]+'" aria-pressed="'+(G.tab===t[0])+'">'+t[1]+'</button>').join('')+'</div></div><div id="g-body"></div>';
  renderGuideBody();
}
function renderGuideBody(){const el=$('#g-body');if(G.tab==='recipes')gRecipes(el);else if(G.tab==='tips')gTips(el);else if(G.tab==='diag')gDiag(el);else gCalc(el);}
const srcLink=s=>'<a class="src" href="'+esc(s.u)+'" target="_blank" rel="noopener noreferrer">出典: '+esc(s.l)+'</a>';
function stepLine(r){return (r.pours||[]).map(p=>fmtTime(p.t)+' '+p.w+' g'+(p.v?(p.v==='c'?'(閉)':'(開)'):'')).join(' → ');}
function gRecipes(el){
  const fl=[['all','すべて'],['switch','ハリオ スイッチ'],['v60','V60']];
  const list=RECIPES.filter(r=>G.rf==='all'||r.method===G.rf);
  el.innerHTML='<div class="chips" style="margin:6px 0 4px">'+fl.map(f=>'<button type="button" class="chip'+(G.rf===f[0]?' on':'')+'" style="--h:195" data-act="g-rf" data-f="'+f[0]+'" aria-pressed="'+(G.rf===f[0])+'">'+f[1]+'</button>').join('')+'</div>'
    +list.map((r,i)=>'<article class="rcp" style="--i:'+i+'"><h3>'+esc(r.name)+'<span class="kind">'+esc(methodName(r.method))+'</span></h3>'
      +'<div class="spec">'+r.dose+' g → '+r.water+' g'+(r.ice?' + 氷 '+r.ice+' g':'')+' · 1:'+((r.water+(r.ice||0))/r.dose).toFixed(1)+(r.temp?' · '+r.temp+'℃':'')+' · '+esc(r.grind)+'</div>'
      +pourChart(r)+'<p>'+esc(r.desc)+'</p><div class="spec">'+esc(stepLine(r))+'</div><p class="hint">'+esc(r.note)+'</p>'
      +'<div class="btns"><button class="btn pri sm" data-act="recipe-apply" data-id="'+esc(r.id)+'">この条件で記録する</button>'+srcLink(r.src)+'</div></article>').join('');
}
function gTips(el){
  const groups=[];TIPS.forEach((t,i)=>{let g=groups.find(x=>x.n===t.g);if(!g){g={n:t.g,items:[]};groups.push(g);}g.items.push([t,i]);});
  el.innerHTML=groups.map(g=>'<div class="sec"><h3>'+esc(g.n)+'</h3>'+g.items.map(x=>{const t=x[0],k=x[1];
    return '<div class="acc'+(G.open[k]?' open':'')+'" data-k="'+k+'"><button type="button" data-act="acc" aria-expanded="'+(!!G.open[k])+'">'+esc(t.t)+'</button><div class="pnl"><div><p>'+esc(t.b)+'</p>'+srcLink(t.s)+'</div></div></div>';}).join('')+'</div>').join('')
    +'<div class="sec"><h3>用語</h3><dl class="gl">'+GLOSSARY.map(x=>'<dt>'+esc(x[0])+'</dt><dd>'+esc(x[1])+'</dd>').join('')+'</dl></div>';
}
function gDiag(el){
  const sel=DIAG.find(d=>d.k===G.diag);
  const last=Object.values(S.brews).filter(b=>calc(b).ey!=null&&golden(b,calc(b))).sort((a,b)=>b.ts<a.ts?-1:1)[0];
  el.innerHTML='<p class="lede">近い味を選びます。変えるのは一度に一つだけ。</p>'
    +'<div class="chips">'+DIAG.map(d=>'<button type="button" class="chip'+(G.diag===d.k?' on':'')+'" style="--h:195" data-act="diag-pick" data-k="'+d.k+'" aria-pressed="'+(G.diag===d.k)+'">'+esc(d.ja)+'</button>').join('')+'</div>'
    +(sel?'<div class="dres"><b>'+esc(sel.why)+'</b><span class="hint"> '+esc(sel.ey)+'</span><ul>'+sel.fix.map(f=>'<li>'+esc(f)+'</li>').join('')+'</ul></div>':'')
    +(last?'<div class="sec"><h3>直近の記録から</h3><p class="mono" style="margin:0">'+esc(fmtDate(last.ts).a)+' '+esc(beanLabel(last.beanId))+' · EY '+fmt(calc(last).ey,1)+'% · TDS '+fmt(last.tds,2)+'</p><p style="margin:6px 0 0">'+esc(advice(last,calc(last)))+'</p></div>':'');
}
function gCalc(el){
  el.innerHTML='<div class="sec" style="margin-top:8px"><h3>比率から湯量</h3><div class="grid g2"><div class="field"><label for="k-dose">粉量 (g)</label><input type="number" id="k-dose" inputmode="decimal" value="15"></div><div class="field"><label for="k-ratio">比率 1 : ?</label><input type="number" id="k-ratio" inputmode="decimal" step="0.5" value="16.5"></div></div><div class="calc-out" id="k-out1"></div></div>'
    +'<div class="sec"><h3>レシピの粉量換算</h3><div class="grid g2"><div class="field"><label for="k-rec">レシピ</label><select id="k-rec">'+RECIPES.map(r=>'<option value="'+r.id+'">'+esc(r.name)+'</option>').join('')+'</select></div><div class="field"><label for="k-rdose">換算後の粉量 (g)</label><input type="number" id="k-rdose" inputmode="decimal" value="'+RECIPES[0].dose+'"></div></div><div class="calc-out" id="k-out2"></div></div>';
  updateCalc();
}
function updateCalc(){
  if(G.tab!=='calc'||!$('#k-dose'))return;
  const d=num($('#k-dose').value),r=num($('#k-ratio').value);
  $('#k-out1').innerHTML=d>0&&r>0?'湯量 <b>'+fmt(d*r,0)+' g</b> · '+fmt(1000/r,1)+' g/L · '+(1000/r<STD.gplMin?'SCA の範囲より薄い':1000/r>STD.gplMax?'SCA の範囲より濃い':'SCA の範囲内(49.5–60.5 g/L)'):'粉量と比率を入力してください';
  const rc=RECIPES.find(x=>x.id===$('#k-rec').value),nd=num($('#k-rdose').value);
  $('#k-out2').innerHTML=rc&&nd>0?'倍率 ×'+(nd/rc.dose).toFixed(2)+' · 総湯量 <b>'+Math.round(rc.water*nd/rc.dose)+' g</b>'+(rc.ice?' · 氷 '+Math.round(rc.ice*nd/rc.dose)+' g':'')+'<br>'+(rc.pours||[]).map(p=>fmtTime(p.t)+' → '+Math.round(p.w*nd/rc.dose)+' g'+(p.v?(p.v==='c'?'(閉)':'(開)'):'')).join('<br>'):'粉量を入力してください';
}
