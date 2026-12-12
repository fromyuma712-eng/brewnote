/* =====================================================================
   計算
   ===================================================================== */
/* 濃度比・抽出率。EY(%) = TDS(%) × 抽出液量(g) ÷ 粉量(g) */
function calc(b){
  const r={};const dose=b.dose>0?b.dose:0,water=b.water>0?b.water:0;
  if(dose&&water){r.ratio=water/dose;r.gpl=dose/water*1000;}
  if(b.tds>0&&dose){
    let bev=b.yield>0?b.yield:0;r.est=false;
    if(!bev&&water){bev=water-STD.retention*dose;r.est=true;}
    if(bev>0){r.bev=bev;r.ey=b.tds*bev/dose;}
  }
  return r;
}
function band(v,lo,hi){return v==null?'na':v<lo?'low':v>hi?'high':'ok';}
/* Golden Cup 適合判定。対象外の抽出法は null */
function golden(b,r){
  const m=METHODS[b.method];if(!m||!m.g)return null;
  return [
    {k:'濃度比',v:r.gpl!=null?fmt(r.gpl,1)+' g/L':'–',std:'49.5–60.5 g/L',s:band(r.gpl,STD.gplMin,STD.gplMax)},
    {k:'湯温',v:b.temp!=null?fmt(b.temp,1)+' ℃':'–',std:'90–96 ℃',s:band(b.temp,STD.tMin,STD.tMax)},
    {k:'TDS',v:b.tds!=null?fmt(b.tds,2)+' %':'–',std:'1.15–1.35 %',s:band(b.tds,STD.tdsMin,STD.tdsMax)},
    {k:'抽出率',v:r.ey!=null?fmt(r.ey,1)+' %'+(r.est?'*':''):'–',std:'18–22 %',s:band(r.ey,STD.eyMin,STD.eyMax)}
  ];
}
const SYM={ok:'● 範囲内',low:'▼ 低い',high:'▲ 高い',na:'○ 未計測'};
function advice(b,r){
  if(r.ey==null)return '';
  if(r.ey<STD.eyMin)return '抽出不足の傾向(酸っぱい・薄い・水っぽい)。挽き目を細かく、湯温を上げる、抽出時間を延ばす、のうち一つだけ変えて比較する。';
  if(r.ey>STD.eyMax)return '過抽出の傾向(苦い・渋い・ドライ)。挽き目を粗く、湯温を下げる、抽出時間を縮める、のうち一つだけ変えて比較する。';
  if(b.tds<STD.tdsMin)return '抽出率は範囲内で濃度が低い。粉量を増やす(湯量比を下げる)。';
  if(b.tds>STD.tdsMax)return '抽出率は範囲内で濃度が高い。粉量を減らす(湯量比を上げる)か、抽出後に加水する。';
  return '抽出率・濃度ともに範囲内。味の好みで微調整する。';
}
/* SCA カッピング(2004)。合計 = 10 項目の和 − 欠点(テイント×2 + フォルト×4) */
function cupScore(c){
  if(!c)return null;
  const keys=CUP_ATTR.concat(CUP_CUPS).map(a=>a[0]);
  if(keys.some(k=>c[k]==null||c[k]===''))return {complete:false};
  const sum=keys.reduce((a,k)=>a+Number(c[k]),0);
  const def=(Number(c.taint)||0)*2+(Number(c.fault)||0)*4;
  const score=sum-def;
  const grade=score>=90?'Outstanding':score>=85?'Excellent':score>=80?'Very Good':'スペシャルティ未満(80 点未満)';
  return {complete:true,sum,def,score,grade};
}
function beanCostPerG(bean){return bean&&bean.price>0&&bean.weight>0?bean.price/bean.weight:null;}
function brewCost(b,bean){const c=beanCostPerG(bean);return c!=null&&b.dose>0?b.dose*c:null;}
function daysBetween(a,b){const x=new Date(a),y=new Date(b);if(isNaN(x)||isNaN(y))return null;
  const d1=new Date(x.getFullYear(),x.getMonth(),x.getDate()),d2=new Date(y.getFullYear(),y.getMonth(),y.getDate());return Math.round((d2-d1)/864e5);}

/* カタログ商品の 1 杯あたり価格。ドリップバッグ・インスタントは杯数で割り、豆・粉は 15 g で計算する */
const CUP_G=15;
function catPerCup(c){
  if(!(c.price>0))return null;
  if(c.type==='豆'||c.type==='粉')return c.g>0?c.price/c.g*CUP_G:null;
  return c.cups>0?c.price/c.cups:null;
}
