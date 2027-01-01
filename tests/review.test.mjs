import test from 'node:test';
import assert from 'node:assert/strict';
import {sessionChange,saleGroups,afterSales,scorecard,scorePeriods,monthReport,shiftMonth} from '../src/review.js';

const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);
const q=(price,prev,session,currency='USD',extra={})=>({price,prev,session,currency,splits:[],...extra});
const tx=(mode,date,qty,price,extra={})=>({id:`${mode}${date}${qty}${price}`,mode,date,qty,price,name:'A',ticker:'A',acct:'M',curr:'USD',...extra});

test('day change uses the last session of each market and leaves out older or missing quotes',()=>{
  const s=(id,ticker,curr,qty=10)=>({id,name:ticker,ticker,curr,qty,cur:1});
  const state={rate:1000,stocks:[s(1,'A','USD'),s(2,'005930','KRW'),s(3,'HALT','USD'),s(4,'NONE','USD'),s(5,'SOLD','USD',0)],
    dailyQuotes:{A:q(99,100,'2026-12-31'),'005930':q(110,100,'2026-12-30','KRW'),HALT:q(5,4,'2026-12-20'),SOLD:q(5,4,'2026-12-31')}};
  const r=sessionChange(state);
  assert.deepEqual(r.sessions,{USD:'2026-12-31',KRW:'2026-12-30'});assert.deepEqual(r.rows.map(x=>x.name),['A','005930']);assert.equal(r.missing,2);
  near(r.rows[0].pct,-1);near(r.change,-10000+100);near(r.pct,-9900/1001000*100);
  assert.equal(sessionChange({...state,dailyQuotes:undefined}),null);
});
test('fills of one day count as one sale and a missing cost leaves the result open',()=>{
  const state={rate:1000,stocks:[],txns:[tx('sell','2026-12-10',1,12,{pnl:2,prevAvg:10}),tx('sell','2026. 12. 10.',3,12,{pnl:6,prevAvg:10}),tx('sell','2026-12-11',1,9,{costBasisUnknown:true})]};
  const g=saleGroups(state);
  assert.equal(g.length,2);assert.equal(g[0].pnl,null);assert.equal(g[1].qty,4);near(g[1].pct,20);near(g[1].pnlKRW,8000);
  near(saleGroups({...state,saleCosts:{[state.txns[2].id]:10}})[0].pct,-10);
});
test('days held use the oldest shares first and stay unknown for shares older than the records',()=>{
  const buy=tx('buy','2026-12-01',2,10),sell=tx('sell','2026-12-11',2,12,{pnl:4,prevAvg:10});
  near(saleGroups({rate:1,stocks:[],txns:[sell,buy]})[0].days,10);
  assert.equal(saleGroups({rate:1,stocks:[{id:1,name:'A',ticker:'A',acct:'M',qty:5}],txns:[sell,buy]})[0].days,null); // 5 older shares
  assert.equal(saleGroups({rate:1,stocks:[],txns:[sell]})[0].days,null);
  const two=saleGroups({rate:1,stocks:[],txns:[buy,tx('buy','2026-12-05',2,10),tx('sell','2026-12-11',4,12,{pnl:8,prevAvg:10})]});near(two[0].days,8);
});
test('after a sale: splits are undone, tickers of old records are looked up, unknown prices are counted',()=>{
  const state={rate:1000,stocks:[{id:7,name:'B',ticker:'B',acct:'M',qty:1}],dailyQuotes:{A:q(15,14,'2026-12-31','USD',{splits:[{date:'2026-12-20',ratio:10},{date:'2026-12-01',ratio:2}]}),B:q(8,8,'2026-12-31')},
    txns:[tx('sell','2026-12-10',2,100,{pnl:1,prevAvg:10}),tx('sell','2026-12-10',1,10,{name:'B',ticker:'',stockId:7,pnl:1,prevAvg:9}),tx('sell','2026-12-10',1,10,{name:'C',ticker:''})]};
  const a=afterSales(state),by=n=>a.rows.find(r=>r.name===n);
  near(by('A').since,50);near(by('A').diffKRW,100000);near(by('B').since,-20);assert.equal(by('C').now,null);
  assert.deepEqual([a.known,a.missing,a.up,a.down],[2,1,1,1]);near(a.diffKRW,98000);
});
test('scorecard separates wins, losses and sales without a cost',()=>{
  const g=(pnl,pct,days=null)=>({pnl,pct,pnlKRW:pnl,days}),s=scorecard([g(30,30,10),g(10,10),g(-10,-5,4),g(0,0),g(null,null)]);
  assert.equal(s.count,4);assert.equal(s.missing,1);near(s.winRate,50);near(s.win.krw,20);near(s.win.days,10);assert.equal(s.win.daysOf,1);near(s.loss.pct,-5);assert.equal(s.best.pnl,30);assert.equal(s.worst.pnl,-10);
  assert.equal(scorecard([]).winRate,null);assert.equal(scorecard([g(-1,-1)]).best,null);
});
test('weeks run Monday to Sunday, also across a year end',()=>{
  const g=(date,pnl)=>({date,pnl,pnlKRW:pnl,pct:pnl,days:null}),list=[g('2027-01-03',1),g('2026-12-28',-1),g('2026-12-27',1),g('2026-12-07',null)];
  const w=scorePeriods(list,'week');
  assert.deepEqual(w.map(p=>[p.from,p.to,p.groups.length]),[['2026-12-28','2027-01-03',2],['2026-12-21','2026-12-27',1],['2026-12-07','2026-12-13',1]]);
  near(w[0].score.winRate,50);assert.equal(w[2].score.winRate,null);
  assert.deepEqual(scorePeriods(list,'month').map(p=>[p.from,p.to]),[['2027-01-01','2027-01-31'],['2026-12-01','2026-12-31']]);
});
test('a month runs from the last record before it to its own last record',()=>{
  const snap=(date,total,a,qty)=>({date,totalKRW:total,cashKRW:total-a,rate:1,rateSource:'market',byStock:{A:a},qtyByStock:{A:qty}});
  const state={rate:1,stocks:[],cashTxns:[{id:1,mode:'in',date:'2026-12-02',amount:500,curr:'KRW'}],benchmark:{SPY:[{date:'2026-11-30',close:100},{date:'2026-12-31',close:102}]},
    txns:[tx('buy','2026-12-02',1,100,{curr:'KRW'}),tx('sell','2026-11-10',1,5,{curr:'KRW',pnl:1,prevAvg:4})],
    snapshots:[snap('2026-11-30',1000,100,1),snap('2026-12-02',1510,210,2),snap('2026-12-31',1500,200,2),snap('2027-01-01',3000,1700,2)]};
  const r=monthReport(state,'2026-12');
  assert.equal(r.from,'2026-11-30');assert.equal(r.to,'2026-12-31');near(r.result.gain,0);near(r.flow,500);near(r.index,2);
  assert.equal(r.bestDay.date,'2026-12-02');assert.equal(r.worstDay.date,'2026-12-31');assert.equal(r.groups.length,0);assert.equal(r.buys,1);
  assert.equal(r.movers.length,0);assert.equal(r.unclear,0); // +100 is the purchase itself
  state.snapshots[2].qtyByStock.A=5;state.snapshots[2].byStock.A=500;assert.deepEqual([monthReport(state,'2026-12').movers.length,monthReport(state,'2026-12').unclear],[0,1]);
  assert.equal(monthReport(state,'2026-10').result,null);assert.equal(shiftMonth('2026-12',1),'2027-01');
});
test('the screen escapes names in every view and shows an empty ledger',async()=>{
  globalThis.localStorage={getItem:()=>null,setItem(){}};globalThis.document={visibilityState:'visible',addEventListener(){},querySelectorAll:()=>[],createElement:()=>({innerHTML:'',className:''})};
  const interval=globalThis.setInterval;globalThis.setInterval=()=>0;
  const {S}=await import('../src/state.js'),{mkReview,reviewUI}=await import('../src/review-ui.js'),{mkHome}=await import('../src/home-ui.js');globalThis.setInterval=interval;
  const views=()=>['month','score','after'].map(v=>{reviewUI.view=v;return mkReview().innerHTML;}).join('');
  assert.match(views(),/판 기록이 없어요/);
  Object.assign(S,{rate:1000,stocks:[{id:1,name:'<img>',ticker:'A',acct:'M',curr:'USD',qty:1,cur:9}],dailyQuotes:{A:q(9,10,'2026-12-31')},txns:[tx('sell','2026-12-10',1,12,{name:'<img>',pnl:2,prevAvg:10})]});reviewUI.month='2026-12';
  reviewUI.unit='week';const weekly=views();assert.match(weekly,/26\.12\.7~12\.13/);reviewUI.from='2026-12-07';const opened=views();assert.match(opened,/이긴 비율/);
  const html=weekly+opened+views()+mkHome().innerHTML;assert.doesNotMatch(html,/<img>|NaN|undefined|Infinity/);assert.match(html,/미국 12\.31 장/);assert.match(html,/−25\.00%/);
});
