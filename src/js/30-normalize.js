/* =====================================================================
   取り込みデータの正規化(保存データ・クラウド同期・JSON 読み込みで共通)
   型・範囲・文字数を検査し、画面に出す値は必ずここを通す
   ===================================================================== */
const LIM={dose:1000,water:20000,tds:20,time:86400};
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const okId=id=>typeof id==='string'&&/^[\w-]{1,40}$/.test(id)&&!/^(__proto__|constructor|prototype)$/.test(id);
const nIn=(v,lo,hi)=>{const n=typeof v==='number'?v:(typeof v==='string'&&v.trim()!==''?Number(v):NaN);return isFinite(n)&&n>=lo&&n<=hi?n:null;};
const sIn=(v,max)=>typeof v==='string'?v.slice(0,max):'';
const dIn=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)?v:'';
function normBean(o){
  if(!o||typeof o!=='object'||!okId(o.id))return null;
  const name=sIn(o.name,100).trim();if(!name)return null;
  const roast=nIn(o.roast,0,100);
  return {id:o.id,name,roaster:sIn(o.roaster,100),origin:sIn(o.origin,100),region:sIn(o.region,100),producer:sIn(o.producer,100),variety:sIn(o.variety,100),process:sIn(o.process,100),
    altitude:nIn(o.altitude,0,9000),roast:ROAST.some(r=>r[0]===roast)?roast:null,roastDate:dIn(o.roastDate),boughtDate:dIn(o.boughtDate),
    weight:nIn(o.weight,0,100000),price:nIn(o.price,0,1e7),notes:sIn(o.notes,2000),archived:o.archived===true,
    createdAt:nIn(o.createdAt,0,1e15)||0,updatedAt:nIn(o.updatedAt,0,1e15)||0};
}
function normBrew(o){
  if(!o||typeof o!=='object'||!okId(o.id)||typeof o.ts!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(o.ts))return null;
  const dose=nIn(o.dose,0.01,LIM.dose),water=nIn(o.water,0.01,LIM.water);if(dose==null||water==null)return null;
  const pours=(Array.isArray(o.pours)?o.pours:[]).slice(0,100).map(p=>p&&typeof p==='object'?{t:nIn(p.t,0,LIM.time),w:nIn(p.w,0,LIM.water),v:p.v==='c'||p.v==='o'?p.v:undefined}:null).filter(p=>p&&p.t!=null&&p.w!=null);
  const tags=(Array.isArray(o.tags)?o.tags:[]).filter(k=>typeof k==='string'&&has(TAGS,k)).slice(0,60);
  const b={id:o.id,ts:o.ts.slice(0,16),beanId:okId(o.beanId)?o.beanId:'',method:typeof o.method==='string'&&has(METHODS,o.method)?o.method:'other',
    gear:sIn(o.gear,100),grinder:sIn(o.grinder,100),grind:sIn(o.grind,100),dose,water,temp:nIn(o.temp,0,100),time:nIn(o.time,0,LIM.time),pours,
    tds:nIn(o.tds,0,LIM.tds),yield:nIn(o.yield,0,LIM.water),rating:Math.round(nIn(o.rating,0,9)||0),tags,notes:sIn(o.notes,2000),fav:o.fav===true,
    createdAt:nIn(o.createdAt,0,1e15)||0,updatedAt:nIn(o.updatedAt,0,1e15)||0};
  if(o.cup&&typeof o.cup==='object'){const c={};CUP_ATTR.concat(CUP_CUPS).forEach(a=>{const v=nIn(o.cup[a[0]],0,10);if(v!=null)c[a[0]]=v;});c.taint=nIn(o.cup.taint,0,5)||0;c.fault=nIn(o.cup.fault,0,5)||0;b.cup=c;}
  return b;
}
const normSettings=o=>{o=o&&typeof o==='object'?o:{};return {budget:nIn(o.budget,0,1e7)||0,temp:nIn(o.temp,0,100)||93,lastBackup:nIn(o.lastBackup,0,1e15)||0,updatedAt:nIn(o.updatedAt,0,1e15)||0};};
const records=src=>Array.isArray(src)?src:(src&&typeof src==='object'?Object.values(src):[]);
function normDeleted(o){const r={};if(o&&typeof o==='object')Object.keys(o).forEach(k=>{const m=k.match(/^(bean|brew)-(.+)$/);const t=nIn(o[k],0,1e15);if(m&&okId(m[2])&&t!=null)r[k]=t;});return r;}
