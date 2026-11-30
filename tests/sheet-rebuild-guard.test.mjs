import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const code=fs.readFileSync(new URL('../Code.gs',import.meta.url),'utf8');

// Chainable no-op range that records values and formulas.
function fakeSheet(name,log){
  const sheet={name,hidden:false,getName:()=>sheet.name,setName(n){log.push(['rename',sheet.name,n]);sheet.name=n;},hideSheet(){sheet.hidden=true;},written:[]};
  const range=new Proxy({},{get:(_,method)=>(value)=>{if(method==='setValue'||method==='setFormula')sheet.written.push(value);return range;}});
  sheet.getRange=()=>range;
  return new Proxy(sheet,{get:(target,key)=>key in target?target[key]:()=>{}});
}

function run(ledger,{existingHoldings=[],readError}={}){
  const log=[],alerts=[];
  const sheets=['종합','메리츠증권','ISA','메모'].map(n=>fakeSheet(n,log));
  if(ledger!==null)sheets.push(fakeSheet('_appdata',log));
  const ss={
    getSheetByName:n=>sheets.find(s=>s.name===n)||null,
    insertSheet(n){log.push(['insert',n]);const s=fakeSheet(n,log);sheets.push(s);return s;},
    deleteSheet(){log.push(['delete']);},
    getSheets:()=>sheets
  };
  const c=vm.createContext({
    SpreadsheetApp:{getActiveSpreadsheet:()=>ss,getUi:()=>({alert:m=>alerts.push(m)})},
    LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})}
  });
  vm.runInContext(code,c);
  c.readAppData_=()=>{if(readError)throw new Error(readError);return typeof ledger==='string'?ledger:JSON.stringify(ledger);};
  c.getPricesFromSheet=(_,n)=>n==='ISA'?existingHoldings:[];
  c.setupMarketSheet=()=>{};
  c.createPortfolioSheet();
  return {log,alerts,sheets};
}

const stock=(acct,extra={})=>({name:'Synthetic '+acct,ticker:'TEST',acct,qty:3,avg:10,cur:11,tag:'t',...extra});
const ledger=(extra={})=>({stocks:[stock('메리츠증권'),stock('ISA')],cash:{메리츠증권:{USD:7},ISA:{KRW:8}},...extra});

test('reset menu aborts without touching any sheet when the ledger cannot fill them',()=>{
  const cases={
    missingSheet:[null],
    empty:[''],
    brokenJson:['{'],
    integrity:[ledger(),{readError:'app_data_integrity_error'}],
    noStocks:[ledger({stocks:[]})],
    allZero:[ledger({stocks:[stock('ISA',{qty:0})]})],
    badQty:[ledger({stocks:[stock('ISA',{qty:'3'})]})],
    unknownAccount:[ledger({stocks:[stock('toString')]})],
    noCash:[ledger({cash:{ISA:{KRW:8}}})],
    accountEmptyButSheetHasRows:[ledger({stocks:[stock('메리츠증권')]}),{existingHoldings:[{name:'Held',qty:1}]}]
  };
  for(const [label,[data,options]] of Object.entries(cases)){
    const r=run(data,options);
    assert.deepEqual(r.log,[],label);
    assert.match(r.alerts[0],/중단/,label);
  }
});

test('reset menu rebuilds from the ledger and keeps old sheets as hidden backups',()=>{
  const r=run(ledger(),{existingHoldings:[{name:'Held',qty:1}]});
  assert.ok(!r.log.some(e=>e[0]==='delete'));
  assert.deepEqual(r.log.filter(e=>e[0]==='insert').map(e=>e[1]),['종합','메리츠증권','ISA']);
  const backups=r.sheets.filter(s=>s.name.startsWith('백업_'));
  assert.equal(backups.length,3);assert.ok(backups.every(s=>s.hidden&&s.written.length===0));
  assert.equal(r.sheets.find(s=>s.name==='메모').hidden,false);
  const isa=r.sheets.find(s=>s.name==='ISA').written;
  for(const v of ['Synthetic ISA',3,10,'=IFERROR(GOOGLEFINANCE("KRX:TEST"),11)','💵 현금 (KRW)',8])assert.ok(isa.includes(v),String(v));
  assert.ok(r.sheets.find(s=>s.name==='종합').written.includes('=ISA!D6'));
});

test('source holds no seed holdings',()=>{assert.doesNotMatch(code,/MERITZ_DATA|ISA_DATA/);});
