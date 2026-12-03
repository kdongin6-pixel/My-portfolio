// 📊 포트폴리오 자동 생성 및 최신 동기화 스크립트 (완성본)

const MARKET_ITEMS=[
  {key:"IXIC",  label:"나스닥",  ticker:"INDEXNASDAQ:.IXIC",  sec:"지수",    fmt:"num"},
  {key:"SPX",   label:"S&P500", ticker:"INDEXSP:.INX",        sec:"지수",    fmt:"num"},
  {key:"DJI",   label:"다우",   ticker:"INDEXDJX:.DJI",       sec:"지수",    fmt:"num"},
  {key:"KOSPI", label:"코스피", ticker:"KRX:KOSPI",           sec:"지수",    fmt:"num"},
  {key:"VIX",   label:"VIX",   ticker:"INDEXCBOE:VIX",       sec:"지수",    fmt:"dec"},
  {key:"USDKRW",label:"원/달러",ticker:"CURRENCY:USDKRW",    sec:"금리·환율",fmt:"krw"},
  {key:"T2Y",   label:"미2Y",  treasuryKey:"BC_2YEAR",       sec:"금리·환율",fmt:"pct"},
  {key:"T5Y",   label:"미5Y",  ticker:"INDEXCBOE:FVX",       sec:"금리·환율",fmt:"pct", scale:0.1},
  {key:"T10Y",  label:"미10Y", ticker:"INDEXCBOE:TNX",       sec:"금리·환율",fmt:"pct", scale:0.1},
  {key:"DXY",   label:"DXY",  ticker:"UUP",                 sec:"금리·환율",fmt:"usd"},
  {key:"GOLD",  label:"금",    ticker:"CURRENCY:XAUUSD",     sec:"원자재",  fmt:"usd"},
  {key:"WTI",   label:"WTI",  ticker:"USO",                 sec:"원자재",  fmt:"usd"},
  {key:"QQQ",   label:"QQQ",  ticker:"QQQ",                 sec:"ETF",     fmt:"usd"},
  {key:"TQQQ",  label:"TQQQ", ticker:"TQQQ",                sec:"ETF",     fmt:"usd"},
  {key:"SPY",   label:"SPY",  ticker:"SPY",                 sec:"ETF",     fmt:"usd"},
  {key:"TLT",   label:"TLT",  ticker:"TLT",                 sec:"ETF",     fmt:"usd"},
  {key:"SOXX",  label:"SOXX", ticker:"SOXX",                sec:"ETF",     fmt:"usd"},
  {key:"GLD",   label:"GLD",  ticker:"GLD",                 sec:"ETF",     fmt:"usd"},
  {key:"NVDA",  label:"NVDA", ticker:"NVDA",                sec:"빅테크",  fmt:"usd"},
  {key:"GOOGL", label:"GOOGL",ticker:"GOOGL",               sec:"빅테크",  fmt:"usd"},
  {key:"AAPL",  label:"AAPL", ticker:"AAPL",                sec:"빅테크",  fmt:"usd"},
  {key:"MSFT",  label:"MSFT", ticker:"MSFT",                sec:"빅테크",  fmt:"usd"},
  {key:"AMZN",  label:"AMZN", ticker:"AMZN",                sec:"빅테크",  fmt:"usd"},
  {key:"META",  label:"META", ticker:"META",                sec:"빅테크",  fmt:"usd"},
  {key:"TSLA",  label:"TSLA", ticker:"TSLA",                sec:"빅테크",  fmt:"usd"},
  {key:"AVGO",  label:"AVGO", ticker:"AVGO",                sec:"빅테크",  fmt:"usd"},
  {key:"BTC",   label:"비트코인",ticker:"CRYPTO:BTCUSD",    sec:"원자재",  fmt:"usd"},
  // ── 추가: 지수 / 금리 / 원자재 ──
  {key:"RUT",   label:"러셀2000",ticker:"INDEXRUSSELL:RUT", sec:"지수",    fmt:"num"},
  {key:"T3M",   label:"미3M",  treasuryKey:"BC_3MONTH",      sec:"금리·환율",fmt:"pct"},
  {key:"SILVER",label:"은",    ticker:"CURRENCY:XAGUSD",     sec:"원자재",  fmt:"usd"},
  {key:"BRENT", label:"브렌트",ticker:"BNO",                 sec:"원자재",  fmt:"usd"},
  // ── 섹터 ETF (GICS 11) ──
  {key:"XLK",   label:"기술",   ticker:"XLK",  sec:"섹터", fmt:"usd"},
  {key:"XLB",   label:"소재",   ticker:"XLB",  sec:"섹터", fmt:"usd"},
  {key:"XLY",   label:"임의소비",ticker:"XLY", sec:"섹터", fmt:"usd"},
  {key:"XLI",   label:"산업재", ticker:"XLI",  sec:"섹터", fmt:"usd"},
  {key:"XLC",   label:"통신",   ticker:"XLC",  sec:"섹터", fmt:"usd"},
  {key:"XLV",   label:"헬스케어",ticker:"XLV", sec:"섹터", fmt:"usd"},
  {key:"XLF",   label:"금융",   ticker:"XLF",  sec:"섹터", fmt:"usd"},
  {key:"XLRE",  label:"부동산", ticker:"XLRE", sec:"섹터", fmt:"usd"},
  {key:"XLU",   label:"유틸리티",ticker:"XLU", sec:"섹터", fmt:"usd"},
  {key:"XLP",   label:"필수소비",ticker:"XLP", sec:"섹터", fmt:"usd"},
  {key:"XLE",   label:"에너지", ticker:"XLE",  sec:"섹터", fmt:"usd"},
  // ── 이슈 종목 ──
  {key:"SNOW",  label:"SNOW", ticker:"SNOW", sec:"이슈", fmt:"usd"},
  {key:"SMCI",  label:"SMCI", ticker:"SMCI", sec:"이슈", fmt:"usd"},
  {key:"MU",    label:"MU",   ticker:"MU",   sec:"이슈", fmt:"usd"},
  {key:"PLTR",  label:"PLTR", ticker:"PLTR", sec:"이슈", fmt:"usd"},
  {key:"COST",  label:"COST", ticker:"COST", sec:"이슈", fmt:"usd"},
  {key:"XOM",   label:"XOM",  ticker:"XOM",  sec:"이슈", fmt:"usd"},
  {key:"CVX",   label:"CVX",  ticker:"CVX",  sec:"이슈", fmt:"usd"},
  {key:"INTC",  label:"INTC", ticker:"INTC", sec:"이슈", fmt:"usd"},
];

// Yahoo Finance symbol mapping (GOOGLEFINANCE ticker → Yahoo symbol)
const YAHOO_SYMBOL_MAP = {
  'INDEXNASDAQ:.IXIC': '^IXIC',
  'INDEXSP:.INX':      '^GSPC',
  'INDEXDJX:.DJI':     '^DJI',
  'KRX:KOSPI':         '^KS11',
  'INDEXCBOE:VIX':     '^VIX',
  'CURRENCY:USDKRW':   'USDKRW=X',
  'INDEXCBOE:FVX':     '^FVX',
  'INDEXCBOE:TNX':     '^TNX',
  'UUP':               'UUP',
  'CURRENCY:XAUUSD':   'GC=F',
  'USO':               'CL=F',
  'CRYPTO:BTCUSD':     'BTC-USD',
  'INDEXRUSSELL:RUT':  '^RUT',
  'CURRENCY:XAGUSD':   'SI=F',
};

// ─────────────────────────────────────────────
// 합계 공식 재설정 (행 삭제/삽입 후 범위 깨짐 방지)
// ─────────────────────────────────────────────
function fixSumFormula(sheet) {
  if (!sheet) return;
  const rows = sheet.getLastRow();
  if (rows < 2) return;
  const colA = sheet.getRange(1, 1, rows, 1).getValues();
  let sumRow = -1;
  for (let i = 0; i < colA.length; i++) {
    if (String(colA[i][0]).includes('【 집계 】')) { sumRow = i + 1; break; }
  }
  if (sumRow > 2) {
    const last = sumRow - 1;
    sheet.getRange(sumRow, 4).setFormula(
      `=SUMPRODUCT((MOD(ROW(D2:D${last}),2)=0)*D2:D${last})`
    );
    sheet.getRange(sumRow, 5).setFormula(
      `=SUMPRODUCT((MOD(ROW(E2:E${last}),2)=0)*E2:E${last})`
    );
  }
}

// ─────────────────────────────────────────────
// Yahoo Finance v8 chart API — real historical daily closes (7d), batched
// via fetchAll for speed. 현재가·등락률(daily%)·스파크라인의 유일한 소스
// (2026-08부터 v7 시세 조회는 Yahoo가 401/429로 막아 완전히 폐기됨).
// fetchYahooQuotesV8()이 이 함수를 감싸 v7과 비슷한 모양으로 재포장한다.
// ─────────────────────────────────────────────
function fetchYahooCharts(symbols){
  const uniq=[...new Set(symbols)].filter(Boolean);
  if(!uniq.length)return{};
  const headers={
    'User-Agent':'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
    'Accept':'application/json, text/plain, */*',
    'Referer':'https://finance.yahoo.com'
  };
  const requests=uniq.map(sym=>({
    url:'https://query1.finance.yahoo.com/v8/finance/chart/'+encodeURIComponent(sym)+'?range=7d&interval=1d',
    muteHttpExceptions:true,
    headers
  }));
  let responses;
  try{
    responses=UrlFetchApp.fetchAll(requests);
  }catch(e){
    Logger.log('Yahoo chart batch error: '+e);
    return{};
  }
  const map={};
  uniq.forEach((sym,i)=>{
    try{
      const res=responses[i];
      if(!res||res.getResponseCode()!==200)return;
      const json=JSON.parse(res.getContentText());
      const result=json.chart&&json.chart.result&&json.chart.result[0];
      if(!result)return;
      const closesRaw=(result.indicators&&result.indicators.quote&&result.indicators.quote[0]&&result.indicators.quote[0].close)||[];
      const closes=closesRaw.filter(v=>v!=null&&v>0);
      const meta=result.meta||{};
      const price=meta.regularMarketPrice||closes[closes.length-1]||0;
      // chartPreviousClose: v7 quote API가 401/429로 막힌 뒤(2026-08) 등락률(daily%)을
      // 계산할 유일한 소스 — fetchYahooQuotesV8()에서 사용
      const previousClose=meta.chartPreviousClose||meta.previousClose||0;
      if(price>0)map[sym]={price,closes,previousClose};
    }catch(e){/* skip this symbol */}
  });
  Logger.log('Yahoo chart: '+Object.keys(map).length+'/'+uniq.length+' fetched');
  return map;
}

// v7 시세 조회(fetchYahooQuotes)가 Yahoo 쪽에서 401/429로 막혀 더 이상 신뢰할 수
// 없게 되어(2026-08), v8 차트 API로 만든 대체 함수. v7과 같은 모양의 맵을
// 돌려주지만 marketState/extPrice(장중·프리·애프터마켓 실시간가)는 v8 meta에
// 없어서 항상 null — 정규장 가격 기준으로만 동작한다.
function fetchYahooQuotesV8(symbols){
  const chart=fetchYahooCharts(symbols);
  const map={};
  Object.entries(chart).forEach(([sym,c])=>{
    const daily=c.previousClose>0?(c.price-c.previousClose)/c.previousClose*100:0;
    map[sym]={
      price:c.price, regPrice:c.price, daily,
      marketState:null, extPrice:null, extPct:null, extType:null
    };
  });
  return map;
}

// 30분 캐시 — 30초 간격 자동 갱신 시에도 차트 API 호출량이 하루 한도를
// 넘지 않도록 방지 (스파크라인/가격 폴백용 데이터는 그 정도 신선도면 충분)
function getYahooChartsCached(symbols){
  const cache=CacheService.getScriptCache();
  const cacheKey='yahoo_charts_v1';
  try{
    const cached=cache.get(cacheKey);
    if(cached)return JSON.parse(cached);
  }catch(e){}
  const fresh=fetchYahooCharts(symbols);
  if(Object.keys(fresh).length){
    try{cache.put(cacheKey,JSON.stringify(fresh),1800);}catch(e){/* 캐시 크기 초과 시 무시 */}
  }
  return fresh;
}

// Fetch KRX ETF price via Naver Finance API (for tickers not in GOOGLEFINANCE)
function fetchKrxPrice(code){
  try{
    const url=`https://api.finance.naver.com/service/itemSummary.nhn?itemcode=${code}`;
    const res=UrlFetchApp.fetch(url,{
      muteHttpExceptions:true,
      headers:{'User-Agent':'Mozilla/5.0','Referer':'https://finance.naver.com'}
    });
    if(res.getResponseCode()!==200){
      Logger.log(`KRX ${code} HTTP ${res.getResponseCode()}: ${res.getContentText().slice(0,200)}`);
      return null;
    }
    const data=JSON.parse(res.getContentText());
    // Naver itemSummary API: now=현재가, rate=등락률(%), diff=전일대비
    const price=parseFloat(data.now)||0;
    const daily=parseFloat(data.rate)||0;
    return{price,daily,weekly:0};
  }catch(e){
    Logger.log('KRX fetch error '+code+': '+e);
    return null;
  }
}

// Update ISA sheet price cells for every KRX ETF (6-digit ticker) via Naver —
// GOOGLEFINANCE frequently lags or fails to support newly-listed KRX ETFs for
// months, so KRX tickers bypass it entirely rather than relying on a manual
// allow-list. Tickers are read live from the sheet's GOOGLEFINANCE formulas
// (same extraction as getPricesFromSheet), not from the stale seed arrays.
function updateKrxPrices(ss){
  if(!ss)ss=SpreadsheetApp.getActiveSpreadsheet();
  const sheet=ss.getSheetByName('ISA');
  if(!sheet)return;
  const lastRow=sheet.getLastRow();
  if(lastRow<2)return;

  const names=sheet.getRange(1,1,lastRow,1).getValues();
  const formulas=sheet.getRange(1,1,lastRow,3).getFormulas();

  for(let i=1;i<names.length;i+=2){
    const name=String(names[i][0]).trim();
    if(!name||name.includes('【 집계 】')||name.includes('💵 현금'))continue;
    const formula=formulas[i][2];
    if(!formula)continue;
    // 국내 액티브 ETF 코드는 순수 숫자 6자리(예: 426030)뿐 아니라 영문자가 섞인
    // 6자리(예: 0174B0, 0093D0, 0046A0)도 있음 — 예전엔 \d{6}만 매칭해서
    // 영문자 섞인 코드가 네이버 갱신 대상에서 조용히 빠지고 GOOGLEFINANCE에만
    // 의존했음(느리고 신규 액티브 ETF는 자주 실패)
    const match=formula.match(/GOOGLEFINANCE\(\s*"KRX:([0-9A-Z]{6})"/i);
    if(!match)continue; // KRX 종목코드 형식이 아님 — GOOGLEFINANCE에 맡김
    const code=match[1];
    const fetched=fetchKrxPrice(code);
    if(!fetched||!fetched.price){
      Logger.log(`KRX ${code} (${name}): 네이버 시세 갱신 실패 — GOOGLEFINANCE 값 유지`);
      continue;
    }
    // setValue()로 값만 쓰면 GOOGLEFINANCE 수식 자체가 지워져서, 다음 실행 때
    // 이 셀에서 티커를 다시 읽을 수식이 없어져 영구히 갱신이 멈춤(정확히
    // 지금 겪은 버그). setFormula()로 IFERROR의 폴백값만 최신화해 수식은 보존.
    sheet.getRange(i+1,3).setFormula(`=IFERROR(GOOGLEFINANCE("KRX:${code}"),${fetched.price})`);
    Logger.log(`KRX ${code} (${name}): ₩${fetched.price} (${fetched.daily>0?'+':''}${fetched.daily}%)`);
  }
  SpreadsheetApp.flush();
}

function setupMarketSheet(ss){
  if(!ss) ss=SpreadsheetApp.getActiveSpreadsheet();
  let sheet=ss.getSheetByName('_market');
  if(!sheet){sheet=ss.insertSheet('_market');try{sheet.hideSheet();}catch(e){}}
  sheet.clearContents();
  sheet.getRange(1,1,1,4).setValues([['key','price','daily_pct','weekly_pct']]);
  MARKET_ITEMS.forEach((item,i)=>{
    const r=i+2;
    sheet.getRange(r,1).setValue(item.key);
    if(item.treasuryKey){
      // Treasury API items: values set by updateTreasuryRates() at fetch time
      sheet.getRange(r,2).setValue(0);
      sheet.getRange(r,3).setValue(0);
      sheet.getRange(r,4).setValue(0);
    } else {
      const t=item.ticker, sc=item.scale||1;
      sheet.getRange(r,2).setFormula(`=IFERROR(GOOGLEFINANCE("${t}")*${sc},0)`);
      sheet.getRange(r,3).setFormula(`=IFERROR(GOOGLEFINANCE("${t}","changepct"),0)`);
      sheet.getRange(r,4).setFormula(`=IFERROR((GOOGLEFINANCE("${t}")/INDEX(GOOGLEFINANCE("${t}","price",TODAY()-7,1),2,2)-1)*100,0)`);
    }
  });
  SpreadsheetApp.flush();
}

// Fetch US Treasury yield curve from official Treasury XML API
function fetchTreasuryYields(){
  try{
    function getXml(date){
      const yyyymm=Utilities.formatDate(date,'America/New_York','yyyyMM');
      const url=`https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xmlview?data=daily_treasury_yield_curve&field_tdr_date_value_month=${yyyymm}`;
      const res=UrlFetchApp.fetch(url,{
        muteHttpExceptions:true,
        headers:{
          'User-Agent':'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
          'Accept':'application/xml,text/xml,*/*'
        }
      });
      if(res.getResponseCode()!==200) return null;
      return res.getContentText();
    }
    let xml=getXml(new Date());
    // If current month has no data yet (early month), try previous month
    if(!xml||xml.indexOf('BC_2YEAR')===-1){
      const prev=new Date(); prev.setMonth(prev.getMonth()-1);
      xml=getXml(prev);
    }
    if(!xml) return {};

    const parseKey=key=>{
      const matches=[...xml.matchAll(new RegExp(`<d:${key}[^>]*>([\\d.]+)<\\/d:${key}>`, 'g'))];
      return matches.map(m=>parseFloat(m[1]));
    };

    const build=(vals)=>{
      if(!vals.length) return null;
      const price  = vals[vals.length-1];
      const prev1  = vals.length>1 ? vals[vals.length-2] : price;
      const prev5  = vals.length>5 ? vals[vals.length-6] : vals[0];
      // daily/weekly stored as absolute change in pct points (e.g. +0.02 = +2bp)
      return {price, daily:+(price-prev1).toFixed(3), weekly:+(price-prev5).toFixed(3)};
    };

    return {
      T3M: build(parseKey('BC_3MONTH')),
      T2Y: build(parseKey('BC_2YEAR')),
      T5Y: null  // T5Y uses GOOGLEFINANCE FVX — no need to fetch here
    };
  }catch(e){
    Logger.log('Treasury fetch error: '+e);
    return {};
  }
}

// Write treasury-fetched values into _market sheet
function updateTreasuryRates(ss){
  if(!ss) ss=SpreadsheetApp.getActiveSpreadsheet();
  const sheet=ss.getSheetByName('_market');
  if(!sheet) return;
  const yields=fetchTreasuryYields();
  const lastRow=sheet.getLastRow();
  if(lastRow<2) return;
  const keys=sheet.getRange(2,1,lastRow-1,1).getValues().map(r=>String(r[0]));
  MARKET_ITEMS.forEach(item=>{
    if(!item.treasuryKey) return;
    const data=yields[item.key];
    if(!data) return;
    const idx=keys.indexOf(item.key);
    if(idx===-1) return;
    const row=idx+2;
    sheet.getRange(row,2).setValue(data.price);
    sheet.getRange(row,3).setValue(data.daily);
    sheet.getRange(row,4).setValue(data.weekly);
  });
  SpreadsheetApp.flush();
}

function getMarketData(ss){
  if(!ss) ss=SpreadsheetApp.getActiveSpreadsheet();
  const sheet=ss.getSheetByName('_market');
  if(!sheet)return[];
  const lastRow=sheet.getLastRow();
  if(lastRow<2)return[];
  return sheet.getRange(2,1,lastRow-1,4).getValues()
    .map(r=>({key:String(r[0]),price:Number(r[1])||0,daily:Number(r[2])||0,weekly:Number(r[3])||0}))
    .filter(item=>item.key&&item.key!=='');
}

// ─────────────────────────────────────────────
// _appdata 대용량 저장 — Google Sheets 셀당 50,000자 제한 회피
// A1에는 작은 manifest만 두고 C/D 열의 비활성 슬롯에 40,000자 청크를
// 완전히 쓴 뒤 포인터를 전환한다. 기존 A1 단일 JSON도 계속 읽는다.
// ─────────────────────────────────────────────
const APP_DATA_STORAGE_FORMAT = 'chunked-v1';
const APP_DATA_CHUNK_SIZE = 40000;
const APP_DATA_SLOT_COLUMNS = { C: 3, D: 4 };
const APP_DATA_CELL_PREFIX = '\u200B';

function appDataDigest_(text) {
  return Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    text,
    Utilities.Charset.UTF_8
  ).map(value => (value < 0 ? value + 256 : value).toString(16).padStart(2, '0')).join('');
}

function parseAppDataManifest_(raw) {
  if (!raw) return null;
  let value;
  try { value = JSON.parse(String(raw)); } catch (error) { return null; }
  if (!value || value._format !== APP_DATA_STORAGE_FORMAT) return null;
  if (!Object.prototype.hasOwnProperty.call(APP_DATA_SLOT_COLUMNS, value.active) ||
      !Number.isInteger(value.chunks) || value.chunks < 1 || value.chunks > 10000 ||
      !Number.isInteger(value.length) || value.length < 1 ||
      typeof value.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(value.sha256)) {
    throw new Error('app_data_manifest_invalid');
  }
  return value;
}

function splitAppDataChunks_(text) {
  const chunks = [];
  for (let start = 0; start < text.length;) {
    let end = Math.min(start + APP_DATA_CHUNK_SIZE, text.length);
    const lastCode = text.charCodeAt(end - 1);
    if (end < text.length && lastCode >= 0xD800 && lastCode <= 0xDBFF) end -= 1;
    chunks.push(text.slice(start, end));
    start = end;
  }
  return chunks;
}

function readAppDataRecord_(sheet) {
  const raw = sheet.getRange('A1').getValue();
  if (!raw) return { text: '', savedAt: sheet.getRange('B1').getValue() };
  const manifest = parseAppDataManifest_(raw);
  if (!manifest) return { text: String(raw), savedAt: sheet.getRange('B1').getValue() };
  const column = APP_DATA_SLOT_COLUMNS[manifest.active];
  const values = sheet.getRange(1, column, manifest.chunks, 1).getValues();
  const text = values.map(row => {
    const cell = String(row[0] === undefined || row[0] === null ? '' : row[0]);
    if (!cell.startsWith(APP_DATA_CELL_PREFIX)) throw new Error('app_data_chunk_invalid');
    return cell.slice(APP_DATA_CELL_PREFIX.length);
  }).join('');
  if (text.length !== manifest.length || appDataDigest_(text) !== manifest.sha256) {
    throw new Error('app_data_integrity_error');
  }
  return { text, savedAt: manifest.savedAt || '' };
}

function readAppData_(sheet) {
  return readAppDataRecord_(sheet).text;
}

function readAppDataSavedAt_(sheet) {
  return readAppDataRecord_(sheet).savedAt;
}

function ensureAppDataCapacity_(sheet, column, rows) {
  const maxColumns = sheet.getMaxColumns();
  if (maxColumns < column) sheet.insertColumnsAfter(maxColumns, column - maxColumns);
  const maxRows = sheet.getMaxRows();
  if (maxRows < rows) sheet.insertRowsAfter(maxRows, rows - maxRows);
}

function writeAppData_(sheet, stateOrJson, savedAt) {
  const text = typeof stateOrJson === 'string' ? stateOrJson : JSON.stringify(stateOrJson);
  if (!text) throw new Error('app_data_empty');
  const legacyRaw = sheet.getRange('A1').getValue();
  const current = parseAppDataManifest_(legacyRaw);
  const active = current && current.active === 'C' ? 'D' : 'C';
  const column = APP_DATA_SLOT_COLUMNS[active];
  const chunks = splitAppDataChunks_(text);
  ensureAppDataCapacity_(sheet, column, chunks.length);
  sheet.getRange(1, column, chunks.length, 1).setValues(chunks.map(chunk => [APP_DATA_CELL_PREFIX + chunk]));

  const written = sheet.getRange(1, column, chunks.length, 1).getValues()
    .map(row => {
      const cell = String(row[0] === undefined || row[0] === null ? '' : row[0]);
      if (!cell.startsWith(APP_DATA_CELL_PREFIX)) throw new Error('app_data_write_verify_failed');
      return cell.slice(APP_DATA_CELL_PREFIX.length);
    }).join('');
  const sha256 = appDataDigest_(text);
  if (written !== text || appDataDigest_(written) !== sha256) throw new Error('app_data_write_verify_failed');

  let legacyBackup = current && current.legacyBackup ? current.legacyBackup : '';
  if (!current && legacyRaw) {
    ensureAppDataCapacity_(sheet, 5, 1);
    sheet.getRange('E1').setValue(String(legacyRaw));
    if (String(sheet.getRange('E1').getValue()) !== String(legacyRaw)) throw new Error('app_data_legacy_backup_failed');
    legacyBackup = 'E1';
  }
  const timestamp = String(savedAt || new Date().toISOString());
  const manifest = { _format: APP_DATA_STORAGE_FORMAT, active, chunks: chunks.length, length: text.length, sha256, savedAt: timestamp, legacyBackup };
  sheet.getRange('A1').setValue(JSON.stringify(manifest));
  try { sheet.getRange('B1').setValue(timestamp); } catch (error) { Logger.log('writeAppData_: B1 호환 시각 기록 실패'); }
  return manifest;
}

// Returns the saved ledger, or throws when it cannot safely fill both account sheets.
function readRebuildLedger_(ss) {
  const sheet = ss.getSheetByName('_appdata');
  if (!sheet) throw new Error('_appdata 시트가 없습니다.');
  const text = readAppData_(sheet);
  if (!text) throw new Error('_appdata 가 비어 있습니다.');
  let state;
  try { state = JSON.parse(text); } catch (error) { throw new Error('_appdata 내용을 읽을 수 없습니다.'); }
  const stocks = state && state.stocks;
  if (!Array.isArray(stocks) || !stocks.some(s => s && s.qty > 0)) throw new Error('원장에 보유 종목이 없습니다.');
  const isAmount = value => Number.isFinite(value) && value >= 0;
  if (!stocks.every(s => s && typeof s.name === 'string' && s.name.trim() &&
      Object.prototype.hasOwnProperty.call(AGENT_ACCOUNT_CURRENCY, s.acct) && isAmount(s.qty) && isAmount(s.avg))) {
    throw new Error('원장에 이름·계좌·수량·평단가가 잘못된 종목이 있습니다.');
  }
  Object.keys(AGENT_ACCOUNT_CURRENCY).forEach(acct => {
    const cash = state.cash && state.cash[acct] && state.cash[acct][AGENT_ACCOUNT_CURRENCY[acct]];
    if (!Number.isFinite(cash)) throw new Error(acct + ' 현금 값이 원장에 없습니다.');
    // An account that is empty in the ledger must not replace a sheet that still lists holdings.
    if (!stocks.some(s => s.acct === acct && s.qty > 0) &&
        getPricesFromSheet(ss, acct).some(row => row.qty > 0 && !row.name.includes('현금'))) {
      throw new Error(acct + ' 종목이 원장에는 없고 시트에는 있습니다.');
    }
  });
  return state;
}

// createDetailSheet rows: [account, name, ticker, currency, qty, avg, price or formula, tag]
function ledgerSheetRows_(state, acct) {
  const currency = AGENT_ACCOUNT_CURRENCY[acct];
  const rows = state.stocks.filter(s => s.acct === acct).map(s => {
    const ticker = formulaTicker_(s.ticker);
    const price = Number(s.cur) || 0;
    const prefix = acct === 'ISA' ? 'KRX:' : '';
    return [acct, s.name, ticker, currency, s.qty, s.avg,
      ticker ? `=IFERROR(GOOGLEFINANCE("${prefix}${ticker}"),${price})` : price, s.tag || ''];
  });
  const cash = state.cash[acct][currency];
  rows.push([acct, `💵 현금 (${currency})`, '', currency, 1, cash, cash, '']);
  return rows;
}

// Sheet menu: rebuilds the visible sheets from _appdata. Old sheets are renamed and hidden, never deleted.
function createPortfolioSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  const lock = LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    let state;
    try {
      state = readRebuildLedger_(ss);
    } catch (error) {
      ui.alert('⛔ 초기화 중단: ' + error.message + '\n시트는 바꾸지 않았습니다.');
      return;
    }
    const meritz = ledgerSheetRows_(state, '메리츠증권');
    const isa = ledgerSheetRows_(state, 'ISA');
    // Header row, two rows per entry, then the total row.
    const meritzSumRow = meritz.length * 2 + 2;
    const isaSumRow = isa.length * 2 + 2;

    const stamp = Date.now();
    const backups = ['종합', '메리츠증권', 'ISA'].map(name => {
      const sheet = ss.getSheetByName(name);
      if (sheet) sheet.setName(`백업_${name}_${stamp}`);
      return sheet;
    }).filter(Boolean);

    const sumSheet    = ss.insertSheet('종합');
    const meritzSheet = ss.insertSheet('메리츠증권');
    const isaSheet    = ss.insertSheet('ISA');
    createDetailSheet(meritzSheet, meritz, 'USD', meritzSumRow);
    createDetailSheet(isaSheet,    isa,    'KRW', isaSumRow);
    createSummarySheet(sumSheet, Number(state.rate) || 1515, meritzSumRow, isaSumRow);
    setupMarketSheet(ss);
    backups.forEach(sheet => sheet.hideSheet());
    ui.alert('✅ 저장된 원장으로 시트를 다시 만들었습니다.\n이전 시트는 "백업_" 이름으로 숨겨 두었습니다.');
  } finally {
    lock.releaseLock();
  }
}

function createSummarySheet(sheet, rate, meritzSumRow, isaSumRow) {
  sheet.clearContents();
  const title = sheet.getRange('A1:D1');
  title.merge();
  title.setValue('📊 포트폴리오 종합 대시보드');
  title.setBackground('#1E40AF').setFontColor('white').setFontSize(15).setFontWeight('bold').setHorizontalAlignment('center');

  sheet.getRange('A3').setValue('환율 (USD/KRW)').setFontWeight('bold');
  sheet.getRange('B3').setValue(rate).setBackground('#FEF3C7').setNumberFormat('#,##0');

  const hdr = sheet.getRange('A5:D5');
  hdr.setValues([['계좌','평가금액(KRW)','손익(KRW)','수익률(%)']]);
  hdr.setBackground('#1E40AF').setFontColor('white').setFontWeight('bold').setHorizontalAlignment('center');

  sheet.getRange('A6').setValue('메리츠증권 (USD)');
  sheet.getRange('B6').setFormula(`=메리츠증권!D${meritzSumRow}*B3`);
  sheet.getRange('C6').setFormula(`=메리츠증권!E${meritzSumRow}*B3`);
  sheet.getRange('D6').setFormula('=IFERROR(C6/B6*100,0)');

  sheet.getRange('A7').setValue('ISA (KRW)');
  sheet.getRange('B7').setFormula(`=ISA!D${isaSumRow}`);
  sheet.getRange('C7').setFormula(`=ISA!E${isaSumRow}`);
  sheet.getRange('D7').setFormula('=IFERROR(C7/B7*100,0)');

  sheet.getRange('A8').setValue('【 총합 】').setFontWeight('bold');
  sheet.getRange('B8').setFormula('=B6+B7');
  sheet.getRange('C8').setFormula('=C6+C7');
  sheet.getRange('D8').setFormula('=IFERROR(C8/B8*100,0)');

  sheet.getRange('A8:D8').setBackground('#FEF3C7').setFontWeight('bold');
  sheet.getRange('B6:B8').setNumberFormat('₩#,##0');
  sheet.getRange('C6:C8').setNumberFormat('₩#,##0');
  sheet.getRange('D6:D8').setNumberFormat('0.00');
  sheet.setColumnWidth(1,150); sheet.setColumnWidth(2,150);
  sheet.setColumnWidth(3,150); sheet.setColumnWidth(4,120);
}

function createDetailSheet(sheet, data, currency, sumRow) {
  sheet.clearContents();
  const hdr = sheet.getRange(1, 1, 1, 5);
  hdr.setValues([['종목명 / 태그','수량 / 평단가','현재가 / 수익률%','평가금액 / 비중%','손익']]);
  hdr.setBackground('#1E40AF').setFontColor('white').setFontWeight('bold').setHorizontalAlignment('center');
  sheet.setRowHeight(1, 28);

  for (let i = 0; i < data.length; i++) {
    const name = data[i][1], qty = data[i][4], avg = data[i][5], curF = data[i][6], tag = data[i][7];
    const r1 = 2 + i * 2, r2 = 3 + i * 2;

    sheet.getRange(r1, 1).setValue(sheetCell_(name)).setFontWeight('bold');
    sheet.getRange(r1, 2).setValue(qty);
    if (typeof curF === 'string' && curF.startsWith('=')) sheet.getRange(r1, 3).setFormula(curF);
    else sheet.getRange(r1, 3).setValue(curF);
    sheet.getRange(r1, 4).setFormula(`=B${r1}*C${r1}`);
    sheet.getRange(r1, 5).setFormula(`=D${r1}-B${r1}*B${r2}`);

    sheet.getRange(r2, 1).setValue(sheetCell_(tag)).setFontColor('#6B7280').setFontStyle('italic');
    sheet.getRange(r2, 2).setValue(avg);
    sheet.getRange(r2, 3).setFormula(`=IF(B${r2}=0,0,(C${r1}/B${r2}-1))`);
    sheet.getRange(r2, 4).setFormula(`=IF(D${sumRow}=0,0,D${r1}/D${sumRow})`);
    sheet.getRange(r2, 5).setValue('');

    sheet.getRange(r1, 1, 1, 5).setBackground('#FFFFFF');
    sheet.getRange(r2, 1, 1, 5).setBackground('#F1F5F9');

    const isWon = (currency === 'KRW');
    sheet.getRange(r1, 3).setNumberFormat(isWon ? '₩#,##0' : '$#,##0.00');
    sheet.getRange(r1, 4).setNumberFormat(isWon ? '₩#,##0' : '$#,##0.00');
    sheet.getRange(r1, 5).setNumberFormat(isWon ? '₩#,##0' : '$#,##0.00');
    sheet.getRange(r2, 2).setNumberFormat(isWon ? '₩#,##0' : '$#,##0.00');
    sheet.getRange(r2, 3).setNumberFormat('0.00%');
    sheet.getRange(r2, 4).setNumberFormat('0.00%');
    sheet.setRowHeight(r1, 22); sheet.setRowHeight(r2, 19);
  }

  const last = sumRow - 1;
  sheet.getRange(sumRow, 1).setValue('【 집계 】').setFontWeight('bold');
  sheet.getRange(sumRow, 4).setFormula(`=SUMPRODUCT((MOD(ROW(D2:D${last}),2)=0)*D2:D${last})`);
  sheet.getRange(sumRow, 5).setFormula(`=SUMPRODUCT((MOD(ROW(E2:E${last}),2)=0)*E2:E${last})`);

  const isWon = (currency === 'KRW');
  sheet.getRange(sumRow, 4).setNumberFormat(isWon ? '₩#,##0' : '$#,##0.00');
  sheet.getRange(sumRow, 5).setNumberFormat(isWon ? '₩#,##0' : '$#,##0.00');
  sheet.getRange(sumRow, 1, 1, 5).setBackground('#FEF3C7').setFontWeight('bold');
  sheet.setColumnWidth(1,130); sheet.setColumnWidth(2,80);
  sheet.setColumnWidth(3,80);  sheet.setColumnWidth(4,85); sheet.setColumnWidth(5,80);
}

// ─────────────────────────────────────────────
// 📈 자동 스냅샷 — 앱을 열지 않아도 Apps Script 시간 트리거가 기록한다.
// hourlySnapshot()은 매시간 1회 실행하며 48시간치 시간별 포인트를 보관한다.
// dailySnapshot()은 하위 호환용으로 같은 기록 루틴을 호출한다.
// ─────────────────────────────────────────────
function upsertDailySnapshot_(state, snap, nowIso) {
  const snapshots = Array.isArray(state.snapshots) ? state.snapshots : [];
  const idx = snapshots.findIndex(item => item.date === snap.date);
  if (idx >= 0) snapshots[idx] = snap; else snapshots.push(snap);
  snapshots.sort((a, b) => a.date.localeCompare(b.date));
  state.snapshots = snapshots;
  state.updatedAt = nowIso || new Date().toISOString();
  return state;
}

// Net buy KRW per stock (buy +, sell -) for trades dated in (afterDate, uptoDate]; mirrors netFlowByStock in src/intelligence.js.
function netFlowByStock_(txns,afterDate,uptoDate,rate){
  const flow={};
  (Array.isArray(txns)?txns:[]).forEach(t=>{
    const m=String(t&&t.date||'').match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);
    if(!m)return;
    const k=m[1]+'-'+('0'+m[2]).slice(-2)+'-'+('0'+m[3]).slice(-2);
    if(k<=afterDate||k>uptoDate)return;
    const amt=Number(t.totalAmount)||(Number(t.qty)||0)*(Number(t.price)||0);
    flow[t.name]=Math.round((flow[t.name]||0)+(t.mode==='buy'?1:-1)*amt*(t.curr==='USD'?rate:1));
  });
  return flow;
}

function dailySnapshot(){
  recordPortfolioSnapshot();
}

function upsertHourlySnapshot(state,snap,nowIso){
  const dt=nowIso||snap.dt||new Date().toISOString();
  const currentMs=new Date(dt).getTime();
  const cutoffMs=currentMs-48*60*60*1000;
  const hourKey=dt.slice(0,13); // UTC 시간 단위 중복 제거
  const points=(Array.isArray(state.intradaySnaps)?state.intradaySnaps:[])
    .filter(point=>{
      const pointMs=new Date(point.dt).getTime();
      return Number.isFinite(pointMs)&&pointMs>=cutoffMs&&String(point.dt).slice(0,13)!==hourKey;
    });
  points.push({...snap,dt});
  points.sort((a,b)=>new Date(a.dt)-new Date(b.dt));
  state.intradaySnaps=points;
  return state;
}

function hourlySnapshot(){recordPortfolioSnapshot();}

function recordPortfolioSnapshot(){
  const ss=SpreadsheetApp.getActiveSpreadsheet();
  const adSheet=ss.getSheetByName('_appdata');
  if(!adSheet)return;
  const raw=readAppData_(adSheet);
  if(!raw)return;
  let state;
  try{state=JSON.parse(raw);}catch(e){Logger.log('recordPortfolioSnapshot: appData 파싱 실패');return;}
  if(!state.stocks||!state.stocks.length)return;

  updateKrxPrices(ss);
  const priceByName={};
  [...getPricesFromSheet(ss,'메리츠증권'),...getPricesFromSheet(ss,'ISA')].forEach(p=>{priceByName[p.name]=p.cur;});
  const usTickers=[...new Set(state.stocks.filter(s=>s.ticker&&!/^\d/.test(s.ticker)).map(s=>s.ticker))];
  const yahoo=fetchYahooQuotesV8(usTickers);

  const rate=Number(state.rate)||1510;
  let stockKRW=0,inv=0;
  const byStock={};
  state.stocks.forEach(s=>{
    let cur=Number(s.cur)||0;
    const yd=yahoo[s.ticker];
    if(yd&&yd.price>0)cur=yd.price;
    else if(priceByName[s.name]>0)cur=priceByName[s.name];
    const qty=Number(s.qty)||0,avg=Number(s.avg)||0;
    const ev=s.curr==='USD'?qty*cur*rate:qty*cur;
    const iv=s.curr==='USD'?qty*avg*rate:qty*avg;
    stockKRW+=ev;inv+=iv;byStock[s.name]=Math.round(ev);
  });
  const cashKRW=Object.values(state.cash||{}).reduce((a,c)=>a+(Number(c.USD)||0)*rate+(Number(c.KRW)||0),0);
  const pnl=stockKRW-inv;
  const pct=inv>0?pnl/inv*100:0;
  const nowIso=new Date().toISOString();
  const todayStr=Utilities.formatDate(new Date(),'Asia/Seoul','yyyy-MM-dd');
  const prevDates=(Array.isArray(state.snapshots)?state.snapshots:[]).map(x=>x.date).filter(d=>d<todayStr).sort();
  const flowByStock=netFlowByStock_(state.txns,prevDates.length?prevDates[prevDates.length-1]:'',todayStr,rate);
  const snap={date:todayStr,totalKRW:Math.round(stockKRW+cashKRW),stockKRW:Math.round(stockKRW),
    cashKRW:Math.round(cashKRW),pnl:Math.round(pnl),pct:Number(pct.toFixed(2)),rate,byStock,flowByStock};
  const lock=LockService.getScriptLock();
  lock.waitLock(5000);
  try{
    const latestRaw=readAppData_(adSheet);
    if(!latestRaw)throw new Error('app_data_missing');
    const latest=JSON.parse(latestRaw);
    upsertDailySnapshot_(latest,snap,new Date().toISOString());
    writeAppData_(adSheet,latest,latest.updatedAt);
  }finally{
    lock.releaseLock();
  }
  Logger.log('일일 스냅샷 기록: '+todayStr+' 총자산 ₩'+snap.totalKRW);
}

// Apps Script 에디터에서 한 번 수동 실행·승인하면 매시간 트리거가 등록된다.
// 기존 dailySnapshot/hourlySnapshot 트리거만 교체하며 다른 자동화는 건드리지 않는다.
function installHourlySnapshotTrigger(){
  ScriptApp.getProjectTriggers().forEach(trigger=>{
    const handler=trigger.getHandlerFunction();
    if(handler==='dailySnapshot'||handler==='hourlySnapshot')ScriptApp.deleteTrigger(trigger);
  });
  ScriptApp.newTrigger('hourlySnapshot').timeBased().everyHours(1).create();
}

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('📊 포트폴리오')
    .addItem('자동 설정하기 (초기화)', 'createPortfolioSheet')
    .addToUi();
}

// 메리츠증권/ISA 시트에서 종목별 현재가·수량·평단가를 읽는다.
// doGet과 dailySnapshot() 양쪽에서 공용으로 쓴다.
function getPricesFromSheet(ss, sheetName) {
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) return [];
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const data     = sheet.getRange(1, 1, lastRow, 5).getValues();
  const formulas = sheet.getRange(1, 1, lastRow, 5).getFormulas();
  const result   = [];

  for (let i = 1; i < data.length; i += 2) {
    const name = String(data[i][0]).replace(/\s+/g, ' ').trim();
    if (!name || name.includes('【 집계 】') || name.includes('종목명')) continue;

    const curPrice = parseFloat(data[i][2]);
    const formula  = formulas[i][2];
    let extractedTicker = '';
    if (formula && formula.toUpperCase().includes('GOOGLEFINANCE')) {
      const match = formula.match(/GOOGLEFINANCE\(\s*"([^"]+)"/i);
      if (match && match[1]) extractedTicker = match[1].replace('KRX:', '');
    }

    if (name && !isNaN(curPrice)) {
      const qty = parseFloat(data[i][1]) || 0;
      const avg = (i + 1 < data.length) ? (parseFloat(data[i + 1][1]) || 0) : 0;
      result.push({ name, cur: curPrice, ticker: extractedTicker, qty, avg });
    }
  }
  return result;
}

// ─────────────────────────────────────────────
// 공유 시크릿 검증 — 조회(GET/POST 양쪽)에 SHARED_SECRET 요구.
// 저장(doPost의 일반 저장·agent_apply)은 대상이 아니며 기존 방식 그대로 둠.
// ─────────────────────────────────────────────
function constantTimeEquals_(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const key = Utilities.getUuid();
  const macA = Utilities.computeHmacSha256Signature(a, key);
  const macB = Utilities.computeHmacSha256Signature(b, key);
  if (macA.length !== macB.length) return false;
  let diff = 0;
  for (let i = 0; i < macA.length; i++) diff |= macA[i] ^ macB[i];
  return diff === 0;
}

function checkSecret_(providedSecret) {
  const expected = PropertiesService.getScriptProperties().getProperty('SHARED_SECRET');
  if (!expected) return false; // 스크립트 속성 미설정 시 절대 통과 안 시킴
  return constantTimeEquals_(String(providedSecret || ''), expected);
}

function unauthorizedResponse_() {
  return ContentService.createTextOutput(JSON.stringify({ error: 'unauthorized' }))
    .setMimeType(ContentService.MimeType.JSON);
}

// doGet과 doPost(Hermes 읽기 경로) 공용 — 기존 doGet 본문 그대로, 라우팅만 분리
function handlePortfolioRequest_(mode, ss, key) {
  if (mode === 'market_history') return marketHistoryResponse_(key);
  if (mode === 'market') {
    updateTreasuryRates(ss);  // Fetch T2Y from US Treasury API
    const baseMarket = getMarketData(ss);  // GOOGLEFINANCE sheet data (has weekly %)

    // Bulk-fetch Yahoo for realtime prices (overrides 15-min delayed GOOGLEFINANCE)
    const yahooSyms = MARKET_ITEMS
      .filter(item => !item.treasuryKey && item.ticker)
      .map(item => YAHOO_SYMBOL_MAP[item.ticker] || item.ticker)
      .filter(Boolean);
    // 7일 실데이터 차트 (30분 캐시) — 진짜 스파크라인 + 현재가·등락률까지 전부
    // 이 하나의 v8 호출에서 뽑아 쓴다. v7 시세 조회(fetchYahooQuotes)가 401/429로
    // 막혀(2026-08) 더 이상 못 쓰게 되면서, 같은 심볼을 v8로 두 번(현재가용+
    // 차트용) 부르던 걸 하나로 합쳤다 — 요청 과다(429) 위험을 줄이기 위함.
    const chartData = getYahooChartsCached(yahooSyms);

    // Merge: Yahoo price/daily overrides sheet, weekly kept from sheet
    const market = baseMarket.map(item => {
      const cfg = MARKET_ITEMS.find(m => m.key === item.key);
      if (!cfg || cfg.treasuryKey) return item;
      const ySym = YAHOO_SYMBOL_MAP[cfg.ticker] || cfg.ticker;
      const chart = chartData[ySym];
      const sc = cfg.scale || 1;
      // Yahoo가 국채수익률(^FVX/^TNX)을 예전 방식(예: 44.07 = 4.407%, ×10)과
      // 실제 값(4.407) 그대로 주는 방식을 오갈 때가 있어, 고정 배율 대신
      // 값 크기로 이미 스케일된 값인지 판단해 이중 축소를 방지한다.
      // (금리는 통상 0~20% 범위이므로 20을 기준으로 판단)
      const autoScale = v => (sc !== 1 && v <= 20) ? v : v * sc;
      let merged = item;
      if (chart && chart.price) {
        const daily = chart.previousClose > 0 ? (chart.price - chart.previousClose) / chart.previousClose * 100 : item.daily;
        merged = { ...item, price: autoScale(chart.price), daily, marketState: null, extPrice: null, extPct: null };
      }
      if (chart && chart.closes && chart.closes.length >= 2) {
        merged = { ...merged, history: chart.closes.map(c => +autoScale(c).toFixed(4)) };
      }
      return merged;
    });

    return ContentService
      .createTextOutput(JSON.stringify({ market }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  const sumSheet = ss.getSheetByName('종합');
  let rate = 1510;
  if (sumSheet) rate = Number(sumSheet.getRange('B3').getValue()) || 1510;
  // 예전엔 '종합'!B3가 고정 숫자값이라 아무도 손대지 않으면 환율이 영원히 안 바뀜
  // (시장 탭의 실시간 원/달러와는 별개 경로였음). Yahoo에서 실시간으로 가져와
  // 총자산 계산에 반영하고, 성공하면 시트 B3도 같이 갱신해 시트 자체를 열어봐도
  // 최신값이 보이게 한다. 실패하면 기존 B3 값을 그대로 폴백으로 사용.
  try {
    const fx = fetchYahooQuotesV8(['USDKRW=X'])['USDKRW=X'];
    if (fx && fx.price > 0) {
      rate = fx.price;
      if (sumSheet) sumSheet.getRange('B3').setValue(rate);
    }
  } catch (fxErr) {
    Logger.log('USDKRW fetch error: ' + fxErr);
  }

  updateKrxPrices(ss);  // Fetch KRX tickers not supported by GOOGLEFINANCE
  const meritz = getPricesFromSheet(ss, '메리츠증권');
  const isa    = getPricesFromSheet(ss, 'ISA');

  // Yahoo Finance bulk fetch for US portfolio tickers (realtime + pre/post market)
  const usTickers = new Set();
  [...meritz, ...isa].forEach(item => {
    if (item.ticker && !/^\d/.test(item.ticker)) usTickers.add(item.ticker);
  });
  const yahooPortfolio = fetchYahooQuotesV8([...usTickers]);
  // Build yahooData: ticker → {price, regPrice, daily, marketState, extPrice, extPct, extType}
  const yahooData = {};
  Object.entries(yahooPortfolio).forEach(([sym, data]) => { yahooData[sym] = data; });

  // Extract cash rows from sheet data — source of truth for cash amounts
  const sheetCash = {'메리츠증권':{USD:0,KRW:0}, ISA:{USD:0,KRW:0}};
  meritz.forEach(item=>{
    if(item.name.includes('💵')||item.name.includes('현금')){
      const curr=item.name.includes('USD')?'USD':'KRW';
      sheetCash['메리츠증권'][curr]=item.cur*item.qty;
    }
  });
  isa.forEach(item=>{
    if(item.name.includes('💵')||item.name.includes('현금')){
      const curr=item.name.includes('USD')?'USD':'KRW';
      sheetCash['ISA'][curr]=item.cur*item.qty;
    }
  });

  let appData = null, savedAt = null;
  try {
    const adSheet = ss.getSheetByName('_appdata');
    if (adSheet) {
      const appdataRecord = readAppDataRecord_(adSheet);
      if (appdataRecord.text) appData = JSON.parse(appdataRecord.text);
      savedAt = appdataRecord.savedAt;
    }
  } catch(err) {
    Logger.log('handlePortfolioRequest_: appData 읽기 실패');
    return ContentService
      .createTextOutput(JSON.stringify({ success: false, error: 'app_data_read_failed' }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  return ContentService
    .createTextOutput(JSON.stringify({ rate, meritz, isa, appData, savedAt, sheetCash, yahooData }))
    .setMimeType(ContentService.MimeType.JSON);
}

// GET 조회 — 프런트엔드(src/cloud.js)용. 쿼리파라미터 secret 필요.
function doGet(e) {
  const secret = e && e.parameter && e.parameter.secret;
  if (!checkSecret_(secret)) return unauthorizedResponse_();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const mode = (e && e.parameter && e.parameter.mode) || 'portfolio';
  return handlePortfolioRequest_(mode, ss);
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return ContentService.createTextOutput(JSON.stringify({ success: false, error: 'no data' }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    const data = JSON.parse(e.postData.contents);
    const ss   = SpreadsheetApp.getActiveSpreadsheet();

    // Hermes 등 서버 간 조회 — body에 secret이 있으면 조회 요청으로 취급.
    // 앱의 일반 저장/agent_apply 페이로드에는 top-level secret 필드가 없으므로 안전하게 구분됨.
    if (data.secret !== undefined) {
      if (!checkSecret_(data.secret)) return unauthorizedResponse_();
      return handlePortfolioRequest_(data.mode || 'portfolio', ss, data.key);
    }

    // No legacy or unknown action may fall through to a whole-state write.
    if (!['agent_apply','agent_add_journal','browser_save'].includes(data._action)) {
      return ContentService.createTextOutput(JSON.stringify({success:false,error:'unsupported_action'})).setMimeType(ContentService.MimeType.JSON);
    }
    if (data._action === 'browser_save' && !checkSecret_(data.auth)) return unauthorizedResponse_();
    // Agent actions: reject a bad token before any sheet creation, lock or ledger read.
    if (data._action !== 'browser_save') {
      const agentToken = PropertiesService.getScriptProperties().getProperty('AGENT_IMPORT_TOKEN');
      if (!agentToken || !constantTimeEquals_(data.token, agentToken)) {
        return ContentService.createTextOutput(JSON.stringify({ success: false, error: 'unauthorized' }))
          .setMimeType(ContentService.MimeType.JSON);
      }
    }
    let sheet = ss.getSheetByName('_appdata');
    if (!sheet) {
      sheet = ss.insertSheet('_appdata');
      try { sheet.hideSheet(); } catch(e) {}
    }

    const lock = LockService.getScriptLock();
    lock.waitLock(5000);
    try {
      // 📷 에이전트(채팅) 스크린샷 거래 반영 — AGENT_IMPORT_TOKEN으로만 인증,
      // 앱의 일반 저장/조회와는 별도 경로. src/vision.js와 별개로 서버 쪽에서
      // 계산까지 수행하므로 클라이언트는 거래 1건만 넘기면 된다.
      if (data._action === 'agent_apply') {
        const rawState = readAppData_(sheet);
        if (!rawState) {
          return ContentService.createTextOutput(JSON.stringify({ success: false, error: 'app_data_missing' }))
            .setMimeType(ContentService.MimeType.JSON);
        }
        const currentState = JSON.parse(rawState);
        const expectedToken = PropertiesService.getScriptProperties().getProperty('AGENT_IMPORT_TOKEN');
        const outcome = handleAgentApply(currentState, data, expectedToken);
        if (!outcome.success) {
          return ContentService.createTextOutput(JSON.stringify({ success: false, error: outcome.error }))
            .setMimeType(ContentService.MimeType.JSON);
        }
        if (!outcome.duplicate) {
          writeAppData_(sheet,outcome.state,outcome.state.updatedAt);
          updateVisibleSheets(ss, outcome.state);
        }
        return ContentService.createTextOutput(JSON.stringify({
          success: true, duplicate: outcome.duplicate,
          sourceId: data.transaction && data.transaction.sourceId,
          savedAt: outcome.state.updatedAt
        })).setMimeType(ContentService.MimeType.JSON);
      }

      // 📓 에이전트가 명시적으로 요청받아 작성한 매매일지. 거래 반영과는
      // 별도 액션이며, AGENT_IMPORT_TOKEN 인증과 sourceId 멱등성을 사용한다.
      if (data._action === 'agent_add_journal') {
        const rawState = readAppData_(sheet);
        if (!rawState) {
          return ContentService.createTextOutput(JSON.stringify({ success: false, error: 'app_data_missing' }))
            .setMimeType(ContentService.MimeType.JSON);
        }
        const currentState = JSON.parse(rawState);
        const expectedToken = PropertiesService.getScriptProperties().getProperty('AGENT_IMPORT_TOKEN');
        const outcome = handleAgentJournal(currentState, data, expectedToken);
        if (!outcome.success) {
          return ContentService.createTextOutput(JSON.stringify({ success: false, error: outcome.error }))
            .setMimeType(ContentService.MimeType.JSON);
        }
        if (!outcome.duplicate) {
          writeAppData_(sheet,outcome.state,outcome.state.updatedAt);
        }
        return ContentService.createTextOutput(JSON.stringify({
          success: true, duplicate: outcome.duplicate,
          sourceId: data.journal && data.journal.sourceId,
          savedAt: outcome.state.updatedAt
        })).setMimeType(ContentService.MimeType.JSON);
      }

      // Browser saves are authenticated compare-and-swap operations under the same lock.
      const rawState = readAppData_(sheet);
      const serverState = rawState ? JSON.parse(rawState) : null;
      if (!data.state || typeof data.state !== 'object' || Array.isArray(data.state) ||
          !Object.prototype.hasOwnProperty.call(data, 'expectedRevision') ||
          data.expectedRevision !== (serverState ? serverState.updatedAt : null)) {
        return ContentService.createTextOutput(JSON.stringify({success:false,error:'stale_revision'})).setMimeType(ContentService.MimeType.JSON);
      }
      const browserState = data.state;
      if (serverState) {
        mergeServerAgentTransactionHistory(browserState, serverState);
        const serverFills=(Array.isArray(serverState.txns)?serverState.txns:[]).filter(t=>t && t.brokerImported && t.kisFillId);
        const protectedIds=new Set(serverFills.map(t=>t.kisFillId));
        browserState.txns=(Array.isArray(browserState.txns)?browserState.txns:[]).filter(t=>!t || !t.kisFillId || !protectedIds.has(t.kisFillId)).concat(serverFills);
        if (Object.prototype.hasOwnProperty.call(serverState, 'kisIsaSettlement')) browserState.kisIsaSettlement = serverState.kisIsaSettlement;
        else delete browserState.kisIsaSettlement;
        if (Object.prototype.hasOwnProperty.call(serverState, 'kisReconciliations')) browserState.kisReconciliations = serverState.kisReconciliations;
        else delete browserState.kisReconciliations;
      }
      browserState.updatedAt = new Date().toISOString();
      writeAppData_(sheet,browserState,browserState.updatedAt);

      // Do not rewrite visible account sheets as a side effect of state persistence.

      return ContentService
        .createTextOutput(JSON.stringify({ success: true, savedAt: browserState.updatedAt }))
        .setMimeType(ContentService.MimeType.JSON);
    } finally {
      lock.releaseLock();
    }
  } catch(err) {
    // Log the error type only: messages can echo request contents.
    Logger.log('doPost failed: ' + (err && err.name));
    return ContentService
      .createTextOutput(JSON.stringify({ success: false, error: 'server_error' }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

// 일반 앱 저장이 빈 로컬 거래·입출금·일지를 올리더라도, 서버에서
// agent 경로로 기록한 원장을 sourceId 기준으로 보존한다.
function mergeServerAgentTransactionHistory(incoming, serverState) {
  const next = incoming || {};
  const server = serverState || {};
  ['txns', 'cashTxns', 'journal'].forEach(key => {
    const localRows = Array.isArray(next[key]) ? next[key] : [];
    const serverRows = Array.isArray(server[key]) ? server[key] : [];
    const seen = new Set(localRows.map(row => row && row.sourceId).filter(Boolean));
    next[key] = localRows.concat(serverRows.filter(row =>
      row && row.source === 'agent' && row.sourceId && !seen.has(row.sourceId)
    ));
  });
  ['agentImports', 'agentJournalImports'].forEach(key => {
    const localRows = Array.isArray(next[key]) ? next[key] : [];
    const serverRows = Array.isArray(server[key]) ? server[key] : [];
    const seen = new Set(localRows.map(item => typeof item === 'string' ? item : item && item.sourceId).filter(Boolean));
    next[key] = localRows.concat(serverRows.filter(item => {
      const id = typeof item === 'string' ? item : item && item.sourceId;
      return id && !seen.has(id);
    })).slice(0, 1000);
  });
  return next;
}

// Ledger text starting with a formula character is stored as plain text; numbers pass through.
function sheetCell_(value) {
  return typeof value === 'string' && /^[=+\-@\t\r]/.test(value) ? "'" + value : value;
}

// Only ticker characters may be placed inside a formula string.
function formulaTicker_(ticker) {
  const text = String(ticker || '').trim();
  return /^[A-Za-z0-9.:^_-]{1,30}$/.test(text) ? text : '';
}

function updateVisibleSheets(ss, data) {
  if (!data || !data.stocks) return;

  function syncToSheet(sheetName, accountName) {
    const sheet = ss.getSheetByName(sheetName);
    if (!sheet) return;

    const stocks = data.stocks.filter(s => s.acct === accountName);
    let lastRow  = sheet.getLastRow();
    if (lastRow < 2) return;

    const appStockNames = stocks.map(s => s.name.replace(/\s+/g, ' ').trim());

    // 1. 삭제 로직
    let sumRow = -1;
    const totalRows = sheet.getLastRow();
    const allA      = sheet.getRange(1, 1, totalRows, 1).getValues();
    for (let i = 0; i < allA.length; i++) {
      if (String(allA[i][0]).includes('【 집계 】')) { sumRow = i + 1; break; }
    }

    if (sumRow > 2) {
      const fontWeights = sheet.getRange(1, 1, totalRows, 1).getFontWeights();
      const nameRows = [];
      for (let r = 1; r < sumRow - 1; r++) {
        if (fontWeights[r][0] === 'bold') {
          const val = String(allA[r][0]).trim();
          if (val && !val.includes('💵 현금')) nameRows.push(r + 1);
        }
      }
      for (let ni = nameRows.length - 1; ni >= 0; ni--) {
        const row       = nameRows[ni];
        const cellValue = String(sheet.getRange(row, 1).getValue()).replace(/\s+/g, ' ').trim();
        if (!appStockNames.includes(cellValue)) sheet.deleteRows(row, 2);
      }
    }

    // 2. 기존 종목 업데이트
    lastRow = sheet.getLastRow();
    const values        = sheet.getRange(2, 1, lastRow - 1, 2).getValues();
    const existingNames = [];

    for (let i = 0; i < values.length; i += 2) {
      const rowName = String(values[i][0]).trim();
      if (rowName && !rowName.includes('💵 현금'))
        existingNames.push(rowName.replace(/\s+/g, ' ').trim());

      if (rowName.includes('💵 현금')) {
        let cashAmt = 0;
        if (accountName === '메리츠증권' && data.cash && data.cash['메리츠증권'])
          cashAmt = data.cash['메리츠증권']['USD'];
        else if (accountName === 'ISA' && data.cash && data.cash['ISA'])
          cashAmt = data.cash['ISA']['KRW'];
        sheet.getRange(i + 2, 3).setValue(sheetCell_(cashAmt));
        sheet.getRange(i + 3, 2).setValue(sheetCell_(cashAmt));
        continue;
      }

      const stock = stocks.find(s =>
        s.name.replace(/\s+/g, ' ').trim() === rowName.replace(/\s+/g, ' ').trim()
      );
      if (stock) {
        if (values[i][1] !== stock.qty) sheet.getRange(i + 2, 2).setValue(sheetCell_(stock.qty));
        if (values[i + 1] && values[i + 1][0] !== (stock.tag || ''))
          sheet.getRange(i + 3, 1).setValue(sheetCell_(stock.tag || ''));
        if (values[i + 1] && values[i + 1][1] !== stock.avg)
          sheet.getRange(i + 3, 2).setValue(sheetCell_(stock.avg));
        const ticker = formulaTicker_(stock.ticker);
        if (ticker) {
          // KRX 6자리 티커도 GOOGLEFINANCE 수식을 그대로 둔다 — updateKrxPrices()가
          // 매 요청마다 네이버 시세로 값을 덮어쓰고, GOOGLEFINANCE는 안전망(폴백)으로 남는다.
          const prefix = (accountName === 'ISA') ? 'KRX:' : '';
          sheet.getRange(i + 2, 3).setFormula(
            `=IFERROR(GOOGLEFINANCE("${prefix}${ticker}"),${Number(stock.cur) || 0})`
          );
        }
      }
    }

    // 3. 신규 종목 추가
    const newStocks = stocks.filter(s =>
      !existingNames.includes(s.name.replace(/\s+/g, ' ').trim())
    );
    if (newStocks.length > 0) {
      sumRow = -1;
      const currentA = sheet.getRange(1, 1, sheet.getLastRow(), 1).getValues();
      for (let i = 0; i < currentA.length; i++) {
        if (String(currentA[i][0]).includes('【 집계 】')) { sumRow = i + 1; break; }
      }

      if (sumRow > 2) {
        newStocks.forEach(stock => {
          sheet.insertRowsBefore(sumRow, 2);
          sheet.getRange(sumRow, 1, 2, 5).clearContent().clearFormat();

          sheet.getRange(sumRow,     1, 1, 5).setBackground('#FFFFFF');
          sheet.getRange(sumRow + 1, 1, 1, 5).setBackground('#F1F5F9');

          sheet.getRange(sumRow, 1).setValue(sheetCell_(stock.name)).setFontWeight('bold');
          sheet.getRange(sumRow, 2).setValue(sheetCell_(stock.qty));

          const ticker = formulaTicker_(stock.ticker);
          if (ticker) {
            const prefix = (accountName === 'ISA') ? 'KRX:' : '';
            sheet.getRange(sumRow, 3).setFormula(
              `=IFERROR(GOOGLEFINANCE("${prefix}${ticker}"),${Number(stock.cur) || 0})`
            );
          } else {
            sheet.getRange(sumRow, 3).setValue(0);
          }

          sheet.getRange(sumRow, 4).setFormula(`=B${sumRow}*C${sumRow}`);
          sheet.getRange(sumRow, 5).setFormula(`=D${sumRow}-(B${sumRow}*B${sumRow + 1})`);

          sheet.getRange(sumRow + 1, 1).setValue(sheetCell_(stock.tag || '')).setFontColor('#6B7280').setFontStyle('italic');
          sheet.getRange(sumRow + 1, 2).setValue(sheetCell_(stock.avg));
          sheet.getRange(sumRow + 1, 3).setFormula(
            `=IF(B${sumRow + 1}=0,0,(C${sumRow}/B${sumRow + 1}-1))`
          );
          sheet.getRange(sumRow + 1, 4).setValue('');
          sheet.getRange(sumRow + 1, 5).setValue('');

          const isWon = (accountName === 'ISA');
          sheet.getRange(sumRow,     3).setNumberFormat(isWon ? '₩#,##0' : '$#,##0.00');
          sheet.getRange(sumRow,     4).setNumberFormat(isWon ? '₩#,##0' : '$#,##0.00');
          sheet.getRange(sumRow,     5).setNumberFormat(isWon ? '₩#,##0' : '$#,##0.00');
          sheet.getRange(sumRow + 1, 2).setNumberFormat(isWon ? '₩#,##0' : '$#,##0.00');
          sheet.getRange(sumRow + 1, 3).setNumberFormat('0.00%');
          sheet.getRange(sumRow + 1, 4).setNumberFormat('0.00%');
          sheet.setRowHeight(sumRow,     22);
          sheet.setRowHeight(sumRow + 1, 19);

          sumRow += 2;
        });
      }
    }
  }

  syncToSheet('메리츠증권', '메리츠증권');
  syncToSheet('ISA', 'ISA');

  // ✅ 행 삽입/삭제로 깨진 합계 공식 재설정
  fixSumFormula(ss.getSheetByName('메리츠증권'));
  fixSumFormula(ss.getSheetByName('ISA'));
}

// ─────────────────────────────────────────────
// 📷 에이전트 스크린샷 거래 반영 규칙
// (GAS 의존성 없음 — Node로 단위 테스트 가능. Google 로그인/OAuth 불필요,
//  AGENT_IMPORT_TOKEN 스크립트 속성 하나로만 인증한다)
// ─────────────────────────────────────────────
const AGENT_ACCOUNT_CURRENCY = { '메리츠증권': 'USD', ISA: 'KRW' };
const AGENT_TRANSACTION_TYPES = ['buy', 'sell', 'cash_in', 'cash_out'];

function agentPositiveNumber(value, field) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) throw new Error(`${field} 값이 올바르지 않습니다.`);
  return number;
}

function agentSafeText(value, field, maxLength, pattern) {
  if (typeof value !== 'string') throw new Error(`${field} 값이 올바르지 않습니다.`);
  const text = value.trim();
  if (!text || text.length > maxLength || /[<>"'\u0000-\u001F]/.test(text) || /^[=+\-@]/.test(text) || (pattern && !pattern.test(text))) {
    throw new Error(`${field} 값이 올바르지 않습니다.`);
  }
  return text;
}

function validateAgentTransaction(transaction) {
  if (!transaction || typeof transaction !== 'object') throw new Error('거래 데이터가 없습니다.');
  const sourceId = agentSafeText(transaction.sourceId, 'sourceId', 200, /^[A-Za-z0-9|:._+-]+$/);
  if (!AGENT_TRANSACTION_TYPES.includes(transaction.type)) throw new Error('지원하지 않는 거래 유형입니다.');
  if (!AGENT_ACCOUNT_CURRENCY[transaction.account]) throw new Error('지원하지 않는 계좌입니다.');
  if (transaction.currency !== AGENT_ACCOUNT_CURRENCY[transaction.account]) throw new Error('계좌 통화가 맞지 않습니다.');
  const tradedAt = agentSafeText(transaction.tradedAt, '체결시각', 40, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/);
  if (Number.isNaN(new Date(tradedAt).getTime())) throw new Error('체결시각이 올바르지 않습니다.');

  const normalized = {
    ...transaction,
    sourceId,
    tradedAt,
    ticker: transaction.ticker === undefined ? undefined : agentSafeText(transaction.ticker, 'ticker', 15, /^(?:[A-Z][A-Z0-9.-]{0,14}|\d{6})$/),
    name: transaction.name === undefined ? undefined : agentSafeText(transaction.name, 'name', 100),
    memo: transaction.memo === undefined || transaction.memo === null || transaction.memo === '' ? '' : agentSafeText(transaction.memo, 'memo', 500),
    qty: transaction.qty === undefined ? undefined : agentPositiveNumber(transaction.qty, '수량'),
    price: transaction.price === undefined ? undefined : agentPositiveNumber(transaction.price, '단가'),
    amount: transaction.amount === undefined ? undefined : agentPositiveNumber(transaction.amount, '금액'),
    fee: transaction.fee === undefined || transaction.fee === null ? 0 : Number(transaction.fee)
  };
  if (!Number.isFinite(normalized.fee) || normalized.fee < 0) throw new Error('수수료 값이 올바르지 않습니다.');
  if (normalized.type === 'buy' || normalized.type === 'sell') {
    if (!normalized.ticker || !normalized.name) throw new Error('종목명과 티커가 필요합니다.');
    if (!normalized.qty || !normalized.price) throw new Error('수량과 단가가 필요합니다.');
  } else if (!normalized.amount) {
    throw new Error('현금 거래에는 금액이 필요합니다.');
  }
  return normalized;
}

function applyAgentTransaction(state, transaction) {
  const tx = validateAgentTransaction(transaction);
  const next = JSON.parse(JSON.stringify(state || {}));
  next.stocks = Array.isArray(next.stocks) ? next.stocks : [];
  next.txns = Array.isArray(next.txns) ? next.txns : [];
  next.cashTxns = Array.isArray(next.cashTxns) ? next.cashTxns : [];
  next.agentImports = Array.isArray(next.agentImports) ? next.agentImports : [];
  next.cash = next.cash || {};
  next.cash[tx.account] = next.cash[tx.account] || { USD: 0, KRW: 0 };
  if (next.agentImports.some(item => (typeof item === 'string' ? item : item.sourceId) === tx.sourceId)) {
    return { state: next, duplicate: true };
  }

  const cash = Number(next.cash[tx.account][tx.currency]) || 0;
  const now = new Date().toISOString();
  if (tx.type === 'buy' || tx.type === 'sell') {
    let stock = next.stocks.find(item => item.acct === tx.account && item.ticker === tx.ticker);
    if (tx.type === 'buy' && !stock) {
      const id = next.stocks.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0) + 1;
      stock = { id, name: tx.name, ticker: tx.ticker, acct: tx.account, curr: tx.currency, qty: 0, avg: 0, cur: tx.price, tag: '' };
      next.stocks.push(stock);
    }
    if (!stock) throw new Error('매도할 보유 종목을 찾을 수 없습니다.');
    if (stock.curr !== tx.currency) throw new Error('보유 종목 통화가 거래 통화와 다릅니다.');

    const gross = tx.qty * tx.price;
    let cashChange;
    let pnl = 0;
    if (tx.type === 'buy') {
      const totalCost = gross + tx.fee;
      if (cash < totalCost) throw new Error('현금이 부족합니다.');
      const oldQty = Number(stock.qty) || 0;
      stock.qty = oldQty + tx.qty;
      stock.avg = (oldQty * (Number(stock.avg) || 0) + totalCost) / stock.qty;
      stock.cur = tx.price;
      cashChange = -totalCost;
    } else {
      if (tx.qty > Number(stock.qty)) throw new Error('보유수량을 초과했습니다.');
      pnl = (tx.price - Number(stock.avg || 0)) * tx.qty - tx.fee;
      stock.qty = Number(stock.qty) - tx.qty;
      stock.cur = tx.price;
      cashChange = gross - tx.fee;
    }
    next.cash[tx.account][tx.currency] = cash + cashChange;
    next.txns.unshift({
      id: Date.now(), stockId: stock.id, name: stock.name, acct: tx.account, curr: tx.currency,
      mode: tx.type, qty: tx.qty, price: tx.price, fee: tx.fee, pnl, cashChange,
      source: 'agent', sourceId: tx.sourceId, tradedAt: tx.tradedAt,
      date: tx.tradedAt.slice(0, 10), time: tx.tradedAt.slice(11, 19), memo: tx.memo || ''
    });
  } else {
    const direction = tx.type === 'cash_in' ? 1 : -1;
    if (direction < 0 && cash < tx.amount) throw new Error('현금이 부족합니다.');
    next.cash[tx.account][tx.currency] = cash + direction * tx.amount;
    next.cashTxns.unshift({
      id: Date.now(), acct: tx.account, curr: tx.currency, mode: direction > 0 ? 'in' : 'out',
      amount: tx.amount, memo: tx.memo || '', source: 'agent', sourceId: tx.sourceId,
      tradedAt: tx.tradedAt, date: tx.tradedAt.slice(0, 10), time: tx.tradedAt.slice(11, 19)
    });
  }
  next.agentImports.unshift({ sourceId: tx.sourceId, processedAt: now });
  next.agentImports = next.agentImports.slice(0, 1000);
  next.updatedAt = now;
  return { state: next, duplicate: false };
}

function handleAgentApply(state, payload, expectedToken) {
  if (!expectedToken || !payload || payload.token !== expectedToken) return { success: false, error: 'unauthorized' };
  try {
    const result = applyAgentTransaction(state, payload.transaction);
    return { success: true, duplicate: result.duplicate, state: result.state };
  } catch (error) {
    return { success: false, error: error.message || String(error) };
  }
}

const AGENT_JOURNAL_CATEGORIES = ['buy_thesis', 'sell_thesis', 'news', 'thought', 'earnings', 'etc'];
function validateAgentJournal(journal, state) {
  if (!journal || typeof journal !== 'object') throw new Error('일지 데이터가 없습니다.');
  const sourceId = agentSafeText(journal.sourceId, 'sourceId', 200, /^[A-Za-z0-9|:._+-]+$/);
  const category = agentSafeText(journal.category, '일지 분류', 20, /^[a-z_]+$/);
  if (!AGENT_JOURNAL_CATEGORIES.includes(category)) throw new Error('지원하지 않는 일지 분류입니다.');
  const content = agentSafeText(journal.content, '일지 내용', 5000);
  const createdAt = agentSafeText(journal.createdAt, '작성시각', 40, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/);
  if (Number.isNaN(new Date(createdAt).getTime())) throw new Error('작성시각이 올바르지 않습니다.');
  const ticker = journal.ticker === undefined || journal.ticker === null || journal.ticker === '' ? '' : agentSafeText(journal.ticker, 'ticker', 15, /^(?:[A-Z][A-Z0-9.-]{0,14}|\d{6})$/);
  const stocks = Array.isArray(state && state.stocks) ? state.stocks : [];
  const stock = ticker ? stocks.find(item => item && item.ticker === ticker) : null;
  if (ticker && !stock) throw new Error('일지 대상 보유 종목을 찾을 수 없습니다.');
  return { sourceId, category, content, createdAt, stock };
}
function applyAgentJournal(state, journal) {
  const entry = validateAgentJournal(journal, state);
  const next = JSON.parse(JSON.stringify(state || {}));
  next.journal = Array.isArray(next.journal) ? next.journal : [];
  next.agentJournalImports = Array.isArray(next.agentJournalImports) ? next.agentJournalImports : [];
  if (next.agentJournalImports.some(item => (typeof item === 'string' ? item : item && item.sourceId) === entry.sourceId)) return { state: next, duplicate: true };
  const stock = entry.stock;
  next.journal.unshift({ id: Date.now(), stockId: stock ? stock.id : null, stockName: stock ? stock.name : '', category: entry.category, content: entry.content, date: entry.createdAt.slice(0, 10), time: entry.createdAt.slice(11, 19), source: 'agent', sourceId: entry.sourceId, createdAt: entry.createdAt });
  next.agentJournalImports.unshift({ sourceId: entry.sourceId, processedAt: new Date().toISOString() });
  next.agentJournalImports = next.agentJournalImports.slice(0, 1000);
  next.updatedAt = new Date().toISOString();
  return { state: next, duplicate: false };
}
function handleAgentJournal(state, payload, expectedToken) {
  if (!expectedToken || !payload || payload.token !== expectedToken) return { success: false, error: 'unauthorized' };
  try {
    const result = applyAgentJournal(state, payload.journal);
    return { success: true, duplicate: result.duplicate, state: result.state };
  } catch (error) {
    return { success: false, error: error.message || String(error) };
  }
}
