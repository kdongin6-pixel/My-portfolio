// "돌아보기" screen: monthly report, trade scorecard and what sold stocks did afterwards.
import {S,todayKey} from './state.js';
import {fK,fP,fM} from './helpers.js';
import {esc,escName} from './holdings-ui.js';
import {render} from './render.js';
import {monthReport,shiftMonth,saleGroups,scorecard,scorePeriods,afterSales} from './review.js';

const VIEWS=[['month','월간'],['score','매매 성적'],['after','판 뒤 변화']];
export const reviewUI={view:'month',month:null,year:'all',more:false,unit:'all',from:null};
const tone=n=>n>0?'pos':n<0?'neg':'';
const won=n=>`${n>0?'+':n<0?'−':''}${fK(Math.abs(n))}원`;
const pct=n=>fP(n).replace('-','−');
const day=d=>`${Number(d.slice(5,7))}.${Number(d.slice(8,10))}`;
const qty=n=>Number(n).toLocaleString('ko-KR',{maximumFractionDigits:6});
const note=text=>`<p class="home-note">${text}</p>`;
const colored=(text,n)=>`<span class="${tone(n)}">${text}</span>`;
const row=(left,sub,right,rightSub='')=>`<div class="home-row"><span><b>${left}</b>${sub?`<small>${sub}</small>`:''}</span><span><b>${right}</b>${rightSub?`<small>${rightSub}</small>`:''}</span></div>`;
const saleRow=(title,g)=>row(title,`${escName(g.name)} · ${day(g.date)}`,colored(won(g.pnlKRW),g.pnlKRW),pct(g.pct));
const costLink=n=>n?`<button type="button" class="home-row" data-sale-costs><span><b>원가를 모르는 매도 ${n}번은 뺌</b><small>넣으면 바로 다시 계산돼요</small></span><span class="home-link">입력</span></button>`:'';

// The first week of a month still opens the finished month.
const defaultMonth=today=>Number(today.slice(8))<=7?shiftMonth(today.slice(0,7),-1):today.slice(0,7);
function monthHtml(){
  const today=todayKey(),now=today.slice(0,7),month=reviewUI.month||defaultMonth(today),first=(S.snapshots||[]).map(s=>s?.date).filter(Boolean).sort()[0]?.slice(0,7)||now;
  const r=monthReport(S,month),x=r.result,s=r.score,gains=r.movers.filter(m=>m.change>0).slice(0,3),drops=r.movers.filter(m=>m.change<0).slice(-3).reverse();
  const nav=`<div class="month-nav"><button type="button" data-month="${shiftMonth(month,-1)}" aria-label="이전 달" ${month<=first?'disabled':''}>‹</button><h2>${month.slice(0,4)}년 ${Number(month.slice(5))}월</h2><button type="button" data-month="${shiftMonth(month,1)}" aria-label="다음 달" ${month>=now?'disabled':''}>›</button></div>`;
  const dayRow=(title,d)=>d?row(title,day(d.date),colored(won(d.gain),d.gain),pct(d.gain/d.base*100)):'';
  const warn=x?[x.estimated?`기록에 없는 입출금 ${x.estimated}일은 추정`:'',x.skipped?`기록이 맞지 않는 ${x.skipped}일은 제외`:''].filter(Boolean).join(' · '):'';
  return `<section class="home-card">${nav}${x?`<p class="home-total ${tone(x.pct)}">${pct(x.pct)}</p><p class="home-change ${tone(x.gain)}">${won(x.gain)}</p>${note(`${day(r.from)}~${day(r.to)} 기록 · 입출금 제외${warn?` · ${warn}`:''}`)}`:note('이 달은 비교할 기록이 모자라요.')}
      ${x&&r.index!==null?row('S&amp;P 500',`내가 ${Math.abs(x.pct-r.index).toFixed(2)}%p ${x.pct>=r.index?'앞섬':'뒤처짐'} · 배당 제외`,pct(r.index)):''}
      ${x?row('넣고 뺀 돈','수익에서 뺐어요',Math.abs(r.flow)<1?'없음':won(r.flow)):''}
      ${row('받은 배당','',r.dividendKRW?won(r.dividendKRW):'없음')}
      ${row('팔아서 확정한 손익',`매수 ${r.buys}건 · 매도 ${r.groups.length}번`,s.count?colored(won(s.totalKRW),s.totalKRW):r.groups.length?'원가 모름':'없음')}
      ${costLink(s.missing)}</section>
    ${s.best||s.worst?`<section class="home-card"><h2>이 달의 매매</h2>${s.best?saleRow('가장 많이 번 매매',s.best):''}${s.worst?saleRow('가장 많이 잃은 매매',s.worst):''}</section>`:''}
    ${gains.length||drops.length?`<section class="home-card"><h2>종목별 손익 <small>환율 포함</small></h2>${[...gains,...drops].map(m=>row(escName(m.name),'',colored(won(m.change),m.change))).join('')}${r.unclear?note(`수량 기록이 안 맞는 ${r.unclear}종목은 뺐어요.`):''}</section>`:x&&r.unclear?note('수량 기록이 모자라 종목별 손익은 보여줄 수 없어요.'):''}
    ${r.bestDay||r.worstDay?`<section class="home-card"><h2>하루 기준</h2>${dayRow('가장 좋은 날',r.bestDay)}${dayRow('가장 나쁜 날',r.worstDay)}</section>`:''}`;
}

function yearPicker(groups){
  const years=[...new Set(groups.map(g=>g.date.slice(0,4)))];
  if(reviewUI.year!=='all'&&!years.includes(reviewUI.year))reviewUI.year='all';
  return years.length>1?`<div class="asset-filters" role="group" aria-label="기간">${[['all','전체'],...years.map(y=>[y,`${y}년`])].map(([id,label])=>`<button type="button" class="flt ${reviewUI.year===id?'on':''}" data-review-year="${id}" aria-pressed="${reviewUI.year===id}">${label}</button>`).join('')}</div>`:'';
}
function scoreHtml(groups){
  const s=scorecard(groups);
  if(!s.count)return `<section class="home-card"><h2>매매 성적</h2>${note(groups.length?'원가를 넣으면 성적이 나와요.':'판 기록이 없어요.')}${costLink(s.missing)}</section>`;
  const even=s.count-s.win.count-s.loss.count,both=s.win.count&&s.loss.count,ratio=both?s.win.krw/Math.abs(s.loss.krw):null;
  const side=(title,x)=>row(title,x.count?`한 번에 평균 ${won(x.krw)}`:'',x.count?colored(pct(x.pct),x.pct):'없음');
  const held=(title,x)=>x.count?row(title,x.daysOf<x.count?`${x.count}번 중 산 날을 아는 ${x.daysOf}번`:'',x.days===null?'모름':`${Math.round(x.days)}일`):'';
  return `<section class="home-card"><h2>이긴 비율</h2><p class="home-total">${s.winRate.toFixed(0)}<small>%</small></p>${note(`판 ${s.count}번 중 ${s.win.count}번 이익, ${s.loss.count}번 손실${even?`, ${even}번 본전`:''}`)}
      ${side('이익일 때 평균',s.win)}${side('손실일 때 평균',s.loss)}
      ${ratio?row('이익과 손실의 크기',ratio>=1?'한 번 벌 때가 한 번 잃을 때보다 커요':'한 번 잃을 때가 한 번 벌 때보다 커요',`${ratio.toFixed(1)}배`):''}
      ${row('확정한 손익 합계','판 날의 환율',colored(won(s.totalKRW),s.totalKRW))}${costLink(s.missing)}</section>
    <section class="home-card"><h2>들고 있던 기간</h2>${held('이익 낸 매매',s.win)}${held('손실 낸 매매',s.loss)}${note('먼저 산 것을 먼저 판 것으로 계산해요.')}</section>
    ${s.best||s.worst?`<section class="home-card"><h2>기억할 매매</h2>${s.best?saleRow('가장 많이 번 매매',s.best):''}${s.worst?saleRow('가장 많이 잃은 매매',s.worst):''}</section>`:''}
    ${note('같은 날 같은 종목을 나눠 판 것은 한 번으로 세요.')}`;
}
const UNITS=[['all','통째로'],['week','주별'],['month','월별']];
function scoreView(groups){
  const unit=reviewUI.unit,chips=`<div class="asset-filters" role="group" aria-label="성적 묶는 단위">${UNITS.map(([id,label])=>`<button type="button" class="flt ${unit===id?'on':''}" data-review-unit="${id}" aria-pressed="${unit===id}">${label}</button>`).join('')}</div>`;
  if(unit==='all'||!groups.length)return chips+scoreHtml(groups);
  const list=scorePeriods(groups,unit),label=p=>unit==='week'?`${p.from.slice(2,4)}.${day(p.from)}~${day(p.to)}`:`${p.from.slice(0,4)}년 ${Number(p.from.slice(5,7))}월`,at=list.findIndex(p=>p.from===reviewUI.from),p=list[at];
  if(p){
    const step=(to,text,name)=>`<button type="button" ${to?`data-score-from="${to.from}"`:'disabled'} aria-label="${name}">${text}</button>`;
    return chips+`<button type="button" class="text-btn home-link" data-score-from="">← 목록</button><div class="month-nav">${step(list[at+1],'‹','이전 기록')}<h2>${label(p)}</h2>${step(list[at-1],'›','다음 기록')}</div>`+scoreHtml(p.groups);
  }
  const shown=reviewUI.more?list:list.slice(0,20),missing=groups.filter(g=>g.pnl===null).length;
  return chips+`<section class="home-card"><h2>${unit==='week'?'주별':'월별'} 성적</h2>${shown.map(x=>{const s=x.score;return `<button type="button" class="home-row" data-score-from="${x.from}"><span><b>${label(x)}</b><small>${s.count?`${s.count}번 중 ${s.win.count}번 이익`:`판 ${s.missing}번`}${s.count&&s.missing?` · 원가 모름 ${s.missing}번`:''}</small></span><span><b>${s.count?colored(won(s.totalKRW),s.totalKRW):'원가 모름'}</b>${s.count?`<small>이긴 비율 ${s.winRate.toFixed(0)}%</small>`:''}</span></button>`;}).join('')}
    ${list.length>shown.length?`<button type="button" class="home-row" id="reviewMore"><span><b>나머지 ${list.length-shown.length}개 더 보기</b></span></button>`:''}${costLink(missing)}${note(`${unit==='week'?'월요일부터 일요일까지예요. ':''}누르면 자세히 보여요. 판 적이 없는 ${unit==='week'?'주':'달'}는 안 나와요.`)}</section>`;
}
function afterHtml(groups){
  const a=afterSales(S,groups);
  if(!groups.length)return `<section class="home-card"><h2>판 뒤 변화</h2>${note('판 기록이 없어요.')}</section>`;
  if(!a.known)return `<section class="home-card"><h2>판 뒤 변화</h2>${note('판 종목의 지금 가격을 아직 못 받았어요.')}</section>`;
  const list=a.rows.filter(r=>r.now!==null),shown=reviewUI.more?list:list.slice(0,20);
  return `<section class="home-card"><h2>안 팔고 그대로 뒀다면</h2><p class="home-total ${tone(a.diffKRW)}">${won(a.diffKRW).replace('원','')}<small>원</small></p>${note(`판 뒤 오른 것 ${a.up}번, 내린 것 ${a.down}번. 플러스면 팔지 않았을 때 더 벌었다는 뜻이에요.`)}</section>
    <section class="home-card"><h2>판 기록 <small>판 가격과 지금 비교</small></h2>${shown.map(r=>row(escName(r.name),`${r.date.slice(2,4)}.${day(r.date)} · ${qty(r.qty)}주 · ${fM(r.price,r.curr)} → ${fM(r.now,r.curr)}`,colored(pct(r.since),r.since),colored(won(r.diffKRW),r.diffKRW))).join('')}
      ${list.length>shown.length?`<button type="button" class="home-row" id="reviewMore"><span><b>나머지 ${list.length-shown.length}번 더 보기</b></span></button>`:''}
      ${a.missing?note(`지금 가격을 모르는 ${a.missing}번은 뺐어요.`):''}${note('판 돈으로 다른 종목을 사서 번 돈, 배당, 환율 변화는 안 들어가요.')}</section>`;
}

export function mkReview(){
  const d=document.createElement('main');d.className='asset-screen review paper-nums';
  const chips=`<div class="asset-filters" role="group" aria-label="돌아보기 종류">${VIEWS.map(([id,label])=>`<button type="button" class="flt ${reviewUI.view===id?'on':''}" data-review="${id}" aria-pressed="${reviewUI.view===id}">${label}</button>`).join('')}</div>`;
  if(reviewUI.view==='month'){d.innerHTML=chips+monthHtml();return d;}
  const all=saleGroups(S),picker=yearPicker(all),groups=reviewUI.year==='all'?all:all.filter(g=>g.date.startsWith(reviewUI.year));
  d.innerHTML=chips+picker+(reviewUI.view==='score'?scoreView(groups):afterHtml(groups));
  return d;
}
export function bindReview(){
  const on=(selector,change)=>document.querySelectorAll(selector).forEach(b=>b.addEventListener('click',()=>{change(b.dataset);render();}));
  on('[data-review]',d=>{reviewUI.view=d.review;reviewUI.more=false;reviewUI.from=null;});
  on('[data-month]',d=>{reviewUI.month=d.month;});
  on('[data-review-year]',d=>{reviewUI.year=d.reviewYear;reviewUI.more=false;reviewUI.from=null;});
  on('[data-review-unit]',d=>{reviewUI.unit=d.reviewUnit;reviewUI.more=false;reviewUI.from=null;});
  on('[data-score-from]',d=>{reviewUI.from=d.scoreFrom||null;});
  on('#reviewMore',()=>{reviewUI.more=true;});
}
