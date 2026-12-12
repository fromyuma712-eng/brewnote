/* =====================================================================
   記録フォーム
   ===================================================================== */
let formOpen=false,formId=null,formRating=0,formPours=[],formTags=new Set(),pickCat='';
const timer={run:false,t0:0,acc:0,iv:null,wl:null};
const elapsed=()=>timer.acc+(timer.run?(performance.now()-timer.t0)/1000:0);

const grindText=b=>[b.grinder,b.grind].filter(Boolean).join(' ');
function initForm(){
  $('#f-method').innerHTML=Object.keys(METHODS).map(k=>'<option value="'+k+'">'+METHODS[k].ja+'</option>').join('');
  $('#rate').innerHTML=[1,2,3,4,5,6,7,8,9].map(n=>'<button type="button" data-act="rate" data-n="'+n+'" aria-pressed="false">'+n+'</button>').join('');
  $('#ratio-chips').innerHTML=[15,16,16.5,17,18].map(n=>'<button type="button" class="chip" data-act="ratio" data-n="'+n+'" style="--h:195">1:'+n+'</button>').join('');
  const opt=(vals,fmtv)=>vals.map(v=>'<option value="'+v+'">'+fmtv(v)+'</option>').join('');
  const scale=[];for(let v=10;v>=6;v-=0.25)scale.push(v);
  const cupSel=(a,vals,f)=>'<div class="field"><label for="c-'+a[0]+'">'+a[1]+'</label><select id="c-'+a[0]+'" data-cup="1"><option value="">–</option>'+opt(vals,f)+'</select></div>';
  $('#cup-grid').innerHTML=CUP_ATTR.map(a=>cupSel(a,scale,v=>v.toFixed(2))).join('')+CUP_CUPS.map(a=>cupSel(a,[10,8,6,4,2,0],v=>v)).join('');
  ['taint','fault'].forEach(k=>{const el=$('#c-'+k);el.innerHTML=opt([0,1,2,3,4,5],v=>v);el.dataset.cup='1';});
}
function fillBeanSelects(sel){
  const cur=sel!=null?sel:$('#f-bean').value;
  const beans=Object.values(D().beans).filter(b=>!b.archived||b.id===cur).sort((a,b)=>(b.boughtDate||'')<(a.boughtDate||'')?-1:1);
  $('#f-bean').innerHTML='<option value="">(豆を選択しない)</option>'+beans.map(b=>'<option value="'+esc(b.id)+'">'+esc(b.name)+'</option>').join('');
  $('#f-bean').value=cur||'';
}
function refreshDatalists(){
  const grinds=Array.from(new Set(Object.values(D().brews).map(grindText).filter(Boolean)));
  $('#dl-grind').innerHTML=grinds.map(v=>'<option value="'+esc(v)+'">').join('');
}
function openForm(b,opts){
  opts=opts||{};
  if(isDemo()){leaveDemo();renderAll();}
  const v=b||{},edit=!!opts.keepId;
  formPlan=[];formId=edit?b.id:null;
  $('#form-title').textContent=edit?'記録を編集':(opts.recipe?'レシピから記録':(b?'同じレシピで記録':'新しい記録'));
  const set=(id,val)=>{$('#'+id).value=val==null?'':val;};
  set('f-ts',edit?v.ts:nowLocal());set('f-method',v.method||'v60');fillBeanSelects(v.beanId||'');
  set('f-dose',v.dose);set('f-water',v.water);set('f-temp',v.temp!=null?v.temp:S.settings.temp);
  set('f-time',edit||opts.keepTime?fmtTime(v.time).replace('–',''):'');
  set('f-grind',grindText(v));
  set('f-tds',edit?v.tds:'');set('f-yield',edit?v.yield:'');
  set('f-notes',edit?v.notes:(opts.recipe?'レシピ: '+v.name:''));
  formRating=edit?(v.rating||0):0;
  formTags=new Set(edit?(v.tags||[]):[]);
  formPours=(v.pours||[]).map(p=>({t:p.t,w:p.w,v:p.v}));
  const c=(edit&&v.cup)||{};
  $$('#cup-grid select').forEach(s=>{const x=c[s.id.slice(2)];s.value=x!=null?String(x):'';});
  set('c-taint',c.taint||0);set('c-fault',c.fault||0);
  timerReset();pickCat='';
  formValve=formPours.length&&formPours[0].v?formPours[0].v:(v.method==='switch'?'c':'o');
  $('#opt-timer').open=v.method==='switch'||formPours.length>0;
  $('#opt-meas').open=edit&&v.tds!=null;
  renderRate();renderPicker();renderSteps();updateDiag();updateCup();
  simReset();simSync();syncMethodUI();
  formOpen=true;go('form');
}
function renderRate(){$$('#rate button').forEach(b=>{const on=+b.dataset.n===formRating;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);});}
function renderPicker(){
  $('#tag-cats').innerHTML=WHEEL.map(c=>{
    const n=Array.from(formTags).filter(k=>k.indexOf(c.id+'.')===0).length;
    return '<button type="button" class="cat'+(pickCat===c.id?' on':'')+'" style="--h:'+c.h+'" data-act="cat" data-cat="'+c.id+'" aria-expanded="'+(pickCat===c.id)+'">'+esc(c.ja)+(n?'<b>'+n+'</b>':'')+'</button>';
  }).join('');
  const cat=WHEEL.find(c=>c.id===pickCat);
  const chipBtn=(key,ja,h)=>'<button type="button" class="chip'+(formTags.has(key)?' on':'')+'" style="--h:'+h+'" data-act="tag" data-key="'+key+'" aria-pressed="'+formTags.has(key)+'">'+esc(ja)+'</button>';
  $('#tag-panel').innerHTML=cat?cat.g.map(g=>'<div class="grp">'+(g.kids.length?'<div class="grp-t">'+esc(g.ja)+'</div>':'')+'<div class="chips">'+(g.kids.length?g.kids.map(k=>chipBtn(k.key,k.ja,cat.h)).join(''):chipBtn(g.key,g.ja,cat.h))+'</div></div>').join(''):'';
  $('#tag-sel').innerHTML=Array.from(formTags).map(tagChip).join('');
  $('#tag-n').textContent=formTags.size?formTags.size+' 件':'';
}
function renderSteps(){
  $('#steps').innerHTML=formPours.map((p,i)=>'<li><span>'+fmtTime(p.t)+(p.v?'<span class="vtag '+p.v+'">'+(p.v==='c'?'閉':'開')+'</span>':'')+' → '+fmt(p.w,0)+' g'+(i?'(+'+fmt(p.w-formPours[i-1].w,0)+')':'')+'</span><button type="button" class="btn sm ghost" data-act="p-del" data-i="'+i+'" aria-label="この工程を削除">削除</button></li>').join('');
}
function formData(){
  const g=id=>$('#'+id).value,n=id=>num(g(id));
  const b={id:formId||uid(),ts:g('f-ts')||nowLocal(),beanId:g('f-bean'),method:g('f-method'),grind:g('f-grind').trim(),grinder:'',
    dose:n('f-dose'),water:n('f-water'),temp:n('f-temp'),time:parseTime(g('f-time')),pours:formPours.slice(),
    tds:n('f-tds'),yield:n('f-yield'),rating:formRating,tags:Array.from(formTags),notes:g('f-notes').trim()};
  const c={};let any=false;
  $$('#cup-grid select').forEach(s=>{if(s.value!==''){c[s.id.slice(2)]=Number(s.value);any=true;}});
  const t=+g('c-taint'),f=+g('c-fault');
  if(any||t||f){c.taint=t;c.fault=f;b.cup=c;}
  return b;
}
function updateDiag(){
  const b=formData(),r=calc(b),g=golden(b,r);
  $('#ratio-out').textContent=r.ratio?'1:'+fmt(r.ratio,1)+' · '+fmt(r.gpl,1)+' g/L':'';
  $('#meas-s').textContent=r.ey!=null?'EY '+fmt(r.ey,1)+'%':'';
  let html='';
  if(g){
    const rows=g.filter(x=>x.s!=='na');
    if(rows.length)html+='<table>'+rows.map(x=>'<tr><th>'+x.k+'</th><td>'+esc(x.v)+'</td><td class="std">'+x.std+'</td><td class="st-'+x.s+'">'+SYM[x.s]+'</td></tr>').join('')+'</table>';
    if(r.est)html+='<p class="hint">* 抽出液量が空のため、湯量 − 粉量×2 で推定</p>';
    const a=advice(b,r);if(a)html+='<p class="adv">'+esc(a)+'</p>';
  }else if(r.ey!=null)html='<p class="hint">この抽出法は判定対象外です(抽出率 '+fmt(r.ey,1)+'%)</p>';
  $('#diag').innerHTML=html;
}
function updateCup(){
  const c=formData().cup,cs=cupScore(c);
  $('#cup-s').textContent=cs&&cs.complete?fmt(cs.score,2)+' 点':'';
  $('#cup-tot').textContent=!c?'':!cs.complete?'10 項目すべて入れると合計を表示します':'合計 '+fmt(cs.sum,2)+(cs.def?' − 欠点 '+cs.def:'')+' = '+fmt(cs.score,2)+' 点 / '+cs.grade;
}
/* タイマー */
function tickClock(){
  const e=elapsed();$('#clock').textContent=Math.floor(e/60)+':'+pad(Math.floor(e%60))+'.'+Math.floor((e*10)%10);
  updatePlan(e);
}
function timerToggle(){
  if(!timer.run){
    if(timer.acc===0&&formPours.length){formPlan=formPours.slice();formPours=[];planFired.clear();renderSteps();simReset();simSync();}
    timer.run=true;timer.t0=performance.now();$('#t-go').textContent='停止';
    timer.iv=setInterval(tickClock,100);vizKick();
    try{if(navigator.wakeLock)navigator.wakeLock.request('screen').then(l=>{timer.wl=l;}).catch(()=>{});}catch(e){}
  }else{
    timer.acc=elapsed();timer.run=false;clearInterval(timer.iv);$('#t-go').textContent='再開';
    try{if(timer.wl){timer.wl.release();timer.wl=null;}}catch(e){}
    $('#f-time').value=fmtTime(timer.acc);tickClock();updateDiag();
  }
}
function timerReset(){
  if(formPlan.length&&!formPours.length){formPours=formPlan.slice();renderSteps();}
  formPlan=[];planFired.clear();if($('#plan-next'))$('#plan-next').hidden=true;
  timer.run=false;timer.acc=0;clearInterval(timer.iv);
  try{if(timer.wl){timer.wl.release();timer.wl=null;}}catch(e){}
  $('#t-go').textContent='スタート';$('#clock').textContent='0:00.0';$('#ps-w').value='';simReset();simSync();if($('#viz'))vizRender();
}
function addPour(){
  const w=num($('#ps-w').value),t=elapsed();
  if(w==null){toast('注湯後の累計 g を入れてください');return;}
  if(t<=0){toast('先にタイマーを始めてください');return;}
  const st={t:Math.round(t),w:w};if(isSwitch())st.v=formValve;
  formPours.push(st);formPours.sort((x,y)=>x.t-y.t);
  $('#ps-w').value='';if(!(num($('#f-water').value)>=w))$('#f-water').value=w;
  renderSteps();updateDiag();simSync();vizKick();
}
/* ---- ブリュー・ビジュアライザ(注湯とバルブの動きの目安) ---- */
const sim={poured:0,served:0,raf:0,last:0};
let formValve='c',formPlan=[];const planFired=new Set();
function updatePlan(e){
  const el=$('#plan-next');if(!el)return;
  if(!formPlan.length){el.hidden=true;return;}
  const nx=formPlan.find(p=>p.t>e-0.4);el.hidden=false;
  if(!nx){el.textContent='ガイドの工程は完了です。落ちきるまで待ちます';el.classList.remove('now');return;}
  const dt=Math.max(0,nx.t-e);
  el.innerHTML='次 <b>'+fmtTime(nx.t)+'</b>('+(dt<1?'いま':'あと '+Math.ceil(dt)+' 秒')+') → '+nx.w+' g'+(nx.v?(nx.v==='c'?' / バルブ閉':' / バルブ開'):'');
  el.classList.toggle('now',dt<3);
  if(dt<=0.25&&!planFired.has(nx.t)){planFired.add(nx.t);try{if(navigator.vibrate)navigator.vibrate(150);}catch(x){}}
}
function isSwitch(){return $('#f-method').value==='switch';}
function valveClosed(){return isSwitch()&&formValve==='c';}
function simReset(){sim.poured=0;sim.served=0;}
function simSync(){sim.poured=formPours.length?formPours[formPours.length-1].w:0;if(sim.served>sim.poured)sim.served=sim.poured;}
function vizRender(){
  const maxW=Math.max(num($('#f-water').value)||0,sim.poured,150);
  const held=STD.retention*(num($('#f-dose').value)||0);
  const inD=Math.max(0,sim.poured-sim.served);
  const fD=Math.min(1,inD/(maxW*0.55)),fS=Math.min(1,sim.served/maxW);
  const dh=(88-18)*fD;$('#viz-dw').setAttribute('y',88-dh);$('#viz-dw').setAttribute('height',dh+1);
  const sh=(170-122)*fS;$('#viz-sw').setAttribute('y',170-sh);$('#viz-sw').setAttribute('height',sh+1);
  $('#viz-g').textContent=Math.round(sim.served)+' g';
  const open=!valveClosed();
  $('#viz-ball').classList.toggle('open',open);
  $('#viz-st').setAttribute('opacity',open&&inD-held>0.5?'0.95':'0');
}
function vizStep(dt){
  if(valveClosed())return;
  const held=STD.retention*(num($('#f-dose').value)||0),D=sim.poured-sim.served-held;
  if(D>0)sim.served=Math.min(sim.poured,sim.served+Math.min(D,D*dt/10+1.4*dt));
}
function vizLoop(ts){
  const dt=sim.last?Math.min(0.1,(ts-sim.last)/1000):0.016;sim.last=ts;
  vizStep(dt);vizRender();
  const held=STD.retention*(num($('#f-dose').value)||0);
  if(timer.run||(!valveClosed()&&sim.poured-sim.served-held>0.5))sim.raf=requestAnimationFrame(vizLoop);else{sim.raf=0;sim.last=0;}
}
function vizKick(){vizRender();if(!sim.raf)sim.raf=requestAnimationFrame(vizLoop);}
function renderValve(){
  const sw=isSwitch();$('#valve-row').hidden=!sw;
  $$('#valve-row button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===formValve));
}
function syncMethodUI(){renderValve();vizRender();}
function setValve(v){
  formValve=v;renderValve();
  if(timer.run&&isSwitch()){formPours.push({t:Math.round(elapsed()),w:sim.poured,v:v});formPours.sort((a,b)=>a.t-b.t);renderSteps();}
  vizKick();
}
function validBrew(b){
  if(!(b.dose>0&&b.water>0))return '粉量と湯量を入力してください';
  if(b.dose>LIM.dose||b.water>LIM.water)return '粉量は '+LIM.dose+' g、湯量は '+LIM.water+' g まで入力できます';
  if(b.temp!=null&&(b.temp<0||b.temp>100))return '湯温は 0〜100 ℃ で入力してください';
  if(b.tds!=null&&(b.tds<0||b.tds>LIM.tds))return 'TDS は 0〜'+LIM.tds+' % で入力してください';
  if(b.yield!=null&&(b.yield<0||b.yield>LIM.water))return '抽出液量が大きすぎます';
  if(b.time!=null&&(b.time<0||b.time>LIM.time))return '抽出時間は 24 時間以内で入力してください';
  return '';
}
function saveBrew(){
  if(!formOpen)return;                       /* 連打による二重保存を防ぐ */
  const b=Object.assign({},S.brews[formId]||{},formData()),err=validBrew(b);
  if(err){toast(err);return;}
  if(!b.createdAt)b.createdAt=Date.now();
  formOpen=false;put('brew',b);toast('保存しました');
  F.bean='';F.method='';F.q='';F.limit=LOG_PAGE;go('log');
}
