// Event calendar: earnings, ex-dividend dates and Fed decisions for held US stocks. Calculations only.
const num=v=>Number.isFinite(Number(v))?Number(v):0;
const clean=t=>String(t||'').trim().toUpperCase();
const isDate=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||'');
export const daysUntil=(date,today)=>Math.round((Date.parse(date)-Date.parse(today))/86400000);

// Server events for stocks still held, with the ledger name and the dividend before tax for the shares held now.
export function heldEvents(state){
  const held=new Map();
  for(const s of state.stocks||[])if(num(s.qty)>0&&s.curr==='USD'&&s.ticker){const k=clean(s.ticker),h=held.get(k)||{name:s.name,id:s.id,qty:0};h.qty+=num(s.qty);held.set(k,h);}
  return (state.eventCalendar?.events||[]).flatMap(e=>{
    if(!isDate(e?.date))return [];
    const h=held.get(clean(e.ticker));
    // Dates from the owner's daily brief carry their own title; the server already merged duplicates.
    if(e.brief)return ['earnings','dividend','fomc','other'].includes(e.type)&&e.title?[{...e,name:String(e.title),...(h?{id:h.id}:{})}]:[];
    if(e.type==='fomc')return [{...e,name:'미국 기준금리 결정'}];
    if(!h||!['earnings','dividend'].includes(e.type))return [];
    return [{...e,name:h.name,id:h.id,...(num(e.amount)>0?{cash:num(e.amount)*h.qty}:{})}];
  }).sort((a,b)=>a.date.localeCompare(b.date)||a.type.localeCompare(b.type)||a.name.localeCompare(b.name));
}
export const upcoming=(events,today,days=14)=>events.filter(e=>{const d=daysUntil(e.date,today);return d>=0&&d<=days;});
// Weeks of a month, Sunday first; null fills the edges.
export function monthGrid(month){
  const [y,m]=month.split('-').map(Number),lead=new Date(Date.UTC(y,m-1,1)).getUTCDay(),count=new Date(Date.UTC(y,m,0)).getUTCDate();
  const cells=[...Array(lead).fill(null),...Array.from({length:count},(_,i)=>`${month}-${String(i+1).padStart(2,'0')}`)];
  while(cells.length%7)cells.push(null);
  return cells;
}
