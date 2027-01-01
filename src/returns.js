// Gains without deposits and withdrawals. Read-only calculations shared by every screen that shows a return.
import {dividendList} from './extras.js';
const num=v=>Number.isFinite(Number(v))?Number(v):0;
// "2026. 12. 3." / "2026-12-03" -> "2026-12-03" (empty if unparsable)
export const dateKey=d=>{const m=String(d||'').match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);return m?`${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`:'';};

function flowsByDate(items,amount){
  return (items||[]).map(t=>({date:dateKey(t?.date||t?.tradedAt),usd:t?.curr==='USD',amount:amount(t)})).filter(f=>f.date&&f.amount);
}
const sumFlows=(flows,after,upto,rate)=>flows.reduce((a,f)=>f.date>after&&f.date<=upto?a+f.amount*(f.usd?rate:1):a,0);

// One entry per snapshot pair: {date, base, gain, flow, estimated, skipped}.
// Broker syncs change cash without a deposit record, so cash that trades and records do not explain is checked:
//  - it cancels against a neighbouring day: a trade booked a day late, not a deposit
//  - the total jumped by about the same amount: an unrecorded deposit or withdrawal
//  - the day still moved over 6%: holdings and cash were out of step, so the day is left out
// `dividends` raise cash but are earnings: they explain a cash move without counting as a deposit.
export function dailyGains(snapshots,txns=[],cashTxns=[],dividends=[]){
  const snaps=(snapshots||[]).filter(s=>s&&s.date&&num(s.totalKRW)>0).sort((a,b)=>a.date.localeCompare(b.date));
  const trades=flowsByDate(txns,t=>(t.mode==='buy'?1:-1)*(num(t.totalAmount)||num(t.qty)*num(t.price)));
  const deposits=flowsByDate(cashTxns,t=>(t.mode==='out'?-1:1)*num(t.amount)),income=flowsByDate(dividends,d=>num(d.amount));
  const days=[];
  for(let i=1;i<snaps.length;i++){
    const a=snaps[i-1],b=snaps[i],rate=num(b.rate)||1;
    const recorded=sumFlows(deposits,a.date,b.date,rate),known=Number.isFinite(a.cashKRW)&&Number.isFinite(b.cashKRW);
    days.push({date:b.date,base:num(a.totalKRW),move:num(b.totalKRW)-num(a.totalKRW)-recorded,recorded,
      loose:known?b.cashKRW-a.cashKRW+sumFlows(trades,a.date,b.date,rate)-recorded-sumFlows(income,a.date,b.date,rate):0});
  }
  return days.map((d,i)=>{
    const late=[days[i-1],days[i+1]].some(n=>n&&Math.abs(n.loose+d.loose)<Math.abs(d.loose)*.15);
    const deposit=!late&&Math.abs(d.loose)>d.base*.005&&Math.abs(d.move-d.loose)<Math.abs(d.move)/2;
    const gain=deposit?d.move-d.loose:d.move;
    const skipped=!late&&Math.abs(d.loose)>d.base*.01&&Math.abs(gain)>d.base*.06;
    return {date:d.date,base:d.base,gain:skipped?0:gain,flow:skipped?0:d.recorded+(deposit?d.loose:0),estimated:deposit,skipped};
  });
}

const gainsOf=(state,snapshots)=>{
  const dividends=dividendList(state),booked=new Set(dividends.filter(d=>d.booked).map(d=>d.key));
  return dailyGains(snapshots,state.txns,(state.cashTxns||[]).filter(t=>!booked.has(`cash:${t?.id}`)),dividends);
};

// Chained return from the first snapshot on or after `from`: {points:[{date,pct}], pct, gain, skipped, estimated} or null.
export function periodReturn(state,from=''){
  const dates=(state.snapshots||[]).filter(s=>s&&s.date>=from&&num(s.totalKRW)>0).map(s=>s.date).sort();
  if(dates.length<2)return null;
  // Computed over the full history so the first day in range still sees its neighbours.
  const days=gainsOf(state,state.snapshots).filter(d=>d.date>dates[0]);
  let index=1;
  const points=[{date:dates[0],pct:0}];
  for(const d of days){index*=Math.max(0,1+d.gain/d.base);points.push({date:d.date,pct:(index-1)*100});}
  return {points,days,pct:(index-1)*100,gain:days.reduce((a,d)=>a+d.gain,0),skipped:days.filter(d=>d.skipped).length,estimated:days.filter(d=>d.estimated).length};
}

// Snapshots rescaled so that only gains move them, for comparisons that read totalKRW.
export function returnSnapshots(state){
  return (periodReturn(state)?.points||[]).map(p=>({date:p.date,totalKRW:100+p.pct}));
}

const liveRate=s=>s?.rateSource==='market';

// Exchange rate on a day: the nearest market rate up to four days earlier, otherwise today's (known:false).
export function rateAt(state,date){
  const near=(state.snapshots||[]).filter(s=>s?.date<=date&&liveRate(s)&&num(s.rate)>0).sort((a,b)=>b.date.localeCompare(a.date))[0];
  return near&&Date.parse(date)-Date.parse(near.date)<=4*86400000?{rate:num(near.rate),known:true}:{rate:num(state.rate),known:false};
}

// Change since the last snapshot before `today`. fx is null while the earlier rate was not a live one;
// the gain then leaves the exchange rate out instead of showing a jump that did not happen today.
export function todayChange(state,today,live){
  const past=(state.snapshots||[]).filter(s=>s&&s.date<today&&num(s.totalKRW)>0).sort((a,b)=>a.date.localeCompare(b.date));
  const prev=past.at(-1),rate=num(state.rate);
  if(!prev||!(rate>0)||!live)return null;
  const day=gainsOf(state,[...past,{date:today,totalKRW:live.totalKRW,cashKRW:live.cashKRW,rate}]).at(-1);
  if(day.skipped)return null;
  const usd=(state.stocks||[]).reduce((a,s)=>a+(s.curr==='USD'?num(s.qty)*num(s.cur):0),0)+Object.values(state.cash||{}).reduce((a,c)=>a+num(c?.USD),0);
  const effect=num(prev.rate)>0?usd*(rate-prev.rate):0,fx=liveRate(prev)&&state.rateAsOf?effect:null;
  const price=day.gain-effect,gain=fx===null?price:day.gain;
  return {since:prev.date,gain,pct:gain/day.base*100,price,fx,flow:day.flow,estimated:day.estimated};
}

// Price moves since the previous snapshot. A holding traded since then is listed only if its earlier quantity was stored.
export function todayMovers(state,today){
  const prev=(state.snapshots||[]).filter(s=>s&&s.byStock&&s.date<today).sort((a,b)=>a.date.localeCompare(b.date)).at(-1);
  const rate=num(state.rate);
  if(!prev||!(rate>0))return [];
  const from=new Date(Date.parse(prev.date)-4*86400000).toISOString().slice(0,10); // trades can be booked a few days late
  const traded=new Set((state.txns||[]).filter(t=>dateKey(t.date)>=from).flatMap(t=>[t.stockId,t.name]));
  return (state.stocks||[]).flatMap(s=>{
    const qty=num(s.qty),value=num(prev.byStock[s.name]);
    const before=num(prev.qtyByStock?.[s.name])||(prev.qtyByStock||traded.has(s.id)||traded.has(s.name)?0:qty);
    if(!(qty>0&&value>0&&before>0&&num(s.cur)>0))return [];
    const fx=s.curr==='USD'?rate:1,oldFx=s.curr==='USD'?num(prev.rate)||rate:1,old=value/before/oldFx,pct=(num(s.cur)/old-1)*100;
    return [{id:s.id,name:s.name,since:prev.date,pct,change:qty*(num(s.cur)-old)*oldFx,value:qty*num(s.cur)*fx}];
  }).sort((a,b)=>Math.abs(b.change)-Math.abs(a.change));
}

// Realised result of a sale. `costs` holds averages the owner entered for sales the broker reported without one.
export function saleResult(t,costs={}){
  const qty=num(t.qty);
  if(!t.costBasisUnknown)return {pnl:num(t.pnl),cost:num(t.prevAvg)*qty,entered:false};
  const avg=num(costs?.[t.id]);
  return avg>0?{pnl:(num(t.totalAmount)||qty*num(t.price))-avg*qty-num(t.fee),cost:avg*qty,entered:true}:null;
}
export const salesWithoutCost=state=>(state.txns||[]).filter(t=>t.mode==='sell'&&!saleResult(t,state.saleCosts));
