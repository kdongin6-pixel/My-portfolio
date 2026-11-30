import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const EVIL=`<x a="1" b='2'>`;
const nodes=[];
const element=()=>{const e={innerHTML:'',className:'',style:{},children:[],appendChild(c){this.children.push(c);}};nodes.push(e);return e;};
const byId={};
globalThis.localStorage={getItem:()=>null,setItem(){}};
globalThis.document={createElement:element,getElementById:id=>byId[id]??=element()};
globalThis.Chart=class{destroy(){}};
const interval=globalThis.setInterval;globalThis.setInterval=()=>0;
const {S}=await import('../src/state.js');
const views=await import('../src/views.js');
const charts=await import('../src/charts.js');
const vision=await import('../src/vision.js');
globalThis.setInterval=interval;

const assertClean=label=>{
  const html=nodes.map(n=>n.innerHTML+(n.style.cssText||'')).join('\n');
  assert.ok(!html.includes('<x'),`${label}: raw markup in output ${html.slice(Math.max(0,html.indexOf('<x')-120),html.indexOf('<x')+40)}`);
  assert.ok(!html.includes('url(evil)'),`${label}: unvalidated color in output`);
  nodes.length=0;for(const key in byId)delete byId[key];
};

function hostileState(){
  const now=new Date().toISOString(),today=now.slice(0,10);
  S.stocks=[{id:1,name:EVIL,ticker:EVIL,acct:'ISA',curr:'KRW',qty:2,avg:100,cur:110,tag:EVIL,_quoteMetadata:{quoteSource:'meritz-openapi',quoteRequestedAt:now}}];
  S.tags=[EVIL];S.tagColors={[EVIL]:'red;background:url(evil)'};
  S.cashTxns=[{id:EVIL,mode:'in',acct:EVIL,curr:EVIL,date:EVIL,time:EVIL,memo:EVIL,amount:EVIL}];
  S.txns=[{id:EVIL,mode:'buy',acct:EVIL,name:EVIL,qty:EVIL,price:EVIL,fee:1,date:EVIL,time:EVIL}];
  S.journal=[{id:EVIL,category:'buy_thesis',stockName:EVIL,content:EVIL,date:EVIL,time:EVIL}];
  S.snapshots=[{date:today,totalKRW:1,pct:0,byStock:{[EVIL]:1}},{date:today+EVIL,totalKRW:2,pct:0,byStock:{[EVIL]:2}}];
  S.readStatus='success';S.acct='전체';S.jFilter='전체';S.txnAcct='전체';S.showCash=true;
}

test('stored ledger values never reach screens as markup',()=>{
  hostileState();
  for(const name of ['mkHdr','mkTabs','mkList','mkCash','mkChart','mkTrend','mkAnalysis','mkJournal','mkTxn']){views[name]();assertClean(name);}
});

test('stored ledger values never reach modals as markup',()=>{
  hostileState();
  const modals=[{type:'stockDetail',stockId:1},{type:'trade',mode:'buy',stockId:1},{type:'edit',stockId:1},{type:'editTag',stockId:1},{type:'addJournal'},
    {type:'screenshotConfirm',parsed:[{type:EVIL,name:EVIL,acct:EVIL,curr:EVIL,date:EVIL,qty:1,price:1,amount:1},{type:'buy',name:EVIL,matchedName:EVIL,matchedId:1,acct:'ISA',curr:'USD',qty:EVIL,price:EVIL,fee:EVIL}]}];
  for(const modal of modals){S.modal=modal;views.mkModal();assertClean(modal.type);}
  S.modal=null;
});

test('chart legend and treemap escape names and reject unsafe colors',()=>{
  hostileState();
  for(const [chartView,wMode] of [['donut','stock'],['donut','tag'],['treemap','stock'],['treemap','tag']]){
    S.chartView=chartView;S.wMode=wMode;charts.drawChart();assertClean(`${chartView}/${wMode}`);
  }
});

test('screenshot output keeps only known trade types and real dates',async()=>{
  globalThis.localStorage={getItem:()=>'test-key',setItem(){}};
  globalThis.Image=class{set src(v){this.width=1;this.height=1;this.onload();}};
  const create=document.createElement;
  document.createElement=()=>({getContext:()=>({drawImage(){}}),toDataURL:()=>'data:,x'});
  const createUrl=URL.createObjectURL,revokeUrl=URL.revokeObjectURL,realFetch=globalThis.fetch;
  URL.createObjectURL=()=>'blob:x';URL.revokeObjectURL=()=>{};
  const trades=[{type:EVIL,amount:1},{type:'__proto__',amount:1},{type:'deposit',amount:1,currency:'KRW',date:EVIL},{type:'deposit',amount:1,date:'2026-11-20'}];
  globalThis.fetch=async()=>({ok:true,json:async()=>({content:[{type:'text',text:JSON.stringify({trades})}]})});
  try{
    const out=await vision.parseScreenshots([{}]);
    assert.deepEqual(out.map(t=>[t.type,t.date]),[['deposit',''],['deposit','2026-11-20']]);
  }finally{document.createElement=create;URL.createObjectURL=createUrl;URL.revokeObjectURL=revokeUrl;globalThis.fetch=realFetch;}
});

const code=fs.readFileSync(new URL('../Code.gs',import.meta.url),'utf8');

test('sheet writes neutralize formulas and unsafe tickers',()=>{
  const c=vm.createContext({});vm.runInContext(code,c);
  for(const v of ['=1+1','+1','-1','@x'])assert.equal(c.sheetCell_(v),"'"+v);
  assert.equal(c.sheetCell_(-5),-5);assert.equal(c.sheetCell_('테스트 A'),'테스트 A');
  for(const t of ['GOOGL','BRK.B','0000A0','BATS:IBX'])assert.equal(c.formulaTicker_(t),t);
  assert.equal(c.formulaTicker_('A"),IMPORTDATA("x'),'');
});

test('agent actions reject bad tokens before touching the sheet and errors are fixed codes',()=>{
  let touched=0;
  const c=vm.createContext({
    SpreadsheetApp:{getActiveSpreadsheet:()=>({getSheetByName(){touched++;throw new Error('internal detail');}})},
    PropertiesService:{getScriptProperties:()=>({getProperty:()=>'good'})},
    ContentService:{MimeType:{},createTextOutput:text=>({setMimeType:()=>JSON.parse(text)})},
    Logger:{log(){}}
  });
  vm.runInContext(code,c);c.constantTimeEquals_=(a,b)=>a===b;
  const post=body=>c.doPost({postData:{contents:JSON.stringify(body)}});
  for(const _action of ['agent_apply','agent_add_journal'])assert.equal(post({_action,token:'bad'}).error,'unauthorized');
  assert.equal(touched,0);
  assert.equal(post({_action:'agent_apply',token:'good'}).error,'server_error');
});
