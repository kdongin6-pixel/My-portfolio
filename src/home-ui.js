// Home screen: today's change and why, sync status, movers, return, and what needs the owner.
import {S,save,todayKey,getApiUrl,getApiSecret} from './state.js';
import {fK,fP,fM} from './helpers.js';
import {esc,escName} from './holdings-ui.js';
import {valuation,quoteInfo,displayKst} from './portfolio-read.js';
import {valuationCashKRW} from './settlement-value.js';
import {todayChange,todayMovers,periodReturn,salesWithoutCost,saleResult} from './returns.js';
import {sessionChange} from './review.js';
import {upcomingCard} from './calendar-ui.js';
import {noticeRows} from './checkup-ui.js';
import {alignSeries} from './benchmark-calc.js';
import {getIdToken} from './auth.js';
import {syncSheets} from './cloud.js';
import {render} from './render.js';
import {modal,checkCard} from './extras-ui.js';

const signed=n=>`${n>0?'+':n<0?'−':''}${fK(Math.abs(n))}`;
const tone=n=>n>0?'pos':n<0?'neg':'';
const clock=at=>displayKst(at,'').slice(11,16);
const STALE_MS=3*3600*1000;

export function periodStart(period,now=new Date()){
  const d=new Date(now);
  if(period==='1W')d.setDate(d.getDate()-7);
  else if(period==='1M')d.setMonth(d.getMonth()-1);
  else if(period==='3M')d.setMonth(d.getMonth()-3);
  else if(period==='1Y')d.setFullYear(d.getFullYear()-1);
  else return '';
  return todayKey(d);
}

// Totals now and the change since the last snapshot. `change` is null until every price is newer than that snapshot.
export function liveToday(state,today=todayKey()){
  const v=valuation(state.stocks||[],state.rate),cashKRW=valuationCashKRW(state,'전체'),totalKRW=v.valueKRW+cashKRW;
  const complete=v.covered===v.total,prev=(state.snapshots||[]).filter(s=>s&&s.date<today).sort((a,b)=>a.date.localeCompare(b.date)).at(-1);
  const since=Date.parse(prev?.capturedAt||prev?.date);
  const fresh=v.rows.filter(r=>r.valueKRW!==null&&Date.parse(quoteInfo(r.s).requestedAt)>since).map(r=>r.s);
  return {totalKRW,complete,total:v.total,fresh,change:complete&&fresh.length===v.total?todayChange(state,today,{totalKRW,cashKRW}):null};
}

// Movers compare with the last record of an earlier day, which is not the US session's own daily change.
export function moversSince(movers,now=new Date()){
  const since=movers[0]?.since,last=new Date(now);last.setDate(last.getDate()-1);
  if(!since)return '주가 기준';
  return `${since===todayKey(last)?'어젯밤':since.slice(5).split('-').map(Number).join('.')} 기록 이후, 주가 기준`;
}

// Last session of each market, "미국 12.31 장 · 한국 12.30 장".
const sessionLabel=x=>[['USD','미국'],['KRW','한국']].filter(([c])=>x.sessions[c]).map(([c,label])=>`${label} ${x.sessions[c].slice(5).split('-').map(Number).join('.')} 장`).join(' · ');

const STOP_REASONS={
  cash_limit:'현금이 평소보다 크게 바뀌어 멈췄어요.',
  quantity_limit:'보유 수량이 한꺼번에 많이 바뀌어 멈췄어요.',
  disabled:'자동 반영이 꺼져 있어요.'
};
// One line for "is this data right?": {level:'ok'|'wait'|'bad', title, text, action, label}
export function syncStatus(state,configured,now=Date.now()){
  const reload={action:'sync',label:'다시 불러오기'};
  if(!configured)return {level:'bad',title:'아직 연결되지 않음',text:'설정에서 연결하면 잔고가 보여요.',action:'settings',label:'설정 열기'};
  if(state.readStatus==='error')return {level:'bad',title:'서버와 연결하지 못함',text:'지금 보이는 값은 마지막으로 받은 값이에요.',...reload};
  if(state.cloudStatus==='error')return {level:'bad',title:'마지막 저장이나 조회가 실패함',text:'연결과 Google 로그인을 확인한 뒤 다시 불러오세요.',...reload};
  if(state.readStatus!=='success')return {level:'wait',title:'불러오는 중',text:''};
  const m=state.meritzMirror,ok=['applied','unchanged'].includes(m?.status),okAt=Date.parse(m?.okAt||'');
  if(m&&!ok&&(STOP_REASONS[m.reason]||(Number.isFinite(okAt)&&now-okAt>STALE_MS))){
    const pending=m.pending,approved=pending&&state.meritzApproval?.key===pending.key;
    const title=pending?.count?`메리츠 거래 ${pending.count}건이 아직 안 들어옴`:'메리츠 거래 반영이 멈춤';
    if(approved)return {level:'wait',title:'확인했어요',text:'다음 자동 반영 때 들어와요. 매시 55분쯤이에요.'};
    return {level:'bad',title,text:`${STOP_REASONS[m.reason]||'증권사 자료를 3시간 넘게 읽지 못했어요.'} 총자산은 마지막으로 반영된 값이에요.`,...(pending?{action:'pending',label:'확인하고 반영'}:reload)};
  }
  if(state.kisMirror&&!state.kisMirror.active)return {level:'bad',title:'ISA 거래 반영이 멈춤',text:'ISA 잔고는 마지막으로 반영된 값이에요.',...reload};
  if(state.recordedAt&&now-Date.parse(state.recordedAt)>STALE_MS)return {level:'bad',title:'매시간 기록이 멈춤',text:`마지막 기록은 ${displayKst(state.recordedAt).slice(0,16)}이에요.`,...reload};
  return {level:'ok',title:'정상',text:state.recordedAt?`거래와 현금 ${clock(state.recordedAt)} 확인`:''};
}

const HOME_PERIODS=[['1W','1주'],['1M','1달'],['3M','3달'],['ALL','전체']];
const homePeriod=()=>HOME_PERIODS.some(([id])=>id===S.trendPeriod)?S.trendPeriod:'1M';
export function homeSeries(state){
  const r=periodReturn(state,periodStart(homePeriod()));
  if(!r)return null;
  const {portfolio,benchmark}=alignSeries(r.points.map(p=>({date:p.date,close:100+p.pct})),state.benchmark?.SPY);
  // Compare only when the index covers the whole period; a shorter line would start from a different day.
  const covers=benchmark.length===r.points.length&&portfolio.length>1;
  return {...r,dates:r.points.map(p=>p.date),mine:r.points.map(p=>p.pct),market:covers?benchmark.map(p=>(p.close/benchmark[0].close-1)*100):null};
}

const icon={ok:'<path d="m4 12 5 5L20 6"/>',wait:'<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',bad:'<path d="M12 3 2 20h20zM12 9v5M12 17v.5"/>'};
function statusHtml(s){
  return `<section class="home-status ${s.level}" role="status"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon[s.level]}</svg><div><b>${esc(s.title)}</b>${s.text?` <span>${esc(s.text)}</span>`:''}${s.action?`<button type="button" class="home-action" data-home-action="${s.action}">${s.label}</button>`:''}</div></section>`;
}

// Price and exchange-rate effects of the day on one axis, zero in the middle.
function splitBar(c){
  const most=Math.max(Math.abs(c.price),Math.abs(c.fx??0));
  if(c.fx===null||!(most>0))return '';
  const part=v=>v?`<i class="${v>0?'up':'down'}" style="width:${(Math.abs(v)/most*50).toFixed(1)}%"></i>`:'';
  const [a,b]=[c.price,c.fx],same=a*b>0;
  // Same direction: both effects share one side, so scale them to fit it together.
  if(same){const sum=Math.abs(a+b);return `<div class="home-split" aria-hidden="true"><i class="${a>0?'up':'down'}" style="width:50%"></i><i class="${a>0?'up':'down'} second" style="width:${(Math.abs(b)/sum*50).toFixed(1)}%"></i></div>`;}
  return `<div class="home-split" aria-hidden="true">${part(a)}${part(b)}</div>`;
}

export function mkHome(){
  const d=document.createElement('main');d.className='home paper-nums';
  const configured=!!getApiUrl()&&!!getApiSecret(),now=liveToday(S),c=now.change,ready=S.readStatus==='success'||S.stocks.length>0;
  const row=(label,value,cls=tone(value))=>`<div><dt>${label}</dt><dd class="${cls}">${signed(value)}</dd></div>`;
  const change=c?`<p class="home-change ${tone(c.gain)}">오늘 ${signed(c.gain)}원 (${fP(c.pct)})</p>${splitBar(c)}<dl class="home-why">${c.fx===null?row('주가로',c.price)+'<div><dt>환율로</dt><dd class="muted">아직 모름</dd></div>':[['환율로',c.fx],['주가로',c.price]].sort((x,y)=>x[1]-y[1]).map(x=>row(...x)).join('')}${Math.abs(c.flow)>=1?row(`${c.flow>0?'입금':'출금'}${c.estimated?' 추정':''} (수익에서 뺌)`,c.flow,'muted'):''}</dl>${c.fx===null?'<p class="home-note">환율 기록이 하루 쌓이면 환율로 번 돈도 나눠서 보여요.</p>':''}`
    :`<p class="home-change muted">${ready&&now.total?`오늘 변화는 시세를 모두 받으면 보여요 (${now.fresh.length}/${now.total})`:'아직 표시할 기록이 없어요'}</p>`;
  // Session prices when the server sent them, otherwise the change since the last stored record.
  const session=sessionChange(S),movers=(session?.rows||todayMovers({...S,stocks:now.fresh},todayKey())).filter(m=>Math.abs(m.change)>=1).slice(0,3),total=now.totalKRW;
  const series=homeSeries(S),period=homePeriod(),missing=salesWithoutCost(S),status=syncStatus(S,configured),notices=noticeRows();
  d.innerHTML=`<section class="home-hero"><p class="home-label">${now.complete?'총자산':'총자산 · 시세를 모르는 종목 제외'}</p><p class="home-total">${ready?fK(total)+'<small>원</small>':'—'}</p>${change}</section>
    ${status.level==='ok'?'':statusHtml(status)}
    <section class="home-card home-return"><div class="home-return-head"><h2>수익률</h2><div class="home-periods">${HOME_PERIODS.map(([id,label])=>`<button type="button" class="flt ${period===id?'on':''}" data-period="${id}" aria-pressed="${period===id}">${label}</button>`).join('')}</div></div>${series?`<p class="home-legend"><span class="mine"><b>나</b> 진한 선</span>${series.market?`<span class="market">S&amp;P 500 옅은 선</span>`:''}<span>입출금 제외</span></p><div class="home-chart"><canvas id="homeReturn" role="img" aria-label="입출금을 뺀 수익률 ${fP(series.pct)}"></canvas></div>${series.estimated||series.skipped?`<p class="home-note">${[series.estimated?`기록에 없는 입출금 ${series.estimated}일은 추정`:'',series.skipped?`기록이 맞지 않는 ${series.skipped}일은 제외`:''].filter(Boolean).join(' · ')}</p>`:''}`:'<p class="home-note">기록이 이틀 이상 쌓이면 보여요.</p>'}</section>
    <section class="home-card"><h2>많이 움직인 종목 <small>${session?sessionLabel(session):moversSince(movers)}</small></h2>${session?`<p class="home-note">전체 <b class="${tone(session.change)}">${signed(session.change)}원 (${fP(session.pct)})</b> · 주가만, 환율 제외${session.missing?` · ${session.missing}종목 빠짐`:''}</p>`:''}${movers.map(m=>`<button type="button" class="home-row" data-detail="${esc(m.id)}"><span><b>${escName(m.name)}</b><small>비중 ${(m.value/total*100).toFixed(1)}%</small></span><span><b class="${tone(m.change)}">${signed(m.change)}</b><small class="${tone(m.change)}">${fP(m.pct)}</small></span></button>`).join('')||'<p class="home-note">아직 비교할 시세가 없어요.</p>'}</section>
    ${upcomingCard()}
    ${notices||missing.length?`<section class="home-card"><h2>확인할 일</h2>${notices}${missing.length?`<button type="button" class="home-row" data-sale-costs><span><b>매도 ${missing.length}건의 원가가 없음</b><small>넣으면 실현손익이 계산돼요</small></span><span class="home-link">입력</span></button>`:''}</section>`:''}
    ${configured?checkCard():''}
    ${status.level==='ok'?statusHtml(status):''}`;
  return d;
}

const loginNote=text=>getIdToken()?'':`<p class="home-note">${text}</p>`;

export function saleCostModal(state){
  const sales=(state.txns||[]).filter(t=>t.mode==='sell'&&t.costBasisUnknown);
  return modal('매도 원가 입력',`<p class="home-note">팔기 직전의 평균 매입단가를 넣어주세요. 증권사 앱의 매도 기록에서 확인할 수 있어요.</p>${loginNote('저장하려면 설정에서 Google 로그인이 필요해요. 로그인 전에는 이 기기에만 남아요.')}${sales.map((t,i)=>{
    const r=saleResult(t,state.saleCosts);
    return `<div class="field"><label for="saleCost${i}">${esc(t.date)} · ${escName(t.name)} ${esc(t.qty)}주 · ${fM(Number(t.price),t.curr)}에 매도${r?` · 손익 ${fM(r.pnl,t.curr)}`:''}</label><input type="number" inputmode="decimal" min="0" step="any" id="saleCost${i}" data-sale-id="${esc(t.id)}" value="${esc(state.saleCosts?.[t.id]??'')}" placeholder="평균 매입단가 (${esc(t.curr)})"></div>`;
  }).join('')}<button class="mbtn mbtn-pri" id="saveSaleCosts">저장</button>`);
}

export function mirrorModal(state){
  const p=state.meritzMirror?.pending;
  if(!p)return modal('반영할 거래','<p class="home-note">기다리는 거래가 없어요.</p>');
  const name=ticker=>(state.stocks||[]).find(s=>s.ticker===ticker)?.name||ticker;
  const fills=(p.fills||[]).map(f=>`<li>${esc(f.date)} · ${esc(name(f.ticker))} ${f.side==='buy'?'매수':'매도'} ${esc(f.quantity)}주 · ${fM(Number(f.price),f.currency)}</li>`).join('');
  const cash=(p.cash||[]).filter(c=>c.from!==c.to).map(c=>`<li>${c.currency==='USD'?'달러':'원화'} 현금 ${fM(Number(c.from),c.currency)} → ${fM(Number(c.to),c.currency)}</li>`).join('');
  return modal('반영할 거래',`<p class="home-note">증권사 앱의 내역과 같은지 확인해 주세요. 누르면 보유 수량과 현금이 증권사 값으로 바뀌어요.</p><ul class="home-list">${fills}${cash}</ul>${p.count>(p.fills||[]).length?`<p class="home-note">외 ${p.count-p.fills.length}건</p>`:''}${loginNote('반영하려면 먼저 설정에서 Google 로그인을 해주세요.')}<button class="mbtn mbtn-pri" id="approveMirror" ${getIdToken()?'':'disabled'}>맞아요, 반영하기</button>`);
}

export function bindHome(){
  document.querySelectorAll('[data-sale-costs]').forEach(b=>b.addEventListener('click',()=>{S.modal={type:'saleCosts'};render();}));
  document.querySelector('[data-home-action]')?.addEventListener('click',e=>{
    const action=e.currentTarget.dataset.homeAction;
    if(action==='sync'){syncSheets();return;}
    S.modal={type:action==='settings'?'settings':'mirrorPending'};render();
  });
  document.querySelector('#saveSaleCosts')?.addEventListener('click',()=>{
    const costs={...S.saleCosts},inputs=[...document.querySelectorAll('[data-sale-id]')];
    if(inputs.some(i=>i.value.trim()&&!(Number(i.value)>0)))return alert('0보다 큰 숫자를 넣어주세요');
    // An empty box keeps an earlier value: a removed key would come back from the server on the next load.
    inputs.forEach(i=>{if(i.value.trim())costs[i.dataset.saleId]=Number(i.value);});
    S.saleCosts=costs;save();S.modal=null;render();
  });
  document.querySelector('#approveMirror')?.addEventListener('click',()=>{
    const key=S.meritzMirror?.pending?.key;
    if(!key)return;
    S.meritzApproval={key,at:new Date().toISOString()};save();S.modal=null;render();
  });
}
