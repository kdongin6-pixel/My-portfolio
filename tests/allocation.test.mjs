import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage={getItem:()=>null,setItem(){}};
const interval=globalThis.setInterval;globalThis.setInterval=()=>0;
const {allocation,allocationHtml}=await import('../src/allocation.js');
globalThis.setInterval=interval;
const stock=(id,curr,qty,avg,cur,tag)=>({id,name:`종목${id}`,ticker:'',acct:curr==='KRW'?'ISA':'메리츠증권',curr,qty,avg,cur,tag});
const state=extra=>({rate:1000,wMode:'stock',cash:{ISA:{KRW:1000,USD:0},메리츠증권:{KRW:0,USD:0}},stocks:[stock(1,'USD',6,.8,1,'지수'),stock(2,'KRW',1,4000,2000,'배당'),stock(3,'USD',1,2,1,'지수')],...extra});

test('shares include cash, add up to 100 and are grouped by currency',()=>{
  const {total,groups}=allocation(state());
  assert.equal(total,10000);
  assert.deepEqual(groups.map(g=>[g.label,g.share]),[['달러 주식',70],['원화 주식',20],['현금',10]]);
  const [first]=groups[0].items;
  assert.equal(first.share,60);assert.ok(Math.abs(first.pct-25)<1e-9);assert.ok(Math.abs(first.pnl-1200)<1e-6);
  assert.equal(groups[1].items[0].pct,-50);
});
test('tag view sums value and profit of its holdings',()=>{
  const [usd]=allocation(state({wMode:'tag'})).groups;
  assert.deepEqual(usd.items.map(i=>[i.name,i.value]),[['지수',7000]]);
  assert.ok(Math.abs(usd.items[0].pnl-200)<1e-6);
});
test('100 ticks, unknown cost is not a zero return, and an empty ledger draws nothing',()=>{
  const html=allocationHtml(state());
  assert.equal((html.match(/height="20"/g)||[]).length,100);
  assert.equal((html.match(/style="fill:var\(--mark-1\)"/g)||[]).length,70);
  const unknown=allocationHtml(state({stocks:[stock(1,'USD',6,0,1,'')]}));
  assert.match(unknown,/원가 모름/);assert.doesNotMatch(unknown,/<g class/);
  assert.match(allocationHtml(state({stocks:[],cash:{}})),/보유 종목이 없어요/);
});
