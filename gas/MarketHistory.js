// Read-only daily history for the market context section. Never touches the sheet or the ledger.
// Hook: return marketHistoryResponse_(data.key) for mode 'market_history', after the SHARED_SECRET check.
const MARKET_HISTORY_YEARS=10;
const MARKET_HISTORY_KEYS={
  USDKRW:{yahoo:'USDKRW=X'},SPX:{yahoo:'^GSPC'},IXIC:{yahoo:'^IXIC'},
  T10Y:{treasury:'10 Yr'},T2Y:{treasury:'2 Yr'}
};
function parseYahooHistory_(body,now){
  const result=body.chart.result[0],zone=result.meta.exchangeTimezoneName;
  const day=d=>Utilities.formatDate(d,zone,'yyyy-MM-dd'),today=day(now),byDate={};
  const closes=result.indicators.quote[0].close;
  result.timestamp.forEach((t,i)=>{
    const date=day(new Date(t*1000)),value=closes[i];
    // Today's bar can still move, so only finished days are kept.
    if(date<today&&Number.isFinite(value)&&value>0)byDate[date]=+value.toFixed(4);
  });
  return Object.keys(byDate).sort().map(date=>[date,byDate[date]]);
}
function parseTreasuryHistory_(csvs,column){
  const byDate={};
  csvs.forEach(csv=>{
    const rows=csv.trim().split(/\r?\n/).map(line=>line.split(',').map(v=>v.replace(/"/g,'').trim()));
    const col=rows[0].indexOf(column);
    if(rows[0][0]!=='Date'||col<0)throw new Error('treasury_format');
    rows.slice(1).forEach(row=>{
      const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(row[0]);
      if(m&&row[col]&&Number.isFinite(Number(row[col])))byDate[m[3]+'-'+m[1]+'-'+m[2]]=Number(row[col]);
    });
  });
  return Object.keys(byDate).sort().map(date=>[date,byDate[date]]);
}
function fetchMarketHistory_(spec){
  const now=new Date(),headers={'User-Agent':'Mozilla/5.0'};
  if(spec.yahoo){
    const res=UrlFetchApp.fetch('https://query1.finance.yahoo.com/v8/finance/chart/'+encodeURIComponent(spec.yahoo)+'?range='+MARKET_HISTORY_YEARS+'y&interval=1d',{muteHttpExceptions:true,headers});
    if(res.getResponseCode()!==200)throw new Error('yahoo_http');
    return parseYahooHistory_(JSON.parse(res.getContentText()),now);
  }
  const last=Number(Utilities.formatDate(now,'America/New_York','yyyy')),years=[];
  for(let y=last-MARKET_HISTORY_YEARS;y<=last;y++)years.push(y);
  const responses=UrlFetchApp.fetchAll(years.map(y=>({url:'https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/'+y+'/all?type=daily_treasury_yield_curve&field_tdr_date_value='+y+'&_format=csv',muteHttpExceptions:true,headers})));
  const csvs=[];
  responses.forEach((res,i)=>{
    const text=res.getResponseCode()===200?res.getContentText():'';
    // Only the current year may be empty (early January); any other gap would draw a false line.
    if(/^"?Date"?,/.test(text))csvs.push(text);
    else if(years[i]!==last)throw new Error('treasury_http');
  });
  return parseTreasuryHistory_(csvs,spec.treasury);
}
function marketHistoryResponse_(key){
  const reply=body=>ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
  if(!Object.prototype.hasOwnProperty.call(MARKET_HISTORY_KEYS,String(key)))return reply({error:'unknown_market_key'});
  const spec=MARKET_HISTORY_KEYS[key],cache=CacheService.getScriptCache(),cacheKey='market-history-v1:'+key;
  try{
    const saved=cache.get(cacheKey);
    if(saved)return reply(JSON.parse(saved));
  }catch(_){}
  try{
    const points=fetchMarketHistory_(spec);
    if(points.length<2)throw new Error('empty_history');
    const body={marketHistory:{key,source:spec.yahoo?'Yahoo Finance':'U.S. Treasury',points}};
    try{cache.put(cacheKey,JSON.stringify(body),21600);}catch(_){}
    return reply(body);
  }catch(_){return reply({error:'market_history_failed'});}
}
