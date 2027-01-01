/* =====================================================================
   ストア(localStorage + Artifact の db 同期)
   ===================================================================== */
const LS_KEY='brewnote.v1',LS_DEMO='brewnote.demoOff';
const S={beans:{},brews:{},settings:{budget:0,temp:93,updatedAt:0},deleted:{}};
let memOnly=false,demoOff=false,lastRaw=null; /* lastRaw: このタブが最後に読み書きした保存内容 */
const remote={col:null,synced:false};
let syncState='local';

function loadLocal(){
  try{
    const raw=localStorage.getItem(LS_KEY);
    if(raw){
      let o=null;
      try{o=JSON.parse(raw);}catch(e){
        /* 壊れたデータは上書きする前に退避する */
        try{localStorage.setItem(LS_KEY+'.corrupt',raw);}catch(x){}
        S.corrupt=true;
      }
      if(o&&typeof o==='object'){
        const d=normStore(o);
        Object.assign(S.beans,d.bean);Object.assign(S.brews,d.brew);
        S.settings=Object.assign(S.settings,d.settings);S.deleted=d.deleted;lastRaw=raw;
      }
    }
    demoOff=localStorage.getItem(LS_DEMO)==='1';
  }catch(e){memOnly=true;}
}
function normStore(o){
  const r={bean:{},brew:{},settings:normSettings(o.settings),deleted:normDeleted(o.deleted)};
  records(o.beans).forEach(b=>{const n=normBean(b);if(n)r.bean[n.id]=n;});
  records(o.brews).forEach(b=>{const n=normBrew(b);if(n)r.brew[n.id]=n;});
  return r;
}
function parseStore(raw){try{const o=JSON.parse(raw);return o&&typeof o==='object'?normStore(o):null;}catch(e){return null;}}
/* 別のタブが保存した変更を取り込む。最後に見た内容(lastRaw)と比べ、相手が変えた分だけを反映する。
   両方のタブで変えた記録は、更新時刻の新しい方を残す。取り込んだら true */
function absorbLocal(){
  let raw=null;try{raw=localStorage.getItem(LS_KEY);}catch(e){return false;}
  if(!raw||raw===lastRaw)return false;
  const disk=parseStore(raw);if(!disk)return false;
  const base=(lastRaw&&parseStore(lastRaw))||{bean:{},brew:{}},at=x=>x?x.updatedAt||0:-1;
  ['bean','brew'].forEach(k=>{
    const st=store(k);
    new Set(Object.keys(disk[k]).concat(Object.keys(base[k]))).forEach(id=>{
      const key=k+'-'+id,d=disk[k][id],b=base[k][id],m=st[id];
      if(at(d)===at(b))return;                                  /* 相手は触れていない */
      const mine=at(m)!==at(b);                                 /* このタブでも変えた */
      if(d){if(!mine||at(d)>(m?at(m):S.deleted[key]||0)){st[id]=d;delete S.deleted[key];}}
      else if(m&&(!mine||(disk.deleted[key]||0)>=at(m)))delete st[id];
    });
  });
  Object.keys(disk.deleted).forEach(key=>{
    const i=key.indexOf('-');if(!store(key.slice(0,i))[key.slice(i+1)])S.deleted[key]=Math.max(S.deleted[key]||0,disk.deleted[key]);
  });
  if(disk.settings.updatedAt>(S.settings.updatedAt||0))S.settings=Object.assign({},S.settings,disk.settings);
  lastRaw=raw;return true;
}
window.addEventListener('storage',e=>{if(e.key===LS_KEY&&absorbLocal())renderAll();});
function saveLocal(){
  absorbLocal();                                                /* 先に保存した別のタブの記録を消さない */
  try{const raw=JSON.stringify({beans:S.beans,brews:S.brews,settings:S.settings,deleted:S.deleted});localStorage.setItem(LS_KEY,raw);lastRaw=raw;memOnly=false;}
  catch(e){memOnly=true;}
  setSync(syncState);
}
function setSync(s){
  syncState=s;const el=$('#sync');if(!el)return;
  const eff=memOnly&&s==='local'?'mem':s;
  const txt={local:'端末内',cloud:'同期済み',pending:'同期中',slow:'接続待ち',error:'同期エラー',mem:'保存不可'}[eff]||'';
  const tip={local:'この端末のブラウザ内に保存しています',cloud:'この端末とクラウドに保存しています',pending:'クラウドと同期中です',slow:'クラウドに接続できていません(端末内には保存済み)',error:'クラウド同期に失敗しました(端末内には保存済み)',mem:'ブラウザが保存を許可していません。設定からバックアップしてください'}[eff]||'';
  el.dataset.s=eff;el.title=tip;$('#sync-t').textContent=txt;
}
const chains={};
function enqueue(key,fn){chains[key]=(chains[key]||Promise.resolve()).then(fn).catch(e=>{console.warn('sync',e);setSync('error');});}
const plain=o=>JSON.parse(JSON.stringify(o));
function pushDoc(id,obj){if(remote.col)enqueue(id,()=>remote.col.doc(id).set(plain(obj)));}
function pushDelete(id){if(remote.col)enqueue(id,()=>remote.col.doc(id).delete());}
const store=k=>k==='bean'?S.beans:S.brews;
function put(kind,obj){
  obj.updatedAt=Date.now();store(kind)[obj.id]=obj;delete S.deleted[kind+'-'+obj.id];
  saveLocal();pushDoc(kind+'-'+obj.id,obj);
}
function del(kind,id){
  delete store(kind)[id];S.deleted[kind+'-'+id]=Date.now();saveLocal();pushDelete(kind+'-'+id);
}
function putSettings(){S.settings.updatedAt=Date.now();saveLocal();pushDoc('settings',S.settings);}

async function initRemote(){
  if(!(window.claude&&window.claude.use)){setSync('local');return;}
  try{
    const [db,user]=await Promise.all([window.claude.use('db'),window.claude.use('user')]);
    const uidv=user?await user.id():null;
    if(!db||!uidv){setSync('local');return;}
    remote.col=db.collection('data/users/'+uidv);
    setSync('pending');
    const slow=setTimeout(()=>setSync('slow'),10000);
    remote.col.onSnapshot(snap=>{clearTimeout(slow);onRemote(snap);},err=>{clearTimeout(slow);console.warn(err);setSync('error');remote.col=null;});
  }catch(e){console.warn(e);setSync('local');}
}
function onRemote(snap){
  const docs={};snap.docs.forEach(d=>{docs[d.id]=d.data();});
  let changed=false;const def=!snap.metadata.fromCache;
  Object.keys(docs).forEach(id=>{
    const d=docs[id];
    if(id==='settings'){const ns=normSettings(d);if(ns.updatedAt>(S.settings.updatedAt||0)){S.settings=Object.assign({},S.settings,ns);changed=true;}return;}
    const m=id.match(/^(bean|brew)-(.+)$/);if(!m||!okId(m[2]))return;
    const nd=(m[1]==='bean'?normBean:normBrew)(d);if(!nd||nd.id!==m[2])return;
    const st=store(m[1]),lid=m[2],tomb=S.deleted[id];
    if(tomb&&tomb>=nd.updatedAt){if(def)pushDelete(id);return;}
    if(!st[lid]||nd.updatedAt>(st[lid].updatedAt||0)){st[lid]=nd;delete S.deleted[id];changed=true;}
  });
  if(remote.synced){
    snap.docChanges().forEach(c=>{
      if(c.type!=='removed')return;const m=c.doc.id.match(/^(bean|brew)-(.+)$/);
      if(m&&store(m[1])[m[2]]){delete store(m[1])[m[2]];changed=true;}
    });
  }
  if(def&&!remote.synced){
    remote.synced=true;
    ['bean','brew'].forEach(k=>Object.keys(store(k)).forEach(id=>{
      const loc=store(k)[id],r=docs[k+'-'+id];
      if(!r||(loc.updatedAt||0)>(Number(r.updatedAt)||0))pushDoc(k+'-'+id,loc);
    }));
    const rs=docs.settings;if((S.settings.updatedAt||0)>((rs&&Number(rs.updatedAt))||0))pushDoc('settings',S.settings);
  }
  if(changed){saveLocal();renderAll();}
  setSync(def?'cloud':'pending');
}
