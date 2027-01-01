// Allocation screen: bar width is the share of all assets, height is the return, so area reads as money made.
import {S} from './state.js';
import {valuation} from './portfolio-read.js';
import {valuationCashKRW} from './settlement-value.js';
import {esc,escName} from './holdings-ui.js';

const GROUPS=[['USD','달러 주식','--mark-1'],['KRW','원화 주식','--mark-2'],['CASH','현금','--mark-3']];
const W=350,UP=150,DOWN=84,TOP=26,BASE=TOP+UP;
const sign=n=>n>0?'+':n<0?'−':'';
const tone=n=>n>0?'pos':n<0?'neg':'';
const won=n=>Math.abs(n)>=1e4?`${sign(n)}${Math.round(Math.abs(n)/1e4).toLocaleString('ko-KR')}만원`:`${sign(n)}${Math.round(Math.abs(n)).toLocaleString('ko-KR')}원`;
const textWidth=(text,size)=>[...text].reduce((a,c)=>a+(c.charCodeAt(0)>255?size*.92:size*.62),0);

export function allocation(state){
  const cash=Math.max(0,valuationCashKRW(state,'전체')),rows=valuation(state.stocks||[],state.rate).rows.filter(r=>r.valueKRW>0);
  const total=rows.reduce((a,r)=>a+r.valueKRW,cash);
  if(!(total>0))return {total:0,groups:[]};
  const item=(name,list,extra)=>{
    const value=list.reduce((a,r)=>a+r.valueKRW,0),known=list.filter(r=>r.pnlKRW!==null&&r.costKRW>0),cost=known.reduce((a,r)=>a+r.costKRW,0),pnl=known.reduce((a,r)=>a+r.pnlKRW,0);
    return {name,value,share:value/total*100,pnl:cost>0?pnl:null,pct:cost>0?pnl/cost*100:null,...extra};
  };
  const byTag=state.wMode==='tag';
  const groups=GROUPS.map(([key,label,color])=>{
    const list=rows.filter(r=>r.s.curr===key),tags=new Map();
    if(byTag)list.forEach(r=>{const t=r.s.tag||'태그 없음';tags.set(t,[...(tags.get(t)||[]),r]);});
    const items=key==='CASH'?(cash>0?[{name:'현금',value:cash,share:cash/total*100,pnl:null,pct:null,cash:true}]:[])
      :byTag?[...tags].map(([name,l])=>item(name,l,{})):list.map(r=>item(r.s.name,[r],{id:r.s.id,ticker:r.s.ticker}));
    items.sort((a,b)=>b.value-a.value);
    return {label,color,items,share:items.reduce((a,i)=>a+i.share,0)};
  }).filter(g=>g.items.length);
  return {total,groups};
}

// The longest label that fits under a bar; narrow bars are read in the list below.
function barLabel(item,width){
  const name=item.name.replace(/\s*(액티브|ETF)\b.*$/,'').trim()||item.name;
  return [name,/^[A-Z.]{1,5}$/.test(item.ticker||'')?item.ticker:'',name.split(' ')[0]].find(t=>t&&textWidth(t,12)<=width-2)||'';
}

function chart(groups){
  const items=groups.flatMap(g=>g.items),pcts=items.map(i=>i.pct??0);
  const scale=Math.min(UP/Math.max(1,...pcts),DOWN/Math.max(1,...pcts.map(p=>-p)));
  const ticksY=BASE+Math.max(24,Math.max(0,...pcts.map(p=>-p))*scale+28);
  let x=0;const bars=items.map(i=>{
    const w=i.share/100*W,left=x+Math.min(1,w/4),width=Math.max(.5,w-Math.min(2,w/2)),mid=x+w/2;x+=w;
    if(i.pct===null)return null;
    const up=i.pct>=0,h=Math.max(2.5,Math.abs(i.pct)*scale);
    return {i,w,left,width,mid,up,h,y:up?BASE-h:BASE,labels:''};
  }).filter(Boolean);
  const boxes=bars.map(b=>({x1:b.left,x2:b.left+b.width,y1:b.y,y2:b.y+b.h}));
  // Biggest share x return first; a label that would cover a bar or another label is left to the list below.
  const place=(b,text,y,size,cls)=>{
    const half=textWidth(text,size)/2,mid=Math.min(W-half,Math.max(half,b.mid)),box={x1:mid-half,x2:mid+half,y1:y-size,y2:y+3};
    if(!text||boxes.some(o=>box.x1<o.x2&&box.x2>o.x1&&box.y1<o.y2&&box.y2>o.y1))return;
    boxes.push(box);b.labels+=`<text${cls} x="${mid.toFixed(2)}" y="${y.toFixed(2)}">${esc(text)}</text>`;
  };
  [...bars].sort((a,b)=>b.w*b.h-a.w*a.h).forEach(b=>{
    place(b,barLabel(b.i,b.w),b.up?BASE+17:BASE-8,12,'');
    if(b.w>=10)place(b,`${sign(b.i.pct)}${Math.abs(b.i.pct).toFixed(1)}%`,b.up?b.y-7:b.y+b.h+16,13,' class="pct"');
  });
  const rect=(b,y,h,cls)=>`<rect${cls} x="${b.left.toFixed(2)}" y="${y.toFixed(2)}" width="${b.width.toFixed(2)}" height="${h.toFixed(2)}"/>`;
  const shapes=bars.map(b=>`<g class="${b.i.pct===0?'flat':b.up?'up':'down'}"${b.i.id===undefined?'':` data-detail="${esc(b.i.id)}"`}><title>${escName(b.i.name)} 비중 ${b.i.share.toFixed(1)}%, 수익률 ${sign(b.i.pct)}${Math.abs(b.i.pct).toFixed(1)}%</title>${rect(b,b.y,b.h,' class="fill"')}${rect(b,b.up?b.y:b.y+b.h-2.5,2.5,'')}${b.labels}</g>`).join('');
  let edge=0;const ends=groups.map(g=>edge+=g.share);
  const ticks=[...Array(100)].map((_,n)=>`<rect x="${(n*3.5+.5).toFixed(1)}" y="${ticksY.toFixed(1)}" width="2.5" height="20" style="fill:var(${groups[Math.max(0,ends.findIndex(e=>n+.5<=e+1e-6))].color})"/>`).join('');
  return `<svg class="alloc-chart" viewBox="0 0 ${W} ${(ticksY+20).toFixed(1)}" role="img" aria-label="종목별 비중과 수익률. 아래 목록에 같은 값이 있어요."><path d="M0 ${BASE}H${W}"/>${shapes}${ticks}</svg>`;
}

export function allocationHtml(state=S){
  const {groups}=allocation(state),byTag=state.wMode==='tag';
  const toggle=`<div class="filters" role="group" aria-label="묶는 방법">${[['stock','종목별'],['tag','태그별']].map(([id,label])=>`<button type="button" class="flt ${byTag===(id==='tag')?'on':''}" data-wmode="${id}" aria-pressed="${byTag===(id==='tag')}">${label}</button>`).join('')}</div>`;
  if(!groups.length)return `${toggle}<p class="empty">보유 종목이 없어요</p>`;
  const row=(g,i)=>{const tag=i.id===undefined?'div':'button';return `<${tag} class="alloc-row"${i.id===undefined?'':` type="button" data-detail="${esc(i.id)}"`}><i style="background:var(${g.color})"></i><span class="alloc-name">${escName(i.name)}</span><span class="alloc-share">${i.share.toFixed(1)}%</span><span class="alloc-pnl ${tone(i.pnl??0)}">${i.pnl===null?(i.cash?'–':'원가 모름'):won(i.pnl)}</span></${tag}>`;};
  return `${toggle}<section class="alloc paper-nums"><h2>어디서 벌고 있나 <small>폭은 비중, 높이는 수익률</small></h2>${chart(groups)}
    <p class="alloc-key">${groups.map(g=>`<span><i style="background:var(${g.color})"></i>${g.label} <b>${g.share.toFixed(1)}%</b></span>`).join('')}</p>
    ${groups.map(g=>`<div class="alloc-group" role="group" aria-label="${g.label}">${g.items.map(i=>row(g,i)).join('')}</div>`).join('')}</section>`;
}
