// Event calendar screen and the short list on the home screen.
import {S,todayKey,getApiUrl,getApiSecret} from './state.js';
import {fM} from './helpers.js';
import {esc,escName} from './holdings-ui.js';
import {displayKst} from './portfolio-read.js';
import {render} from './render.js';
import {shiftMonth} from './review.js';
import {heldEvents,upcoming,daysUntil,monthGrid} from './calendar.js';

export const calendarUI={month:null,day:null};
const KEY='pf_events2',FRESH_MS=6*3600*1000,RETRY_MS=5*60*1000;
const TYPES=[['earnings','실적'],['dividend','배당락'],['fomc','금리 결정'],['other','그 밖의 일정']];
const WEEK=['일','월','화','수','목','금','토'];
const note=text=>`<p class="home-note">${text}</p>`;
const day=d=>`${Number(d.slice(5,7))}.${Number(d.slice(8,10))}`;
const weekday=d=>WEEK[new Date(d).getUTCDay()];
const dday=(d,today)=>{const n=daysUntil(d,today);return n===0?'오늘':n===1?'내일':n>0?`${n}일 뒤`:'지남';};
const WHEN={before:'장 시작 전',after:'장 마감 뒤'};
const title=e=>e.brief?esc(e.title):e.type==='fomc'?'미국 기준금리 결정':`${escName(e.name)} ${e.type==='earnings'?'실적 발표':'배당락'}`;
const own=e=>e.type==='earnings'?(e.estimated?'예상 날짜, 바뀔 수 있음':['확정',WHEN[e.when]].filter(Boolean).join(' · '))
  :e.type==='dividend'?[e.amount?`1주당 $${Number(e.amount).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:4})}`:'',e.cash?`지금 수량이면 세전 ${fM(e.cash,'USD')}`:'',e.pay?`${day(e.pay)} 지급`:''].filter(Boolean).join(' · '):'한국 시간으로 다음 날 새벽';
const detail=e=>(e.brief?[e.estimated?'예상 날짜, 바뀔 수 있음':'',esc(e.at),esc(e.note),esc(e.tag)]:[own(e),esc(e.tag)]).filter(Boolean).join(' · ');
const source=e=>/^https:\/\//.test(e.link||'')?`<a class="ev-source" href="${esc(e.link)}" target="_blank" rel="noopener noreferrer" aria-label="${title(e)} 출처 열기">출처</a>`:'';
const line=(e,today)=>`<span><b><i class="ev ${e.type}" aria-hidden="true"></i>${title(e)}</b><small>${detail(e)}</small></span><span><b>${day(e.date)} ${weekday(e.date)}</b><small>${dday(e.date,today)}</small></span>`;
const item=(e,today)=>e.id===undefined?`<div class="home-row">${line(e,today)}</div>`:`<button type="button" class="home-row" data-detail="${esc(e.id)}">${line(e,today)}</button>`;

const row=(e,today)=>{const link=source(e);return link?`<div class="ev-item">${item(e,today)}${link}</div>`:item(e,today);};

export function upcomingCard(){
  const today=todayKey(),list=upcoming(heldEvents(S),today);
  if(!list.length)return '';
  return `<section class="home-card"><h2>다가오는 일정 <button type="button" class="home-link text-btn" data-open-calendar>모두 보기</button></h2>${list.slice(0,2).map(e=>row(e,today)).join('')}${list.length>2?note(`2주 안에 ${list.length-2}개 더 있어요.`):''}</section>`;
}
export function mkCalendar(){
  const d=document.createElement('main');d.className='asset-screen calendar paper-nums';
  const today=todayKey(),now=today.slice(0,7),month=calendarUI.month||now,all=heldEvents(S),inMonth=all.filter(e=>e.date.startsWith(month)),ev=S.eventCalendar;
  const byDay=new Map();for(const e of inMonth)byDay.set(e.date,[...(byDay.get(e.date)||[]),e]);
  const picked=byDay.has(calendarUI.day)?calendarUI.day:null,list=picked?byDay.get(picked):inMonth.filter(e=>month!==now||e.date>=today),past=picked||month!==now?[]:inMonth.filter(e=>e.date<today);
  const nav=`<div class="month-nav"><button type="button" data-cal-month="${shiftMonth(month,-1)}" aria-label="이전 달" ${month<=shiftMonth(now,-1)?'disabled':''}>‹</button><h2>${month.slice(0,4)}년 ${Number(month.slice(5))}월</h2><button type="button" data-cal-month="${shiftMonth(month,1)}" aria-label="다음 달" ${month>=shiftMonth(now,6)?'disabled':''}>›</button></div>`;
  const cell=date=>{
    if(!date)return '<span></span>';
    const events=byDay.get(date),n=Number(date.slice(8)),cls=date===today?' class="today"':'';
    if(!events)return `<span${cls}>${n}</span>`;
    const kinds=TYPES.filter(([t])=>events.some(e=>e.type===t));
    return `<button type="button"${cls} data-cal-day="${date}" aria-pressed="${picked===date}" aria-label="${n}일 ${kinds.map(k=>k[1]).join(', ')} ${events.length}개">${n}<span class="ev-dots">${kinds.map(([t])=>`<i class="ev ${t}"></i>`).join('')}</span></button>`;
  };
  const names=tickers=>(tickers||[]).map(t=>(S.stocks||[]).find(s=>Number(s.qty)>0&&String(s.ticker).toUpperCase()===t)).filter(Boolean).map(s=>escName(s.name)).join(', ');
  const failed=names(ev?.failed),noDividend=names(ev?.noDividend);
  d.innerHTML=`<section class="home-card">${nav}<div class="cal-grid" role="group" aria-label="${Number(month.slice(5))}월 달력">${WEEK.map(w=>`<small>${w}</small>`).join('')}${monthGrid(month).map(cell).join('')}</div>
      <p class="cal-key">${TYPES.map(([t,label])=>`<span><i class="ev ${t}"></i>${label}</span>`).join('')}</p></section>
    <section class="home-card"><h2>${picked?`${day(picked)} ${weekday(picked)}요일`:month===now?'앞으로 남은 일정':'이 달의 일정'}${picked?' <button type="button" class="home-link text-btn" data-cal-day="">모두 보기</button>':''}</h2>
      ${list.map(e=>row(e,today)).join('')||note(!ev?(S.eventsLoading?'일정을 불러오고 있어요.':S.eventsError?'일정을 못 받았어요. 잠시 뒤 다시 열어주세요.':'아직 받은 일정이 없어요.'):'일정이 없어요.')}</section>
    ${past.length?`<section class="home-card"><h2>이 달에 지난 일정</h2>${past.map(e=>row(e,today)).join('')}</section>`:''}
    ${failed?note(`날짜를 못 받은 종목: ${failed}`):''}${noDividend?note(`배당락일을 알 수 없는 종목: ${noDividend}`):''}${ev?.fomcMissing?note('미국 금리 결정일을 못 받았어요.'):''}
    ${ev?note(`실적·배당·금리는 미국 날짜예요. 한국 시간이 적힌 일정은 한국 날짜예요. 배당을 받으려면 배당락일 전날까지 사야 해요.${ev.briefDate?` 그 밖의 일정은 ${day(ev.briefDate)} 뉴스브리핑에서 가져왔어요.`:''}${ev.asOf?` 나머지는 ${displayKst(ev.asOf,'').slice(5,16)}에 받은 자료예요.`:''}`):''}`;
  return d;
}

let lastTry=0;
function readSaved(){
  if(S.eventCalendar)return;
  try{const v=JSON.parse(localStorage.getItem(KEY)||'null');if(Array.isArray(v?.events))S.eventCalendar=v;}catch{}
}
export async function loadEvents(now=Date.now()){
  readSaved();
  const url=getApiUrl(),secret=getApiSecret(),held=new Set((S.stocks||[]).filter(s=>s.curr==='USD'&&Number(s.qty)>0&&s.ticker).map(s=>String(s.ticker).toUpperCase()));
  const known=new Set(S.eventCalendar?.tickers||[]),covered=[...held].every(t=>known.has(t));
  if(!url||!secret||!held.size||S.eventsLoading||now-lastTry<RETRY_MS||(covered&&now-Date.parse(S.eventCalendar?.asOf)<FRESH_MS))return;
  lastTry=now;S.eventsLoading=true;
  try{
    const res=await fetch(url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({secret,mode:'events'})}),data=await res.json();
    if(!Array.isArray(data.events))throw new Error('events_failed');
    S.eventCalendar=data;S.eventsError=false;localStorage.setItem(KEY,JSON.stringify(data));
  }catch{S.eventsError=true;}
  S.eventsLoading=false;
  if(['home','calendar'].includes(S.tab)&&!S.modal)render();
}
export function bindCalendar(){
  const on=(selector,change)=>document.querySelectorAll(selector).forEach(b=>b.addEventListener('click',()=>{change(b.dataset);render();}));
  on('[data-cal-month]',d=>{calendarUI.month=d.calMonth;calendarUI.day=null;});
  on('[data-cal-day]',d=>{calendarUI.day=d.calDay&&d.calDay!==calendarUI.day?d.calDay:null;});
  on('[data-open-calendar]',()=>{S.tab='calendar';calendarUI.month=null;calendarUI.day=null;});
  if(['home','calendar'].includes(S.tab))loadEvents();
}
