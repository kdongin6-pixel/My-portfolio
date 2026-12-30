// ═══════════════════════════════════════════
// 상태 (현금 분리) + localStorage 저장/로드 + 스냅샷
// ═══════════════════════════════════════════
import {DEFAULT_TAGS,TC_DEFAULT} from './constants.js';
import {scheduleCloudSave} from './cloud.js';
import {quoteInfo,positive} from './portfolio-read.js';
import {valuationCashKRW} from './settlement-value.js';

// API URL is stored in localStorage only — never in source code
export function getApiUrl(){return localStorage.getItem('pf_api_url')||'';}
export function setApiUrl(url){localStorage.setItem('pf_api_url',url.trim());}

// GAS 조회(doGet/doPost) 인증용 공유 시크릿 — localStorage에만 저장
export function getApiSecret(){return localStorage.getItem('pf_api_secret')||'';}
export function setApiSecret(secret){localStorage.setItem('pf_api_secret',secret.trim());}

export let S={
  stocks:[],
  cash:{메리츠증권:{USD:0,KRW:0},ISA:{USD:0,KRW:0}},
  cashTxns:[],
  txns:[],
  agentImports:[],
  kisMirror:null,
  meritzMirror:null,meritzApproval:null,
  saleCosts:{},
  snapshots:[],
  intradaySnaps:[],
  journal:[],
  journalDeletedIds:[],
  tags:[...DEFAULT_TAGS],
  tagColors:{...TC_DEFAULT},
  rate:1510,
  tab:"home",acct:"전체",wMode:"stock",modal:null,syncMsg:"",showCash:false,showTrend:false,
  trendPeriod:"1M",
  jFilter:"전체",txnAcct:"전체",
  sortBy:"eval",sortDir:"desc",viewMode:"table",chartView:"donut",
  readStatus:"pending",quoteQuality:null,rateAsOf:null,
  benchmark:null,longHistory:null,longHistoryStatus:null,
  cloudStatus:"",
  lastCloudSync:null,
  autoSyncTimer:null,
  marketData:null, marketLoading:false, mktEtfTab:"etf"
};

export function load(){
  try{
    const d=JSON.parse(localStorage.getItem("pf_v3")||"null");
    if(d){
      S.stocks=(d.stocks||[]).filter(s=>s&&s.name).map(s=>({
        ...s,
        qty:Number(s.qty)||0,
        avg:Number(s.avg)||0,
        cur:Number(s.cur)||0
      }));
      S.cash=d.cash||{메리츠증권:{USD:0,KRW:0},ISA:{USD:0,KRW:0}};
      for(const acct in S.cash){
        if(!S.cash[acct])S.cash[acct]={USD:0,KRW:0};
        S.cash[acct].USD=Number(S.cash[acct].USD)||0;
        S.cash[acct].KRW=Number(S.cash[acct].KRW)||0;
      }
      S.cashTxns=d.cashTxns||[];
      S.txns=d.txns||[];
      S.agentImports=d.agentImports||[];
      S.kisIsaSettlement=d.kisIsaSettlement||null;
      S.saleCosts=d.saleCosts||{};
      S.updatedAt=d.updatedAt||null;
      S.snapshots=(d.snapshots||[]).filter(s=>s&&!isNaN(s.totalKRW));
      S.intradaySnaps=d.intradaySnaps||[];
      S.journal=d.journal||[];
      S.journalDeletedIds=d.journalDeletedIds||[];
      S.tags=d.tags||[...DEFAULT_TAGS];
      S.tagColors=d.tagColors||{...TC_DEFAULT};
      S.rate=Number(d.rate)||1510;
    }else{
      migrateFromV2();
    }
  }catch(e){
    console.error("load error",e);
    migrateFromV2();
  }
}

function migrateFromV2(){
  try{
    const v2=JSON.parse(localStorage.getItem("pf_v2")||"null");
    if(v2&&v2.stocks){
      v2.stocks.forEach(s=>{
        if(s.name.includes("현금")||s.name.includes("💵")){
          if(!S.cash[s.acct])S.cash[s.acct]={USD:0,KRW:0};
          S.cash[s.acct][s.curr]+=s.qty*s.avg;
        }else{
          S.stocks.push(s);
        }
      });
      S.txns=v2.txns||[];
      S.rate=v2.rate||1510;
      save();
      return;
    }
  }catch(e){}
  // Fresh install is not a ledger edit. Do not timestamp/save an empty state
  // ahead of the authoritative server or enqueue a cloud write on page load.
  S.cash={메리츠증권:{USD:0,KRW:0},ISA:{USD:0,KRW:0}};
  S.updatedAt=null;
}

function canSnapshot(){return S.stocks.filter(s=>positive(s.qty)).every(s=>quoteInfo(s).confirmed&&(s.curr!=="USD"||positive(S.rate)));}

export function updateIntradaySnap(){
  if(!canSnapshot())return;
  const holdings=(S.stocks||[]).filter(s=>positive(s.qty));
  if(!holdings.length)return;
  const now=new Date();
  if(S.intradaySnaps.length>0){
    const last=new Date(S.intradaySnaps[S.intradaySnaps.length-1].dt);
    if(now-last<30*60*1000)return;
  }
  const stockKRW=holdings.reduce((a,s)=>a+(s.curr==="USD"?s.qty*s.cur*S.rate:s.qty*s.cur),0);
  const cashKRW=valuationCashKRW(S,'전체');
  const inv=holdings.reduce((a,s)=>a+(s.curr==="USD"?s.qty*s.avg*S.rate:s.qty*s.avg),0);
  const pnl=stockKRW-inv;
  const pct=inv>0?pnl/inv*100:0;
  S.intradaySnaps.push({dt:now.toISOString(),totalKRW:Math.round(stockKRW+cashKRW),pct:Number(pct.toFixed(2))});
  const cutoff=new Date(now);cutoff.setDate(cutoff.getDate()-2);
  S.intradaySnaps=S.intradaySnaps.filter(s=>new Date(s.dt)>=cutoff);
}

export function save(){
  updateTodaySnapshot();
  updateIntradaySnap();
  S.updatedAt=new Date().toISOString();
  localStorage.setItem("pf_v3",JSON.stringify({
    stocks:S.stocks,cash:S.cash,cashTxns:S.cashTxns,txns:S.txns,agentImports:S.agentImports,
    snapshots:S.snapshots,intradaySnaps:S.intradaySnaps,journal:S.journal,journalDeletedIds:S.journalDeletedIds,
    tags:S.tags,tagColors:S.tagColors,rate:S.rate,kisIsaSettlement:S.kisIsaSettlement,saleCosts:S.saleCosts,
    updatedAt:S.updatedAt
  }));
  scheduleCloudSave();
}

// ═══════════════════════════════════════════
// 일간 스냅샷
// ═══════════════════════════════════════════
export function todayKey(d=new Date()){
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

// Net buy KRW per stock (buy +, sell -) for trades dated in (afterDate, uptoDate].
// Kept in sync with netFlowByStock in intelligence.js and netFlowByStock_ in Code.gs (state.js is loaded standalone in tests, so no import).
function netFlowByStock(txns,afterDate,uptoDate,rate){
  const flow={};
  for(const t of txns||[]){
    const m=String(t.date||'').match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);
    if(!m)continue;
    const k=`${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`;
    if(k<=afterDate||k>uptoDate)continue;
    const amt=Number(t.totalAmount)||Number(t.qty||0)*Number(t.price||0);
    flow[t.name]=Math.round((flow[t.name]||0)+(t.mode==='buy'?1:-1)*amt*(t.curr==='USD'?Number(rate)||1:1));
  }
  return flow;
}

// Latest snapshot date before `today` ('' if none); trades after it belong to today's snapshot.
function previousSnapshotDate(today){
  return (S.snapshots||[]).map(x=>x.date).filter(d=>d<today).sort().pop()||'';
}

export function updateTodaySnapshot(){
  if(!canSnapshot())return;
  const holdings=(S.stocks||[]).filter(s=>positive(s.qty));
  if(!holdings.length)return;
  const today=todayKey();
  const stockKRW=holdings.reduce((a,s)=>a+(s.curr==="USD"?s.qty*s.cur*S.rate:s.qty*s.cur),0);
  const inv=holdings.reduce((a,s)=>a+(s.curr==="USD"?s.qty*s.avg*S.rate:s.qty*s.avg),0);
  const cashKRW=valuationCashKRW(S,'전체');
  const pnl=stockKRW-inv;
  const pct=inv>0?pnl/inv*100:0;
  const byStock={},qtyByStock={};
  holdings.forEach(s=>{qtyByStock[s.name]=(qtyByStock[s.name]||0)+Number(s.qty);byStock[s.name]=(byStock[s.name]||0)+Math.round(s.curr==="USD"?s.qty*s.cur*S.rate:s.qty*s.cur);});

  const snap={date:today,totalKRW:Math.round(stockKRW+cashKRW),stockKRW:Math.round(stockKRW),
    cashKRW:Math.round(cashKRW),pnl:Math.round(pnl),pct:Number(pct.toFixed(2)),rate:S.rate,rateSource:S.rateAsOf?"market":"sheet",byStock,qtyByStock,
    flowByStock:netFlowByStock(S.txns,previousSnapshotDate(today),today,S.rate)};
  const idx=S.snapshots.findIndex(x=>x.date===today);
  if(idx>=0)S.snapshots[idx]=snap;
  else S.snapshots.push(snap);
  S.snapshots.sort((a,b)=>a.date.localeCompare(b.date));

  const cutoff=new Date();cutoff.setFullYear(cutoff.getFullYear()-1);
  const cutoffStr=cutoff.toISOString().slice(0,10);
  S.snapshots=S.snapshots.filter(x=>x.date>=cutoffStr);
}
