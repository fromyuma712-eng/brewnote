/* =====================================================================
   イベント
   ===================================================================== */
const armed=new WeakMap();
function arm(btn,label,fn){
  if(armed.get(btn)){armed.delete(btn);fn();return;}
  const orig=btn.textContent;btn.textContent=label;btn.classList.add('armed');armed.set(btn,true);
  setTimeout(()=>{if(armed.get(btn)){armed.delete(btn);btn.textContent=orig;btn.classList.remove('armed');}},4000);
}
document.addEventListener('click',e=>{
  const nav=e.target.closest('[data-tab]');
  if(nav){const t=nav.dataset.tab;if(t==='form'){if(formOpen)go('form');else openForm(null);}else go(t);return;}
  const el=e.target.closest('[data-act]');if(!el)return;
  const a=el.dataset.act,id=el.dataset.id;
  switch(a){
    case 'close':closeSheet();break;
    case 'start-real':leaveDemo();renderAll();toast('サンプルを閉じました');break;
    case 'new-brew':if(formOpen)go('form');else openForm(null);break;
    case 'back':go('log');break;
    case 'open-brew':openBrew(id);break;
    case 'edit-brew':closeSheet();openForm(S.brews[id],{keepId:true});break;
    case 'dup-brew':{closeSheet();const b=D().brews[id];if(b)openForm(b,{keepTime:false});break;}
    case 'del-brew':arm(el,'本当に削除',()=>{del('brew',id);closeSheet();renderAll();toast('削除しました');});break;
    case 'rate':{const n=+el.dataset.n;formRating=formRating===n?0:n;renderRate();break;}
    case 'ratio':{const d=num($('#f-dose').value);if(!d){toast('先に粉量を入れてください');break;}$('#f-water').value=Math.round(d*(+el.dataset.n));updateDiag();break;}
    case 'cat':pickCat=pickCat===el.dataset.cat?'':el.dataset.cat;renderPicker();break;
    case 'tag':{const k=el.dataset.key;if(formTags.has(k))formTags.delete(k);else formTags.add(k);renderPicker();break;}
    case 't-toggle':timerToggle();break;
    case 't-reset':timerReset();break;
    case 'p-add':addPour();break;
    case 'p-del':formPours.splice(+el.dataset.i,1);renderSteps();break;
    case 'form-cancel':formOpen=false;timerReset();go('log');break;
    case 'bean-new':openBeanForm(null,false);break;
    case 'bean-new-from-form':openBeanForm(null,true);break;
    case 'open-bean':openBean(id);break;
    case 'bean-edit':openBeanForm(id,false);break;
    case 'bean-del':arm(el,'本当に削除',()=>{del('bean',id);closeSheet();renderAll();toast('豆を削除しました');});break;
    case 'exp-json':exportJson();break;
    case 'exp-csv':exportCsv();break;
    case 'valve':setValve(el.dataset.v);break;
    case 'fav':{const b=S.brews[id];if(b){b.fav=!b.fav;put('brew',b);openBrew(id);renderLog();}break;}
    case 'fav-filter':F.fav=!F.fav;F.limit=LOG_PAGE;renderLogList();break;
    case 'more':F.limit+=LOG_PAGE;renderLogList();break;
    case 'bk-now':exportJson();$('#bk').hidden=true;break;
    case 'beans-sub':BV.sub=el.dataset.s;renderBeans();break;
    case 'cat-type':BV.type=el.dataset.t;renderCatalog();break;
    case 'cat-maker':BV.maker=el.dataset.m;renderCatalog();break;
    case 'cat-add':catAdd(id);break;
    case 'g-tab':G.tab=el.dataset.t;renderGuide();break;
    case 'g-rf':G.rf=el.dataset.f;gRecipes($('#g-body'));break;
    case 'diag-pick':G.diag=G.diag===el.dataset.k?'':el.dataset.k;gDiag($('#g-body'));break;
    case 'acc':{const a=el.closest('.acc');a.classList.toggle('open');G.open[a.dataset.k]=a.classList.contains('open');el.setAttribute('aria-expanded',a.classList.contains('open'));break;}
    case 'recipe-apply':{const r=RECIPES.find(x=>x.id===id);if(r){openForm({name:r.name,method:r.method,dose:r.dose,water:r.water,temp:r.temp,grind:r.grind,pours:r.pours,time:r.time},{recipe:true,keepTime:true});toast('レシピを入力しました');}break;}
    case 'wipe':arm(el,'本当にすべて削除',wipeAll);break;
  }
});
document.addEventListener('submit',e=>{
  e.preventDefault();
  if(e.target.id==='f')saveBrew();else if(e.target.id==='bf')saveBean();
});
document.addEventListener('input',e=>{
  const t=e.target;
  if(t.closest('#f')){updateDiag();if(t.dataset.cup)updateCup();}
  else if(t.id==='q'){F.q=t.value;F.limit=LOG_PAGE;renderLogList();}
  else if(t.id==='cq'){BV.q=t.value;renderCatalogList();}
  else if(t.closest('#v-guide'))updateCalc();
});
document.addEventListener('change',e=>{
  const t=e.target;
  if(t.id==='fb'){F.bean=t.value;F.limit=LOG_PAGE;renderLogList();}
  else if(t.id==='fm'){F.method=t.value;F.limit=LOG_PAGE;renderLogList();}
  else if(t.id==='fs'){F.sort=t.value;F.limit=LOG_PAGE;renderLogList();}
  else if(t.id==='cs'){BV.sort=t.value;renderCatalogList();}
  else if(t.id==='k-rec'){const r=RECIPES.find(x=>x.id===t.value);if(r)$('#k-rdose').value=r.dose;updateCalc();}
  else if(t.closest('#f')){if(t.id==='f-method'){if(t.value==='switch'&&!formPours.length)formValve='c';syncMethodUI();}updateDiag();if(t.dataset.cup)updateCup();}
  else if(t.id==='s-temp'){S.settings.temp=num(t.value)||93;putSettings();toast('保存しました');}
  else if(t.id==='s-budget'){S.settings.budget=num(t.value)||0;putSettings();toast('保存しました');}
  else if(t.id==='imp'&&t.files[0]){importJson(t.files[0]);t.value='';}
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!$('#sheet').hidden){closeSheet();return;}
  /* 入力欄の Enter で記録が保存されないようにする(注湯の累計欄だけは工程の追加) */
  const t=e.target;
  if(e.key==='Enter'&&!e.isComposing&&t.tagName==='INPUT'&&t.closest&&t.closest('#f')){e.preventDefault();if(t.id==='ps-w')addPour();}
});
function setNavH(){const n=$('#nav');document.documentElement.style.setProperty('--nav-h',getComputedStyle(n).position==='fixed'?n.offsetHeight+'px':'0px');}
let rz;window.addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{setNavH();if(TAB==='stats')renderStats();},150);});
