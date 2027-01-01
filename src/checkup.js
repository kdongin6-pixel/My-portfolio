// Checkup screen: cash at a glance, real size of leveraged products, their drift, weight limit and the owner's plans. Calculations only.
import {valuation} from './portfolio-read.js';
import {valuationCashKRW} from './settlement-value.js';
import {dateKey} from './returns.js';

const num=v=>Number.isFinite(Number(v))?Number(v):0;
const clean=t=>String(t||'').trim().toUpperCase();
const own=(state,key)=>{const v=state.extras?.[key];return v&&!v.deleted?v:null;};
// Index funds and cash-like funds are not a concentration in one company. Same rule as ownerWide_ on the server.
// Names cover funds without a tag.
const isWide=s=>/^(초단기채|미국지수)/.test(s.tag||'')||/초단기|0-3M|머니마켓|나스닥\s?100|S&P\s?500|INVESCO QQQ/i.test(s.name||'');
export const isCashLike=s=>/^초단기채/.test(s?.tag||'')||/초단기|0-3M|머니마켓/i.test(s?.name||'')||['SGOV','BIL'].includes(clean(s?.ticker));
const heldRows=state=>valuation(state.stocks||[],state.rate).rows.filter(r=>r.valueKRW>0);
const totalOf=(state,rows=heldRows(state))=>rows.reduce((a,r)=>a+r.valueKRW,0)+valuationCashKRW(state,'전체');

// ── Cash at a glance ──
export function cashView(state){
  const held=heldRows(state),total=totalOf(state,held),rate=num(state.rate),rows=[];
  for(const acct of Object.keys(state.cash||{})){
    const usd=num(state.cash[acct]?.USD),krw=valuationCashKRW(state,acct)-usd*rate;
    if(Math.abs(usd)>=.01)rows.push({kind:'cash',acct,curr:'USD',amount:usd,value:usd*rate});
    if(Math.abs(krw)>=1)rows.push({kind:'cash',acct,curr:'KRW',amount:krw,value:krw});
  }
  for(const r of held)if(isCashLike(r.s))rows.push({kind:'fund',id:r.s.id,name:r.s.name,acct:r.s.acct,curr:r.s.curr,value:r.valueKRW});
  const sum=rows.reduce((a,r)=>a+r.value,0);
  return {rows:rows.sort((a,b)=>b.value-a.value),sum,total,share:total>0?sum/total*100:0};
}

// ── Leveraged and inverse products ──
// The multiple and the original stock are read from the product name; the owner can correct both.
const KNOWN={TQQQ:[3,'QQQ'],SQQQ:[-3,'QQQ'],QLD:[2,'QQQ'],UPRO:[3,'SPY'],SPXL:[3,'SPY'],SPXU:[-3,'SPY'],SSO:[2,'SPY'],SOXL:[3,'SOXX'],SOXS:[-3,'SOXX'],GDXU:[3,'GDX'],GDXD:[-3,'GDX'],NUGT:[2,'GDX'],BITX:[2,'BTC-USD'],BITU:[2,'BTC-USD'],TSLL:[2,'TSLA'],NVDL:[2,'NVDA']};
const NOT_TICKERS=['GOLD','OIL','BULL','BEAR','DAILY','LONG','SHORT','ETF','ETN','ETC','TECH','BANK'];
export function leverageOf(stock,state={}){
  const ticker=clean(stock?.ticker),name=String(stock?.name||'').toUpperCase(),saved=own(state,`factor:${ticker}`);
  const m=name.match(/(?:^|[\s(가-힣])([-−]?)\s*(\d(?:\.\d+)?)\s*(?:X(?![A-Z])|배)/);
  const inverse=/인버스|베어|\bBEAR\b|INVERSE|\bSHORT\b(?![\s-]*(TERM|TREASURY|DURATION))/.test(name);
  let factor=1;
  if(m&&Number(m[2])>0)factor=Number(m[2])*(m[1]||inverse?-1:1);
  else if(KNOWN[ticker])factor=KNOWN[ticker][0];
  else if(inverse)factor=-1;
  else if(/레버리지(?!셰어즈)/.test(name))factor=2;
  const inBrackets=name.match(/\(([A-Z][A-Z.]{0,5})\)/)?.[1],before=name.match(/(?:^|\s)([A-Z]{1,5})\s+[-−]?\d(?:\.\d+)?X/)?.[1];
  const under=inBrackets||KNOWN[ticker]?.[1]||(/BITCOIN|비트코인/.test(name)?'BTC-USD':before&&!NOT_TICKERS.includes(before)?before:'');
  return {factor:num(saved?.x)||factor,under:saved?clean(saved.under):under,guessed:!saved};
}
// Money put in against money that really moves: 3x counts three times, −1x counts against the rest, cash-like funds do not move.
export function exposure(state){
  const held=heldRows(state),total=totalOf(state,held);
  const rows=held.filter(r=>!isCashLike(r.s)).map(r=>{const {factor,under,guessed}=leverageOf(r.s,state);return {id:r.s.id,name:r.s.name,ticker:clean(r.s.ticker),value:r.valueKRW,factor,under,guessed,real:r.valueKRW*factor};});
  const sum=f=>rows.reduce((a,r)=>a+f(r),0),put=sum(r=>r.value),up=sum(r=>Math.max(0,r.real)),down=sum(r=>Math.max(0,-r.real));
  return {total,put,up,down,net:up-down,share:v=>total>0?v/total*100:0,multiples:rows.filter(r=>r.factor!==1).sort((a,b)=>Math.abs(b.real)-Math.abs(a.real))};
}
// First day of the current position. '' when shares were there before the records began.
export function heldSince(state,stock){
  const ticker=clean(stock.ticker),txns=(state.txns||[]).filter(t=>t.acct===stock.acct&&(t.ticker?clean(t.ticker)===ticker:t.stockId===stock.id||t.name===stock.name)&&dateKey(t.date)&&num(t.qty)>0);
  const order=t=>dateKey(t.date)+(t.mode==='buy'?'0':'1');
  let qty=num(stock.qty)-txns.reduce((a,t)=>a+(t.mode==='buy'?1:-1)*num(t.qty),0),since='';
  for(const t of txns.sort((a,b)=>order(a).localeCompare(order(b)))){
    if(t.mode==='buy'&&qty<=1e-6)since=dateKey(t.date);
    qty+=(t.mode==='buy'?1:-1)*num(t.qty);
    if(qty<=1e-6)since='';
  }
  return since;
}
// Both returns run from the same close to the same close, so the buying price does not matter. Null until two shared days exist.
export function drift(product,under,factor,since=''){
  const other=new Map(under||[]),days=(product||[]).filter(([d])=>d>=since&&other.has(d));
  if(days.length<2)return null;
  const [from,a]=days[0],[to,b]=days.at(-1),own=(b/a-1)*100,base=(other.get(to)/other.get(from)-1)*100;
  return {from,to,own,base,simple:base*factor,gap:own-base*factor};
}

// ── Weight limit ──
export const stockLimit=state=>num(own(state,'limit:stock')?.pct);
export function overLimit(state,limit=stockLimit(state)){
  const held=heldRows(state),total=totalOf(state,held),byName=new Map();
  for(const r of held)if(!isWide(r.s)){const x=byName.get(r.s.name)||{id:r.s.id,name:r.s.name,value:0};x.value+=r.valueKRW;byName.set(r.s.name,x);}
  const rows=[...byName.values()].map(x=>({...x,share:total>0?x.value/total*100:0})).sort((a,b)=>b.share-a.share);
  return {rows,over:limit>0?rows.filter(r=>r.share>limit):[]};
}

// ── Plans ── why it was bought, when to sell, and price levels in the stock's own currency. One per ticker.
export const planOf=(state,stock)=>own(state,`plan:${clean(stock?.ticker)}`);
export function plans(state){
  const seen=new Set();
  return (state.stocks||[]).flatMap(s=>{
    const k=clean(s.ticker),plan=planOf(state,s);
    if(!k||!plan||seen.has(k)||!(num(s.qty)>0))return [];
    seen.add(k);
    const cur=num(s.cur),hit=cur>0&&num(plan.above)>0&&cur>=plan.above?'above':cur>0&&num(plan.below)>0&&cur<=plan.below?'below':null;
    return [{s,plan,hit}];
  });
}
