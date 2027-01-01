import test from 'node:test';
import assert from 'node:assert/strict';
import {heldEvents,upcoming,monthGrid,daysUntil} from '../src/calendar.js';

globalThis.localStorage={getItem:()=>null,setItem(k,v){this[k]=v;}};
globalThis.document={visibilityState:'visible',addEventListener(){},querySelectorAll:()=>[],createElement:()=>({innerHTML:'',className:''})};
const interval=globalThis.setInterval;globalThis.setInterval=()=>0;
const {S}=await import('../src/state.js'),{mkCalendar,upcomingCard,calendarUI,loadEvents}=await import('../src/calendar-ui.js');globalThis.setInterval=interval;

const stock=(ticker,qty=2,extra={})=>({id:ticker,name:ticker+' Inc',ticker,acct:'M',curr:'USD',qty,cur:1,...extra});
const events=[{type:'dividend',ticker:'A',date:'2027-01-15',pay:'2027-02-01',amount:1.5},{type:'earnings',ticker:'A',date:'2027-01-20',estimated:true,when:''},{type:'earnings',ticker:'SOLD',date:'2027-01-20'},{type:'fomc',date:'2027-01-27'},{type:'odd',ticker:'A',date:'2027-01-20'},{type:'earnings',ticker:'A',date:'<b>'}];
test('only held stocks are listed and the dividend counts every account',()=>{
  const list=heldEvents({stocks:[stock('A'),stock('a',3,{id:'x'}),stock('SOLD',0)],eventCalendar:{events}});
  assert.deepEqual(list.map(e=>[e.date,e.type]),[['2027-01-15','dividend'],['2027-01-20','earnings'],['2027-01-27','fomc']]);
  assert.equal(list[0].cash,7.5);assert.deepEqual(heldEvents({}),[]);
  assert.deepEqual(upcoming(list,'2027-01-15',5).map(e=>e.type),['dividend','earnings']);assert.equal(daysUntil('2027-03-01','2027-02-28'),1);
});
test('the month grid starts on the right weekday and fills whole weeks',()=>{
  const g=monthGrid('2027-01');assert.equal(g.indexOf('2027-01-01'),5);assert.equal(g.length%7,0);assert.equal(g.filter(Boolean).length,31);
  assert.equal(monthGrid('2028-02').filter(Boolean).length,29);
});
test('the screen escapes names, marks estimates and says what is missing',()=>{
  assert.match(mkCalendar().innerHTML,/아직 받은 일정이 없어요/);assert.equal(upcomingCard(),'');
  const day=n=>new Date(Date.now()+n*86400000).toISOString().slice(0,10);
  Object.assign(S,{stocks:[stock('A',2,{name:'<img>'}),stock('F')],eventCalendar:{tickers:['A','F'],asOf:new Date().toISOString(),failed:['GONE'],noDividend:['F'],fomcMissing:true,events:[{type:'earnings',ticker:'A',date:day(2),estimated:true,when:''},{type:'dividend',ticker:'A',date:day(3),amount:.301,pay:null}]}});
  calendarUI.month=day(2).slice(0,7);const html=mkCalendar().innerHTML+upcomingCard();
  assert.doesNotMatch(html,/<img>|NaN|undefined|null/);assert.match(html,/예상 날짜, 바뀔 수 있음/);assert.match(html,/알 수 없는 종목: F Inc/);assert.doesNotMatch(html,/GONE/);assert.match(html,/금리 결정일을 못 받았어요/);assert.match(html,/\$0\.301(?!0)/);
});
test('events load once, keep the old list after a failure and wait before a retry',async()=>{
  const store={pf_api_url:'u',pf_api_secret:'s'};globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v;}};
  let calls=0,ok=false;globalThis.fetch=async()=>{calls++;return{json:async()=>ok?{events:[],tickers:['A','F'],asOf:new Date(t).toISOString()}:{error:'events_failed'}};};
  S.tab='txn';const old=S.eventCalendar={...S.eventCalendar,asOf:'2020-01-01T00:00:00Z'};let t=Date.now();
  await loadEvents(t);assert.equal(calls,1);assert.equal(S.eventCalendar,old);assert.equal(S.eventsError,true);
  await loadEvents(t+1000);assert.equal(calls,1);
  ok=true;t+=6*60000;await loadEvents(t);assert.equal(calls,2);assert.equal(S.eventsError,false);assert.ok(store.pf_events2);
  await loadEvents(t+3600000);assert.equal(calls,2);
  S.stocks.push(stock('NEW'));await loadEvents(t+3600000);assert.equal(calls,3);
});
test('stock detail opens after the calendar was loaded',async()=>{
  // Regression: the calendar answer was kept in state.events, a name the stock detail reads as a list.
  const {holdingDetail}=await import('../src/holdings-ui.js'),{readFileSync}=await import('node:fs');
  assert.doesNotMatch(readFileSync(new URL('../src/calendar-ui.js',import.meta.url),'utf8'),/\bS\.events\b/);
  const s={id:1,name:'에이',ticker:'AAA',acct:'메리츠증권',curr:'USD',qty:1,avg:1,cur:1};
  assert.match(holdingDetail({stocks:[s],rate:1000,txns:[],journal:[],eventCalendar:{events:[{type:'earnings',ticker:'AAA',date:'2027-02-01'}]}},s),/에이/);
});
test('brief dates show their own title, source and time, and bad links or markup stay harmless',()=>{
  const day=n=>new Date(Date.now()+n*86400000).toISOString().slice(0,10),b=(o)=>({brief:true,type:'other',date:day(1),title:'미국 고용',at:'한국 시간 22:30',note:'',tag:'노동통계국 일정',link:'https://bls.gov/a?b=1&c=2',estimated:false,...o});
  Object.assign(S,{stocks:[stock('A')],eventCalendar:{briefDate:'2027-01-02',tickers:['A'],events:[b(),b({title:'<img src=x>',link:'javascript:alert(1)',estimated:true}),b({type:'earnings',ticker:'A',title:'A 실적 설명회'}),b({title:''}),{type:'dividend',ticker:'A',date:day(1),tag:'회사 발표',link:'https://a.com'}]}});
  calendarUI.month=day(1).slice(0,7);const html=mkCalendar().innerHTML;
  assert.equal(heldEvents(S).length,4);assert.match(html,/한국 시간 22:30 · 노동통계국 일정/);assert.match(html,/href="https:\/\/bls\.gov\/a\?b=1&amp;c=2"/);assert.doesNotMatch(html,/<img|javascript:|undefined|null/);
  assert.match(html,/예상 날짜, 바뀔 수 있음/);assert.match(html,/1\.2 뉴스브리핑에서/);assert.match(html,/data-detail="A"/);assert.match(upcomingCard(),/ev-source/);
});
