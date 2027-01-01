// Looking back: last session's day change, sales after the fact, trade scorecard and monthly report. Calculations only.
import {dateKey,saleResult,periodReturn,rateAt} from './returns.js';
import {calcDayAttribution} from './intelligence.js';
import {dividendList} from './extras.js';
import {alignSeries} from './benchmark-calc.js';

const num=v=>Number.isFinite(Number(v))?Number(v):0;
const sum=(list,f)=>list.reduce((a,x)=>a+f(x),0);
const clean=t=>String(t||'').trim().toUpperCase();
const amountOf=t=>num(t.totalAmount)||num(t.qty)*num(t.price);

// ── Day change of the last regular session, as broker apps show it ──
// Null when the server sent no session prices. A holding whose quote is from an older session than the rest of its market is left out.
export function sessionChange(state){
  const held=(state.stocks||[]).filter(s=>num(s.qty)>0),rate=num(state.rate),quotes=state.dailyQuotes||{};
  const rows=held.flatMap(s=>{
    const q=quotes[clean(s.ticker)],fx=s.curr==='USD'?rate:1;
    if(!q||!(num(q.price)>0&&num(q.prev)>0&&fx>0)||q.currency!==s.curr)return [];
    return [{id:s.id,name:s.name,curr:s.curr,session:q.session,pct:(q.price/q.prev-1)*100,change:num(s.qty)*(q.price-q.prev)*fx,value:num(s.qty)*(num(s.cur)||q.price)*fx,base:num(s.qty)*q.prev*fx}];
  });
  if(!rows.length)return null;
  const sessions={};for(const r of rows)if(!(sessions[r.curr]>=r.session))sessions[r.curr]=r.session;
  const list=rows.filter(r=>r.session===sessions[r.curr]).sort((a,b)=>Math.abs(b.change)-Math.abs(a.change));
  return {rows:list,sessions,missing:held.length-list.length,change:sum(list,r=>r.change),pct:sum(list,r=>r.change)/sum(list,r=>r.base)*100};
}

// ── Sales ──
// Older records have no ticker, so it is looked up by stock id or name.
function tickerLookup(state){
  const byId=new Map(),byName=new Map();
  for(const t of [...(state.txns||[]),...(state.stocks||[])])if(t?.ticker&&t.name)byName.set(t.name,clean(t.ticker));
  for(const s of state.stocks||[])if(s?.ticker)byId.set(s.id,clean(s.ticker));
  return t=>clean(t.ticker)||byId.get(t.stockId)||byName.get(t.name)||'';
}
// Days held, first bought first sold. Shares that were there before the records began count as the oldest and have no date.
function holdingDays(state,keyOf){
  const txns=(state.txns||[]).filter(t=>dateKey(t?.date)&&num(t.qty)>0),net=new Map(),held=new Map(),lots=new Map(),out=new Map();
  for(const t of txns){const k=keyOf(t);net.set(k,(net.get(k)||0)+(t.mode==='buy'?1:-1)*num(t.qty));}
  for(const s of state.stocks||[]){const k=keyOf({...s,stockId:s.id});held.set(k,(held.get(k)||0)+num(s.qty));}
  for(const [k,n] of net){const before=(held.get(k)||0)-n;lots.set(k,before>1e-6?[{qty:before,date:''}]:before<-1e-6?null:[]);}
  const order=t=>dateKey(t.date)+(t.mode==='buy'?'0':'1');
  for(const t of [...txns].sort((a,b)=>order(a).localeCompare(order(b)))){
    const queue=lots.get(keyOf(t));
    if(!queue)continue; // more sold than recorded: the order of lots is unknown
    if(t.mode==='buy'){queue.push({qty:num(t.qty),date:dateKey(t.date)});continue;}
    let left=num(t.qty),days=0,known=true;
    while(left>1e-6&&queue.length){const lot=queue[0],used=Math.min(left,lot.qty);if(lot.date)days+=used*(Date.parse(dateKey(t.date))-Date.parse(lot.date))/86400000;else known=false;left-=used;lot.qty-=used;if(lot.qty<=1e-6)queue.shift();}
    if(known&&left<=1e-6)out.set(t,days/num(t.qty));
  }
  return out;
}
// One row per stock, account and day, so an order filled in pieces counts once. pnl is null while any part has no cost.
export function saleGroups(state){
  const ticker=tickerLookup(state),keyOf=t=>`${t.acct}|${ticker(t)||t.name}`,days=holdingDays(state,keyOf),groups=new Map();
  for(const t of state.txns||[]){
    const date=dateKey(t?.date),qty=num(t?.qty);
    if(t?.mode!=='sell'||!date||!(qty>0&&amountOf(t)>0))continue;
    const key=`${date}|${keyOf(t)}`,g=groups.get(key)||{key,date,name:t.name,ticker:ticker(t),acct:t.acct,curr:t.curr,qty:0,amount:0,pnl:0,cost:0,dayQty:0};
    const r=saleResult(t,state.saleCosts),d=days.get(t);
    g.qty+=qty;g.amount+=amountOf(t);
    if(!r||!(r.cost>0))g.pnl=null;else if(g.pnl!==null){g.pnl+=r.pnl;g.cost+=r.cost;}
    g.dayQty=d===undefined||g.dayQty===null?null:g.dayQty+d*qty;
    groups.set(key,g);
  }
  return [...groups.values()].map(({dayQty,...g})=>{
    const fx=g.curr==='USD'?rateAt(state,g.date).rate:1;
    return {...g,price:g.amount/g.qty,pct:g.pnl===null?null:g.pnl/g.cost*100,pnlKRW:g.pnl===null?null:g.pnl*fx,days:dayQty===null?null:dayQty/g.qty};
  }).sort((a,b)=>b.date.localeCompare(a.date)||a.name.localeCompare(b.name));
}

// What each sold share is worth now. Share splits after the sale are undone; the money uses today's rate on both sides.
export function afterSales(state,groups=saleGroups(state)){
  const rows=groups.map(g=>{
    const q=state.dailyQuotes?.[g.ticker],ok=q&&num(q.price)>0&&q.currency===g.curr;
    if(!ok)return {...g,now:null};
    const ratio=(q.splits||[]).filter(s=>s.date>g.date).reduce((a,s)=>a*num(s.ratio),1)||1,fx=g.curr==='USD'?num(state.rate):1;
    return {...g,now:q.price*ratio,since:(q.price*ratio/g.price-1)*100,diffKRW:(q.price*ratio-g.price)*g.qty*fx};
  }),known=rows.filter(r=>r.now!==null);
  return {rows,known:known.length,missing:rows.length-known.length,up:known.filter(r=>r.since>0).length,down:known.filter(r=>r.since<0).length,diffKRW:sum(known,r=>r.diffKRW)};
}

export function scorecard(groups){
  const list=groups.filter(g=>g.pnl!==null),wins=list.filter(g=>g.pnl>0),losses=list.filter(g=>g.pnl<0);
  const mean=(a,f)=>{const v=a.map(f).filter(x=>x!==null);return v.length?sum(v,x=>x)/v.length:null;};
  const side=a=>({count:a.length,pct:mean(a,g=>g.pct),krw:mean(a,g=>g.pnlKRW),days:mean(a,g=>g.days),daysOf:a.filter(g=>g.days!==null).length});
  const sorted=[...list].sort((a,b)=>b.pnlKRW-a.pnlKRW);
  return {count:list.length,missing:groups.length-list.length,totalKRW:sum(list,g=>g.pnlKRW),winRate:list.length?wins.length/list.length*100:null,win:side(wins),loss:side(losses),
    best:sorted[0]?.pnl>0?sorted[0]:null,worst:sorted.at(-1)?.pnl<0?sorted.at(-1):null};
}

// Sales split by calendar week (Monday to Sunday) or month, newest first. Only periods with a sale are listed.
export function scorePeriods(groups,unit){
  const shift=(date,by)=>new Date(Date.parse(date)+by*86400000).toISOString().slice(0,10),parts=new Map();
  for(const g of groups){const from=unit==='week'?shift(g.date,-((new Date(g.date).getUTCDay()+6)%7)):g.date.slice(0,7)+'-01';parts.set(from,[...(parts.get(from)||[]),g]);}
  return [...parts].sort((a,b)=>b[0].localeCompare(a[0])).map(([from,list])=>({from,to:unit==='week'?shift(from,6):monthEnd(from.slice(0,7)),groups:list,score:scorecard(list)}));
}

// ── Month ──
export const shiftMonth=(month,by)=>{const [y,m]=month.split('-').map(Number);return new Date(Date.UTC(y,m-1+by,1)).toISOString().slice(0,7);};
const monthEnd=month=>new Date(Date.parse(shiftMonth(month,1)+'-01')-86400000).toISOString().slice(0,10);
export function monthReport(state,month){
  const snaps=(state.snapshots||[]).filter(s=>s?.date&&num(s.totalKRW)>0).sort((a,b)=>a.date.localeCompare(b.date)),end=monthEnd(month),inside=snaps.filter(s=>s.date.startsWith(month));
  // The month starts from the last record before it, if that is at most a week old; otherwise from its own first record.
  const before=snaps.filter(s=>s.date<`${month}-01`).at(-1),base=before&&Date.parse(`${month}-01`)-Date.parse(before.date)<=7*86400000?before:inside[0],last=inside.at(-1);
  const result=base&&last&&base!==last?periodReturn({...state,snapshots:snaps.filter(s=>s.date<=end)},base.date):null;
  const real=(result?.days||[]).filter(d=>!d.skipped),byPct=[...real].sort((a,b)=>b.gain/b.base-a.gain/a.base);
  const txns=(state.txns||[]).filter(t=>dateKey(t?.date).startsWith(month)),groups=saleGroups(state).filter(g=>g.date.startsWith(month)),dividends=dividendList(state).filter(d=>d.date.startsWith(month));
  let index=null;
  if(result&&Array.isArray(state.benchmark?.SPY)){
    const points=result.points.map(p=>({date:p.date,close:100+p.pct})),a=alignSeries(points,state.benchmark.SPY);
    if(a.benchmark.length===points.length)index=(a.benchmark.at(-1).close/a.benchmark[0].close-1)*100;
  }
  // Holdings whose share count does not follow from the trades would show a broker correction as a gain, so they are left out.
  let movers=[],unclear=0;
  if(result&&base.byStock&&last.byStock){
    const moved=new Map();for(const t of state.txns||[]){const d=dateKey(t?.date);if(d>base.date&&d<=last.date)moved.set(t.name,(moved.get(t.name)||0)+(t.mode==='buy'?1:-1)*num(t.qty));}
    const fits=name=>base.qtyByStock&&last.qtyByStock&&Math.abs(num(base.qtyByStock[name])+(moved.get(name)||0)-num(last.qtyByStock[name]))<1e-6;
    const rows=calcDayAttribution([base,{...last,flowByStock:undefined}],state.txns).rows.filter(r=>Math.abs(r.change)>=1);
    movers=rows.filter(r=>fits(r.name));unclear=rows.length-movers.length;
  }
  return {month,from:base?.date||null,to:last?.date||null,result,index,bestDay:byPct[0]?.gain>0?byPct[0]:null,worstDay:byPct.at(-1)?.gain<0?byPct.at(-1):null,
    flow:sum(result?.days||[],d=>d.flow),buys:txns.filter(t=>t.mode==='buy').length,groups,score:scorecard(groups),
    dividendKRW:sum(dividends,d=>d.amount*(d.curr==='USD'?rateAt(state,d.date).rate:1)),movers,unclear};
}
