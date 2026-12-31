import test from 'node:test';
import assert from 'node:assert/strict';
import {putExtra,dividendList,overseasTax,targetRows,tradingDays,isaPlans,compareHoldings} from '../src/extras.js';
import {periodReturn} from '../src/returns.js';
import {mergeCloudState,mergeExtras} from '../src/cloud-merge.js';

const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);
test('extras merge per key by time, deletions included, whichever side is newer',()=>{
  const old={a:{at:'1',pct:1},b:{at:'5',pct:2}},next={a:{at:'2',deleted:true},c:{at:'3',pct:3}};
  const want={a:{at:'2',deleted:true},b:{at:'5',pct:2},c:{at:'3',pct:3}};
  assert.deepEqual(mergeExtras(old,next),want);assert.deepEqual(mergeExtras(next,old),want);assert.deepEqual(mergeExtras(null,undefined),{});
  const base={stocks:[],cash:{},txns:[],cashTxns:[],snapshots:[]};
  for(const [l,r] of [['2026-12-30T00:00:00Z','2026-12-31T00:00:00Z'],['2026-12-31T00:00:00Z','2026-12-30T00:00:00Z']]){
    const m=mergeCloudState({...base,updatedAt:l,extras:old},{...base,updatedAt:r,extras:next},{baseRevision:'x',remoteRevision:'x'});
    assert.deepEqual(m.state.extras,want);
  }
});
test('dividends: old deposits are reclassified, never added twice, and can be unmarked',()=>{
  const state={cashTxns:[{id:1,mode:'in',memo:'배당 - Visa 📷',amount:10,curr:'USD',date:'2026. 12. 2.'},{id:2,mode:'in',memo:'월급',amount:5,curr:'KRW',date:'2026-12-03'},{id:3,mode:'out',memo:'배당',amount:5,curr:'KRW',date:'2026-12-03'}]};
  assert.deepEqual(dividendList(state).map(d=>[d.key,d.name]),[['cash:1','Visa']]);
  putExtra(state,'dividend:cash:2',{});assert.equal(dividendList(state).length,2);
  putExtra(state,'dividend:cash:1',{deleted:true});putExtra(state,'dividend:9',{date:'2026-12-04',amount:7,curr:'KRW',acct:'ISA',name:'X'});
  assert.deepEqual(dividendList(state).map(d=>d.key),['9','cash:2']);
});
test('a dividend counts as a gain, a deposit does not',()=>{
  const snap=(date,totalKRW,cashKRW)=>({date,totalKRW,cashKRW,rate:1000}),snapshots=[snap('2026-12-01',1000,100),snap('2026-12-02',1030,130)];
  near(periodReturn({snapshots}).pct,0); // unexplained cash is taken for a deposit
  const own=periodReturn({snapshots,extras:{'dividend:1':{at:'1',date:'2026-12-02',amount:30,curr:'KRW'}}});near(own.pct,3);assert.equal(own.estimated,0);
  const booked=periodReturn({snapshots,cashTxns:[{id:1,mode:'in',memo:'배당',amount:30,curr:'KRW',date:'2026-12-02'}]});near(booked.pct,3);
});
test('tax estimate: deduction, exclusions and uncertain rows are counted',()=>{
  const sell=(id,date,pnl,x={})=>({id,mode:'sell',curr:'USD',acct:'메리츠증권',qty:1,price:1,prevAvg:1,pnl,date,...x});
  const state={rate:1400,snapshots:[{date:'2026-06-01',rate:1000,rateSource:'market'}],txns:[sell(1,'2026-06-02',5000),sell(2,'2026-09-01',-1000),sell(3,'2026-12-30',0),sell(4,'2026-06-02',0,{costBasisUnknown:true}),
    sell(5,'2025-06-02',9e9),sell(6,'2026-06-02',9e9,{acct:'ISA'}),sell(7,'2026-06-02',9e9,{curr:'KRW'}),{...sell(8,'2026-06-02',9e9),mode:'buy'}]};
  const t=overseasTax(state,2026);
  assert.deepEqual([t.sales,t.counted,t.missing,t.rateGuessed,t.lateDecember],[4,3,1,2,1]);
  near(t.gainKRW,5000*1000-1000*1400);near(t.taxable,1100000);near(t.tax,242000,1e-3);assert.equal(t.left,0);
  assert.equal(overseasTax({rate:1,txns:[sell(1,'2026-01-05',-5)]},2026).left,2500000);
});
test('target groups cover every asset once',()=>{
  const now='2026-12-31T00:00:00Z',s=(id,tag,cur)=>({id,name:'n'+id,ticker:'T'+id,acct:'메리츠증권',curr:'KRW',qty:1,avg:1,cur,tag,quoteSource:'meritz-openapi',quoteQueriedAt:now,quoteRequestedAt:now});
  const state={rate:1000,cash:{메리츠증권:{USD:0,KRW:100}},stocks:[s(1,'A',500),s(2,'',400)],extras:{'target:A':{at:'1',pct:60},'target:Z':{at:'1',pct:20}}};
  const r=targetRows(state);
  assert.equal(r.total,1000);near(r.rows.reduce((a,x)=>a+x.share,0),100);assert.equal(r.sum,80);
  const a=r.rows.find(x=>x.name==='A');near(a.gap,-10);near(a.gapKRW,-100);near(r.rows.find(x=>x.name==='Z').gapKRW,-200);assert.equal(r.rows.find(x=>x.name==='현금').target,null);
});
test('ISA days: weekends and closures are skipped, a missing record is unknown',()=>{
  assert.deepEqual(tradingDays('2027-01-04',3),['2026-12-29','2026-12-30','2027-01-04']);
  const state={stocks:[{id:1,acct:'ISA',ticker:'426030',name:'N'}],extras:{'isa:426030':{at:'1',amount:100},'isa:000000':{at:'1'}},
    txns:[['2026-12-28',100],['2026-12-30',90]].map(([date,totalAmount],i)=>({id:i,acct:'ISA',mode:'buy',stockId:1,name:'N',date,totalAmount}))};
  const [p,...rest]=isaPlans(state,'2027-01-04',5);
  assert.equal(rest.length,0);assert.deepEqual(p.marks.map(m=>m.state),['before','done','unknown','done','wait']);
  assert.equal(p.monthKRW,0);assert.equal(isaPlans(state,'2026-12-30',5)[0].monthKRW,190);
});
test('broker comparison: match, difference, and never "match" on a partial read',()=>{
  const ok=rows=>({status:'success',paginationComplete:true,rows}),acc=(d,o)=>({queriedAt:'t',sections:{domesticHoldings:ok(d),overseasHoldings:ok(o)}});
  const mine=[{acct:'메리츠증권',ticker:'BRK.B',name:'버크셔',qty:2},{acct:'메리츠증권',ticker:'5930',name:'삼성',qty:1},{acct:'ISA',ticker:'V',name:'비자',qty:9},{acct:'메리츠증권',ticker:'OLD',name:'옛',qty:0}];
  const full=acc([{ticker:'A005930',quantity:1}],[{ticker:'BRK/B',quantity:2}]);
  assert.equal(compareHoldings(full,mine,'메리츠증권').status,'match');
  const d=compareHoldings(acc([],[{ticker:'BRK.B',quantity:3},{ticker:'NEW',name:'새',quantity:1}]),mine,'메리츠증권');
  assert.deepEqual(d.diffs.map(x=>[x.name,x.broker,x.mine]),[['버크셔',3,2],['새',1,0],['삼성',0,1]]);
  full.sections.overseasHoldings.paginationComplete=false;
  assert.equal(compareHoldings(full,mine,'메리츠증권').status,'unknown');assert.equal(compareHoldings(null,mine,'ISA').status,'unknown');
});
