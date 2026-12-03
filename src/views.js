// ═══════════════════════════════════════════
// 화면 조립 (헤더 / 탭 / 목록 / 차트 / 추이 / 일지 / 내역 / 모달)
// ═══════════════════════════════════════════
import {S,getApiUrl} from './state.js';
import {APP_VERSION,JOURNAL_CATEGORIES} from './constants.js';
import {fK,fKShort,fP,fM,evK,totK,filt,filtCashKRW,stripEmoji} from './helpers.js';
import {addPaperClass} from './broker-account-ui.js';
import {getApiSecret} from './state.js';
import {getGoogleClientId,getIdToken} from './auth.js';
import {valuation,portfolioStatus} from './portfolio-read.js';
import {valuationCashKRW} from './settlement-value.js';
import {dataNotice,holdingCards,holdingDetail,esc,safeColor,saleResultText} from './holdings-ui.js';
import {filterHoldings,sortHoldings,toggleSort,topGainLoss,returnPercent} from './holdings-table.js';
import {getAnthropicKey,getShotFiles} from './vision.js';
import {mkMarketPanel} from './market-ui.js';
import {profileFor,analysisTag,calcStress,cycleCards,calcPerformanceAttribution,calcDayAttribution,calcRiskBudget,eventCards,RISK_BUDGETS} from './intelligence.js';

const navIcons={list:'<path d="M4 6h16M4 12h16M4 18h16"/>',chart:'<path d="M12 3v9h9A9 9 0 1 1 12 3Z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15Z"/>',trend:'<path d="M4 18V6M4 18h16M7 14l4-4 3 2 5-6"/>',analysis:'<path d="M5 19V9M10 19V5M15 19v-7M20 19H3"/>',broker:'<path d="M3 9h18L12 4 3 9ZM5 10v7m5-7v7m4-7v7m5-7v7M3 20h18"/>',market:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',journal:'<path d="M5 4h14v16H5zM8 8h8M8 12h8M8 16h5"/>',txn:'<path d="M4 8h14l-3-3m5 11H6l3 3M18 8l-3 3M6 16l3-3"/>'};
const navIcon=name=>`<svg class="nav-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${navIcons[name]}</svg>`;
export const tableUI={query:'',account:'전체',sort:{key:'value',direction:'desc'}};
export function sortTableBy(key){tableUI.sort=toggleSort(tableUI.sort,key);}

export function mkHdr(){
  if(S.tab==='broker'){
    const d=document.createElement('div');d.className='hdr';
    d.innerHTML='<div class="hdr-row1"><button class="drawer-toggle" id="drawerToggle" aria-label="메뉴 열기" aria-expanded="false" aria-controls="drawer">☰</button><div class="hdr-title">실계좌 · 조회 전용</div></div><p class="broker-meta">사용자 원장과 분리된 증권사 REST 조회</p>';
    return d;
  }

  const fl=filt(),coverage=portfolioStatus({...S,stocks:fl},!!getApiUrl()&&!!getApiSecret());
  const ready=S.readStatus==="success"||fl.length>0;
  const complete=coverage.confirmed===coverage.total&&coverage.covered===coverage.total;
  const tot=coverage.valueKRW+filtCashKRW();
  const inv=fl.reduce((a,s)=>a+(s.curr==="USD"?s.qty*s.avg*S.rate:s.qty*s.avg),0);
  const pnl=coverage.valueKRW-inv;
  const pct=inv>0?pnl/inv*100:0;
  const d=document.createElement("div");d.className="hdr";
  d.innerHTML=`
    <div class="hdr-row1">
      <button class="drawer-toggle" id="drawerToggle" aria-label="메뉴 열기" aria-expanded="false" aria-controls="drawer">☰</button><div class="hdr-title">포트폴리오</div><span id="cloudBadge" aria-label="연결 상태">●</span>
      <button class="sync-btn" id="btnSync" aria-label="새로 조회">↻</button>

    </div>
    ${S.syncMsg?`<div class="msg-sync" style="background:${S.syncMsg.startsWith('✅')?'var(--gain-soft)':S.syncMsg.startsWith('❌')?'var(--loss-soft)':'var(--warning-soft)'};color:${S.syncMsg.startsWith('✅')?'var(--gain)':S.syncMsg.startsWith('❌')?'var(--loss)':'var(--warning)'}">${esc(S.syncMsg.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu,'').trim())}</div>`:''}
    ${dataNotice(S,!!getApiUrl()&&!!getApiSecret())}
    <div class="asset-cards paper-stats">
      <div class="asset-card"><div class="ac-lbl">${complete?"총 자산":"확인 가능 자산 · 부분합계"}</div><div class="ac-val">${ready?"₩"+fK(tot):"—"}</div></div>
      <div class="asset-card"><div class="ac-lbl">총 원가</div><div class="ac-val">${ready?'₩'+fK(inv):'—'}</div></div>
      <div class="asset-card"><div class="ac-lbl">평가손익</div><div class="ac-val ${ready&&complete?(pnl>0?'pos':pnl<0?'neg':''):''}">${ready&&complete?'₩'+fK(pnl):'—'}</div></div>
      <div class="asset-card"><div class="ac-lbl">수익률</div><div class="ac-val ${ready&&complete?(pct>0?'pos':pct<0?'neg':''):''}">${ready&&complete?fP(pct):'—'}</div></div>
    </div>`;
  return d;
}

export function mkTabs(){
  const d=document.createElement("div");
  const fl=filt(), sorted=sortedHoldings(fl), coverage=portfolioStatus({...S,stocks:fl},!!getApiUrl()&&!!getApiSecret());
  const inv=fl.reduce((a,s)=>a+(s.curr==='USD'?s.qty*s.avg*S.rate:s.qty*s.avg),0), pnl=coverage.valueKRW-inv;
  const complete=coverage.confirmed===coverage.total&&coverage.covered===coverage.total,ready=S.readStatus==='success'||fl.length>0;
  d.innerHTML=`<div class="drawer-scrim" id="drawerScrim" hidden></div><aside id="drawer" class="drawer" aria-label="포트폴리오 메뉴" aria-hidden="true"><div class="drawer-head"><b>포트폴리오</b><button id="drawerClose" aria-label="메뉴 닫기">×</button></div>
    <div class="drawer-summary">총자산 ${ready?(complete?'₩':'부분합계 ₩')+fK(coverage.valueKRW+filtCashKRW()):'—'} · 평가손익 ${ready&&complete?'₩'+fK(pnl)+' · '+fP(inv>0?pnl/inv*100:0):'미확인'}</div>
    <h2>메뉴</h2><nav class="drawer-nav" aria-label="주 메뉴">
    <button type="button" class="tab ${S.tab==='list'?'on':''}" data-tab="list" ${S.tab==='list'?'aria-current="page"':''}>${navIcon('list')} 종목</button>
    <button type="button" class="tab ${S.tab==='chart'?'on':''}" data-tab="chart" ${S.tab==='chart'?'aria-current="page"':''}>${navIcon('chart')} 비중</button>
    <button type="button" class="tab ${S.tab==='trend'?'on':''}" data-tab="trend" ${S.tab==='trend'?'aria-current="page"':''}>${navIcon('trend')} 추이</button>
    <button type="button" class="tab ${S.tab==='analysis'?'on':''}" data-tab="analysis" ${S.tab==='analysis'?'aria-current="page"':''}>${navIcon('analysis')} 분석</button>

      <button type="button" class="tab ${S.tab==='broker'?'on':''}" data-tab="broker" ${S.tab==='broker'?'aria-current="page"':''}>${navIcon('broker')} 실계좌</button>
      <button type="button" class="tab ${S.tab==='market'?'on':''}" data-tab="market" ${S.tab==='market'?'aria-current="page"':''}>${navIcon('market')} 시장</button>
      <button type="button" class="tab ${S.tab==='journal'?'on':''}" data-tab="journal" ${S.tab==='journal'?'aria-current="page"':''}>${navIcon('journal')} 일지</button>
      <button type="button" class="tab ${S.tab==='txn'?'on':''}" data-tab="txn" ${S.tab==='txn'?'aria-current="page"':''}>${navIcon('txn')} 내역</button>
  </nav><section class="drawer-holdings" aria-label="보유 종목"><h2>보유 종목</h2><div class="drawer-filters">${[['전체','전체'],['메리츠증권','메리츠'],['ISA','ISA']].map(([id,label])=>`<button class="flt ${S.acct===id?'on':''}" data-acct="${id}" aria-pressed="${S.acct===id}">${label}</button>`).join('')}<select id="drawerSort" aria-label="보유 종목 정렬">${Object.entries({eval:'평가금액',pct:'수익률',pnl:'손익',wt:'비중'}).map(([id,label])=>`<option value="${id}" ${S.sortBy===id?'selected':''}>${label}</option>`).join('')}</select><button id="drawerSortDir" aria-label="정렬 방향 ${S.sortDir==='desc'?'내림차순':'오름차순'}">${S.sortDir==='desc'?'↓':'↑'}</button></div><div class="drawer-holdings-scroll" tabindex="0" aria-label="보유 종목 목록">${holdingCards(S,sorted)}</div></section><details class="drawer-actions"><summary>작업</summary><div role="group" aria-label="작업 메뉴"><button id="btnAdd">+ 종목</button><button id="btnShot">매매인식</button><button id="btnSettings">설정</button><button id="btnAnalysisCopy">분석용 잔고 복사</button><button id="btnAnalysisCsv">CSV 다운로드</button></div></details></aside><nav class="tabs paper-tabs" aria-label="하단 메뉴">${[['list','종목'],['chart','비중'],['trend','추이'],['analysis','분석'],['market','시장']].map(([id,label])=>`<button type="button" class="tab ${S.tab===id?'on':''}" data-tab="${id}" ${S.tab===id?'aria-current="page"':''}>${navIcon(id)}<span>${label}</span></button>`).join('')}</nav><div id="exportStatus" role="status" aria-live="polite"></div>`;
  return d;
}

function sortedHoldings(fl){
  return [...fl].sort((a,b)=>{
    const aInvK=a.curr==="USD"?a.qty*a.avg*S.rate:a.qty*a.avg;
    const bInvK=b.curr==="USD"?b.qty*b.avg*S.rate:b.qty*b.avg;
    const aEvK=evK(a),bEvK=evK(b);
    let av=0,bv=0;
    if(S.sortBy==="eval"){av=aEvK;bv=bEvK;}
    else if(S.sortBy==="pct"){av=aInvK>0?(aEvK-aInvK)/aInvK:0;bv=bInvK>0?(bEvK-bInvK)/bInvK:0;}
    else if(S.sortBy==="pnl"){av=aEvK-aInvK;bv=bEvK-bInvK;}
    else if(S.sortBy==="wt"){av=aEvK;bv=bEvK;}
    return S.sortDir==="desc"?bv-av:av-bv;
  });
}

export function mkList(){
  const fl=filt(),v=valuation(fl,S.rate),stockTot=v.valueKRW;
  const available=S.readStatus==="success"||fl.length>0;
  const d=document.createElement("div");
  const sorted=sortedHoldings(fl);

  const SORT_LABELS={eval:"평가금액",pct:"수익률",pnl:"손익",wt:"비중"};
  const sortOptions=Object.entries(SORT_LABELS)
    .map(([k,l])=>`<option value="${k}" ${S.sortBy===k?'selected':''}>${l}</option>`)
    .join('');

  // ── 현금 인라인 섹션 ──────────────────────────────
  const accts=["메리츠증권","ISA"];
  let cashCardsHtml='<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:8px 0">';
  accts.forEach(acct=>{
    const c=S.cash[acct]||{USD:0,KRW:0};
    ["USD","KRW"].forEach(curr=>{
      cashCardsHtml+=`<div class="cash-card-sm">
        <div class="cash-curr">${acct} · ${curr}${acct==='ISA'&&curr==='KRW'&&S.kisIsaSettlement?' · 결제 예수금':''}</div>
        <div class="cash-amt">${fM(c[curr]||0,curr)}</div>
        ${acct==='ISA'&&curr==='KRW'&&S.kisIsaSettlement?`<div class="cash-curr">D+2 추정 예수금 · 총자산 반영 ${fM(S.kisIsaSettlement.amount,'KRW')}</div>`:''}
        <div class="cash-btns">
          <button class="cash-btn cash-btn-in" data-cash-in="${acct}|${curr}">+ 입금</button>
          <button class="cash-btn cash-btn-out" data-cash-out="${acct}|${curr}">− 출금</button>
        </div>
      </div>`;
    });
  });
  cashCardsHtml+='</div>';
  let cashTxnHtml='';
  if(S.cashTxns.length===0){
    cashTxnHtml='<div style="font-size:max(12px,.8em);color:var(--text-secondary);padding:10px 0 4px">입출금 내역이 없어요</div>';
  }else{
    cashTxnHtml=`<div class="cash-section-title">최근 입출금</div>`+
      S.cashTxns.slice(0,5).map(t=>`<div class="txn" style="margin-bottom:6px">
        <div class="txn-head">
          <span class="txn-name">${t.mode==='in'?'입금':'출금'} ${esc(t.acct)} ${esc(t.curr)}</span>
          <span class="txn-date">${esc(t.date)}</span>
        </div>
        <div class="txn-det">${fM(t.amount,t.curr)}${t.memo?` · ${esc(t.memo)}`:''}</div>
        <div class="txn-actions"><button class="cbtn cbtn-undo" data-cash-undo="${esc(t.id)}">취소</button></div>
      </div>`).join('');
    if(S.cashTxns.length>5)cashTxnHtml+=`<div style="text-align:center;padding:6px 0;color:var(--text-secondary);font-size:max(12px,.78em)">+${S.cashTxns.length-5}건 더...</div>`;
  }
  const cashSection=`
    <button class="cash-toggle-btn" id="btnCashToggle">
      <span>현금 관리</span>
      <span>${S.showCash?'▲':'▼'}</span>
    </button>
    ${S.showCash?`<div class="cash-inline">${cashCardsHtml}${cashTxnHtml}</div>`:''}`;

  // ── 추이 인라인 섹션 ──────────────────────────────
  const periods=[["1D","1일"],["1W","1주"],["1M","1달"],["3M","3달"],["1Y","1년"],["ALL","전체"]];
  const periodBtns=periods.map(([k,l])=>`<button class="flt ${S.trendPeriod===k?'on':''}" data-period="${k}">${l}</button>`).join('');
  let trendSummaryHtml='';
  if(S.showTrend){
    if(S.trendPeriod==="1D"){
      const c24=new Date();c24.setDate(c24.getDate()-1);
      const intra=(S.intradaySnaps||[]).filter(s=>new Date(s.dt)>=c24);
      if(intra.length>=2){
        const first=intra[0],last=intra[intra.length-1];
        const chg=last.totalKRW-first.totalKRW,chgPct=first.totalKRW>0?chg/first.totalKRW*100:0;
        trendSummaryHtml=`<div class="trend-summary">
          <div class="ts-item"><div class="ts-lbl">총자산</div><div class="ts-val" style="font-size:max(12px,.82em)">₩${fK(last.totalKRW)}</div></div>
          <div class="ts-item"><div class="ts-lbl">당일 변화</div><div class="ts-val ${chg>=0?'pos':'neg'}">${chg>=0?'+':''}${fKShort(chg)}</div></div>
          <div class="ts-item"><div class="ts-lbl">당일 수익률</div><div class="ts-val ${chgPct>=0?'pos':'neg'}">${fP(chgPct)}</div></div>
        </div>`;
      }else{
        trendSummaryHtml='<div style="font-size:max(12px,.8em);color:var(--text-secondary);padding:8px 0 4px">당일 데이터 수집 중</div>';
      }
    }else{
      const now=new Date();let cutoff=new Date(0);
      if(S.trendPeriod==="1W"){cutoff=new Date(now);cutoff.setDate(cutoff.getDate()-7);}
      else if(S.trendPeriod==="1M"){cutoff=new Date(now);cutoff.setMonth(cutoff.getMonth()-1);}
      else if(S.trendPeriod==="3M"){cutoff=new Date(now);cutoff.setMonth(cutoff.getMonth()-3);}
      else if(S.trendPeriod==="1Y"){cutoff=new Date(now);cutoff.setFullYear(cutoff.getFullYear()-1);}
      const filtered=S.snapshots.filter(s=>s.date>=cutoff.toISOString().slice(0,10));
      if(filtered.length>=2){
        const first=filtered[0],last=filtered[filtered.length-1];
        const chg=last.totalKRW-first.totalKRW,chgPct=first.totalKRW>0?chg/first.totalKRW*100:0;
        trendSummaryHtml=`<div class="trend-summary">
          <div class="ts-item"><div class="ts-lbl">총자산</div><div class="ts-val" style="font-size:max(12px,.82em)">₩${fK(last.totalKRW)}</div></div>
          <div class="ts-item"><div class="ts-lbl">기간 변화</div><div class="ts-val ${chg>=0?'pos':'neg'}">${chg>=0?'+':''}${fKShort(chg)}</div></div>
          <div class="ts-item"><div class="ts-lbl">기간 수익률</div><div class="ts-val ${chgPct>=0?'pos':'neg'}">${fP(chgPct)}</div></div>
        </div>`;
      }else{
        trendSummaryHtml='<div style="font-size:max(12px,.8em);color:var(--text-secondary);padding:8px 0 4px">스냅샷 없음 — 매일 방문 시 자동 기록돼요</div>';
      }
    }
  }
  const trendSection=`<div class="trend-section">
    <div class="trend-section-hdr" id="btnTrendToggle">
      <span class="trend-section-title">추이 상세</span>
      <span style="color:var(--text-secondary);font-size:max(12px,.82em)">${S.showTrend?'▲ 접기':'▼ 펼치기'}</span>
    </div>
    ${S.showTrend?`
      ${trendSummaryHtml}
      <div class="trend-chart-box">
        <div class="trend-chart-title">수익률 추이</div>
        <div style="position:relative;height:130px;width:100%"><canvas id="trendPct"></canvas></div>
      </div>
    `:''}
  </div>`;

  const todayStripHtml=mkMarketPanel();

  const filtersHtml=`<div class="filters">
      <button class="flt ${S.acct==='전체'?'on':''}" data-acct="전체">전체</button>
      <button class="flt ${S.acct==='메리츠증권'?'on':''}" data-acct="메리츠증권">메리츠</button>
      <button class="flt ${S.acct==='ISA'?'on':''}" data-acct="ISA">ISA</button>
      <select class="sort-select" id="sortSelect">${sortOptions}</select>
      <button class="sort-dir-btn" id="sortDirBtn" title="정렬 방향">${S.sortDir==="desc"?"↓":"↑"}</button>
    </div>`;
  const balancesHtml=`<div style="padding:6px 12px 0">
      <div class="sum-card">
        ${accts.filter(acct=>S.acct==='전체'||S.acct===acct).map(acct=>{const av=valuation(fl.filter(s=>s.acct===acct),S.rate);return `<div class="account-summary"><b>${acct}</b> · ${av.confirmed<av.total||av.covered<av.total?'종목 평가 · 부분합계':'종목 평가'} ${available?'₩'+fK(av.valueKRW):'—'} · 원장 현금 ${available?'₩'+fK(valuationCashKRW(S,acct)):'—'}</div>`;}).join('')}
        ${cashSection}
      </div>
    </div>`;

  const rows=v.rows, visible=sortHoldings(filterHoldings(rows,tableUI.query,tableUI.account),tableUI.sort.key,tableUI.sort.direction);
  const complete=v.confirmed===v.total&&v.covered===v.total;
  const groups=[...new Set(rows.map(r=>r.s.acct))].map(name=>({name,value:rows.filter(r=>r.s.acct===name).reduce((n,r)=>n+(r.valueKRW??0),0)}));
  let offset=0;
  const ringColors=['var(--accent)','var(--text-secondary)','var(--broker-muted)','var(--text)'];
  const rings=complete&&stockTot>0?groups.map((g,i)=>{const length=g.value/stockTot*100,start=offset;offset+=length;return `<circle cx="60" cy="60" r="44" pathLength="100" fill="none" stroke="${ringColors[i%ringColors.length]}" stroke-width="12" stroke-dasharray="${length} ${100-length}" stroke-dashoffset="${-start}"/>`;}).join(''):'';
  const leaders=topGainLoss(rows);
  const leaderList=(items,label)=>`<section class="paper-panel"><h2>${label}</h2>${items.map(r=>{const p=returnPercent(r);return `<div class="leader"><span>${esc(r.s.name)}</span><span class="${p>0?'pos':'neg'}">${fP(p)}</span><div class="leader-track"><div class="leader-fill ${p>0?'gain':'loss'}" style="width:${Math.min(100,Math.abs(p))}%"></div></div></div>`;}).join('')||'<p class="paper-empty">표시할 종목이 없습니다</p>'}</section>`;
  const headers=[['name','종목'],['account','계좌'],['value','평가금액'],['return','수익률']].map(([key,label])=>`<th scope="col" ${tableUI.sort.key===key?`aria-sort="${tableUI.sort.direction==='asc'?'ascending':'descending'}"`:''}><button data-table-sort="${key}">${label} ${tableUI.sort.key===key?(tableUI.sort.direction==='asc'?'↑':'↓'):''}</button></th>`).join('');
  const body=visible.map(r=>{const p=returnPercent(r);return `<tr><td><button class="paper-name" data-detail="${esc(r.s.id)}">${esc(r.s.name)}${r.quote.confirmed?'':' · 시세 미확인'}</button></td><td>${esc(r.s.acct)}</td><td>${r.valueKRW===null?'미확인':'₩'+fK(r.valueKRW)}</td><td class="${p===null?'':p>0?'pos':p<0?'neg':''}">${p===null?'미확인':fP(p)}</td></tr>`;}).join('');
  d.className='paper-dashboard';
  d.innerHTML=`${todayStripHtml}<div class="paper-charts"><section class="paper-panel"><h2>계좌별 보유 비중</h2>${complete&&stockTot>0?`<div class="broker-chart"><svg viewBox="0 0 120 120" role="img" aria-label="계좌별 주식 평가 비중" class="broker-ring"><circle cx="60" cy="60" r="44" fill="none" stroke="var(--raised)" stroke-width="12"/>${rings}</svg><div>${groups.map((g,i)=>`<p><span><i class="broker-key" style="background:${ringColors[i%ringColors.length]}"></i>${esc(g.name)}</span> <span>${(g.value/stockTot*100).toFixed(1)}%</span></p>`).join('')}</div></div>`:'<p class="paper-empty">확인된 시세가 필요합니다</p>'}</section><section class="paper-panel"><h2>총 자산 추이</h2><div class="paper-periods">${periodBtns}</div><div class="paper-trend"><canvas id="trendTotal"></canvas></div></section></div><div class="paper-leaders">${leaderList(leaders.gains,'수익 상위 4종목')}${leaderList(leaders.losses,'손실 상위 4종목')}</div><section class="paper-panel paper-holdings"><div class="paper-table-head"><h2>보유 종목</h2><div class="paper-table-controls"><input id="holdingSearch" type="search" aria-label="종목 검색" placeholder="종목 검색" value="${esc(tableUI.query)}"><select id="holdingAccount" aria-label="계좌 필터">${['전체',...new Set(rows.map(r=>r.s.acct))].map(a=>`<option value="${esc(a)}" ${tableUI.account===a?'selected':''}>${esc(a)}</option>`).join('')}</select></div></div><table class="paper-table"><thead><tr>${headers}</tr></thead><tbody>${body}</tbody></table>${body?'':'<p class="paper-empty">일치하는 보유 종목이 없습니다</p>'}</section>${balancesHtml}${trendSection}<footer class="paper-footer">버전 ${APP_VERSION}</footer>`;
  return d;
}

export function mkCash(){
  const d=document.createElement("div");
  d.className='paper-screen paper-nums';
  const accts=["메리츠증권","ISA"];
  let html='<div class="cash-wrap paper-screen-grid">';
  accts.forEach(acct=>{
    const c=S.cash[acct]||{USD:0,KRW:0};
    ["USD","KRW"].forEach(curr=>{
      html+=`<div class="cash-card paper-card">
        <div class="cash-curr paper-section-heading">${acct} · ${curr}${acct==='ISA'&&curr==='KRW'&&S.kisIsaSettlement?' · 결제 예수금':''}</div>
        <div class="cash-amt">${fM(c[curr]||0,curr)}</div>
        ${acct==='ISA'&&curr==='KRW'&&S.kisIsaSettlement?`<div class="cash-curr">D+2 추정 예수금 · 총자산 반영 ${fM(S.kisIsaSettlement.amount,'KRW')}</div>`:''}
        <div class="cash-btns">
          <button class="cash-btn paper-button ${acct==='메리츠증권'&&curr==='USD'?'paper-button-accent':''}" data-cash-in="${acct}|${curr}">+ 입금</button>
          <button class="cash-btn paper-button" data-cash-out="${acct}|${curr}">− 출금</button>
        </div>
      </div>`;
    });
  });
  html+='<div class="cash-section-title paper-section-heading">입출금 내역</div>';
  if(S.cashTxns.length===0){
    html+='<div class="empty">입출금 내역이 없어요</div>';
  }else{
    S.cashTxns.forEach(t=>{
      html+=`<div class="txn paper-card">
        <div class="txn-head">
          <span class="txn-name">${esc(t.acct)} ${esc(t.curr)} ${t.mode==='in'?'입금':'출금'}</span>
          <span class="txn-date">${esc(t.date)} ${esc(t.time||'')}</span>
        </div>
        <div class="txn-det">
          ${fM(t.amount,t.curr)}${t.memo?` · ${esc(t.memo)}`:''}
        </div>
        <div class="txn-actions">
          <button class="cbtn paper-button" data-cash-undo="${esc(t.id)}">취소</button>
        </div>
      </div>`;
    });
  }
  html+='</div>';
  d.innerHTML=html;
  return d;
}

function valuationUnavailable(){const v=valuation(S.stocks,S.rate);return (!S.stocks.length&&S.readStatus!=="success")||v.covered<v.total||v.confirmed<v.total;}
function unavailableValuation(){const d=document.createElement('div');d.className='analysis-wrap';d.innerHTML='<div class="data-notice">평가 자료 부족 — 미확인·이전 시세를 포함한 완전한 비중/손익 분석은 표시하지 않습니다. 종목 탭에서 개별 가격과 출처를 확인하세요.</div>';return d;}
export function mkChart(){
  if(valuationUnavailable())return unavailableValuation();
  const d=document.createElement("div");
  const isTree=S.chartView==="treemap";
  d.innerHTML=`
    <div class="filters">
      <button class="flt ${!isTree?'on':''}" data-cview="donut">🍩 도넛</button>
      <button class="flt ${isTree?'on':''}" data-cview="treemap">▦ 트리맵</button>
      <button class="flt ${S.wMode==='stock'?'on':''}" data-wmode="stock">종목별</button>
      <button class="flt ${S.wMode==='tag'?'on':''}" data-wmode="tag">태그별</button>
    </div>
    <div class="chart-wrap">
      ${isTree
        ?'<div id="treemap-container" class="treemap-container"></div>'
        :'<div class="chart-box"><canvas id="donut"></canvas></div><div class="legend" id="legend"></div>'
      }
    </div>`;
  return d;
}

// ═══════════════════════════════════════════
// 📈 추이 탭 (💡 1D 추가 및 세로 팽창 방지 높이 고정)
// ═══════════════════════════════════════════
export function mkTrend(){
  const d=document.createElement("div");
  d.className='paper-screen paper-nums';
  const periods=[["1D","1일"],["1W","1주"],["1M","1달"],["3M","3달"],["1Y","1년"],["ALL","전체"]];
  const btns=periods.map(([k,l])=>`<button class="flt paper-button ${S.trendPeriod===k?'on paper-button-accent':''}" data-period="${k}">${l}</button>`).join('');

  if(S.trendPeriod==="1D"){
    const cutoff24=new Date();cutoff24.setDate(cutoff24.getDate()-1);
    const intra=(S.intradaySnaps||[]).filter(s=>new Date(s.dt)>=cutoff24);
    let summary='';
    if(intra.length>=2){
      const first=intra[0],last=intra[intra.length-1];
      const change=last.totalKRW-first.totalKRW;
      const changePct=first.totalKRW>0?change/first.totalKRW*100:0;
      summary=`<div class="trend-summary">
        <div class="ts-item"><div class="ts-lbl">현재 총자산</div><div class="ts-val">₩${fK(last.totalKRW)}</div></div>
        <div class="ts-item"><div class="ts-lbl">당일 변화</div><div class="ts-val ${change>=0?'pos':'neg'}">${change>=0?'+':''}₩${fK(change)}</div></div>
        <div class="ts-item"><div class="ts-lbl">당일 수익률</div><div class="ts-val ${changePct>=0?'pos':'neg'}">${fP(changePct)}</div></div>
      </div>`;
    }
    const notice=intra.length<2?'<div class="empty trend-full-row" style="padding:20px">당일 데이터 수집 중<br><br><span style="font-size:max(12px,.85em)">동기화할 때마다 30분 간격으로 기록됩니다</span></div>':'';
    d.innerHTML=`
      <div class="filters">${btns}</div>
      <div class="trend-wrap paper-screen-grid">
        ${summary}${notice}
        ${intra.length>=2?`
        <div class="trend-chart-box paper-card">
          <div class="trend-chart-title paper-section-heading">총 자산 추이 (오늘)</div>
          <div style="position:relative;height:220px;width:100%"><canvas id="trendTotal"></canvas></div>
        </div>
        <div class="trend-chart-box paper-card">
          <div class="trend-chart-title paper-section-heading">수익률 추이 (오늘)</div>
          <div style="position:relative;height:180px;width:100%"><canvas id="trendPct"></canvas></div>
        </div>
        <div class="trend-full-row" style="font-size:max(12px,.75em);color:var(--text-secondary);text-align:center;padding:10px">기록된 포인트: ${intra.length}개 (30분 간격)</div>`:''}
      </div>`;
    return d;
  }

  if(!S.snapshots||S.snapshots.length<1){
    d.innerHTML=`<div class="filters">${btns}</div>
      <div class="empty">스냅샷 데이터가 없어요<br><br><span style="font-size:max(12px,.85em)">매일 페이지에 한 번씩 방문하면<br>자동으로 기록돼서 추이를 볼 수 있어요</span></div>`;
    return d;
  }

  const now=new Date();
  let cutoff=new Date(0);
  if(S.trendPeriod==="1W"){cutoff=new Date(now);cutoff.setDate(cutoff.getDate()-7);}
  else if(S.trendPeriod==="1M"){cutoff=new Date(now);cutoff.setMonth(cutoff.getMonth()-1);}
  else if(S.trendPeriod==="3M"){cutoff=new Date(now);cutoff.setMonth(cutoff.getMonth()-3);}
  else if(S.trendPeriod==="1Y"){cutoff=new Date(now);cutoff.setFullYear(cutoff.getFullYear()-1);}

  const cutoffStr=cutoff.toISOString().slice(0,10);
  const filtered=S.snapshots.filter(s=>s.date>=cutoffStr);

  let summary='';
  if(filtered.length>=2){
    const first=filtered[0],last=filtered[filtered.length-1];
    const change=last.totalKRW-first.totalKRW;
    const changePct=first.totalKRW>0?change/first.totalKRW*100:0;
    summary=`<div class="trend-summary">
      <div class="ts-item"><div class="ts-lbl">현재 총자산</div><div class="ts-val">₩${fK(last.totalKRW)}</div></div>
      <div class="ts-item"><div class="ts-lbl">기간 변화</div><div class="ts-val ${change>=0?'pos':'neg'}">${change>=0?'+':''}₩${fK(change)}</div></div>
      <div class="ts-item"><div class="ts-lbl">기간 수익률</div><div class="ts-val ${changePct>=0?'pos':'neg'}">${fP(changePct)}</div></div>
    </div>`;
  }

  d.innerHTML=`
    <div class="filters">${btns}</div>
    <div class="trend-wrap paper-screen-grid">
      ${summary}
      <div class="trend-chart-box paper-card">
        <div class="trend-chart-title paper-section-heading">총 자산 추이 (KRW)</div>
        <div style="position:relative;height:220px;width:100%"><canvas id="trendTotal"></canvas></div>
      </div>
      <div class="trend-chart-box paper-card">
        <div class="trend-chart-title paper-section-heading">누적 수익률 (%)</div>
        <div style="position:relative;height:180px;width:100%"><canvas id="trendPct"></canvas></div>
      </div>
      <div class="trend-full-row" style="font-size:max(12px,.75em);color:var(--text-secondary);text-align:center;padding:10px">기록된 일수: ${filtered.length}일 / 전체 ${S.snapshots.length}일</div>
    </div>`;
  return d;
}

// ═══════════════════════════════════════════
// 매매일지 탭
// ═══════════════════════════════════════════
export function mkJournal(){
  const d=document.createElement("div");
  d.className='paper-screen paper-nums';
  const stockNames=["전체",...new Set(S.journal.map(j=>j.stockName).filter(Boolean))];
  const filtBtns=stockNames.map(n=>`<button class="flt paper-button ${S.jFilter===n?'on':''}" data-jfilt="${esc(n)}">${esc(n)}</button>`).join('');

  let journalCards='';
  const items=S.jFilter==="전체"?S.journal:S.journal.filter(j=>j.stockName===S.jFilter);
  if(items.length===0){
    journalCards='<div class="empty journal-empty">일지가 없어요<br><br><span style="font-size:max(12px,.85em)">"+ 일지 추가" 버튼으로<br>매수 사유, 뉴스, 생각을 기록해보세요</span></div>';
  }else{
    journalCards=items.map(j=>{
      const cat=JOURNAL_CATEGORIES[j.category]||JOURNAL_CATEGORIES.etc;
      return `<div class="journal-item paper-card">
        <div class="journal-head">
          <span class="journal-cat paper-section-heading">${stripEmoji(cat.label)}</span>
          ${j.stockName?`<span class="journal-stock">${esc(j.stockName)}</span>`:''}
          <span class="journal-date">${esc(j.date)} ${esc(j.time||'')}</span>
        </div>
        <div class="journal-content">${esc(j.content)}</div>
        <div class="journal-actions">
          <button class="cbtn paper-button" data-jdel="${esc(j.id)}">삭제</button>
        </div>
      </div>`;
    }).join('');
  }

  d.innerHTML=`
    <div class="filters">${filtBtns}</div>
    <div style="padding:12px 12px 0">
      <button class="mbtn paper-button paper-button-accent" id="btnAddJournal">+ 일지 추가</button>
    </div>
    <div class="journal-list paper-screen-grid">${journalCards}</div>`;
  return d;
}

export function mkTxn(){
  const root=document.createElement("div");
  root.className='paper-screen paper-nums';
  if(!S.txns.length){root.innerHTML='<div class="empty">거래 내역이 없어요</div>';return root;}
  const accts=[['전체','전체'],['메리츠증권','메리츠'],['ISA','ISA']];
  const cur=accts.some(a=>a[0]===S.txnAcct)?S.txnAcct:'전체';
  const bar=document.createElement("div");bar.className="filters";
  bar.innerHTML=accts.map(([key,label])=>`<button class="flt paper-button ${cur===key?'on paper-button-accent':''}" data-txnacct="${key}">${label} ${key==='전체'?S.txns.length:S.txns.filter(t=>t.acct===key).length}</button>`).join('');
  root.appendChild(bar);
  const rows=cur==='전체'?S.txns:S.txns.filter(t=>t.acct===cur);
  const d=document.createElement("div");
  root.appendChild(d);
  if(!rows.length){d.innerHTML='<div class="empty">이 계좌의 거래 내역이 없어요</div>';return root;}
  d.className="txn-list paper-screen-grid";
  rows.forEach(t=>{
    const el=document.createElement("div");el.className="txn paper-card";
    let detail=`${t.mode==='buy'?'매수':'매도'} ${esc(t.qty)}주 × ${esc(t.price)}`;
    if(t.fee>0)detail+=` · 수수료 ${esc(t.fee)}`;
    if(t.mode==='sell')detail+=saleResultText(t);
    el.innerHTML=`<div class="txn-head">
      <span class="txn-name paper-section-heading">${esc(t.name)}${t.acct?` <small>· ${t.acct==='메리츠증권'?'메리츠':esc(t.acct)}</small>`:''}</span>
      <span class="txn-date">${esc(t.date)} ${esc(t.time||'')}</span>
    </div>
    <div class="txn-det">${detail}</div>
    <div class="txn-actions"><button class="cbtn paper-button" data-txn-undo="${esc(t.id)}">거래 취소</button></div>`;
    d.appendChild(el);
  });
  return root;
}

// ═══════════════════════════════════════════
// 모달 (수정 및 추가 모달에 티커 입력창 포함 완료)
// ═══════════════════════════════════════════
export function mkModal(){
  const d=document.createElement("div");d.className="modal-bg";d.id="mbg";
  if(S.modal.type==="stockDetail"||S.modal.type==="stockAction"){const s=S.stocks.find(x=>x.id===S.modal.stockId);if(s)d.innerHTML=paperModal(holdingDetail(S,s)).replace('paper-button" id="actBuy"','paper-button paper-button-accent" id="actBuy"');return d;}

  if(S.modal.type==="exportText"){d.innerHTML=paperModal(`<div class="modal" role="dialog" aria-modal="true" aria-label="분석용 잔고 복사" tabindex="-1"><button id="mc" class="modal-close" aria-label="닫기">×</button><p>클립보드 접근이 차단되었습니다. 아래 텍스트를 직접 선택해 복사하세요.</p><textarea readonly aria-label="분석용 잔고" rows="14">${esc(S.modal.text)}</textarea><button id="mc2" class="mbtn mbtn-pri">닫기</button></div>`);return d;}
  if(S.modal.type==="trade"){
    const s=S.stocks.find(x=>x.id===S.modal.stockId);
    const c=S.cash[s?.acct]?.[s?.curr]||0;
    d.innerHTML=`<div class="modal">
      <div class="modal-title">${S.modal.mode==='buy'?'매수 원장 기록':'매도 원장 기록'} - ${esc(s?.name)}<button class="modal-close" id="mc">×</button></div>
      <div style="font-size:max(12px,.82em);color:var(--text-secondary);margin-bottom:10px">보유 현금: ${fM(c,s?.curr)}</div>
      <div class="field"><label>수량</label><input type="number" id="tq" placeholder="0" min="0"></div>
      <div class="field"><label>가격 (${esc(s?.curr)})</label><input type="number" id="tp" value="${esc(s?.cur)}" step="0.01"></div>
      <div class="field"><label>수수료 (${s?.curr}, 선택)</label><input type="number" id="tf" placeholder="0" min="0" step="0.01"></div>
      <div class="preview" id="tprev"></div>
      <button class="mbtn mbtn-pri" id="exec">${S.modal.mode==='buy'?'매수 원장 기록 확인':'매도 원장 기록 확인'}</button>
      <button class="mbtn mbtn-sec" id="mc2">취소</button></div>`;
  }

  if(S.modal.type==="add"||S.modal.type==="edit"){
    const isEdit=S.modal.type==="edit";
    const s=isEdit?S.stocks.find(x=>x.id===S.modal.stockId):null;
    // Default currency: existing stock's curr, or KRW for ISA, USD for 메리츠증권
    const defCurr=s?.curr||(S.modal.defaultAcct==='ISA'?'KRW':'USD');
    const defAcct=s?.acct||S.modal.defaultAcct||'메리츠증권';
    const tagOpts=S.tags.map(t=>`<option ${s?.tag===t?'selected':''}>${esc(t)}</option>`).join('');
    d.innerHTML=`<div class="modal">
      <div class="modal-title">${isEdit?'종목 수정':'+ 종목 추가'}<button class="modal-close" id="mc">×</button></div>
      <div class="field"><label>종목명</label><input type="text" id="an" placeholder="종목명" value="${esc(s?.name||'')}"></div>
      <div class="field"><label>티커명 (구글파이낸스용)</label><input type="text" id="aticker" placeholder="예: LLY 또는 005930" value="${esc(s?.ticker||'')}"></div>
      <div class="field"><label>계좌</label><select id="aa"><option ${defAcct==='메리츠증권'?'selected':''}>메리츠증권</option><option ${defAcct==='ISA'?'selected':''}>ISA</option></select></div>
      <div class="field"><label>통화</label><select id="ac"><option ${defCurr==='USD'?'selected':''}>USD</option><option ${defCurr==='KRW'?'selected':''}>KRW</option></select></div>
      <div class="field"><label>수량</label><input type="number" id="aq" value="${esc(s?.qty)}" step="any"></div>
      <div class="field"><label>평균단가</label><input type="number" id="aavg" value="${esc(s?.avg)}" step="any"></div>
      <div class="field"><label>현재가</label><input type="number" id="acur" value="${esc(s?.cur)}" step="any"></div>
      <div class="field"><label>태그</label><select id="at">${tagOpts}</select></div>
      <button class="mbtn mbtn-pri" id="exec">${isEdit?'저장':'추가'}</button>
      <button class="mbtn mbtn-sec" id="mc2">취소</button></div>`;
  }

  if(S.modal.type==="cashIn"||S.modal.type==="cashOut"){
    const [acct,curr]=S.modal.target.split("|");
    const mode=S.modal.type==="cashIn"?"in":"out";
    const c=S.cash[acct]?.[curr]||0;
    d.innerHTML=`<div class="modal">
      <div class="modal-title">${mode==='in'?'입금':'출금'} - ${acct} ${curr}<button class="modal-close" id="mc">×</button></div>
      <div style="font-size:max(12px,.82em);color:var(--text-secondary);margin-bottom:10px">현재 잔액: ${fM(c,curr)}</div>
      <div class="field"><label>금액 (${curr})</label><input type="number" id="cashAmt" placeholder="0"></div>
      <div class="field"><label>메모 (선택)</label><input type="text" id="cashMemo" placeholder="예: 월급, 배당금"></div>
      <button class="mbtn mbtn-pri" id="exec">${mode==='in'?'입금':'출금'} 확인</button>
      <button class="mbtn mbtn-sec" id="mc2">취소</button></div>`;
  }

  if(S.modal.type==="editTag"){
    const s=S.stocks.find(x=>x.id===S.modal.stockId);
    const tagBtns=S.tags.map(t=>{
      const c=safeColor(S.tagColors[t]);
      const on=s?.tag===t;
      return `<button class="tag-pick ${on?'on':''}" style="background:${c}22;color:${c}" data-pick-tag="${esc(t)}">${esc(t)}</button>`;
    }).join('');
    d.innerHTML=`<div class="modal">
      <div class="modal-title">${esc(s?.name)} 태그<button class="modal-close" id="mc">×</button></div>
      <div class="tag-list">${tagBtns}</div>
      <div style="margin:14px 0 6px;font-size:max(12px,.85em);color:var(--accent);font-weight:700">새 태그 만들기</div>
      <div class="tag-manage">
        <input type="text" id="newTagName" placeholder="태그 이름">
        <input type="color" id="newTagColor" value="#6366f1" style="width:50px;padding:2px">
        <button class="mbtn mbtn-pri" id="addTagBtn" style="width:auto;padding:11px 14px;margin:0">+</button>
      </div>
      <div style="margin:18px 0 6px;font-size:max(12px,.85em);color:var(--accent);font-weight:700">태그 관리</div>
      <div>${S.tags.map(t=>`<div class="tag-row"><span class="tag-row-name" style="color:${safeColor(S.tagColors[t],'var(--text-secondary)')}">● ${esc(t)}</span><button class="tag-row-del" data-del-tag="${esc(t)}">삭제</button></div>`).join('')}</div>
      <button class="mbtn mbtn-sec" id="mc2" style="margin-top:14px">닫기</button>
    </div>`;
  }

  if(S.modal.type==="addJournal"){
    const stockOpts=`<option value="">선택 안 함</option>`+S.stocks.map(s=>`<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('');
    const catOpts=Object.entries(JOURNAL_CATEGORIES).map(([k,v])=>`<option value="${k}">${stripEmoji(v.label)}</option>`).join('');
    const preStockId=S.modal.stockId||"";
    d.innerHTML=`<div class="modal">
      <div class="modal-title">📓 일지 추가<button class="modal-close" id="mc">×</button></div>
      <div class="field"><label>카테고리</label><select id="jcat">${catOpts}</select></div>
      <div class="field"><label>관련 종목 (선택)</label><select id="jstock">${stockOpts.replace(`value="${esc(preStockId)}"`,`value="${esc(preStockId)}" selected`)}</select></div>
      <div class="field"><label>내용</label><textarea id="jcontent" placeholder="예: AIP 모멘텀 지속 + 정부 계약 확대 기대..."></textarea></div>
      <button class="mbtn mbtn-pri" id="exec">저장</button>
      <button class="mbtn mbtn-sec" id="mc2">취소</button>
    </div>`;
  }

  if(S.modal.type==="settings"){
    const cur=getApiUrl();
    const akey=getAnthropicKey();
    const secret=localStorage.getItem('pf_api_secret')||'';
    const googleClientId=getGoogleClientId();
    const googleSignedIn=!!getIdToken();
    d.innerHTML=`<div class="modal">
      <div class="modal-title">⚙️ 설정<button class="modal-close" id="mc">×</button></div>
      <div class="field">
        <label>Google Apps Script 배포 URL</label>
        <input type="text" id="apiUrlInp" value="${esc(cur)}" placeholder="https://script.google.com/macros/s/...">
        <div style="font-size:max(12px,.72em);color:var(--text-secondary);margin-top:5px;line-height:1.5">클라우드 동기화에 필요한 GAS 배포 URL입니다. 이 기기에만 저장됩니다.</div>
      </div>
      <div class="field">
        <label>공유 시크릿 · 읽기 전용 조회</label>
        <input type="password" id="apiSecretInp" value="${esc(secret)}" placeholder="SHARED_SECRET 입력" autocomplete="off">
        <div style="font-size:max(12px,.72em);color:var(--text-secondary);margin-top:5px;line-height:1.5">원장·시세 조회에만 사용합니다. 거래 원장 저장 인증에는 사용하지 않습니다.</div>
      </div>
      <div class="field">
        <label>Google 로그인 · 원장 저장 권한</label>
        <input type="text" id="googleClientIdInp" value="${esc(googleClientId)}" placeholder="...apps.googleusercontent.com" autocomplete="off">
        <div style="font-size:max(12px,.72em);color:var(--text-secondary);margin-top:5px;line-height:1.5">공개 OAuth Client ID이며 Apps Script의 GOOGLE_OAUTH_CLIENT_ID와 같아야 합니다. 이 ID는 기기에 저장하고 로그인 토큰은 현재 브라우저 세션에만 보관합니다.</div>
        ${googleSignedIn?'<div style="color:var(--gain);font-size:max(12px,.8em);margin:8px 0">✅ Google 로그인 완료 · 이 세션에서 원장 저장 가능</div><button class="mbtn mbtn-sec" id="googleSignOut">로그아웃</button>':'<div id="googleAuthStatus" style="font-size:max(12px,.78em);color:var(--warning);margin:8px 0">Client ID를 저장한 뒤 Google 로그인을 완료하세요.</div><div id="googleSignInButton"></div>'}
      </div>
      <div class="field">
        <label>Anthropic API 키 (📷 매매인식용, 선택)</label>
        <input type="password" id="anthropicKeyInp" value="${esc(akey)}" placeholder="sk-ant-...">
        <div style="font-size:max(12px,.72em);color:var(--text-secondary);margin-top:5px;line-height:1.5">스크린샷 매매인식에 사용됩니다. 이 기기에만 저장됩니다.</div>
      </div>
      <button class="mbtn mbtn-pri" id="saveApiUrl">저장</button>
      <button class="mbtn mbtn-sec" id="mc2">취소</button>
    </div>`;
  }

  if(S.modal.type==="screenshot"){
    const hasKey=!!getAnthropicKey();
    const n=getShotFiles().length;
    d.innerHTML=`<div class="modal">
      <div class="modal-title">📷 매매 스크린샷 인식<button class="modal-close" id="mc">×</button></div>
      <div style="font-size:max(12px,.78em);color:var(--text-secondary);margin-bottom:12px;line-height:1.6">
        증권사 앱의 <b style="color:var(--accent)">체결내역 / 거래내역 / 입출금</b> 화면 스크린샷을 올리면<br>
        Claude가 자동으로 읽어서 잔고에 반영합니다 (수수료·세금 포함).
      </div>
      ${hasKey?'':`<div class="field">
        <label>Anthropic API 키 (최초 1회 입력)</label>
        <input type="password" id="shotKeyInp" placeholder="sk-ant-...">
        <div style="font-size:max(12px,.72em);color:var(--text-secondary);margin-top:5px">console.anthropic.com에서 발급 · 이 기기에만 저장</div>
      </div>`}
      <div class="field">
        <label>스크린샷 선택 (여러 장 가능)</label>
        <input type="file" id="shotFiles" accept="image/*" multiple>
        <div style="font-size:max(12px,.75em);color:var(--accent);margin-top:6px" id="shotCount">${n?`✅ ${n}장 선택됨`:''}</div>
      </div>
      <div id="shotStatus" style="font-size:max(12px,.8em);color:var(--warning);min-height:1.2em;margin-bottom:6px"></div>
      <button class="mbtn mbtn-pri" id="execShotAnalyze">🔍 분석하기</button>
      <button class="mbtn mbtn-sec" id="mc2">닫기</button>
    </div>`;
  }

  if(S.modal.type==="screenshotConfirm"){
    const items=S.modal.parsed||[];
    const typeInfo={buy:['매수','var(--gain)'],sell:['매도','var(--loss)'],deposit:['입금','var(--text-secondary)'],withdraw:['출금','var(--warning)'],dividend:['배당','var(--accent)']};
    const rows=items.map((t,i)=>{
      const [lbl,col]=typeInfo[t.type]||[t.type,'var(--text-secondary)'];
      const isTrade=t.type==='buy'||t.type==='sell';
      const desc=isTrade
        ?`${esc(t.qty)}주 × ${fM(t.price,t.curr)}${t.fee?` · 수수료 ${fM(t.fee,t.curr)}`:''}`
        :`${fM(t.amount,t.curr)}`;
      let warn='';
      if(t.invalid)warn='<span style="color:var(--loss)">값 인식 불가</span>';
      else if(t.insufficient)warn='<span style="color:var(--loss)">보유수량 부족</span>';
      else if(t.type==='sell'&&!t.matchedId)warn='<span style="color:var(--loss)">종목 미매칭</span>';
      else if(t.isNew)warn='<span style="color:var(--warning)">신규 종목으로 추가</span>';
      else if(t.matchedName)warn=`<span style="color:var(--text-secondary)">→ ${esc(t.matchedName)}</span>`;
      return `<div style="display:flex;gap:10px;align-items:flex-start;padding:10px 4px;border-bottom:1px solid var(--border)">
        <input type="checkbox" data-shot-idx="${i}" ${t.checked?'checked':''} ${t.invalid?'disabled':''} style="margin-top:3px;width:17px;height:17px;accent-color:var(--accent)">
        <div style="flex:1;min-width:0">
          <div style="font-size:max(12px,.88em);font-weight:700"><span style="color:${col}">${esc(lbl)}</span> ${esc(t.name||t.acct)}</div>
          <div style="font-size:max(12px,.8em);color:var(--text);margin-top:2px">${desc}</div>
          <div style="font-size:max(12px,.72em);margin-top:2px">${esc(t.acct)} · ${esc(t.curr)}${t.date?` · ${esc(t.date)}`:''} ${warn}</div>
        </div>
      </div>`;
    }).join('');
    d.innerHTML=`<div class="modal">
      <div class="modal-title">📋 인식 결과 확인<button class="modal-close" id="mc">×</button></div>
      <div style="font-size:max(12px,.78em);color:var(--text-secondary);margin-bottom:6px">반영할 거래를 확인하고 체크하세요. 숫자가 틀렸으면 체크 해제 후 수동 입력해주세요.</div>
      <div style="max-height:48vh;overflow-y:auto;margin-bottom:8px">${rows}</div>
      <button class="mbtn mbtn-pri" id="execShotApply">✅ 선택한 거래 반영</button>
      <button class="mbtn mbtn-sec" id="shotBack">← 다시 선택</button>
      <button class="mbtn mbtn-sec" id="mc2">닫기</button>
    </div>`;
  }

  d.innerHTML=paperModal(d.innerHTML);
  return d;
}

function paperModal(html){
  html=html.replace(/class="modal( |")/,'class="modal paper-card tabular-nums$1')
    .replace('class="modal-title"','class="modal-title paper-section-heading"')
    .replace(/class="mbtn mbtn-pri"/g,'class="mbtn mbtn-pri paper-button paper-button-accent"')
    .replace(/class="mbtn mbtn-sec"/g,'class="mbtn mbtn-sec paper-button"')
    .replace(/(⚙️ 설정|📓 일지 추가|📷 매매 스크린샷 인식|📋 인식 결과 확인|✅ Google 로그인 완료|📷 매매인식용|🔍 분석하기|✅ 선택한 거래 반영)/gu,s=>stripEmoji(s));
  return addPaperClass(html,/<(?:input|select|textarea)\b[^>]*>/g,'paper-input');
}

// 새 기능 통합 분석 화면: 스냅샷·입출금·태그·일지를 읽기 전용으로 요약한다.
export function mkAnalysis(){
  if(valuationUnavailable())return unavailableValuation();
  const d=document.createElement('div');
  d.className='paper-screen paper-nums';
  const stocks=Array.isArray(S.stocks)?S.stocks:[];
  const cash=S.cash||{};
  const cashK=Object.values(cash).reduce((a,c)=>a+(Number(c?.KRW)||0)+(Number(c?.USD)||0)*S.rate,0);
  const stockK=stocks.reduce((a,s)=>a+evK(s),0);
  const total=stockK+cashK;
  const ranked=stocks.map(s=>({s,v:evK(s)})).sort((a,b)=>b.v-a.v);
  const top=ranked[0];
  const topPct=total>0?(top?.v||0)/total*100:0;
  const cashPct=total>0?cashK/total*100:0;
  const snaps=[...(S.snapshots||[])].filter(x=>Number(x.totalKRW)>0).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
  const flows={};
  (S.cashTxns||[]).forEach(t=>{const date=t.date||String(t.tradedAt||'').slice(0,10);if(!date)return;const amount=(Number(t.amount)||0)*(t.curr==='USD'?S.rate:1);flows[date]=(flows[date]||0)+(t.mode==='out'?-amount:amount);});
  let chain=1;
  for(let i=1;i<snaps.length;i++){const base=Number(snaps[i-1].totalKRW)||0,end=Number(snaps[i].totalKRW)||0;if(base>0)chain*=Math.max(0,(end-(flows[snaps[i].date]||0))/base);}
  const twr=snaps.length>1?(chain-1)*100:null;
  let peak=0,maxDd=0;snaps.forEach(x=>{const v=Number(x.totalKRW)||0;peak=Math.max(peak,v);if(peak>0)maxDd=Math.min(maxDd,(v/peak-1)*100);});
  const tags={};ranked.forEach(({s,v})=>{const tag=s.tag||'태그 없음';tags[tag]=(tags[tag]||0)+v;});
  const tagCards=Object.entries(tags).sort((a,b)=>b[1]-a[1]).map(([tag,v])=>{const pct=total>0?v/total*100:0,color=safeColor(S.tagColors?.[tag],'var(--text-secondary)');return `<div class="analysis-mini-card"><div class="analysis-mini-top"><b style="color:${color}">● ${esc(tag)}</b><b>${pct.toFixed(1)}%</b></div><div class="analysis-bar"><i style="width:${Math.min(100,pct)}%;background:${color}"></i></div><small>₩${fK(v)}</small></div>`;}).join('')||'<div class="analysis-empty">태그가 붙은 종목이 없습니다.</div>';
  const thesis=(S.journal||[]).filter(j=>j.category==='buy_thesis'||j.category==='sell_thesis'||j.category==='earnings').slice(0,5);
  const thesisCards=thesis.map(j=>{const c=JOURNAL_CATEGORIES[j.category]||JOURNAL_CATEGORIES.etc;return `<article class="thesis-card" style="border-left-color:${c.color}"><div><b style="color:${c.color}">${stripEmoji(c.label)}</b><span>${esc(j.stockName||'전체')} · ${esc(j.date||'')}</span></div><p>${esc(j.content||'')}</p></article>`;}).join('')||'<div class="analysis-empty">아직 투자논지가 없습니다. 일지에서 매수논리·매도논리를 기록해보세요.</div>';
  const latest=snaps[snaps.length-1];
  const stress=calcStress(stocks,S.rate,total);
  const cycle=cycleCards(stocks,S.rate).filter(x=>x.value>0);
  const attribution=calcPerformanceAttribution(stocks,S.txns||[],S.rate);
  const dayAttr=calcDayAttribution(S.snapshots||[],S.txns||[]);
  const risk=calcRiskBudget(stocks,cash,S.rate,total);
  const events=eventCards(new Date()).filter(e=>e.days===null||e.days>=0);
  const thesisProfiles=stocks.filter(s=>s.qty>0).map(s=>({s,p:profileFor(s)})).filter(x=>x.p).sort((a,b)=>evK(b.s)-evK(a.s)).slice(0,6);
  const profileCards=thesisProfiles.map(({s,p})=>`<article class="thesis-card intel-thesis"><div><b>${esc(s.ticker)}</b><span>${p.role}</span></div><p>${p.thesis}</p><small><b>drivers:</b> ${p.drivers.join(' · ')}</small><small class="intel-falsifier"><b>반증:</b> ${p.falsifiers.join(' · ')}</small></article>`).join('')||'<div class="analysis-empty">등록된 투자논지 프로필이 없습니다.</div>';
  const stressTop=stress.rows.sort((a,b)=>a.loss-b.loss).slice(0,5).map(r=>`<div class="analysis-mini-card"><div class="analysis-mini-top"><b>${esc(r.ticker)}</b><b class="neg">${fP(r.shock*100)}</b></div><small>${esc(r.tag)} · 스트레스 손실 ₩${fK(Math.abs(r.loss))}</small></div>`).join('');
  const cycleCardsHtml=cycle.map(c=>`<div class="analysis-mini-card"><div class="analysis-mini-top"><b>${c.label}</b><b>₩${fK(c.value)}</b></div><small>${c.phase}</small><small>확인: ${c.check}</small></div>`).join('');
  const attributionHtml=attribution.rows.slice(0,6).map(r=>`<div class="analysis-mini-card"><div class="analysis-mini-top"><b>${esc(r.ticker||r.name)}</b><b class="${r.contribution>=0?'pos':'neg'}">${r.contribution>=0?'+':''}₩${fK(r.contribution)}</b></div><small>미실현 ${r.unrealized>=0?'+':''}₩${fK(r.unrealized)} · 실현 ${r.realized>=0?'+':''}₩${fK(r.realized)}</small></div>`).join('')||'<div class="analysis-empty">보유종목 데이터가 없습니다.</div>';
  const dayAttrHtml=dayAttr.rows.slice(0,5).map(r=>`<div class="analysis-mini-card"><div class="analysis-mini-top"><b>${esc(r.name)}</b><b class="${r.change>=0?'pos':'neg'}">${r.change>=0?'+':''}₩${fK(r.change)}</b></div></div>`).join('')||'<div class="analysis-empty">비교 가능한 일별 스냅샷이 부족합니다.</div>';
  const riskHtml=risk.checks.map(r=>`<div class="risk-budget-row"><div><b>${r.label}</b><small>${esc(r.detail)} · 기준 ${r.limit}%</small></div><div class="risk-budget-value ${r.status==='주의'?'neg':'pos'}">${r.value.toFixed(1)}%<span>${r.status}</span></div></div>`).join('');
  const calendarMonth=events.find(e=>e.date)?.date?.slice(0,7)||new Date().toISOString().slice(0,7);
  const [calendarYear,calendarMonthNum]=calendarMonth.split('-').map(Number);
  const firstWeekday=new Date(Date.UTC(calendarYear,calendarMonthNum-1,1)).getUTCDay();
  const daysInMonth=new Date(Date.UTC(calendarYear,calendarMonthNum,0)).getUTCDate();
  const eventsByDate=events.reduce((map,e)=>{(map[e.date]||(map[e.date]=[])).push(e);return map;},{});
  const weekdayHtml=['일','월','화','수','목','금','토'].map((day,i)=>`<div class="calendar-weekday ${i===0?'sun':''} ${i===6?'sat':''}">${day}</div>`).join('');
  const calendarCells=[];
  for(let i=0;i<firstWeekday;i++)calendarCells.push('<div class="calendar-day is-empty"></div>');
  for(let day=1;day<=daysInMonth;day++){
    const key=`${calendarYear}-${String(calendarMonthNum).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
    const dayEvents=eventsByDate[key]||[];
    const dayHtml=dayEvents.map(e=>`<div class="calendar-event impact-${e.impact==='높음'?'high':'medium'}" title="${e.title} · ${e.note}"><b>${e.title}</b><small>${e.status}</small></div>`).join('');
    calendarCells.push(`<div class="calendar-day ${dayEvents.length?'has-event':''}"><span class="calendar-number">${day}</span>${dayHtml}</div>`);
  }
  while(calendarCells.length%7)calendarCells.push('<div class="calendar-day is-empty"></div>');
  const calendarTitle=`${calendarYear}년 ${calendarMonthNum}월`;
  const calendarHtml=`<div class="event-calendar"><div class="calendar-toolbar"><b>${calendarTitle}</b><span>예정 ${events.length}건</span></div><div class="calendar-grid calendar-head">${weekdayHtml}</div><div class="calendar-grid calendar-body">${calendarCells.join('')}</div><div class="calendar-legend"><span><i class="legend-dot high"></i>영향도 높음</span><span><i class="legend-dot medium"></i>영향도 중간</span></div></div>`;
  const eventHtml=events.length?calendarHtml:'<div class="analysis-empty">등록된 예정 이벤트가 없습니다.</div>';
  d.innerHTML=`<main class="analysis-wrap paper-screen-grid"><div class="analysis-hero paper-card"><div><span class="analysis-kicker">PORTFOLIO INTELLIGENCE</span><h2 class="paper-section-heading">한눈에 보는 분석</h2><p>실제 저장된 스냅샷·현금흐름·태그·일지만 사용합니다.</p></div><span class="analysis-fresh">${latest?`기준 ${esc(latest.date)}`:'스냅샷 없음'}</span></div>
    <section class="analysis-section"><div class="analysis-section-title paper-section-heading">수익률</div><div class="analysis-grid three"><div class="analysis-metric"><small>시간가중수익률*</small><strong class="${(twr??0)>=0?'pos':'neg'}">${twr===null?'—':fP(twr)}</strong><span>${snaps.length}개 일별 스냅샷</span></div><div class="analysis-metric"><small>현재 총자산</small><strong>₩${fK(total)}</strong><span>주식 + 현금</span></div><div class="analysis-metric"><small>현금 비중</small><strong>${cashPct.toFixed(1)}%</strong><span>₩${fK(cashK)}</span></div></div><div class="analysis-note">* 입출금은 조정했으며, 일별 스냅샷·입출금이 장 마감 기준이라는 가정의 근사치입니다.</div></section>
    <section class="analysis-section"><div class="analysis-section-title paper-section-heading">손익 기여도</div><div class="analysis-grid three"><div class="analysis-metric"><small>총 기여손익</small><strong class="${attribution.totalContribution>=0?'pos':'neg'}">${attribution.totalContribution>=0?'+':''}₩${fK(attribution.totalContribution)}</strong><span>현재 평가 + 실현손익</span></div><div class="analysis-metric"><small>최근 일간 변화</small><strong class="${(dayAttr.totalChange??0)>=0?'pos':'neg'}">${dayAttr.totalChange===null?'—':(dayAttr.totalChange>=0?'+':'')+'₩'+fK(dayAttr.totalChange)}</strong><span>${esc(dayAttr.date||'스냅샷 부족')}</span></div><div class="analysis-metric"><small>실현손익</small><strong class="${attribution.realized>=0?'pos':'neg'}">${attribution.realized>=0?'+':''}₩${fK(attribution.realized)}</strong><span>거래 원장 기준</span></div></div><div class="analysis-mini-grid">${attributionHtml}</div><div class="analysis-note">원가·현재 평가액·거래 원장의 실현손익을 합산한 참고값입니다. 입출금과 평가시점 차이로 전체 자산 변화와 일치하지 않을 수 있습니다.</div><div class="analysis-subtitle">최근 일간 기여</div><div class="analysis-mini-grid">${dayAttrHtml}</div></section>
    <section class="analysis-section"><div class="analysis-section-title paper-section-heading">리스크 예산판</div><div class="analysis-grid three"><div class="analysis-metric"><small>현금 완충</small><strong>${risk.cashPct.toFixed(1)}%</strong><span>₩${fK(risk.cashValue)}</span></div><div class="analysis-metric"><small>레버리지 노출</small><strong>${risk.nav>0?(risk.leverageValue/risk.nav*100).toFixed(1):'0.0'}%</strong><span>기준 ${RISK_BUDGETS.leverage}%</span></div><div class="analysis-metric"><small>고변동 위성</small><strong>${risk.nav>0?(risk.highVolValue/risk.nav*100).toFixed(1):'0.0'}%</strong><span>레버리지·양자·디지털</span></div></div><div class="risk-budget-list">${riskHtml}</div><div class="analysis-note">기준선은 경보용 가정입니다. 자동 매도·자동 비중조정 신호가 아닙니다.</div></section>
    <section class="analysis-section"><div class="analysis-section-title paper-section-heading">이벤트 리스크 캘린더</div><div class="event-list">${eventHtml}</div><div class="analysis-note">기본 일정은 수동 갱신 대상입니다. 이벤트 전 레버리지·금리 민감도·현금 완충을 점검하는 체크리스트로 사용합니다.</div></section>
    <section class="analysis-section"><div class="analysis-section-title paper-section-heading">위험 신호</div><div class="analysis-grid three"><div class="analysis-metric"><small>최대낙폭</small><strong class="${maxDd<0?'neg':'pos'}">${snaps.length>1?maxDd.toFixed(1)+'%':'—'}</strong><span>스냅샷 고점 대비</span></div><div class="analysis-metric"><small>최대 보유 비중</small><strong>${topPct.toFixed(1)}%</strong><span>${esc(top?.s.name||'—')}</span></div><div class="analysis-metric"><small>종목 수</small><strong>${stocks.length}</strong><span>현재 보유 기준</span></div></div></section>
    <section class="analysis-section"><div class="analysis-section-title paper-section-heading">태그별 노출</div><div class="analysis-mini-grid">${tagCards}</div></section>
    <section class="analysis-section"><div class="analysis-section-title paper-section-heading">투자논지 <small>최근 기록</small></div><div class="thesis-list">${thesisCards}</div></section>
    <section class="analysis-section"><div class="analysis-section-title paper-section-heading">종목별 논지 카드</div><div class="thesis-list">${profileCards}</div><div class="analysis-note">기업 보고서의 논지·drivers·반증조건을 앱에서 확인하는 읽기 전용 요약입니다.</div></section>
    <section class="analysis-section"><div class="analysis-section-title paper-section-heading">스트레스 테스트 <small>가정 손실</small></div><div class="analysis-metric"><small>기본 스트레스 합계</small><strong class="neg">−₩${fK(Math.abs(stress.totalLoss))}</strong><span>${stress.totalLossPct.toFixed(1)}% · 태그별 단일충격 가정</span></div><div class="analysis-mini-grid">${stressTop}</div><div class="analysis-note">예측이나 자동매매 신호가 아닙니다. 레버리지·공통 팩터 손실을 중복 합산하지 않는 1차 민감도입니다.</div></section>
    <section class="analysis-section"><div class="analysis-section-title paper-section-heading">AI·반도체·전력·금융 사이클</div><div class="analysis-mini-grid">${cycleCardsHtml}</div><div class="analysis-note">현재 보유 태그와 등록된 기업 논지를 연결한 확인 목록입니다. 실제 사이클 판정은 공식 공시·산업 데이터 갱신 후 확정합니다.</div></section>
    <section class="analysis-section analysis-disclaimer"><b>해석 주의</b><p>분석 수치는 기록된 데이터 범위 안에서만 계산됩니다. 태그는 사용자가 지정한 분류이며, 자동 ETF 룩스루나 투자 판단을 의미하지 않습니다.</p></section></main>`;
  return d;
}
