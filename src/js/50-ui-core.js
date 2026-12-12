/* =====================================================================
   画面共通
   ===================================================================== */
let TAB='log';
function go(tab){
  TAB=tab;
  $$('.view').forEach(v=>{v.hidden=v.id!=='v-'+tab;});
  $$('#nav button').forEach(b=>{if(b.dataset.tab===tab)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
  $('.gear').classList.toggle('on',tab==='set');
  $('.app').dataset.view=tab;
  $('#fab-t').textContent=formOpen?'記録を続ける':'新しく記録';
  setNavH();
  const v=$('#v-'+tab);v.classList.remove('enter');void v.offsetWidth;v.classList.add('enter');
  clearTimeout(go.t);go.t=setTimeout(()=>v.classList.remove('enter'),1400);
  renderTab(tab);window.scrollTo(0,0);
}
function renderTab(t){
  if(t==='log')renderLog();else if(t==='beans')renderBeans();else if(t==='stats')renderStats();else if(t==='guide')renderGuide();else if(t==='set')renderSettings();
  $('#demo').hidden=!(isDemo()&&(t==='log'||t==='stats'));
}
function renderAll(){fillBeanSelects();renderTab(TAB);if(TAB!=='form')refreshDatalists();}
let toastT;
function toast(msg){const el=$('#toast');el.textContent=msg;el.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>{el.hidden=true;},2600);}
function tagChip(k){const t=TAGS[k];return t?'<span class="chip" style="--h:'+t.h+'">'+esc(t.ja)+'</span>':'';}
function methodName(m){return (METHODS[m]||{ja:'?'}).ja;}
function badgeHtml(label,s){return '<span class="badge '+s+'">'+esc(label)+'</span>';}
let sheetPushed=false,lastFocus=null;
function openSheet(html){
  lastFocus=document.activeElement;
  const b=$('#sheet-body');b.innerHTML=html;$('#sheet').hidden=false;b.scrollTop=0;
  b.setAttribute('tabindex','-1');try{b.focus({preventScroll:true});}catch(e){}
  document.body.style.overflow='hidden';
  /* 単体版は「戻る」操作でシートを閉じられるよう履歴を積む(Artifact 内では使わない) */
  if(!window.claude&&!sheetPushed){try{history.pushState({sheet:1},'');sheetPushed=true;}catch(e){}}
}
function closeSheet(fromPop){
  if($('#sheet').hidden)return;
  $('#sheet').hidden=true;$('#sheet-body').innerHTML='';document.body.style.overflow='';
  if(fromPop===true)sheetPushed=false;
  else if(sheetPushed){sheetPushed=false;try{history.back();}catch(e){}}
  try{if(lastFocus&&lastFocus.focus)lastFocus.focus({preventScroll:true});}catch(e){}
}
window.addEventListener('popstate',()=>{if(!$('#sheet').hidden)closeSheet(true);});
