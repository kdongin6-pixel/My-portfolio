// 분석 계산: 손익 기여도·스트레스·위험 기준
import {saleResult,dateKey} from './returns.js';
// 읽기 전용 계산만 담당하며 거래/현금/스냅샷을 변경하지 않는다.

export const STRESS_SHOCKS={
  '전력·원전':-0.25,'반도체':-0.30,'AI·데이터센터':-0.25,'AI·빅테크':-0.25,'소프트웨어':-0.25,
  '미국지수·코어':-0.18,'레버리지·지수':-0.50,'레버리지·개별주':-0.50,'양자컴퓨팅':-0.40,
  '헬스케어':-0.15,'배당·방어':-0.10,'가치·복합금융':-0.15,'초단기채·현금성':-0.01,'금융·시장인프라':-0.15,
  '디지털자산·고변동':-0.50
};

export function analysisTag(stock){return stock?.ticker==='CME'?'금융·시장인프라':(stock?.tag||'태그 없음');}
export function calcStress(stocks,rate,total){
  const rows=[]; let loss=0;
  for(const s of stocks||[]){if(!(Number(s.qty)>0))continue;const value=s.qty*s.cur*(s.curr==='USD'?rate:1);const tag=analysisTag(s);const shock=STRESS_SHOCKS[tag]??-0.20;const row={ticker:s.ticker,name:s.name,tag,value,shock,loss:value*shock};rows.push(row);loss+=row.loss;}
  return {rows,totalLoss:loss,totalLossPct:total>0?loss/total*100:0};
}
function positionValue(s,rate=1){return Number(s?.qty)>0?Number(s.qty)*Number(s.cur||0)*(s.curr==='USD'?rate:1):0;}
function nativeToKrw(value,curr,rate=1){return Number(value||0)*(curr==='USD'?rate:1);}

// 원장과 현재 평가액을 분리해 보여주는 읽기 전용 손익 기여도.
// Older ledger trades have no ticker, so rows are also found by name; fully sold stocks keep their realised result.
export function calcPerformanceAttribution(stocks,txns=[],rate=1,saleCosts={}){
  const rows=[],byTicker=new Map(),byName=new Map();
  const rowFor=(ticker,name)=>{
    let row=(ticker&&byTicker.get(ticker))||byName.get(name);
    if(!row){row={ticker,name:name||ticker,value:0,cost:0,realized:0};rows.push(row);}
    if(ticker)byTicker.set(ticker,row);
    if(name)byName.set(name,row);
    return row;
  };
  for(const s of stocks||[]){
    if(!s.ticker&&!s.name)continue;
    const row=rowFor(String(s.ticker||''),String(s.name||''));
    row.value+=positionValue(s,rate);
    row.cost+=nativeToKrw(Number(s.qty||0)*Number(s.avg||0),s.curr,rate);
  }
  let unknownSales=0;
  for(const t of txns||[]){
    if(t.mode!=='sell')continue;
    const result=saleResult(t,saleCosts);
    if(!result){unknownSales++;continue;}
    rowFor(String(t.ticker||''),String(t.name||'')).realized+=nativeToKrw(result.pnl,t.curr,rate);
  }
  const all=rows.map(r=>({...r,unrealized:r.value-r.cost,contribution:r.value-r.cost+r.realized}));
  return {rows:all.sort((a,b)=>b.contribution-a.contribution),totalContribution:all.reduce((a,r)=>a+r.contribution,0),unrealized:all.reduce((a,r)=>a+r.unrealized,0),realized:all.reduce((a,r)=>a+r.realized,0),unknownSales};
}

// 최근 두 일별 스냅샷에서 확인 가능한 가격·평가액 변화 기여도.
// Net buy amount (KRW, buy +, sell -) per stock for trades dated in (afterDate, uptoDate]. Stored in snapshots as flowByStock.
export function netFlowByStock(txns,afterDate,uptoDate,rate=1){
  const flow={};
  for(const t of txns||[]){
    const k=dateKey(t.date);
    if(!k||k<=String(afterDate)||k>String(uptoDate))continue;
    const amt=Number(t.totalAmount)||Number(t.qty||0)*Number(t.price||0);
    flow[t.name]=Math.round((flow[t.name]||0)+(t.mode==='buy'?1:-1)*nativeToKrw(amt,t.curr,rate));
  }
  return flow;
}
// Buys/sells move value without any price change, so they are netted out.
// Uses the snapshot's own flowByStock; older snapshots without it fall back to txns.
export function calcDayAttribution(snapshots=[],txns=[]){
  const snaps=[...(snapshots||[])].filter(s=>s&&s.byStock).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
  if(snaps.length<2)return {date:null,rows:[],totalChange:null};
  const prev=snaps[snaps.length-2],last=snaps[snaps.length-1];
  const flow=last.flowByStock||netFlowByStock(txns,prev.date,last.date,Number(last.rate)||1);
  const names=new Set([...Object.keys(prev.byStock||{}),...Object.keys(last.byStock||{}),...Object.keys(flow)]);
  const rows=[...names].map(name=>({name,change:Number(last.byStock?.[name]||0)-Number(prev.byStock?.[name]||0)-(flow[name]||0)})).sort((a,b)=>b.change-a.change);
  return {date:last.date,previousDate:prev.date,rows,totalChange:Number(last.totalKRW||0)-Number(prev.totalKRW||0)};
}

export const RISK_BUDGETS={single:25,leverage:10,highVol:20,cashFloor:5};
export function calcRiskBudget(stocks,cash={},rate=1,total=0){
  const rows=(stocks||[]).filter(s=>Number(s.qty)>0).map(s=>({ticker:s.ticker,name:s.name,tag:analysisTag(s),value:positionValue(s,rate)}));
  const securities=rows.reduce((a,r)=>a+r.value,0);
  const cashValue=Object.values(cash||{}).reduce((a,c)=>a+nativeToKrw(c?.KRW,'KRW',rate)+nativeToKrw(c?.USD,'USD',rate),0);
  const nav=total||securities+cashValue;
  const top=rows.slice().sort((a,b)=>b.value-a.value)[0]||null;
  const leverageValue=rows.filter(r=>r.tag.startsWith('레버리지')).reduce((a,r)=>a+r.value,0);
  const highVolValue=rows.filter(r=>['레버리지·지수','레버리지·개별주','양자컴퓨팅','디지털자산·고변동'].includes(r.tag)).reduce((a,r)=>a+r.value,0);
  const pct=v=>nav>0?v/nav*100:0;
  const checks=[
    {key:'single',label:'단일 종목 집중',value:pct(top?.value||0),limit:RISK_BUDGETS.single,unit:'%',status:pct(top?.value||0)>RISK_BUDGETS.single?'주의':'정상',detail:top?.name||'—'},
    {key:'leverage',label:'레버리지 노출',value:pct(leverageValue),limit:RISK_BUDGETS.leverage,unit:'%',status:pct(leverageValue)>RISK_BUDGETS.leverage?'주의':'정상',detail:'레버리지 ETF·개별주'},
    {key:'highVol',label:'고변동 위성 노출',value:pct(highVolValue),limit:RISK_BUDGETS.highVol,unit:'%',status:pct(highVolValue)>RISK_BUDGETS.highVol?'주의':'정상',detail:'레버리지·양자·디지털자산'},
    {key:'cash',label:'현금 완충',value:pct(cashValue),limit:RISK_BUDGETS.cashFloor,unit:'%',status:pct(cashValue)<RISK_BUDGETS.cashFloor?'주의':'정상',detail:'USD·KRW 현금 환산'}
  ];
  return {nav,securities,cashValue,cashPct:pct(cashValue),top,checks,leverageValue,highVolValue};
}
