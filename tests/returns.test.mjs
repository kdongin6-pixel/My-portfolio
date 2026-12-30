import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyGains,periodReturn,todayChange,todayMovers,saleResult,salesWithoutCost,returnSnapshots} from '../src/returns.js';
import {calcPerformanceAttribution} from '../src/intelligence.js';
import {mergeCloudState} from '../src/cloud-merge.js';

const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);
const snap=(date,totalKRW,cashKRW,extra={})=>({date,totalKRW,cashKRW,rate:1000,...extra});

test('a recorded deposit is not a gain',()=>{
  const state={snapshots:[snap('2026-12-01',1000,100),snap('2026-12-02',1510,600)],txns:[],cashTxns:[{date:'2026. 12. 2.',mode:'in',amount:500,curr:'KRW'}]};
  const r=periodReturn(state);
  near(r.pct,1);near(r.gain,10);assert.equal(r.estimated,0);assert.equal(r.skipped,0);
});
test('a withdrawal is not a loss and an unrecorded deposit is estimated',()=>{
  const out=dailyGains([snap('2026-12-01',1000,600),snap('2026-12-02',500,100)],[],[{date:'2026-12-02',mode:'out',amount:500,curr:'KRW'}])[0];
  near(out.gain,0);
  const guess=dailyGains([snap('2026-12-01',1000,100),snap('2026-12-02',1510,600)])[0];
  assert.equal(guess.estimated,true);near(guess.gain,10);near(guess.flow,500);
});
test('returns chain across days and rescale snapshots',()=>{
  const state={snapshots:[snap('2026-12-01',1000,0),snap('2026-12-02',1100,0),snap('2026-12-03',1045,0)]};
  near(periodReturn(state).pct,4.5);near(returnSnapshots(state).at(-1).totalKRW,104.5);
  near(periodReturn(state,'2026-12-02').pct,-5);assert.equal(periodReturn(state,'2026-12-03'),null);
});

const live=()=>({rate:1010,rateAsOf:'x',cash:{A:{USD:1,KRW:0}},txns:[],cashTxns:[],
  stocks:[{id:1,name:'US',curr:'USD',qty:2,cur:11},{id:2,name:'KR',curr:'KRW',qty:1,cur:900}],
  snapshots:[snap('2026-12-30',22000,1000,{rateSource:'market',byStock:{US:20000,KR:1000},qtyByStock:{US:2,KR:1}})]});
test('today splits into price and exchange rate, and price moves add up to the stocks',()=>{
  const state=live(),total=22*1010+900+1010,c=todayChange(state,'2026-12-31',{totalKRW:total,cashKRW:1010});
  near(c.gain,total-22000);near(c.fx,230);near(c.price,c.gain-230);
  near(todayMovers(state,'2026-12-31').reduce((a,m)=>a+m.change,0),c.price);
});
test('the exchange-rate part stays unknown when the earlier rate was typed by hand',()=>{
  const state=live();delete state.snapshots[0].rateSource;
  const c=todayChange(state,'2026-12-31',{totalKRW:22*1010+900+1010,cashKRW:1010});
  assert.equal(c.fx,null);near(c.gain,c.price);
});
test('a holding bought today is not listed as a price move without its earlier quantity',()=>{
  const state=live();delete state.snapshots[0].qtyByStock;state.stocks[0].qty=4;state.txns=[{stockId:1,name:'US',mode:'buy',date:'2026-12-31',qty:2,price:11,curr:'USD'}];
  assert.deepEqual(todayMovers(state,'2026-12-31').map(m=>m.name),['KR']);
});

const unknown={id:'s1',mode:'sell',name:'Old',qty:2,price:15,totalAmount:30,curr:'USD',costBasisUnknown:true,pnl:0};
test('a sale without a cost stays unknown until the owner enters one',()=>{
  assert.equal(saleResult(unknown),null);assert.equal(saleResult(unknown,{s1:0}),null);
  near(saleResult(unknown,{s1:10}).pnl,10);
  assert.equal(salesWithoutCost({txns:[unknown]}).length,1);
  assert.equal(salesWithoutCost({txns:[unknown],saleCosts:{s1:10}}).length,0);
});
test('attribution counts sales recorded without a ticker and reports unknown ones',()=>{
  const stocks=[{name:'Old',ticker:'OLD',curr:'USD',qty:0,avg:0,cur:0}],sold={id:'s2',mode:'sell',name:'Old',qty:1,prevAvg:5,pnl:3,curr:'USD'};
  const a=calcPerformanceAttribution(stocks,[unknown,sold],1000);
  assert.equal(a.realized,3000);assert.equal(a.unknownSales,1);assert.equal(a.rows.length,1);
  assert.equal(calcPerformanceAttribution(stocks,[unknown,sold],1000,{s1:10}).realized,13000);
});
test('entered costs survive a load whichever side is newer',()=>{
  const base={stocks:[],cash:{},txns:[],cashTxns:[],agentImports:[],journal:[],tags:[],tagColors:{}};
  for(const [l,r] of [['2026-12-02T00:00:00Z','2026-12-01T00:00:00Z'],['2026-12-01T00:00:00Z','2026-12-02T00:00:00Z']]){
    const m=mergeCloudState({...base,updatedAt:l,saleCosts:{a:1}},{...base,updatedAt:r,saleCosts:{b:2}},{baseRevision:'x',remoteRevision:'y'});
    assert.deepEqual({...m.state.saleCosts},{a:1,b:2});
  }
});
