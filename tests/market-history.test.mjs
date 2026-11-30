import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
globalThis.localStorage={getItem:()=>null,setItem(){}};
// cloud.js starts a badge timer on import, which would keep this process alive
globalThis.setInterval=()=>0;
const {periodPoints,pointOn,changeText,marketHistoryPanel}=await import('../src/market-history.js');

function server({fetch,fetchAll}={}){
  const ctx={Utilities:{formatDate:(d,_z,f)=>f==='yyyy'?d.toISOString().slice(0,4):d.toISOString().slice(0,10)},
    UrlFetchApp:{fetch,fetchAll},CacheService:{getScriptCache:()=>({get:()=>null,put(){}})},
    ContentService:{MimeType:{JSON:1},createTextOutput:t=>({setMimeType:()=>JSON.parse(t)})}};
  vm.runInNewContext(readFileSync(new URL('../gas/MarketHistory.js',import.meta.url),'utf8'),ctx);
  return ctx;
}
const plain=v=>JSON.parse(JSON.stringify(v));
const pts=[['2025-01-02',100],['2026-01-30',110],['2026-02-28',120],['2026-03-31',90]];

test('unknown and inherited keys are rejected before any fetch',()=>{
  for(const key of ['X','__proto__','toString',undefined])assert.equal(server().marketHistoryResponse_(key).error,'unknown_market_key');
});
test('Yahoo history drops holes and the unfinished day',()=>{
  const at=d=>Date.parse(d+'T00:00:00Z')/1000;
  const body={chart:{result:[{meta:{exchangeTimezoneName:'UTC'},timestamp:['2026-01-01','2026-01-02','2026-01-03'].map(at),indicators:{quote:[{close:[10,null,12]}]}}]}};
  assert.deepEqual(plain(server().parseYahooHistory_(body,new Date('2026-01-03T12:00:00Z'))),[['2026-01-01',10]]);
});
test('Treasury history follows the named column and sorts by date',()=>{
  const csv='Date,"1 Mo","2 Yr","10 Yr"\n01/05/2026,4,4.5,5\n01/02/2026,4,4.4,\n';
  assert.deepEqual(plain(server().parseTreasuryHistory_([csv],'2 Yr')),[['2026-01-02',4.4],['2026-01-05',4.5]]);
  assert.deepEqual(plain(server().parseTreasuryHistory_([csv],'10 Yr')),[['2026-01-05',5]]);
});
test('a missing past year fails instead of drawing a gap',()=>{
  const reply=bad=>list=>list.map((_,i)=>({getResponseCode:()=>i===bad?500:200,getContentText:()=>'Date,"2 Yr"\n01/05/2026,4\n01/02/2026,4\n'}));
  assert.equal(server({fetchAll:reply(2)}).marketHistoryResponse_('T2Y').error,'market_history_failed');
  assert.equal(server({fetchAll:reply(10)}).marketHistoryResponse_('T2Y').marketHistory.points.length,2);
});
test('period clamps month ends and date lookup uses the previous trading day',()=>{
  assert.deepEqual(periodPoints(pts,'1M').map(p=>p[0]),['2026-02-28','2026-03-31']);
  assert.equal(pointOn(pts,'2026-02-01')[0],'2026-01-30');
  assert.equal(pointOn(pts,'2024-01-01'),null);
});
test('rates change in points, prices in percent',()=>{
  assert.equal(changeText(4,4.5,'T2Y'),'+0.5%p');
  assert.equal(changeText(100,90,'SPX'),'-10%');
});
test('panel shows closed, error and chart states and escapes server text',()=>{
  assert.doesNotMatch(marketHistoryPanel({},'SPX'),/<svg/);
  const ui={key:'SPX',period:'10Y',date:'2026-02-01'};
  assert.match(marketHistoryPanel({mktHist:ui,mktHistory:{SPX:{error:'x'}}},'SPX'),/다시 시도/);
  const html=marketHistoryPanel({mktHist:ui,mktHistory:{SPX:{points:pts,source:'<b>'}}},'SPX');
  assert.match(html,/2026-01-30 · 110 \(고른 날은 휴장/);
  assert.match(html,/&lt;b&gt;/);
  assert.doesNotMatch(html,/<b>|NaN/);
});
