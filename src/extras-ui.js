// Screens and dialogs for the balance check, dividends, tax estimate, target weights and ISA plans.
import {S,save,todayKey} from './state.js';
import {fK,fM,stripEmoji} from './helpers.js';
import {esc,escName} from './holdings-ui.js';
import {displayKst} from './portfolio-read.js';
import {getIdToken} from './auth.js';
import {render} from './render.js';
import {brokerSnapshots,refreshBrokerSnapshots} from './broker-account-ui.js';
import {putExtra,dividendList,overseasTax,targetRows,isaPlans,compareHoldings,TAX_DEDUCTION,TAX_RATE} from './extras.js';

const won=n=>fK(n)+'원';
const signedWon=n=>`${n>0?'+':n<0?'−':''}${won(Math.abs(n))}`;
const tone=n=>n>0?'pos':n<0?'neg':'';
const qty=n=>Number(n).toLocaleString('ko-KR',{maximumFractionDigits:6});
const short=d=>`${Number(d.slice(5,7))}/${Number(d.slice(8,10))}`;
const acctName=a=>a==='메리츠증권'?'메리츠':esc(a);
const note=(text,cls='')=>`<p class="home-note ${cls}">${text}</p>`;
const row=(left,sub,right,rightSub='')=>`<div class="home-row"><span><b>${left}</b>${sub?`<small>${sub}</small>`:''}</span><span><b>${right}</b>${rightSub}</span></div>`;
const screen=html=>{const d=document.createElement('main');d.className='asset-screen paper-nums';d.innerHTML=html;return d;};
export const modal=(title,body)=>`<div class="modal" role="dialog" aria-modal="true" aria-label="${title}" tabindex="-1"><div class="modal-title">${title}<button class="modal-close" id="mc" aria-label="닫기">×</button></div>${body}<button class="mbtn mbtn-sec" id="mc2">닫기</button></div>`;
const loginNote=()=>getIdToken()?'':note('Google 로그인 전에는 이 기기에만 저장돼요. 로그인은 설정에서 할 수 있어요.');

// ── Balance check (home) ──
export const checkResults=()=>brokerSnapshots().map(b=>({...b,...compareHoldings(b.snapshot,S.stocks,b.acct)}));
export function checkCard(results=checkResults()){
  const loading=results.some(r=>r.loading),asked=results.some(r=>r.snapshot||r.error),bad=results.some(r=>r.status==='diff');
  const line=r=>{
    const time=r.at?displayKst(r.at,'').slice(11,16)+' 조회':'',name=acctName(r.acct);
    if(r.loading)return row(name,'','조회 중');
    if(r.status==='unknown'||r.stale)return row(name,time||'증권사 답을 다 받지 못함','미확인');
    if(r.status==='match')return row(name,time,'수량 같음');
    return row(name,time,`${r.diffs.length}종목 다름`)+r.diffs.slice(0,20).map(d=>`<div class="home-row check-diff"><span>${escName(d.name)}<small>증권사 ${qty(d.broker)}주 · 내 기록 ${qty(d.mine)}주</small></span><span><b>${d.broker>d.mine?'+':'−'}${qty(Math.abs(d.broker-d.mine))}주</b></span></div>`).join('')+(r.diffs.length>20?note(`외 ${r.diffs.length-20}종목`):'');
  };
  return `<section class="home-card"><h2>빠진 거래 점검 <button type="button" class="home-link text-btn" id="btnCheck" ${loading?'disabled':''}>${loading?'조회 중':asked?'다시 점검':'점검하기'}</button></h2>${asked||loading?results.map(line).join(''):note('증권사 보유 수량과 내 기록을 비교해요.')}${bad?note('방금 한 거래는 매시 55분쯤 들어와요. 그 뒤에도 다르면 빠진 거래가 있는 거예요.'):''}</section>`;
}

// ── Target weights (allocation screen) ──
export function targetHtml(state=S){
  const t=targetRows(state);
  if(!(t.total>0))return '';
  const button=`<button type="button" class="home-link text-btn" data-extra-modal="targets">${t.set?'고치기':'정하기'}</button>`;
  if(!t.set)return `<section class="home-card targets paper-nums"><h2>목표 비중 ${button}</h2>${note('태그마다 목표를 정하면 지금과 얼마나 다른지 보여요.')}</section>`;
  const rows=t.rows.filter(r=>r.target!==null).sort((a,b)=>a.gap-b.gap),rest=t.rows.filter(r=>r.target===null).reduce((a,r)=>a+r.share,0),top=Math.max(1,...rows.flatMap(r=>[r.share,r.target]));
  return `<section class="home-card targets paper-nums"><h2>목표 비중 ${button}</h2>${rows.map(r=>`<div class="target-row"><p><b>${esc(r.name)}</b><span>${Math.abs(r.gapKRW)<1?'목표와 같음':`${won(Math.abs(r.gapKRW))} ${r.gapKRW<0?'모자람':'많음'}`}</span></p><div class="target-bar" aria-hidden="true"><i style="width:${(r.share/top*100).toFixed(1)}%"></i><u style="left:${(r.target/top*100).toFixed(1)}%"></u></div><small>지금 ${r.share.toFixed(1)}% · 목표 ${r.target}%</small></div>`).join('')}
    ${note(`검은 세로선이 목표예요.${rest>=.05?` 목표가 없는 묶음 ${rest.toFixed(1)}%.`:''}${Math.abs(t.sum-100)>.01?` 목표를 다 더하면 ${+t.sum.toFixed(2)}%예요.`:''}`)}</section>`;
}
export function targetModal(state=S){
  const t=targetRows(state);
  return modal('목표 비중',`${note('빈칸은 목표 없음이에요. 다 더해서 100%를 넘을 수 없어요.')}${loginNote()}${t.rows.map((r,i)=>`<div class="field"><label for="target${i}">${esc(r.name)} · 지금 ${r.share.toFixed(1)}%</label><input type="number" inputmode="decimal" min="0" max="100" step="any" id="target${i}" data-target="${esc(r.name)}" value="${r.target??''}" placeholder="목표 %"></div>`).join('')}<button class="mbtn mbtn-pri" id="saveTargets">저장</button>`);
}

// ── Dividends and tax ──
export const incomeUI={year:null};
export function mkIncome(){
  const thisYear=Number(todayKey().slice(0,4)),year=incomeUI.year||thisYear,rate=Number(S.rate)||0;
  const list=dividendList(S).filter(d=>d.date.startsWith(`${year}-`)),usd=list.filter(d=>d.curr==='USD').reduce((a,d)=>a+d.amount,0),krw=list.filter(d=>d.curr!=='USD').reduce((a,d)=>a+d.amount,0);
  const t=overseasTax(S,year),years=[thisYear,thisYear-1];
  const warn=[t.rateGuessed?`${t.rateGuessed}건은 판 날의 환율이 없어 지금 환율로 계산했어요.`:'',t.lateDecember?`12월 29일 이후 매도 ${t.lateDecember}건은 결제가 해를 넘기면 다음 해 세금이에요.`:''].filter(Boolean);
  const taxRows=t.counted?`${row(`매도 ${t.counted}건 합계`,'번 돈에서 잃은 돈을 뺀 값',`<span class="${tone(t.gainKRW)}">${signedWon(t.gainKRW)}</span>`)}${row('기본 공제','한 해에 한 번, 모든 증권사 합쳐서',won(TAX_DEDUCTION))}${row('세금이 붙는 금액','',won(t.taxable))}${t.taxable?'':row('남은 공제','올해 더 벌어도 세금이 없는 금액',won(t.left))}`:'';
  return screen(`<div class="asset-filters">${years.map(y=>`<button type="button" class="flt ${y===year?'on':''}" data-income-year="${y}" aria-pressed="${y===year}">${y}년</button>`).join('')}</div>
    <section class="home-card"><h2>받은 배당 <button type="button" class="home-link text-btn" data-extra-modal="dividend">추가</button></h2><p class="home-total">${fK(usd*rate+krw)}<small>원</small></p>${list.length?note([usd?`달러 ${fM(usd,'USD')}`:'',krw?`원화 ${won(krw)}`:'',usd?'달러는 지금 환율로 계산':''].filter(Boolean).join(' · ')):note('기록된 배당이 없어요.')}
      ${list.map(d=>`<div class="home-row"><span><b>${escName(d.name)}</b><small>${esc(d.date)} · ${acctName(d.acct)}</small></span><span><b>${fM(d.amount,d.curr)}</b><button type="button" class="text-btn" data-dividend-off="${esc(d.key)}">${d.booked?'배당 아님':'삭제'}</button></span></div>`).join('')}
      ${(S.cashTxns||[]).some(c=>c.mode==='in')?'<button type="button" class="home-row" data-extra-modal="dividendPick"><span><b>입금 기록에서 배당 고르기</b><small>이미 입금으로 적은 배당을 옮겨요</small></span><span class="home-link">열기</span></button>':''}</section>
    <section class="home-card"><h2>해외주식 세금 어림 <small>메리츠 달러 매도만</small></h2><p class="home-total">${t.counted?fK(t.tax)+'<small>원</small>':'—'}</p>${t.missing?note(`원가를 모르는 매도 ${t.missing}건을 뺐어요. 실제와 많이 다를 수 있어요.`):t.sales?'':note('이 해에 판 해외주식이 없어요.')}${taxRows}
      ${t.missing?'<button type="button" class="home-row" data-sale-costs><span><b>매도 원가 입력</b><small>넣으면 바로 다시 계산돼요</small></span><span class="home-link">입력</span></button>':''}
      ${warn.map(w=>note(w)).join('')}${t.sales?note(`산 날과 판 날의 환율 차이, 다른 증권사 거래는 안 들어가요. 공제 ${TAX_DEDUCTION/1e4}만원, 세율 ${TAX_RATE*100}%(지방세 포함) 기준이에요. 신고할 때는 증권사가 주는 계산서를 쓰세요.`):''}</section>`);
}
export function dividendModal(){
  return modal('배당 추가',`${note('기록만 남기고 현금은 바꾸지 않아요. 증권사 현금에 이미 들어 있기 때문이에요.')}${loginNote()}
    <div class="field"><label for="dvName">종목</label><input id="dvName" list="dvNames" maxlength="60"><datalist id="dvNames">${S.stocks.map(s=>`<option value="${esc(s.name)}">`).join('')}</datalist></div>
    <div class="field"><label for="dvAcct">계좌</label><select id="dvAcct"><option value="메리츠증권">메리츠</option><option value="ISA">ISA</option></select></div>
    <div class="field"><label for="dvCurr">통화</label><select id="dvCurr"><option value="USD">달러</option><option value="KRW">원화</option></select></div>
    <div class="field"><label for="dvAmount">받은 금액 (세금 뗀 뒤)</label><input type="number" inputmode="decimal" min="0" step="any" id="dvAmount"></div>
    <div class="field"><label for="dvDate">받은 날</label><input type="date" id="dvDate" value="${todayKey()}" max="${todayKey()}"></div>
    <button class="mbtn mbtn-pri" id="saveDividend">저장</button>`);
}
export function dividendPickModal(){
  const on=new Set(dividendList(S).map(d=>d.key)),list=(S.cashTxns||[]).filter(c=>c.mode==='in').slice(0,100);
  return modal('입금에서 배당 고르기',`${note('고른 입금은 배당으로 세고, 수익률에도 번 돈으로 들어가요. 현금은 그대로예요.')}${loginNote()}${list.map((c,i)=>`<label class="pick-row"><input type="checkbox" id="pick${i}" data-pick-cash="${esc(c.id)}" ${on.has(`cash:${c.id}`)?'checked':''}><span>${esc(c.date)} · ${acctName(c.acct)}<small>${esc(stripEmoji(c.memo||'')||'메모 없음')}</small></span><b>${fM(Number(c.amount),c.curr)}</b></label>`).join('')}<button class="mbtn mbtn-pri" id="savePicks">저장</button>`);
}

// ── ISA accumulation ──
const MARK={done:'샀음',unknown:'기록 없음',wait:'오늘',before:'시작 전'};
export function mkIsa(){
  const plans=isaPlans(S,todayKey()),live=S.kisMirror?.active;
  return screen(`<section class="home-card"><h2>ISA 모으기 <button type="button" class="home-link text-btn" data-extra-modal="isa">${plans.length?'고치기':'종목 고르기'}</button></h2>
    ${plans.length?note(`${short(plans[0].marks[0].date)}부터 ${short(plans[0].marks.at(-1).date)}까지, 장 열린 날 10일이에요.`):note('매일 모으는 종목을 고르면 실제로 사졌는지 날마다 보여요.')}
    ${plans.length&&!live?note('지금 ISA 연결을 확인할 수 없어요. 기록 없음은 아직 안 들어온 것일 수 있어요.'):''}
    ${plans.map(p=>`<div class="isa-plan"><p><b>${escName(p.name)}</b><span>${p.done}일 샀음${p.unknown?` · ${p.unknown}일 기록 없음`:''}</span></p><ol class="isa-days">${p.marks.map(m=>`<li class="${m.state}" title="${esc(m.date)} ${MARK[m.state]}"><i aria-hidden="true"></i><small>${Number(m.date.slice(8))}</small><span class="sr-only">${MARK[m.state]}</span></li>`).join('')}</ol><small>이번 달 ${won(p.monthKRW)}${p.amount?` · 하루 계획 ${won(p.amount)}`:''}</small></div>`).join('')}
    ${plans.some(p=>p.unknown)?note('설·추석 같은 휴장일도 기록 없음으로 보여요. 증권사 앱의 모으기 내역을 확인하세요.'):''}</section>`);
}
export function isaModal(){
  const list=S.stocks.filter(s=>s.acct==='ISA'&&s.ticker&&Number(s.qty)>0),plan=t=>{const p=S.extras?.[`isa:${t}`];return p&&!p.deleted?p:null;};
  return modal('모으는 종목',`${note('여기서 골라도 주문은 나가지 않아요. 확인만 해요.')}${loginNote()}${list.map((s,i)=>`<div class="field isa-field"><label class="pick-row"><input type="checkbox" id="isaOn${i}" data-isa-on="${esc(s.ticker)}" ${plan(s.ticker)?'checked':''}><span>${escName(s.name)}</span></label><input type="number" inputmode="numeric" min="0" step="any" id="isaAmt${i}" data-isa-amount="${esc(s.ticker)}" aria-label="${esc(s.name)} 하루 금액" placeholder="하루 금액 (원, 안 적어도 됨)" value="${plan(s.ticker)?.amount||''}"></div>`).join('')||note('ISA 보유 종목이 없어요.')}<button class="mbtn mbtn-pri" id="saveIsa">저장</button>`);
}

export const EXTRA_MODALS={targets:()=>targetModal(S),dividend:dividendModal,dividendPick:dividendPickModal,isa:isaModal};
const done=()=>{save();S.modal=null;render();};
export function bindExtras(){
  const q=s=>document.querySelector(s),qa=s=>[...document.querySelectorAll(s)];
  q('#btnCheck')?.addEventListener('click',refreshBrokerSnapshots);
  qa('[data-extra-modal]').forEach(b=>b.addEventListener('click',()=>{S.modal={type:b.dataset.extraModal};render();}));
  qa('[data-income-year]').forEach(b=>b.addEventListener('click',()=>{incomeUI.year=Number(b.dataset.incomeYear);render();}));
  q('#saveTargets')?.addEventListener('click',()=>{
    const values=qa('[data-target]').map(i=>[i.dataset.target,i.value.trim(),Number(i.value)]);
    if(values.some(([,text,n])=>text&&!(n>=0&&n<=100)))return alert('0부터 100 사이 숫자를 넣어주세요');
    if(values.reduce((a,[,text,n])=>a+(text?n:0),0)>100.001)return alert('목표를 다 더하면 100%를 넘어요');
    for(const [tag,text,pct] of values){const key=`target:${tag}`,old=S.extras?.[key];if(text)putExtra(S,key,{pct});else if(old&&!old.deleted)putExtra(S,key,{deleted:true});}
    done();
  });
  q('#saveDividend')?.addEventListener('click',()=>{
    const amount=Number(q('#dvAmount').value),date=q('#dvDate').value;
    if(!(amount>0))return alert('받은 금액을 넣어주세요');
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date>todayKey())return alert('받은 날을 확인해주세요');
    putExtra(S,`dividend:${Date.now()}`,{name:q('#dvName').value.trim().slice(0,60),acct:q('#dvAcct').value,curr:q('#dvCurr').value,amount,date});done();
  });
  q('#savePicks')?.addEventListener('click',()=>{
    const was=new Set(dividendList(S).map(d=>d.key));
    qa('[data-pick-cash]').forEach(c=>{const key=`cash:${c.dataset.pickCash}`;if(c.checked!==was.has(key))putExtra(S,`dividend:${key}`,c.checked?{}:{deleted:true});});done();
  });
  qa('[data-dividend-off]').forEach(b=>b.addEventListener('click',()=>{
    const key=b.dataset.dividendOff;
    if(!confirm(key.startsWith('cash:')?'이 입금을 배당에서 뺄까요? 입금 기록은 남아요.':'이 배당 기록을 지울까요?'))return;
    putExtra(S,`dividend:${key}`,{deleted:true});save();render();
  }));
  q('#saveIsa')?.addEventListener('click',()=>{
    const amounts=Object.fromEntries(qa('[data-isa-amount]').map(i=>[i.dataset.isaAmount,Number(i.value)]));
    if(Object.values(amounts).some(n=>!(n>=0)))return alert('금액을 확인해주세요');
    qa('[data-isa-on]').forEach(c=>{const ticker=c.dataset.isaOn,key=`isa:${ticker}`,old=S.extras?.[key];if(c.checked)putExtra(S,key,{amount:amounts[ticker]||0});else if(old&&!old.deleted)putExtra(S,key,{deleted:true});});done();
  });
}
