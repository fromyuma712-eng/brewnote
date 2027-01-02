/* =====================================================================
   ユーティリティ
   ===================================================================== */
const $=(s,el)=>(el||document).querySelector(s);
const $$=(s,el)=>Array.from((el||document).querySelectorAll(s));
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const num=v=>{if(v===''||v==null)return null;const n=parseFloat(v);return isNaN(n)?null:n;};
const fmt=(n,d)=>(n==null||isNaN(n))?'–':Number(n).toFixed(d==null?1:d);
const yen=n=>'¥'+Math.round(n).toLocaleString('ja-JP');
const pad=n=>String(n).padStart(2,'0');
const fmtTime=s=>{if(s==null||isNaN(s))return '–';s=Math.round(s);return Math.floor(s/60)+':'+pad(s%60);};
const fmtTimeFloor=s=>{s=Math.floor(s);return Math.floor(s/60)+':'+pad(s%60);};
const parseTime=t=>{if(t==null)return null;t=String(t).normalize('NFKC').trim();if(!t)return null;
  if(t.indexOf(':')>-1){const p=t.split(':');const m=parseFloat(p[0]),s=parseFloat(p[1]);if(isNaN(m)||isNaN(s))return null;return Math.round(m*60+s);}
  const n=parseFloat(t);return isNaN(n)?null:Math.round(n);};
const nowLocal=()=>{const d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+pad(d.getHours())+':'+pad(d.getMinutes());};
const toDate=ts=>new Date(ts);
const WD=['日','月','火','水','木','金','土'];
function fmtDate(ts){const d=toDate(ts);if(isNaN(d))return {a:'–',b:'',y:'',md:'–'};
  const y=d.getFullYear()!==new Date().getFullYear()?String(d.getFullYear()):'',md=pad(d.getMonth()+1)+'/'+pad(d.getDate());
  return {a:(y?y.slice(2)+'/':'')+md,y,md,b:WD[d.getDay()]+' '+pad(d.getHours())+':'+pad(d.getMinutes())};}
const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
const reduced=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
function countUp(el){
  const to=+el.dataset.n,d=+(el.dataset.d||0),pre=el.dataset.p||'';
  if(reduced||!isFinite(to)){el.textContent=pre+to.toFixed(d);return;}
  const t0=performance.now(),dur=750;
  (function f(t){const p=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-p,3);el.textContent=pre+(to*e).toFixed(d);if(p<1)requestAnimationFrame(f);})(t0);
}
const runCounts=root=>$$('[data-n]',root).forEach(countUp);
const todayStr=()=>nowLocal().slice(0,10);
