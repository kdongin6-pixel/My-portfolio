import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {filterHoldings,sortHoldings,HOLDING_SORTS} from '../src/holdings-table.js';
const row=(name,account,pct,confirmed=true)=>({s:{name,ticker:name,acct:account},valueKRW:100+pct,costKRW:100,pnlKRW:pct,quote:{confirmed}});
const rows=[row('다','ISA',10),row('가','메리츠증권',-20),row('나','ISA',10),row('라','ISA',0)];
test('filter supports case-insensitive search, empty and no match',()=>{
 assert.deepEqual(filterHoldings([],''),[]);assert.deepEqual(filterHoldings(rows,'나'),[rows[2]]);assert.deepEqual(filterHoldings(rows,'없는 종목'),[]);assert.equal(filterHoldings([row('ABC','ISA',1)],'abc').length,1);
});
test('sorting is stable for ties, respects direction and never mutates input',()=>{
 const copy=[...rows];assert.deepEqual(sortHoldings(rows,'value','desc'),[rows[0],rows[2],rows[3],rows[1]]);assert.deepEqual(sortHoldings(rows,'return','asc'),[rows[1],rows[3],rows[0],rows[2]]);assert.equal(sortHoldings(rows,'name','asc')[0],rows[1]);assert.equal(sortHoldings(rows,'account','asc')[0],rows[1]);assert.deepEqual(rows,copy);assert.deepEqual(sortHoldings([]),[]);
});
test('asset screen shows totals, sortable holdings and escaped names without changing the ledger',async()=>{
 globalThis.localStorage={getItem:()=>null};globalThis.document={createElement:()=>({innerHTML:'',className:''})};
 const interval=globalThis.setInterval;globalThis.setInterval=()=>0;
 const {S}=await import('../src/state.js');const {mkList,tableUI}=await import('../src/views.js');globalThis.setInterval=interval;
 const _quoteMetadata={quoteSource:'meritz-openapi',quoteRequestedAt:new Date().toISOString()};
 S.rate=1000;S.cash={ISA:{USD:0,KRW:50},메리츠증권:{USD:0,KRW:0}};S.readStatus='success';
 S.stocks=[{id:1,name:'<종목>',ticker:'TEST',acct:'ISA',curr:'KRW',qty:2,avg:100,cur:110,_quoteMetadata},{id:2,name:'달러',ticker:'US',acct:'메리츠증권',curr:'USD',qty:1,avg:2,cur:1.0004,_quoteMetadata}];
 const before=JSON.stringify(S.stocks),html=mkList().innerHTML;
 for(const text of ['1,270<small>원','평가손익 −980원','현금 50원','&lt;종목&gt;','1,000원','+10.00%','holdingSearch','v0.27.1-calendar'])assert.ok(html.includes(text),text);
 assert.doesNotMatch(html,/\d\.\d+ KRW|today-strip|trendTotal/);
 assert.ok(html.indexOf('data-detail="2"')<html.indexOf('data-detail="1"'));
 S.sortBy='pct';const byReturn=mkList().innerHTML;assert.ok(byReturn.indexOf('data-detail="1"')<byReturn.indexOf('data-detail="2"'));S.sortBy='eval';
 assert.equal(JSON.stringify(S.stocks),before);
 tableUI.query='없는 종목';assert.match(mkList().innerHTML,/일치하는 보유 종목이 없습니다/);tableUI.query='';
 S.acct='ISA';const isa=mkList().innerHTML;assert.match(isa,/ISA 자산/);assert.match(isa,/270<small>원/);assert.doesNotMatch(isa,/data-detail="2"/);S.acct='전체';
 S.stocks[1]._quoteMetadata={};assert.match(mkList().innerHTML,/1종목은 이전 시세/);
 S.stocks[1].cur=null;assert.match(mkList().innerHTML,/시세를 모르는 1종목 제외/);
});
test('sync message in the header has no emoji',async()=>{
 const {S}=await import('../src/state.js');const {mkHdr}=await import('../src/views.js');
 S.tab='list';S.syncMsg='✅ 저장 완료 · ⚠️ 설정 확인';
 const html=mkHdr().innerHTML;
 assert.match(html,/저장 완료/);assert.doesNotMatch(html,/[\p{Extended_Pictographic}\uFE0F]/u);
 S.syncMsg='';
});
test('bottom navigation renders four menu buttons',async()=>{
 const {mkTabs}=await import('../src/views.js');const html=mkTabs().innerHTML;
 const nav=html.match(/<nav class="tabs paper-tabs"[\s\S]*?<\/nav>/)?.[0];
 assert.ok(nav);assert.equal((nav.match(/data-tab=/g)||[]).length,4);
});
test('zero return and profit have neutral classes',async()=>{
 const {S}=await import('../src/state.js');const {mkList}=await import('../src/views.js');
 S.stocks=[{id:2,name:'동일',ticker:'EQ',acct:'ISA',curr:'KRW',qty:1,avg:100,cur:100,_quoteMetadata:{quoteSource:'meritz-openapi',quoteRequestedAt:new Date().toISOString()}}];S.readStatus='success';S.acct='전체';
 const body=mkList().innerHTML;
 assert.match(body,/class="home-change ">평가손익 0원/);assert.match(body,/<small class="">0\.00%/);
});
test('search defers rendering during IME composition and commits on compositionend',()=>{
 const bind=readFileSync(new URL('../src/bind.js',import.meta.url),'utf8');
 assert.match(bind,/if\(e\.isComposing\)return;render\(\)/);
 assert.match(bind,/addEventListener\('compositionend',updateHoldingSearch\)/);
});
