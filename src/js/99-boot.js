/* =====================================================================
   起動
   ===================================================================== */
loadLocal();initForm();fillBeanSelects('');refreshDatalists();renderLog();setSync('local');setNavH();
$('#demo').hidden=!isDemo();
if(S.corrupt)toast('保存データが壊れていたため、別の場所に退避しました');
initRemote();
if(!window.claude&&'serviceWorker' in navigator&&/^https?:$/.test(location.protocol)){
  window.addEventListener('load',()=>{try{navigator.serviceWorker.register('sw.js').catch(()=>{});}catch(e){}});
}
