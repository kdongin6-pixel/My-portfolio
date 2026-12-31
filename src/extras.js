// Owner-entered extras (dividends, target weights, ISA plans) and the checks built on them. Calculations only.
// state.extras is one flat map: key -> {at, deleted?, ...}. Per key the latest `at` wins, so devices never erase each other (mergeExtras).
import {dateKey,saleResult} from './returns.js';
import {valuation} from './portfolio-read.js';
import {valuationCashKRW} from './settlement-value.js';

const num=v=>Number.isFinite(Number(v))?Number(v):0;
const map=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
export const putExtra=(state,key,value,at=new Date().toISOString())=>{state.extras={...map(state.extras),[key]:{...value,at}};};
const entries=(state,prefix)=>Object.entries(map(state.extras)).filter(([k,v])=>k.startsWith(prefix)&&v&&!v.deleted).map(([k,v])=>[k.slice(prefix.length),v]);

// ── Dividends ──
// Two sources that never overlap: deposits already in the cash records (marked, or saved with a "배당" memo), and
// record-only entries for accounts whose cash the broker sync already updates. Neither one changes cash here.
export function dividendList(state){
  const marks=map(state.extras);
  const booked=(state.cashTxns||[]).filter(t=>{
    const mark=marks[`dividend:cash:${t?.id}`];
    return t?.mode==='in'&&(mark?!mark.deleted:/^\s*배당/.test(t.memo||''));
  }).map(t=>({key:`cash:${t.id}`,booked:true,date:dateKey(t.date),name:String(t.memo||'').replace(/^\s*배당금?\s*-?\s*/,'').replace(/\s*📷\s*$/u,'')||'배당',acct:t.acct,curr:t.curr,amount:num(t.amount)}));
  const own=entries(state,'dividend:').filter(([k])=>!k.startsWith('cash:')).map(([key,v])=>({key,booked:false,date:dateKey(v.date),name:v.name||'배당',acct:v.acct,curr:v.curr,amount:num(v.amount)}));
  return [...booked,...own].filter(d=>d.date&&d.amount>0).sort((a,b)=>b.date.localeCompare(a.date));
}

// ── Overseas stock tax estimate ──
// General accounts, USD sales only: ISA has its own rules and listed Korean shares are mostly not taxed on gains.
export const TAX_DEDUCTION=2500000,TAX_RATE=.22;
export function overseasTax(state,year){
  const rates=(state.snapshots||[]).filter(s=>s?.date&&s.rateSource==='market'&&num(s.rate)>0).sort((a,b)=>b.date.localeCompare(a.date));
  const sales=(state.txns||[]).filter(t=>t.mode==='sell'&&t.curr==='USD'&&t.acct!=='ISA'&&dateKey(t.date).startsWith(`${year}-`));
  let gainKRW=0,counted=0,missing=0,rateGuessed=0,lateDecember=0;
  for(const t of sales){
    const result=saleResult(t,state.saleCosts),date=dateKey(t.date);
    if(!result){missing++;continue;}
    const near=rates.find(s=>s.date<=date),known=near&&Date.parse(date)-Date.parse(near.date)<=4*86400000;
    if(!known)rateGuessed++;
    gainKRW+=result.pnl*(known?num(near.rate):num(state.rate));counted++;
    if(date>=`${year}-12-29`)lateDecember++; // settles around year end, so it may belong to the next tax year
  }
  const taxable=Math.max(0,gainKRW-TAX_DEDUCTION);
  return {sales:sales.length,counted,missing,rateGuessed,lateDecember,gainKRW,taxable,tax:taxable*TAX_RATE,left:Math.max(0,TAX_DEDUCTION-Math.max(0,gainKRW))};
}

// ── Target weights ── one tag per holding plus cash, so the groups never overlap.
export const CASH_GROUP='현금',NO_TAG='태그 없음';
export function targetRows(state){
  const cash=Math.max(0,valuationCashKRW(state,'전체')),values=new Map([[CASH_GROUP,cash]]);
  for(const r of valuation(state.stocks||[],state.rate).rows)if(r.valueKRW>0){const tag=r.s.tag||NO_TAG;values.set(tag,(values.get(tag)||0)+r.valueKRW);}
  const targets=new Map(entries(state,'target:').map(([tag,v])=>[tag,num(v.pct)])),total=[...values.values()].reduce((a,v)=>a+v,0);
  for(const tag of targets.keys())if(!values.has(tag))values.set(tag,0);
  const rows=[...values].map(([name,value])=>{
    const share=total>0?value/total*100:0,target=targets.has(name)?targets.get(name):null;
    return {name,value,share,target,gap:target===null?null:share-target,gapKRW:target===null?null:value-total*target/100};
  }).sort((a,b)=>b.value-a.value);
  return {rows,total,sum:[...targets.values()].reduce((a,v)=>a+v,0),set:targets.size>0};
}

// ── ISA accumulation ──
// Only fixed-date closures are listed; a day without a record is reported as unknown, never as a missed buy.
const CLOSED=['01-01','03-01','05-01','05-05','06-06','08-15','10-03','10-09','12-25','12-31'];
export function tradingDays(today,count){
  const days=[];
  for(let t=Date.parse(today);days.length<count;t-=86400000){
    const d=new Date(t),key=d.toISOString().slice(0,10);
    if(d.getUTCDay()%6&&!CLOSED.includes(key.slice(5)))days.unshift(key);
  }
  return days;
}
export function isaPlans(state,today,count=10){
  const days=tradingDays(today,count),month=today.slice(0,7);
  return entries(state,'isa:').flatMap(([ticker,plan])=>{
    const stock=(state.stocks||[]).find(s=>s.acct==='ISA'&&s.ticker===ticker);
    const buys=(state.txns||[]).filter(t=>t.acct==='ISA'&&t.mode==='buy'&&(t.ticker?t.ticker===ticker:stock&&(t.stockId===stock.id||t.name===stock.name)));
    if(!stock&&!buys.length)return [];
    const byDay=new Map();
    for(const t of buys){const d=dateKey(t.date);byDay.set(d,(byDay.get(d)||0)+(num(t.totalAmount)||num(t.qty)*num(t.price)));}
    const first=[...byDay.keys()].sort()[0];
    const marks=days.map(date=>({date,amount:byDay.get(date)||0,state:byDay.has(date)?'done':!first||date<first?'before':date===today?'wait':'unknown'}));
    return [{ticker,name:stock?.name||buys[0].name,amount:num(plan.amount),marks,done:marks.filter(m=>m.state==='done').length,unknown:marks.filter(m=>m.state==='unknown').length,
      monthKRW:[...byDay].filter(([d])=>d.startsWith(month)).reduce((a,[,v])=>a+v,0)}];
  });
}

// ── Broker balance against the ledger ──
const normalTicker=t=>{t=String(t||'').trim().toUpperCase().replace(/^A(?=\d{6}$)/,'').replace(/[/\s-]/g,'.');return /^\d{1,6}$/.test(t)?t.padStart(6,'0'):t;};
// {status:'unknown'|'match'|'diff', diffs:[{name,ticker,broker,mine}], at}. Unknown unless every page was read.
export function compareHoldings(account,stocks,acct){
  const keys=acct==='ISA'?['domesticHoldings']:['domesticHoldings','overseasHoldings'],sections=keys.map(k=>account?.sections?.[k]);
  const rows=sections.flatMap(s=>Array.isArray(s?.rows)?s.rows:[]);
  if(!account||sections.some(s=>s?.status!=='success'||s.paginationComplete!==true)||rows.some(r=>!r?.ticker||typeof r.quantity!=='number'||!Number.isFinite(r.quantity)))return {status:'unknown',diffs:[],at:account?.queriedAt||null};
  const found=new Map(),add=(ticker,name,side,qty)=>{const k=normalTicker(ticker)||`name:${name}`,v=found.get(k)||{name,ticker:k,broker:0,mine:0};v[side]+=qty;if(side==='mine')v.name=name;found.set(k,v);};
  rows.forEach(r=>add(r.ticker,r.name||r.ticker,'broker',r.quantity));
  (stocks||[]).filter(s=>s.acct===acct&&num(s.qty)>0).forEach(s=>add(s.ticker,s.name,'mine',num(s.qty)));
  const diffs=[...found.values()].filter(v=>Math.abs(v.broker-v.mine)>1e-6);
  return {status:diffs.length?'diff':'match',diffs,at:account.queriedAt};
}
