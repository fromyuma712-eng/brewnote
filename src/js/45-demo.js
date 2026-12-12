/* =====================================================================
   サンプルデータ(メモリ上のみ。保存しない)
   ===================================================================== */
function buildDemo(){
  const day=n=>{const d=new Date();d.setDate(d.getDate()-n);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());};
  const ts=(n,h,m)=>day(n)+'T'+pad(h)+':'+pad(m);
  const beans={
    d1:{id:'d1',name:'エチオピア イルガチェフェ G1',roaster:'サンプル焙煎所',origin:'エチオピア',region:'イルガチェフェ',producer:'',variety:'在来種',process:'ナチュラル',altitude:2000,roast:85,roastDate:day(16),boughtDate:day(14),weight:200,price:1900,notes:'',updatedAt:1},
    d2:{id:'d2',name:'コロンビア ウイラ',roaster:'サンプル焙煎所',origin:'コロンビア',region:'ウイラ',producer:'',variety:'カトゥーラ',process:'ウォッシュド',altitude:1750,roast:65,roastDate:day(30),boughtDate:day(28),weight:250,price:1650,notes:'',updatedAt:1}
  };
  const mk=(id,o)=>Object.assign({id,method:'v60',gear:'V60 02 / ペーパー',grinder:'C40',pours:[],tags:[],notes:'',updatedAt:1},o);
  const brews={
    e1:mk('e1',{ts:ts(13,8,10),beanId:'d1',dose:15,water:240,temp:90,grind:'22 クリック',time:140,tds:1.12,yield:205,rating:4,tags:['sour.citric','other.chemical'],notes:'酸が鋭く薄い。挽き目を細かくする。',pours:[{t:0,w:40},{t:45,w:140},{t:90,w:240}]}),
    e2:mk('e2',{ts:ts(11,8,5),beanId:'d1',dose:15,water:250,temp:92,grind:'20 クリック',time:165,tds:1.28,yield:218,rating:7,tags:['fruity.blueberry','sweet.honey'],notes:'甘さが出た。もう少し湯温を上げる。',pours:[{t:0,w:45},{t:45,w:150},{t:90,w:250}]}),
    e3:mk('e3',{ts:ts(8,7,50),beanId:'d1',dose:15,water:250,temp:93,grind:'19 クリック',time:170,tds:1.33,yield:216,rating:8,tags:['fruity.blueberry','floral.jasmine','fruity.citrus'],notes:'ベリーとジャスミン。クリーン。このレシピを基準にする。',pours:[{t:0,w:45},{t:45,w:150},{t:95,w:250}],
      cup:{fragrance:8,flavor:8.25,aftertaste:7.75,acidity:8.25,body:7.5,balance:8,overall:8.25,uniformity:10,clean:10,sweetness:10,taint:0,fault:0}}),
    e4:mk('e4',{ts:ts(5,7,45),beanId:'d1',dose:15,water:250,temp:96,grind:'17 クリック',time:200,tds:1.52,yield:212,rating:5,tags:['other.bitter','roasted.ashy'],notes:'挽き目を細かくしすぎて苦い。過抽出。',pours:[{t:0,w:45},{t:50,w:150},{t:100,w:250}]}),
    e5:mk('e5',{ts:ts(3,9,20),beanId:'d2',method:'kalita',gear:'カリタウェーブ 185',dose:16,water:260,temp:92,grind:'21 クリック',time:180,tds:1.31,yield:228,rating:7,tags:['sweet.caramelized','nutty.hazelnut'],notes:'キャラメルとヘーゼルナッツ。',pours:[{t:0,w:50},{t:40,w:160},{t:85,w:260}]}),
    e6:mk('e6',{ts:ts(1,7,40),beanId:'d1',dose:15,water:250,temp:93,grind:'19 クリック',time:168,tds:1.30,yield:219,rating:8,tags:['fruity.blueberry','floral.jasmine'],notes:'再現できた。',pours:[{t:0,w:45},{t:45,w:150},{t:95,w:250}]})
  };
  return {beans,brews};
}
const DEMO=buildDemo();
const isEmptyReal=()=>!Object.keys(S.beans).length&&!Object.keys(S.brews).length;
const isDemo=()=>!demoOff&&isEmptyReal();
const D=()=>isDemo()?DEMO:S;
function leaveDemo(){demoOff=true;try{localStorage.setItem(LS_DEMO,'1');}catch(e){}}
