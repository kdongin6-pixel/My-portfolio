// Checkup screen (자산 > 점검), the plan box in stock detail, and the home notices built on them.
import {S,save,getApiUrl,getApiSecret} from './state.js';
import {fK,fM,fP} from './helpers.js';
import {esc,escName} from './holdings-ui.js';
import {valuation} from './portfolio-read.js';
import {getIdToken} from './auth.js';
import {render} from './render.js';
import {modal} from './extras-ui.js';
import {putExtra} from './extras.js';
import {cashView,exposure,leverageOf,heldSince,drift,overLimit,stockLimit,planOf,plans} from './checkup.js';

const won=n=>fK(n)+'원';
const note=text=>`<p class="home-note">${text}</p>`;
const loginNote=()=>getIdToken()?'':note('Google 로그인 전에는 이 기기에만 저장되고 텔레그램 알림도 안 와요. 로그인은 설정에서 할 수 있어요.');
const acctName=a=>a==='메리츠증권'?'메리츠':esc(a);
const times=x=>`${x<0?'−':''}${Math.abs(x)}배`;
const day=d=>`${d.slice(2,4)}.${Number(d.slice(5,7))}.${Number(d.slice(8,10))}`;
const tone=n=>n>0?'pos':n<0?'neg':'';
const row=(name,sub,right,small='',id)=>{const tag=id===undefined?'div':'button';return `<${tag} class="home-row"${id===undefined?'':` type="button" data-detail="${esc(id)}"`}><span><b>${name}</b>${sub?`<small>${sub}</small>`:''}</span><span><b>${right}</b>${small?`<small>${small}</small>`:''}</span></${tag}>`;};
const open=(type,label,id='')=>`<button type="button" class="home-link text-btn" data-checkup-modal="${type}"${id===''?'':` data-stock-id="${esc(id)}"`}>${label}</button>`;
const levels=(s,p)=>[p.above?`${fM(p.above,s.curr)} 이상`:'',p.below?`${fM(p.below,s.curr)} 이하`:''].filter(Boolean).join(' · ');

// ── Daily closes for the drift check, asked only when the screen is open ──
const closes={data:{},missing:new Set(),loading:false,error:false,lastTry:0};
const RETRY_MS=5*60*1000;
const pairs=()=>exposure(S).multiples.filter(m=>m.ticker&&m.under);
export async function loadCloses(now=Date.now()){
  const need=[...new Set(pairs().flatMap(m=>[m.ticker,m.under]))].filter(t=>!closes.data[t]&&!closes.missing.has(t)),url=getApiUrl(),secret=getApiSecret();
  if(!need.length||!url||!secret||closes.loading||now-closes.lastTry<RETRY_MS&&closes.error)return;
  closes.lastTry=now;closes.loading=true;
  try{
    // The server takes 16 at a time; the rest is asked on the next pass.
    const asked=need.slice(0,16),res=await fetch(url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({secret,mode:'closes',tickers:asked})}),data=await res.json();
    if(!data.closes||typeof data.closes!=='object')throw new Error('closes_failed');
    Object.assign(closes.data,data.closes);asked.filter(t=>!data.closes[t]).forEach(t=>closes.missing.add(t));closes.error=false;
  }catch{closes.error=true;}
  closes.loading=false;
  if(S.tab==='checkup'&&!S.modal)render();
}

function cashCard(){
  const c=cashView(S);
  return `<section class="home-card"><h2>바로 쓸 수 있는 돈 <small>현금과 초단기채</small></h2><p class="home-total">${fK(c.sum)}<small>원 · 전체의 ${c.share.toFixed(1)}%</small></p>
    ${c.rows.map(r=>r.kind==='fund'?row(escName(r.name),`${acctName(r.acct)} · 팔아야 현금이 돼요`,won(r.value),'',r.id):row(`${acctName(r.acct)} ${r.curr==='USD'?'달러':'원화'}`,r.curr==='USD'?fM(r.amount,'USD'):'',won(r.value))).join('')||note('현금이 없어요.')}</section>`;
}
function exposureCard(x){
  const line=(name,sub,v)=>row(name,sub,won(v),`전체의 ${x.share(v).toFixed(1)}%`);
  return `<section class="home-card"><h2>실제 투자 규모 ${x.multiples.length?open('factors','배수 고치기'):''}</h2>${x.multiples.length?`${line('주식에 넣은 돈','초단기채 제외',x.put)}${line('오르는 쪽에 건 돈','3배 상품은 세 배로 계산',x.up)}${x.down?line('내리는 쪽에 건 돈','−1배 같은 상품',x.down):''}${line('둘을 뺀 실제 규모','',x.net)}
    ${note(`서로 다른 종목이라 오르내림이 정확히 상쇄되지는 않아요.`)}`:note('배수 상품이 없어서 넣은 돈이 곧 실제 규모예요.')}</section>`;
}
function driftCard(x){
  if(!x.multiples.length)return '';
  const item=m=>{
    const s=S.stocks.find(v=>v.id===m.id),since=heldSince(S,s),head=`${escName(m.name)}`,base=`${times(m.factor)} · 원래 종목 ${esc(m.under||'모름')}`;
    if(!m.under)return row(head,base,'–','원래 종목을 적어주세요');
    const gone=[m.ticker,m.under].filter(t=>closes.missing.has(t));
    if(gone.length)return row(head,base,'–',`${esc(gone.join(', '))} 가격을 못 찾음`);
    const a=closes.data[m.ticker],b=closes.data[m.under];
    if(!a||!b)return row(head,base,'–',closes.error?'가격을 못 받음':'불러오는 중');
    const d=drift(a,b,m.factor,since);
    if(!d)return row(head,base,'–','비교할 날이 아직 부족함');
    return `<div class="drift"><p><b>${head}</b><span class="${tone(d.gap)}">${d.gap>0?'+':'−'}${Math.abs(d.gap).toFixed(1)}%p</span></p><small>${base} · ${day(d.from)}~${day(d.to)}${since?'':' (산 날을 몰라 있는 기록 전체)'}</small><dl><div><dt>이 상품</dt><dd>${fP(d.own)}</dd></div><div><dt>원래 종목</dt><dd>${fP(d.base)}</dd></div><div><dt>${times(m.factor)}로 단순 계산</dt><dd>${fP(d.simple)}</dd></div></dl></div>`;
  };
  return `<section class="home-card"><h2>배수 상품이 벌어진 정도 ${open('factors','고치기')}</h2>${x.multiples.map(item).join('')}${note('배수는 하루 단위로 맞춰져요. 오래 들고 있으면 단순 계산과 달라지고, 오르내림이 반복되면 보통 더 나빠져요. 배당과 비용이 들어간 가격이에요.')}</section>`;
}
function limitCard(){
  const limit=stockLimit(S),{rows,over}=overLimit(S,limit),top=rows.slice(0,Math.max(3,over.length));
  return `<section class="home-card"><h2>한 종목 쏠림 ${open('limit',limit?'한도 고치기':'한도 정하기')}</h2>${top.map(r=>row(escName(r.name),limit&&r.share>limit?`한도 ${limit}%를 ${(r.share-limit).toFixed(1)}%p 넘음`:'',`${r.share.toFixed(1)}%`,'',r.id)).join('')||note('해당하는 종목이 없어요.')}${note(`전체 자산에서 차지하는 비중이에요. 지수·초단기채 태그가 붙은 종목은 뺐어요.${limit?` 넘으면 텔레그램으로 알려요.`:' 한도를 정하면 넘을 때 알려요.'}`)}</section>`;
}
function planCard(){
  const list=plans(S);
  return `<section class="home-card"><h2>내 계획과 가격 알림</h2>${list.map(({s,plan,hit})=>row(escName(s.name),esc(plan.exit||plan.why||''),levels(s,plan)||'가격 없음',hit?'지금 닿아 있음':`지금 ${fM(Number(s.cur)||0,s.curr)}`,s.id)).join('')||note('종목을 눌러 들어가면 산 이유, 팔 조건, 알림 받을 가격을 적을 수 있어요.')}${list.length?note('알림 가격은 매시 55분쯤 정규장 가격으로 확인해요. 한 번 알린 가격은 다시 저장해야 또 알려요.'):''}</section>`;
}
export function mkCheckup(){
  const d=document.createElement('main'),x=exposure(S);d.className='asset-screen checkup paper-nums';
  const v=valuation(S.stocks||[],S.rate),missing=v.total-v.covered;
  d.innerHTML=(missing?note(`시세를 모르는 ${missing}종목은 빠져 있어요. 비중이 실제와 달라요.`):'')+cashCard()+exposureCard(x)+driftCard(x)+limitCard()+planCard();
  return d;
}

// ── Stock detail and home ──
export function planBox(s){
  const p=planOf(S,s);
  if(!s.ticker)return '';
  return `<section class="plan-box"><h3>내 계획 ${open('plan',p?'고치기':'적기',s.id)}</h3>${p?`<dl>${p.why?`<div><dt>산 이유</dt><dd>${esc(p.why)}</dd></div>`:''}${p.exit?`<div><dt>팔 조건</dt><dd>${esc(p.exit)}</dd></div>`:''}${levels(s,p)?`<div><dt>알림 가격</dt><dd>${levels(s,p)}</dd></div>`:''}</dl>`:'<p class="home-note">산 이유와 팔 조건을 적어두면, 정한 가격에 닿을 때 다시 보여줘요.</p>'}</section>`;
}
export function noticeRows(){
  const hits=plans(S).filter(p=>p.hit),{over}=overLimit(S),limit=stockLimit(S);
  return hits.map(({s,plan,hit})=>row(`${escName(s.name)} ${fM(plan[hit],s.curr)} ${hit==='above'?'이상':'이하'}에 닿음`,esc(plan.exit||plan.why||'적어둔 조건 없음'),'','보기',s.id)).join('')
    +over.map(r=>row(`${escName(r.name)} 비중이 한도를 넘음`,`정한 한도 ${limit}%`,`${r.share.toFixed(1)}%`,'',r.id)).join('');
}

// ── Dialogs ──
const field=(id,label,attrs)=>`<div class="field"><label for="${id}">${label}</label><input id="${id}" ${attrs}></div>`;
function planModal(){
  const s=S.stocks.find(x=>x.id===S.modal.stockId),p=s&&planOf(S,s)||{};
  if(!s)return modal('내 계획',note('종목을 찾지 못했어요.'));
  const unit=s.curr==='USD'?'달러':'원',price=(id,label,v)=>field(id,`${label} (${unit}, 안 적어도 됨)`,`type="number" inputmode="decimal" min="0" step="any" value="${v||''}"`);
  return modal('내 계획',`${note(`${escName(s.name)} · 지금 ${fM(Number(s.cur)||0,s.curr)}`)}${loginNote()}
    <div class="field"><label for="planWhy">산 이유</label><textarea id="planWhy" rows="2" maxlength="300">${esc(p.why||'')}</textarea></div>
    <div class="field"><label for="planExit">팔 조건</label><textarea id="planExit" rows="2" maxlength="300">${esc(p.exit||'')}</textarea></div>
    ${price('planAbove','이 가격 이상이면 알림',p.above)}${price('planBelow','이 가격 이하이면 알림',p.below)}
    ${note('알림에는 여기 적은 글도 같이 가요. 주문은 나가지 않아요.')}<button class="mbtn mbtn-pri" id="savePlan">저장</button>`);
}
const limitModal=()=>modal('한 종목 한도',`${note('한 종목이 전체 자산에서 이 비중을 넘으면 알려요. 비우면 알림을 꺼요.')}${loginNote()}${field('limitPct','한도 (%)',`type="number" inputmode="decimal" min="1" max="100" step="any" value="${stockLimit(S)||''}"`)}<button class="mbtn mbtn-pri" id="saveLimit">저장</button>`);
function factorModal(){
  const list=exposure(S).multiples;
  return modal('배수 고치기',`${note('상품 이름을 보고 어림한 값이에요. 틀리면 고쳐주세요. 배수를 비우면 어림값으로 돌아가요.')}${loginNote()}${list.map((m,i)=>`<div class="field"><label for="factor${i}">${escName(m.name)} 배수</label><input type="number" inputmode="text" step="any" min="-5" max="5" id="factor${i}" data-factor="${esc(m.ticker)}" value="${m.factor}"><label for="under${i}">원래 종목 코드</label><input id="under${i}" data-under="${esc(m.ticker)}" maxlength="10" autocapitalize="characters" value="${esc(m.under)}" placeholder="예: QQQ"></div>`).join('')}<button class="mbtn mbtn-pri" id="saveFactors">저장</button>`);
}
export const CHECKUP_MODALS={plan:planModal,limit:limitModal,factors:factorModal};

export function bindCheckup(){
  const q=s=>document.querySelector(s),qa=s=>[...document.querySelectorAll(s)];
  const done=(next=null)=>{save();S.modal=next;render();};
  const clear=key=>{const old=S.extras?.[key];if(old&&!old.deleted)putExtra(S,key,{deleted:true});};
  qa('[data-checkup-modal]').forEach(b=>b.addEventListener('click',()=>{S.modal={type:b.dataset.checkupModal,...(b.dataset.stockId?{stockId:Number(b.dataset.stockId)}:{})};render();}));
  q('#savePlan')?.addEventListener('click',()=>{
    const id=S.modal.stockId,s=S.stocks.find(x=>x.id===id),key=`plan:${String(s.ticker).trim().toUpperCase()}`,above=Number(q('#planAbove').value),below=Number(q('#planBelow').value),why=q('#planWhy').value.trim(),exit=q('#planExit').value.trim();
    if(!(above>=0&&below>=0))return alert('가격을 확인해주세요');
    if(above&&below&&below>=above)return alert('이하 가격은 이상 가격보다 낮아야 해요');
    if(why||exit||above||below)putExtra(S,key,{why,exit,above,below});else clear(key);
    done({type:'stockDetail',stockId:id});
  });
  q('#saveLimit')?.addEventListener('click',()=>{
    const text=q('#limitPct').value.trim(),pct=Number(text);
    if(text&&!(pct>=1&&pct<=100))return alert('1부터 100 사이 숫자를 넣어주세요');
    if(text)putExtra(S,'limit:stock',{pct});else clear('limit:stock');
    done();
  });
  q('#saveFactors')?.addEventListener('click',()=>{
    const list=qa('[data-factor]').map(i=>({ticker:i.dataset.factor,text:i.value.trim(),x:Number(i.value),under:qa('[data-under]').find(u=>u.dataset.under===i.dataset.factor).value.trim().toUpperCase()}));
    if(list.some(f=>f.text&&(!f.x||Math.abs(f.x)>5)))return alert('배수는 −5부터 5 사이로 넣어주세요 (0 제외)');
    if(list.some(f=>f.under&&!/^[A-Z0-9][A-Z0-9.-]{0,9}$/.test(f.under)))return alert('종목 코드를 확인해주세요');
    for(const f of list){
      const key=`factor:${f.ticker}`,was=leverageOf(S.stocks.find(s=>String(s.ticker).trim().toUpperCase()===f.ticker),S);
      if(!f.text)clear(key);else if(f.x!==was.factor||f.under!==was.under)putExtra(S,key,{x:f.x,under:f.under});
    }
    done();
  });
  if(S.tab==='checkup')loadCloses();
}
