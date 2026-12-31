// Pure presentation helpers. Rows are supplied by the existing valuation adapter.
export function filterHoldings(rows,query=''){
 const needle=query.trim().toLocaleLowerCase('ko-KR');
 return rows.filter(({s})=>!needle||[s.name,s.ticker,s.acct].some(v=>String(v||'').toLocaleLowerCase('ko-KR').includes(needle)));
}
export function returnPercent(row){return row.pnlKRW!==null&&row.costKRW>0?row.pnlKRW/row.costKRW*100:null;}
// Sort choices: label, key, direction.
export const HOLDING_SORTS={eval:['금액 큰 순','value','desc'],pct:['수익률 높은 순','return','desc'],pctAsc:['수익률 낮은 순','return','asc'],name:['이름순','name','asc']};
export function sortHoldings(rows,key='value',direction='desc'){
 const value=r=>key==='name'?r.s.name||'':key==='account'?r.s.acct||'':key==='return'?returnPercent(r):r.valueKRW;
 return [...rows].sort((a,b)=>{const x=value(a),y=value(b);if(x==null||y==null)return x==null?(y==null?0:1):-1;const cmp=typeof x==='string'?x.localeCompare(y,'ko-KR'):x-y;return direction==='asc'?cmp:-cmp;});
}
