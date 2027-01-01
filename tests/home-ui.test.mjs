import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.localStorage={getItem:()=>null,setItem(){}};
globalThis.document={visibilityState:'visible',addEventListener(){},querySelectorAll:()=>[],createElement:()=>({innerHTML:'',className:''})};
const interval=globalThis.setInterval;globalThis.setInterval=()=>0;
const {S}=await import('../src/state.js');
const {syncStatus,liveToday,mirrorModal,saleCostModal,mkHome,homeSeries,moversSince}=await import('../src/home-ui.js');
globalThis.setInterval=interval;

const now=Date.parse('2026-12-31T03:00:00Z'),ago=h=>new Date(now-h*3600000).toISOString();
const good=()=>({readStatus:'success',recordedAt:ago(.5),meritzMirror:{status:'unchanged',reason:'',pending:null,okAt:ago(.5)}});
const status=s=>syncStatus(s,true,now);
test('status is normal only while every feed is recent',()=>{
  assert.equal(status(good()).level,'ok');
  assert.equal(syncStatus(good(),false,now).action,'settings');
  assert.equal(status({...good(),readStatus:'error'}).level,'bad');
  assert.equal(status({...good(),readStatus:'idle'}).level,'wait');
  assert.equal(status({...good(),cloudStatus:'error'}).level,'bad');
  assert.equal(status({...good(),recordedAt:ago(4)}).title,'매시간 기록이 멈춤');
  assert.equal(status({...good(),kisMirror:{active:false}}).title,'ISA 거래 반영이 멈춤');
});
test('a brief read failure is quiet, a long one or a safety stop is not',()=>{
  const m=(reason,h,extra)=>status({...good(),meritzMirror:{status:'skipped',reason,pending:null,okAt:h===null?null:ago(h)},...extra});
  assert.equal(m('incomplete_read',1).level,'ok');
  assert.equal(m('incomplete_read',4).level,'bad');
  assert.equal(m('cash_limit',.5).level,'bad');
});
test('stopped trades can be reviewed and an approval shows as waiting',()=>{
  const s={...good(),stocks:[{ticker:'AAA',name:'<b>A</b>'}],meritzMirror:{status:'skipped',reason:'cash_limit',okAt:ago(1),pending:{key:'k',count:3,fills:[{date:'2026-12-30',ticker:'AAA',side:'buy',quantity:2,price:10,currency:'USD'}],cash:[{currency:'USD',from:100,to:80},{currency:'KRW',from:5,to:5}]}}};
  assert.match(status(s).title,/3건/);assert.equal(status(s).action,'pending');
  const html=mirrorModal(s);
  assert.match(html,/&lt;b&gt;A&lt;\/b&gt; 매수 2주/);assert.match(html,/외 2건/);assert.match(html,/달러 현금/);assert.doesNotMatch(html,/원화 현금/);
  assert.match(html,/id="approveMirror" disabled/); // no Google login in this test
  assert.equal(status({...s,meritzApproval:{key:'k'}}).level,'wait');
  assert.equal(status({...s,meritzApproval:{key:'old'}}).level,'bad');
});

const portfolio=at=>({rate:1000,rateAsOf:'x',cash:{A:{USD:0,KRW:0}},txns:[],cashTxns:[],snapshots:[{date:'2026-12-30',capturedAt:'2026-12-30T14:55:00Z',totalKRW:1000,cashKRW:0,rate:1000,byStock:{A:1000}}],
  stocks:[{id:1,name:'A',acct:'A',curr:'KRW',qty:1,cur:1100,_quoteMetadata:{quoteSource:'meritz-openapi',quoteRequestedAt:at}}]});
test('today is shown only when prices are newer than the last snapshot',()=>{
  const fresh=liveToday(portfolio('2026-12-31T01:00:00Z'),'2026-12-31');
  assert.equal(fresh.totalKRW,1100);assert.equal(Math.round(fresh.change.gain),100);
  const old=liveToday(portfolio('2026-12-29T01:00:00Z'),'2026-12-31');
  assert.equal(old.change,null);assert.equal(old.fresh.length,0);assert.equal(old.totalKRW,1100);
});
test('home renders empty and filled states with escaped names',()=>{
  assert.match(mkHome().innerHTML,/아직 연결되지 않음/);
  const p=portfolio(new Date().toISOString());p.stocks[0].name='<img>';p.snapshots[0].byStock={'<img>':1000};
  p.snapshots.unshift({...p.snapshots[0],date:'2026-12-01'});
  Object.assign(S,p,{readStatus:'success',trendPeriod:'ALL',txns:[{id:'x"',mode:'sell',name:'<i>',date:'2026-12-01',qty:1,price:2,curr:'USD',costBasisUnknown:true}]});
  const html=mkHome().innerHTML;
  assert.doesNotMatch(html,/<img>/);assert.match(html,/매도 1건의 원가가 없음/);
  assert.match(saleCostModal(S),/data-sale-id="x&quot;"/);assert.doesNotMatch(saleCostModal(S),/<i>/);
});
test('the index is compared only when it covers the whole period',()=>{
  const spy=[{date:'2026-12-01',close:100},{date:'2026-12-30',close:102}];
  assert.equal(homeSeries({...S,benchmark:{SPY:spy.slice(1)}}).market,null);
  assert.equal(Math.round(homeSeries({...S,benchmark:{SPY:spy}}).market.at(-1)),2);
});
test('movers name the record they compare with, and cut broker names lose only the dots on screen',()=>{
  const now=new Date(2027,0,1,21);
  assert.equal(moversSince([{since:'2026-12-31'}],now),'어젯밤 기록 이후, 주가 기준');
  assert.equal(moversSince([{since:'2026-12-29'}],now),'12.29 기록 이후, 주가 기준');
  assert.equal(moversSince([],now),'주가 기준');
  const p=portfolio(new Date().toISOString());p.stocks[0].name='INVESCO QQQ...';p.snapshots[0].byStock={'INVESCO QQQ...':1000};
  Object.assign(S,p);const html=mkHome().innerHTML;
  assert.match(html,/<b>INVESCO QQQ<\/b>/);assert.match(html,/12\.30 기록 이후/);assert.equal(S.stocks[0].name,'INVESCO QQQ...');
});
