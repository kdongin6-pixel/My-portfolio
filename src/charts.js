// ═══════════════════════════════════════════
// 차트 (수익률 / 추이) — Chart.js는 CDN 전역
// ═══════════════════════════════════════════
import {S} from './state.js';
import {fK,fP} from './helpers.js';
import {amountsHidden} from './privacy.js';
import {displayKst} from './portfolio-read.js';
import {homeSeries} from './home-ui.js';

let _chartInstances=[];
export function destroyCharts(){_chartInstances.forEach(c=>{try{c.destroy();}catch(e){}});_chartInstances=[];}

const INK='#171717',MARKET='#8b8b90',LABEL='#6b6b70',GRID='rgba(23,23,23,.08)',UP='#d6303a',DOWN='#2563c9';
// Writes each line's last value beside its end; close labels are pushed apart.
const endLabels={id:'endLabels',afterDatasetsDraw(chart){
  const {ctx}=chart,ends=chart.data.datasets.map((d,i)=>({d,p:chart.getDatasetMeta(i).data.at(-1)})).filter(e=>e.p).map(e=>({...e,y:e.p.y})).sort((a,b)=>a.y-b.y);
  if(ends.length===2&&ends[1].y-ends[0].y<18){const mid=(ends[0].y+ends[1].y)/2;ends[0].y=mid-9;ends[1].y=mid+9;}
  ctx.save();ctx.textBaseline='middle';
  for(const {d,p,y} of ends){
    ctx.fillStyle=d.borderColor;ctx.beginPath();ctx.arc(p.x,p.y,4,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=d.borderColor===MARKET?LABEL:d.borderColor;ctx.font=`600 13px ${getComputedStyle(document.body).fontFamily}`;ctx.fillText(fP(d.data.at(-1)),p.x+10,y);
  }
  ctx.restore();
}};

export function drawHomeReturn(){
  const ctx=document.getElementById('homeReturn'),series=homeSeries(S);
  if(typeof Chart==='undefined'||!ctx||!series)return;
  const line=(label,data,color,extra)=>({label,data,borderColor:color,backgroundColor:color,borderWidth:2,pointRadius:0,pointHoverRadius:4,tension:0,...extra});
  _chartInstances.push(new Chart(ctx,{type:'line',data:{labels:series.dates.map(d=>`${Number(d.slice(5,7))}.${Number(d.slice(8,10))}`),datasets:[
    line('나',series.mine,INK,{borderWidth:2.5}),
    ...(series.market?[line('S&P 500',series.market,MARKET,{borderWidth:1.5})]:[])
  ]},plugins:[endLabels],options:{responsive:true,maintainAspectRatio:false,layout:{padding:{top:8,right:74}},interaction:{mode:'index',intersect:false},
    plugins:{legend:{display:false},tooltip:{callbacks:{label:c=>`${c.dataset.label} ${fP(c.parsed.y)}`}}},
    scales:{x:{ticks:{color:LABEL,maxTicksLimit:4,maxRotation:0,font:{size:12}},grid:{display:false}},
      y:{ticks:{color:LABEL,maxTicksLimit:4,font:{size:12},callback:v=>v+'%'},border:{display:false},grid:{color:GRID}}}}}));
}

export function drawTrend(){
  if(typeof Chart==='undefined')return;
  let labels,totals,pcts;

  if(S.trendPeriod==="1D"){
    const cutoff24=new Date();cutoff24.setDate(cutoff24.getDate()-1);
    const intra=(S.intradaySnaps||[]).filter(s=>new Date(s.dt)>=cutoff24);
    if(intra.length<2)return;
    labels=intra.map(s=>displayKst(s.dt));
    totals=intra.map(s=>s.totalKRW);
    pcts=intra.map(s=>s.pct);
  }else{
    const now=new Date();
    let cutoff=new Date(0);
    if(S.trendPeriod==="1W"){cutoff=new Date(now);cutoff.setDate(cutoff.getDate()-7);}
    else if(S.trendPeriod==="1M"){cutoff=new Date(now);cutoff.setMonth(cutoff.getMonth()-1);}
    else if(S.trendPeriod==="3M"){cutoff=new Date(now);cutoff.setMonth(cutoff.getMonth()-3);}
    else if(S.trendPeriod==="1Y"){cutoff=new Date(now);cutoff.setFullYear(cutoff.getFullYear()-1);}
    const cutoffStr=cutoff.toISOString().slice(0,10);
    const data=S.snapshots.filter(s=>s.date>=cutoffStr);
    if(!data.length)return;
    labels=data.map(s=>s.date.slice(5));
    totals=data.map(s=>s.totalKRW);
    pcts=data.map(s=>s.pct);
  }

  const ctx1=document.getElementById("trendTotal");
  if(ctx1){
    const _c1=new Chart(ctx1,{type:"line",data:{labels,datasets:[{
      label:"총자산",data:totals,borderColor:INK,backgroundColor:"rgba(23,23,23,.05)",
      fill:true,tension:0,pointRadius:totals.length<=14?3:0,pointHoverRadius:5,borderWidth:2
    }]},options:{
      responsive:true,maintainAspectRatio:false,
      plugins:{legend:{display:false},tooltip:{callbacks:{label:c=>amountsHidden()?'•••':`₩${fK(c.parsed.y)}`}}},
      scales:{
        x:{ticks:{color:LABEL,maxTicksLimit:4,maxRotation:0,font:{size:12}},grid:{display:false}},
        y:{ticks:{color:LABEL,font:{size:12},maxTicksLimit:5,callback:v=>amountsHidden()?'':v>=1e8?(v/1e8).toFixed(2)+"억":Math.round(v/1e4).toLocaleString("ko-KR")+"만"},grid:{color:GRID}}
      }
    }});
    _chartInstances.push(_c1);
  }

  const ctx2=document.getElementById("trendPct");
  if(ctx2){
    const _c2=new Chart(ctx2,{type:"line",data:{labels,datasets:[{
      label:"수익률",data:pcts,
      borderColor:ctx=>{const v=ctx.parsed?.y;return v>=0?UP:DOWN;},
      segment:{borderColor:c=>(c.p1.parsed.y>=0?UP:DOWN)},
      backgroundColor:"rgba(214,48,58,.1)",
      fill:{target:"origin",above:"rgba(214,48,58,.1)",below:"rgba(37,99,201,.1)"},
      tension:0,pointRadius:totals.length<=14?3:0,pointHoverRadius:5,borderWidth:2
    }]},options:{
      responsive:true,maintainAspectRatio:false,
      plugins:{legend:{display:false},tooltip:{callbacks:{label:c=>fP(c.parsed.y)}}},
      scales:{
        x:{ticks:{color:LABEL,maxTicksLimit:4,maxRotation:0,font:{size:12}},grid:{display:false}},
        y:{ticks:{color:LABEL,font:{size:12},maxTicksLimit:5,callback:v=>v.toFixed(1)+"%"},border:{display:false},grid:{color:GRID}}
      }
    }});
    _chartInstances.push(_c2);
  }
}
