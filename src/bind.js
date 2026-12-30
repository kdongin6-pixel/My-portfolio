// ═══════════════════════════════════════════
// 이벤트 바인딩
// ═══════════════════════════════════════════
import {bindHome} from './home-ui.js';
import {bindMarketHistory} from './market-history.js';
import {S,save,setApiUrl,setApiSecret} from './state.js';
import {getIdToken,setGoogleClientId,renderGoogleButton,clearIdToken} from './auth.js';
import {fM} from './helpers.js';
import {syncSheets,loadMarketData} from './cloud.js';
import {execTrade,undoTrade,execCash,undoCashTxn,execJournal,delJournal} from './trades.js';
import {getAnthropicKey,setAnthropicKey,setShotFiles,getShotFiles,clearShotFiles,parseScreenshots,applyParsed} from './vision.js';
import {render} from './render.js';
import {tableUI,sortTableBy} from './views.js';
import {analysisExport} from './portfolio-export.js';
import {refreshBrokerAccount,setBrokerAccountActive,selectBrokerAccount} from './broker-account-ui.js';
let detailFocusId=null,detailScrollY=0,detailDrawerScroll=null,drawerOpen=false,resizeHandler=null,holdingsScrollTop=0;

export function bind(){
  const q=s=>document.querySelector(s);
  const qa=s=>document.querySelectorAll(s);
  const drawer=q('#drawer'),toggle=q('#drawerToggle'),scrim=q('#drawerScrim');
  const holdingsScroll=q('.drawer-holdings-scroll');
  if(holdingsScroll){holdingsScroll.scrollTop=holdingsScrollTop;holdingsScroll.addEventListener('scroll',()=>{holdingsScrollTop=holdingsScroll.scrollTop;});}
  const desktop=()=>typeof matchMedia==='function'&&matchMedia('(min-width: 900px)').matches;
  const setDrawer=(open,focus=true)=>{
    if(!drawer)return;
    drawerOpen=open;
    const wide=desktop();
    drawer.classList.toggle('open',open);drawer.inert=!open&&!wide;
    drawer.setAttribute('aria-hidden',String(!open&&!wide));
    toggle?.setAttribute('aria-expanded',String(open||wide));
    scrim.hidden=!open||wide;
    if(open&&!wide){drawer.setAttribute('role','dialog');drawer.setAttribute('aria-modal','true');if(focus)q('#drawerClose')?.focus();}
    else {drawer.removeAttribute('role');drawer.removeAttribute('aria-modal');if(focus&&!wide)toggle?.focus();}
  };
  if(typeof window!=='undefined'){
    if(resizeHandler)window.removeEventListener('resize',resizeHandler);
    resizeHandler=()=>setDrawer(drawerOpen,false);
    window.addEventListener('resize',resizeHandler);
  }
  setDrawer(drawerOpen&&!S.modal,false);
  toggle?.addEventListener('click',()=>setDrawer(!drawer.classList.contains('open')));
  q('#drawerClose')?.addEventListener('click',()=>setDrawer(false));
  scrim?.addEventListener('click',()=>setDrawer(false));
  let touchX=null;drawer?.addEventListener('touchstart',e=>{touchX=e.touches[0]?.clientX;},{passive:true});
  drawer?.addEventListener('touchend',e=>{if(touchX!==null&&touchX-e.changedTouches[0]?.clientX>60)setDrawer(false);touchX=null;},{passive:true});
  drawer?.addEventListener('keydown',e=>{
    if(!drawer.classList.contains('open')||desktop())return;
    if(e.key==='Escape'){e.preventDefault();setDrawer(false);return;}
    if(e.key==='Tab'){const controls=[...drawer.querySelectorAll('button,summary,select,a[href],[tabindex="0"]')].filter(el=>el.getClientRects().length&&!el.disabled&&(el.tagName==='SUMMARY'||!el.closest('details:not([open])')));const first=controls[0],last=controls.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}
  });
  const googleButton=q('#googleSignInButton');
  const drawGoogleButton=()=>{
    const button=q('#googleSignInButton');if(!button)return;
    const result=renderGoogleButton(button,{
      onSuccess:()=>{S.syncMsg='✅ Google 로그인 완료 — 원장 저장이 가능합니다';render();},
      onError:error=>{const status=q('#googleAuthStatus');if(status)status.textContent=`Google 로그인 오류: ${error}`;}
    });
    if(!result.ok){const status=q('#googleAuthStatus');if(status)status.textContent=result.error==='google_client_id_missing'?'Client ID를 입력하고 저장한 뒤 다시 열어주세요.':result.error==='google_identity_unavailable'?'Google 로그인 모듈을 불러오는 중입니다. 잠시 기다려주세요.':'Google 로그인 버튼을 표시하지 못했습니다.';}
  };
  if(googleButton){drawGoogleButton();if(!window.google?.accounts?.id)window.addEventListener('google-identity-ready',drawGoogleButton,{once:true});}
  q('#googleSignOut')?.addEventListener('click',()=>{clearIdToken();S.modal={type:'settings'};render();});
  const close=()=>{S.modal=null;if(detailDrawerScroll!==null)drawerOpen=true;render();if(detailFocusId!==null){const d=document.querySelector('.drawer-holdings-scroll');if(detailDrawerScroll!==null&&d)d.scrollTop=detailDrawerScroll;document.querySelector(`${detailDrawerScroll!==null?'#drawer ':''}[data-detail="${CSS.escape(String(detailFocusId))}"]`)?.focus({preventScroll:true});window.scrollTo(0,detailScrollY);detailFocusId=null;detailDrawerScroll=null;}};
  qa('[data-detail]').forEach(b=>b.addEventListener('click',()=>{detailFocusId=b.dataset.detail;detailScrollY=window.scrollY;detailDrawerScroll=drawer?.contains(b)?holdingsScroll?.scrollTop??0:null;S.modal={type:"stockDetail",stockId:Number(b.dataset.detail)};render();}));
  qa('.session-section').forEach(section=>section.addEventListener('toggle',()=>section.querySelector('summary')?.setAttribute('aria-expanded',String(section.open))));
  bindHome();
  q('#btnBrokerRead')?.addEventListener('click',refreshBrokerAccount);
  qa('[data-broker-account]').forEach(el=>el.addEventListener('click',()=>selectBrokerAccount(el.dataset.brokerAccount)));
  q('#btnAnalysisCopy')?.addEventListener('click',async()=>{
    const data=analysisExport(S,S.acct),status=q('#exportStatus');
    try{await navigator.clipboard.writeText(data.text);if(status){status.textContent='분석용 잔고 복사 완료';setTimeout(()=>{status.textContent='';},5000);}setDrawer(false);}
    catch{S.modal={type:'exportText',text:data.text};render();}
  });
  q('#btnAnalysisCsv')?.addEventListener('click',()=>{
    const data=analysisExport(S,S.acct),blob=new Blob([data.csv],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='portfolio-analysis.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);const status=q('#exportStatus');status.textContent='CSV 생성 완료 — 개인 잔고가 포함되므로 보관에 주의하세요';setTimeout(()=>{status.textContent='';},5000);setDrawer(false);
  });
  const dialog=q('.modal[role="dialog"]');
  if(dialog){dialog.focus();dialog.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();close();return;}
    if(e.key==='Tab'){const controls=[...dialog.querySelectorAll('button,input,textarea,select,a[href],summary')].filter(el=>!el.disabled&&el.getClientRects().length);const first=controls[0],last=controls.at(-1);if(e.shiftKey&&(document.activeElement===first||document.activeElement===dialog)){e.preventDefault();last?.focus();}else if(!e.shiftKey&&(document.activeElement===last||document.activeElement===dialog)){e.preventDefault();first?.focus();}}
  });}

  q("#btnTrend")?.addEventListener("click",()=>{S.tab="trend";render();});
  q("#btnMktEtf")?.addEventListener("click",()=>{S.mktEtfTab="etf";render();});
  q("#btnMktTheme")?.addEventListener("click",()=>{S.mktEtfTab="theme";render();});
  q("#btnMktSector")?.addEventListener("click",()=>{S.mktEtfTab="sector";render();});
  q("#btnSync")?.addEventListener("click",syncSheets);
  const updateHoldingSearch=e=>{const pos=e.target.selectionStart;tableUI.query=e.target.value;if(e.isComposing)return;render();const input=document.querySelector('#holdingSearch');input?.focus({preventScroll:true});input?.setSelectionRange(pos,pos);};
  q('#holdingSearch')?.addEventListener('input',updateHoldingSearch);
  q('#holdingSearch')?.addEventListener('compositionend',updateHoldingSearch);
  q('#holdingAccount')?.addEventListener('change',e=>{tableUI.account=e.target.value;render();document.querySelector('#holdingAccount')?.focus({preventScroll:true});});
  qa('[data-table-sort]').forEach(b=>b.addEventListener('click',()=>{const key=b.dataset.tableSort;sortTableBy(key);render();document.querySelector(`[data-table-sort="${key}"]`)?.focus({preventScroll:true});}));
  q("#btnSettings")?.addEventListener("click",()=>{S.modal={type:"settings"};render();});
  q("#saveApiUrl")?.addEventListener("click",()=>{
    const url=q("#apiUrlInp")?.value?.trim();
    if(!url)return alert("URL을 입력해주세요");
    // The read secret and login token are sent to this URL.
    if(!url.startsWith("https://script.google.com/"))return alert("https://script.google.com/ 으로 시작하는 URL만 사용할 수 있어요");
    setApiUrl(url);
    const secret=q("#apiSecretInp")?.value?.trim();
    if(!secret)return alert("읽기용 공유 시크릿을 입력해주세요");
    setApiSecret(secret);
    const clientId=q('#googleClientIdInp')?.value?.trim();
    if(clientId!==undefined)setGoogleClientId(clientId);
    const akey=q("#anthropicKeyInp")?.value?.trim();
    if(akey!==undefined)setAnthropicKey(akey);
    S.syncMsg="✅ 설정 저장 완료 — 원장 저장에는 Google 로그인이 필요합니다";
    if(clientId&&!getIdToken()){
      S.modal={type:"settings"};render();return;
    }
    S.modal=null;render();
  });
  q("#btnAdd")?.addEventListener("click",()=>{S.modal={type:"add",defaultAcct:S.acct!=='전체'?S.acct:'메리츠증권'};render();});
  // Auto-switch currency when account changes in add/edit modal
  q("#aa")?.addEventListener("change",e=>{
    const ac=q("#ac");if(!ac)return;
    if(e.target.value==='ISA')ac.value='KRW';
    else if(e.target.value==='메리츠증권')ac.value='USD';
  });
  // 📷 매매 스크린샷 인식
  q("#btnShot")?.addEventListener("click",()=>{clearShotFiles();S.modal={type:"screenshot"};render();});
  q("#shotFiles")?.addEventListener("change",e=>{
    setShotFiles(e.target.files);
    const c=q("#shotCount");
    if(c)c.textContent=e.target.files.length?`✅ ${e.target.files.length}장 선택됨`:'';
  });
  q("#execShotAnalyze")?.addEventListener("click",async()=>{
    const keyInp=q("#shotKeyInp");
    if(keyInp&&keyInp.value.trim())setAnthropicKey(keyInp.value.trim());
    const st=q("#shotStatus"),btn=q("#execShotAnalyze");
    if(!getAnthropicKey()){if(st)st.textContent="⚠️ API 키를 입력해주세요";return;}
    if(!getShotFiles().length){if(st)st.textContent="⚠️ 스크린샷을 먼저 선택해주세요";return;}
    btn.disabled=true;btn.textContent="⏳ Claude가 분석 중... (10~30초)";
    try{
      const parsed=await parseScreenshots(getShotFiles());
      S.modal={type:"screenshotConfirm",parsed};
      render();
    }catch(e){
      if(st)st.textContent="❌ "+e.message;
      btn.disabled=false;btn.textContent="🔍 분석하기";
    }
  });
  q("#execShotApply")?.addEventListener("click",()=>{
    const items=(S.modal?.parsed||[]).filter((t,i)=>{
      const cb=q(`[data-shot-idx="${i}"]`);
      return cb&&cb.checked;
    });
    if(!items.length)return alert("반영할 거래를 체크해주세요");
    const n=applyParsed(items);
    clearShotFiles();
    S.syncMsg=`✅ 스크린샷에서 ${n}건 반영 완료 (${new Date().toLocaleTimeString()})`;
    S.modal=null;render();
  });
  q("#shotBack")?.addEventListener("click",()=>{S.modal={type:"screenshot"};render();});

  q("#btnCashToggle")?.addEventListener("click",()=>{S.showCash=!S.showCash;render();});
  q("#btnTrendToggle")?.addEventListener("click",()=>{S.showTrend=!S.showTrend;render();});
  q("#mc")?.addEventListener("click",close);
  q("#mc2")?.addEventListener("click",close);
  q("#mbg")?.addEventListener("click",e=>{if(e.target===q("#mbg"))close();});
  qa(".flt[data-acct]").forEach(el=>el.addEventListener("click",()=>{const inDrawer=drawer?.contains(el),acct=el.dataset.acct;S.acct=acct;render();if(inDrawer)[...document.querySelectorAll('#drawer .flt[data-acct]')].find(x=>x.dataset.acct===acct)?.focus({preventScroll:true});}));
  qa("[data-goto-market]").forEach(el=>el.addEventListener("click",()=>{S.tab="market";render();loadMarketData();}));
  qa(".tab[data-tab]").forEach(el=>el.addEventListener("click",()=>{
    drawerOpen=false;S.tab=el.dataset.tab;render();
    const sub=document.querySelector(`.subtabs [data-tab="${S.tab}"]`);
    if(sub)sub.focus({preventScroll:true});
    else if(desktop())document.querySelector(`#drawer [data-tab="${CSS.escape(S.tab)}"]`)?.focus({preventScroll:true});
    else document.querySelector('#drawerToggle')?.focus({preventScroll:true});
    setBrokerAccountActive(S.tab==='broker');
    if(el.dataset.tab==="market")loadMarketData();
  }));
  q("#btnMktRefresh")?.addEventListener("click",()=>loadMarketData(true));
  if(S.tab==="market")bindMarketHistory();
  if(S.tab==="market"&&!S.marketData&&!S.marketLoading)setTimeout(loadMarketData,50);
  qa(".flt[data-wmode]").forEach(el=>el.addEventListener("click",()=>{S.wMode=el.dataset.wmode;render();}));
  qa("[data-cview]").forEach(el=>el.addEventListener("click",()=>{S.chartView=el.dataset.cview;render();}));
  q("#sortSelect")?.addEventListener("change",e=>{S.sortBy=e.target.value;render();});
  q("#sortDirBtn")?.addEventListener("click",()=>{S.sortDir=S.sortDir==="desc"?"asc":"desc";render();});
  q('#drawerSort')?.addEventListener('change',e=>{S.sortBy=e.target.value;render();q('#drawerSort')?.focus({preventScroll:true});});
  q('#drawerSortDir')?.addEventListener('click',()=>{S.sortDir=S.sortDir==='desc'?'asc':'desc';render();q('#drawerSortDir')?.focus({preventScroll:true});});
  q("#btnView")?.addEventListener("click",()=>{S.viewMode=S.viewMode==="table"?"card":"table";render();});
  qa("[data-action]").forEach(b=>b.addEventListener("click",e=>{
    e.stopPropagation();
    S.modal={type:"stockAction",stockId:+b.dataset.action};render();
  }));
  q("#actBuy")?.addEventListener("click",()=>{const id=S.modal.stockId;S.modal={type:"trade",stockId:id,mode:"buy"};render();});
  q("#actSell")?.addEventListener("click",()=>{const id=S.modal.stockId;S.modal={type:"trade",stockId:id,mode:"sell"};render();});
  q("#actEdit")?.addEventListener("click",()=>{const id=S.modal.stockId;S.modal={type:"edit",stockId:id};render();});
  q("#actDel")?.addEventListener("click",()=>{
    const s=S.stocks.find(x=>x.id===S.modal.stockId);
    if(s&&confirm(`'${s.name}' 삭제할까요?`)){S.stocks=S.stocks.filter(x=>x.id!==s.id);save();S.modal=null;render();}
  });
  q("#actPrice")?.addEventListener("change",e=>{
    const s=S.stocks.find(x=>x.id===S.modal?.stockId);
    if(s){s.cur=parseFloat(e.target.value)||s.cur;save();render();}
  });
  qa(".flt[data-period]").forEach(el=>el.addEventListener("click",()=>{S.trendPeriod=el.dataset.period;render();}));
  qa(".flt[data-txnacct]").forEach(el=>el.addEventListener("click",()=>{S.txnAcct=el.dataset.txnacct;render();}));
  qa(".flt[data-jfilt]").forEach(el=>el.addEventListener("click",()=>{S.jFilter=el.dataset.jfilt;render();}));

  q("#btnAddJournal")?.addEventListener("click",()=>{S.modal={type:"addJournal"};render();});
  qa("[data-jdel]").forEach(b=>b.addEventListener("click",()=>delJournal(+b.dataset.jdel)));

  qa(".cur-inp").forEach(inp=>inp.addEventListener("change",e=>{
    const s=S.stocks.find(x=>x.id===+e.target.dataset.id);
    if(s){s.cur=parseFloat(e.target.value)||s.cur;save();render();}
  }));

  qa(".cbtn-buy,.cbtn-sell").forEach(b=>b.addEventListener("click",()=>{
    S.modal={type:"trade",stockId:+b.dataset.id,mode:b.dataset.mode};render();
  }));

  qa("[data-del]").forEach(b=>b.addEventListener("click",()=>{
    const s=S.stocks.find(x=>x.id===+b.dataset.del);
    if(s&&confirm(`'${s.name}' 삭제할까요?`)){S.stocks=S.stocks.filter(x=>x.id!==+b.dataset.del);save();render();}
  }));

  qa("[data-edit]").forEach(b=>b.addEventListener("click",()=>{
    S.modal={type:"edit",stockId:+b.dataset.edit};render();
  }));

  qa("[data-edit-tag]").forEach(el=>el.addEventListener("click",()=>{
    S.modal={type:"editTag",stockId:+el.dataset.editTag};render();
  }));

  qa("[data-pick-tag]").forEach(b=>b.addEventListener("click",()=>{
    const s=S.stocks.find(x=>x.id===S.modal.stockId);
    if(s){s.tag=b.dataset.pickTag;save();render();}
  }));

  q("#addTagBtn")?.addEventListener("click",()=>{
    const name=q("#newTagName").value.trim();
    const color=q("#newTagColor").value;
    if(!name)return alert("태그 이름 입력");
    if(S.tags.includes(name))return alert("이미 존재하는 태그");
    S.tags.push(name);
    S.tagColors[name]=color;
    save();render();
  });

  qa("[data-del-tag]").forEach(b=>b.addEventListener("click",()=>{
    const t=b.dataset.delTag;
    const used=S.stocks.filter(s=>s.tag===t).length;
    let msg=`'${t}' 태그 삭제할까요?`;
    if(used>0)msg+=`\n(${used}개 종목이 이 태그를 쓰고 있어요. 태그가 비워집니다)`;
    if(!confirm(msg))return;
    S.tags=S.tags.filter(x=>x!==t);
    delete S.tagColors[t];
    S.stocks.forEach(s=>{if(s.tag===t)s.tag="";});
    save();render();
  }));

  qa("[data-cash-in]").forEach(b=>b.addEventListener("click",()=>{
    S.modal={type:"cashIn",target:b.dataset.cashIn};render();
  }));
  qa("[data-cash-out]").forEach(b=>b.addEventListener("click",()=>{
    S.modal={type:"cashOut",target:b.dataset.cashOut};render();
  }));

  qa("[data-txn-undo]").forEach(b=>b.addEventListener("click",()=>undoTrade(+b.dataset.txnUndo)));
  qa("[data-cash-undo]").forEach(b=>b.addEventListener("click",()=>undoCashTxn(+b.dataset.cashUndo)));

  // 거래 미리보기
  const upPrev=()=>{
    const q2=parseFloat(q("#tq")?.value||0),p=parseFloat(q("#tp")?.value||0);
    const f=Math.max(0,parseFloat(q("#tf")?.value||0));
    const s=S.stocks.find(x=>x.id===S.modal?.stockId),prev=q("#tprev");
    if(!prev||!s||!q2||!p)return;
    const c=S.cash[s.acct]?.[s.curr]||0;
    const feeRow=f>0?`<div><span>수수료</span><span>${fM(f,s.curr)}</span></div>`:'';
    if(S.modal.mode==="buy"){
      const totalCost=q2*p+f;
      const na=(s.qty*s.avg+totalCost)/(s.qty+q2);
      prev.innerHTML=`<div><span>새 평균단가</span><span>${fM(na,s.curr)}</span></div>
        <div><span>새 수량</span><span>${s.qty+q2}</span></div>
        <div><span>매수금액</span><span>${fM(q2*p,s.curr)}</span></div>
        ${feeRow}
        <div><span>거래 후 현금</span><span class="${c-totalCost<0?'neg':''}">${fM(c-totalCost,s.curr)}</span></div>`;
    }else{
      const pnl=(p-s.avg)*q2-f;
      const cost=q2*p-f;
      prev.innerHTML=`<div><span>실현손익</span><span class="${pnl>=0?'pos':'neg'}">${fM(pnl,s.curr)}</span></div>
        <div><span>남은수량</span><span>${s.qty-q2}</span></div>
        ${feeRow}
        <div><span>거래 후 현금</span><span>${fM(c+cost,s.curr)}</span></div>`;
    }
  };
  q("#tq")?.addEventListener("input",upPrev);
  q("#tp")?.addEventListener("input",upPrev);
  q("#tf")?.addEventListener("input",upPrev);

  // 모달 안의 실행 버튼들 (💡 여기에 티커 전송 로직이 완벽하게 포함됨!)
  q("#exec")?.addEventListener("click",()=>{
    const mt=S.modal?.type; // exec 도중 S.modal이 null로 바뀌어도 안전하게
    if(mt==="trade")execTrade(S.modal.stockId,S.modal.mode,q("#tq").value,q("#tp").value,q("#tf")?.value);

    if(mt==="add"||mt==="edit"){
      const name=q("#an").value.trim();
      if(!name)return alert("종목명 입력");

      const data={
        name,
        acct:q("#aa").value,
        curr:q("#ac").value,
        qty:parseFloat(q("#aq").value)||0,
        avg:parseFloat(q("#aavg").value)||0,
        cur:parseFloat(q("#acur").value)||0,
        tag:q("#at").value,
        ticker:q("#aticker")?.value.trim()||"" // 💡 티커를 무조건 저장합니다
      };

      if(data.acct==="ISA"&&S.kisMirror?.active)return alert("ISA 보유 종목은 증권사 연동으로 자동 반영됩니다. 직접 고쳐도 다음 반영 때 덮어써져요.");
      if(mt==="edit"){
        const s=S.stocks.find(x=>x.id===S.modal.stockId);
        if(s)Object.assign(s,data);
      }else{
        data.id=Math.max(0,...S.stocks.map(s=>s.id))+1;
        S.stocks.push(data);
      }
      save();S.modal=null;render();
    }

    if(mt==="cashIn"||mt==="cashOut"){
      const [acct,curr]=S.modal.target.split("|");
      execCash(acct,curr,mt==="cashIn"?"in":"out",q("#cashAmt").value,q("#cashMemo").value);
    }

    if(mt==="addJournal"){
      execJournal(q("#jstock").value,q("#jcat").value,q("#jcontent").value);
    }
  });
}
