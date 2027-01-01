import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.setInterval=()=>0; // cloud.js starts a badge timer on import
globalThis.localStorage??={getItem:()=>null,setItem(){}};
const {leverageOf,exposure,cashView,drift,heldSince,overLimit,plans}=await import('../src/checkup.js');
const {maskText}=await import('../src/privacy.js');
const M='메리츠증권',stock=(name,ticker,qty,cur,o={})=>({id:ticker,name,ticker,qty,cur,avg:cur,acct:M,curr:'USD',tag:'',...o});
const state=(stocks,o={})=>({stocks,rate:1000,cash:{[M]:{USD:100,KRW:50000},ISA:{USD:0,KRW:0}},txns:[],extras:{},...o});
test('multiple and original stock are read from real product names, and the owner can correct them',()=>{
  const L=(name,ticker,ex)=>{const {factor,under}=leverageOf({name,ticker},{extras:ex});return [factor,under];};
  assert.deepEqual(L('디렉시온 애플(AAPL) -1X','AAPD'),[-1,'AAPL']);assert.deepEqual(L('레버리지셰어즈 앤트로픽(ANT) -1X','X'),[-1,'ANT']);
  assert.deepEqual(L('MICROSECTORS GOLD MINERS 3X ETN','GDXU'),[3,'GDX']);assert.deepEqual(L('BITCOIN 2X','BITX'),[2,'BTC-USD']);
  assert.deepEqual(L('Direxion GOOGL 2X','GGLL'),[2,'GOOGL']);assert.deepEqual(L('ProShares QQQ 3X','TQQQ'),[3,'QQQ']);assert.deepEqual(L('KODEX 200선물인버스2X','252670'),[-2,'']);assert.deepEqual(L('KODEX 레버리지','122630'),[2,'']);
  for(const n of ['SPDR S&P500 (SPYM)','iShares Short Treasury Bond','INVESCO QQQ...','ISHARES 0-3M TREASURY BOND','KODEX 미국배당커버드콜액티브','CME Group'])assert.equal(L(n,'Z')[0],1,n);
  assert.deepEqual(L('BITCOIN 2X','BITX',{'factor:BITX':{x:1.5,under:'IBIT'}}),[1.5,'IBIT']);assert.equal(L('BITCOIN 2X','BITX',{'factor:BITX':{x:1.5,deleted:true}})[0],2);
});
test('3x counts three times, −1x counts against, cash-like funds do not count',()=>{
  const x=exposure(state([stock('에이','AAA',1,100),stock('금광 3X','GDXU',1,10),stock('비 -1X','BBB',1,20),stock('국채','SGOV',1,500)]));
  assert.deepEqual([x.put,x.up,x.down,x.net],[130000,130000,20000,110000]);assert.deepEqual(x.multiples.map(m=>m.ticker),['GDXU','BBB']);assert.equal(x.total,780000);
});
test('cash at a glance adds cash-like funds and uses the ISA settlement once',()=>{
  const c=cashView(state([stock('국채','SGOV',1,500),stock('에이','AAA',1,100)],{cash:{[M]:{USD:100,KRW:50000},ISA:{USD:0,KRW:1}},kisIsaSettlement:{amount:30000,currency:'KRW',queriedAt:'2027-01-01T00:00:00Z'}}));
  assert.deepEqual(c.rows.map(r=>r.value),[500000,100000,50000,30000]);assert.equal(c.sum,680000);assert.equal(c.total,780000);
});
test('drift compares shared days from the start of the position',()=>{
  const p=[['2027-01-01',50],['2027-01-02',100],['2027-01-03',80],['2027-01-04',95]],u=[['2027-01-02',100],['2027-01-04',100],['2027-01-05',1]];
  const d=drift(p,u,3,'2027-01-02');assert.deepEqual([d.from,d.to,d.base,d.simple],['2027-01-02','2027-01-04',0,0]);assert.ok(Math.abs(d.gap+5)<1e-9);
  assert.equal(drift(p,u,3,'2027-01-04'),null);assert.equal(drift(null,u,3),null);
});
test('position start: last time it went from zero, unknown when shares were there before',()=>{
  const t=(date,mode,qty)=>({acct:M,ticker:'AAA',date,mode,qty}),s=stock('에이','AAA',5,1);
  const txns=[t('2026. 12. 20.','buy',5),t('2026-12-10','sell',3),t('2026-12-01','buy',3)];
  assert.equal(heldSince(state([s],{txns}),s),'2026-12-20');assert.equal(heldSince(state([s],{txns:[t('2026-12-20','buy',1)]}),s),'');
});
test('weight limit skips index and cash-like tags and adds both accounts',()=>{
  const s=state([stock('에이','AAA',1,300),stock('에이','AAA',1,300,{id:2,acct:'ISA'}),stock('지수','QQQ',1,800,{tag:'미국지수·코어'}),stock('TIME 미국나스닥100액티브','426030',1,100)],{extras:{'limit:stock':{pct:30}}}),r=overLimit(s);
  assert.deepEqual(r.rows.map(x=>x.name),['에이']);assert.equal(Math.round(r.over[0].share),36);assert.deepEqual(overLimit({...s,extras:{}}).over,[]);
});
test('a plan is hit at the level, one per ticker, and sold stocks are silent',()=>{
  const ex={'plan:AAA':{above:100,below:0,exit:'절반'},'plan:BBB':{below:5},'plan:OLD':{above:1}};
  assert.deepEqual(plans(state([stock('에이','AAA',1,100),stock('에이','AAA',1,100),stock('비','BBB',1,6),stock('판것','OLD',0,9)],{extras:ex})).map(p=>[p.s.name,p.hit]),[['에이','above'],['비',null]]);
});
test('hidden amounts: money and shares go, percentages, dates and periods stay',()=>{
  for(const [a,b,n] of [['오늘 +1,234,567원 (+0.45%)','오늘 +•••원 (+0.45%)'],['$1,234.50 이상','••• 이상'],['−₩12만','−•••'],['26주 · 비중 3.2%','••• · 비중 3.2%'],['2주 안에 3개 더','2주 안에 3개 더'],['2027-01-02 · 12.31 장','2027-01-02 · 12.31 장'],['159','•••','원'],['+980','+•••'],['1,234','•••'],['공제 250만원','공제 •••'],['QQQ','QQQ','원'],['3.5%','3.5%'],['10 USD','•••']])
    assert.equal(maskText(a,n).replace('•••원','•••'),b.replace('•••원','•••'),a);
});
