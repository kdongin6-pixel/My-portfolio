// 시장 맥락 과거 그래프 — 서버(gas/MarketHistory.js)의 일별 종가 조회·표시
import {S,getApiUrl,getApiSecret} from './state.js';
import {render} from './render.js';
import {esc} from './holdings-ui.js';

const PERIODS=[['1M',1],['3M',3],['1Y',12],['5Y',60],['10Y',120]];
const RATES=['T10Y','T2Y'];
const num=v=>v.toLocaleString('ko-KR',{maximumFractionDigits:2});
const signed=v=>(v>=0?'+':'')+num(v);

export function periodPoints(points,period){
  const months=Object.fromEntries(PERIODS)[period]||12;
  const [y,m,d]=points.at(-1)[0].split('-').map(Number);
  // Clamp to the month's last day so 3/31 minus one month is 2/28, not 3/3
  const lastDay=new Date(Date.UTC(y,m-months,0)).getUTCDate();
  const from=new Date(Date.UTC(y,m-1-months,Math.min(d,lastDay))).toISOString().slice(0,10);
  return points.filter(p=>p[0]>=from);
}
// Holidays and weekends have no value, so use the last trading day on or before the date
export const pointOn=(points,date)=>points.filter(p=>p[0]<=date).at(-1)||null;
export const changeText=(from,to,key)=>RATES.includes(key)?signed(to-from)+'%p':signed((to/from-1)*100)+'%';
const readout=(p,key)=>`${p[0]} · ${num(p[1])}${RATES.includes(key)?'%':''}`;

function chart(h,ui,key){
  const points=periodPoints(h.points,ui.period),first=h.points[0],last=h.points.at(-1);
  if(points.length<2)return '<p>이 기간의 데이터가 부족합니다.</p>';
  const values=points.map(p=>p[1]),min=Math.min(...values),max=Math.max(...values),range=max-min||1;
  const t0=Date.parse(points[0][0]),span=Date.parse(last[0])-t0||1;
  const x=d=>((Date.parse(d)-t0)/span*600).toFixed(1),y=v=>(152-(v-min)/range*144).toFixed(1);
  const found=ui.date?pointOn(h.points,ui.date):null;
  const mark=found&&found[0]>=points[0][0]?`<line class="mkt-hist-mark" x1="${x(found[0])}" x2="${x(found[0])}" y1="0" y2="160"/>`:'';
  const lookup=!ui.date?'날짜를 고르면 그날 값을 찾습니다.'
    :ui.date>last[0]?`아직 값이 없습니다. 마지막 날짜는 ${last[0]}입니다.`
    :!found?`${first[0]}부터 찾아볼 수 있습니다.`
    :`${readout(found,key)}${found[0]!==ui.date?' (고른 날은 휴장, 직전 거래일)':''} · 이후 ${last[0]}까지 ${changeText(found[1],last[1],key)}`;
  return `<div class="mkt-hist-periods" role="group" aria-label="기간">${PERIODS.map(([p])=>`<button type="button" class="paper-button" id="mktHistP${p}" data-hist-period="${p}" aria-pressed="${p===ui.period}">${p.replace('M','개월').replace('Y','년')}</button>`).join('')}</div>
    <p class="mkt-hist-readout"><span id="mktHistReadout">${readout(last,key)}</span> · 기간 변화 ${changeText(points[0][1],last[1],key)}</p>
    <svg class="mkt-hist-svg" id="mktHistSvg" viewBox="0 0 600 160" preserveAspectRatio="none" role="img" aria-label="${points[0][0]}부터 ${last[0]}까지, 최저 ${num(min)}, 최고 ${num(max)}"><polyline points="${points.map(p=>x(p[0])+','+y(p[1])).join(' ')}"/>${mark}<line class="mkt-hist-cursor" id="mktHistCursor" y1="0" y2="160" hidden/></svg>
    <p class="mkt-hist-axis"><span>${points[0][0]}</span><span>최저 ${num(min)} · 최고 ${num(max)}</span><span>${last[0]}</span></p>
    <label class="mkt-hist-find">날짜로 찾기 <input class="paper-input" type="date" id="mktHistDate" min="${first[0]}" max="${last[0]}" value="${esc(ui.date||'')}"></label>
    <p aria-live="polite">${lookup}</p>
    <small>출처 ${esc(h.source)} · 하루 마감값 · 오늘 값은 제외</small>`;
}

export function marketHistoryPanel(state,key){
  const ui=state.mktHist||{},open=ui.key===key,h=state.mktHistory?.[key];
  const body=!open?'':h?.points?chart(h,ui,key)
    :h?.error?`<p role="status">${esc(h.error)}</p><button type="button" class="paper-button" id="mktHistRetry" data-hist-retry="${key}">다시 시도</button>`
    :'<p role="status">과거 데이터를 불러오는 중…</p>';
  return `<button type="button" class="paper-button" id="mktHist${key}" data-hist-key="${key}" aria-expanded="${open}">${open?'그래프 닫기':'과거 그래프'}</button>${open?`<div class="mkt-hist">${body}</div>`:''}`;
}

const validPoints=list=>(Array.isArray(list)?list:[]).filter(p=>Array.isArray(p)&&/^\d{4}-\d{2}-\d{2}$/.test(p[0])&&Number.isFinite(p[1]));

export async function loadMarketHistory(key){
  const all=S.mktHistory||={};
  if(all[key]?.loading||(all[key]?.points&&Date.now()-all[key].at<6*3600*1000))return;
  if(!getApiUrl()||!getApiSecret()){all[key]={error:'설정에서 서버 주소와 공유 시크릿을 먼저 입력해주세요.'};render();return;}
  all[key]={loading:true};
  render();
  try{
    const res=await fetch(getApiUrl(),{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({secret:getApiSecret(),mode:'market_history',key})});
    if(!res.ok)throw new Error('http');
    const data=await res.json();
    const points=validPoints(data.marketHistory?.points);
    // A server without gas/MarketHistory.js answers this mode with the plain portfolio
    if(!data.error&&!data.marketHistory)all[key]={error:'서버에 과거 데이터 기능이 아직 없습니다.'};
    else if(data.error||data.marketHistory.key!==key||points.length<2)all[key]={error:'과거 데이터를 가져오지 못했습니다.'};
    else all[key]={points,source:String(data.marketHistory.source||'미확인'),at:Date.now()};
  }catch{all[key]={error:'과거 데이터를 가져오지 못했습니다.'};}
  // Other tabs do not show this data and must not lose a form in progress
  if(S.tab==='market')render();
}

export function bindMarketHistory(){
  const on=(sel,type,fn)=>document.querySelectorAll(sel).forEach(el=>el.addEventListener(type,()=>fn(el)));
  on('[data-hist-key]','click',el=>{
    const key=el.dataset.histKey,open=S.mktHist?.key!==key;
    S.mktHist={period:S.mktHist?.period||'1Y',date:S.mktHist?.date||'',key:open?key:null};
    render();
    if(open)loadMarketHistory(key);
  });
  on('[data-hist-period]','click',el=>{S.mktHist.period=el.dataset.histPeriod;render();});
  on('[data-hist-retry]','click',el=>loadMarketHistory(el.dataset.histRetry));
  on('#mktHistDate','change',el=>{S.mktHist.date=el.value;render();});
  const svg=document.querySelector('#mktHistSvg'),key=S.mktHist?.key;
  if(!svg)return;
  const points=periodPoints(S.mktHistory[key].points,S.mktHist.period),t0=Date.parse(points[0][0]),span=Date.parse(points.at(-1)[0])-t0||1;
  const cursor=document.querySelector('#mktHistCursor'),out=document.querySelector('#mktHistReadout');
  svg.addEventListener('pointermove',e=>{
    const box=svg.getBoundingClientRect(),ratio=Math.max(0,Math.min(1,(e.clientX-box.left)/box.width));
    const p=pointOn(points,new Date(t0+ratio*span).toISOString().slice(0,10))||points[0],cx=(Date.parse(p[0])-t0)/span*600;
    cursor.removeAttribute('hidden');cursor.setAttribute('x1',cx);cursor.setAttribute('x2',cx);
    out.textContent=readout(p,key);
  });
  svg.addEventListener('pointerleave',()=>{cursor.setAttribute('hidden','');out.textContent=readout(points.at(-1),key);});
}
