// "Hide amounts": money and share counts are replaced on screen, percentages stay. Kept on this device only.
// It works on the finished page, so a screen added later is covered without calling anything.
import {S} from './state.js';
const KEY='pf_hide_amounts',MASK='•••';
export const amountsHidden=()=>{try{return localStorage.getItem(KEY)==='1';}catch{return false;}};
export const setAmountsHidden=on=>localStorage.setItem(KEY,on?'1':'0');

const N='\\d[\\d,]*(?:\\.\\d+)?';
const MONEY=new RegExp([
  `[₩$]\\s?[+\\-−]?${N}(?:\\s?(?:만|억))?`,
  `${N}\\s?(?:만\\s?원|억\\s?원|원|만|억|USD|KRW)`,
  `${N}\\s?주(?!\\s?(?:안|당|일|간|뒤|전|차))`,
  `\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?`
].join('|'),'g');
export function maskText(text,next=''){
  // A figure whose unit sits in the next element, or a small signed gain without a unit.
  if(/^\s*[+\-−]?[\d,.]+\s*$/.test(text)&&(/^\s*원/.test(next)||/^\s*[+\-−]\d/.test(text)))return text.replace(/[\d,.]+/,MASK);
  return text.replace(MONEY,MASK);
}
// Period buttons ("1주"), typed values, market prices and the trades the owner must compare before approving stay readable.
const skip=el=>!el||S.tab==='market'&&!el.closest('.modal-bg')||S.modal?.type==='mirrorPending'&&el.closest('.modal-bg')||el.closest('.flt,.home-periods,.trend-period,textarea,select,script,style');
function maskNode(node){
  if(node.nodeType===3){
    if(skip(node.parentElement))return;
    const out=maskText(node.data,node.nextSibling?.textContent);
    if(out!==node.data)node.data=out;
    return;
  }
  if(node.nodeType!==1||skip(node))return;
  for(const a of ['aria-label','title'])if(node.hasAttribute(a)){const v=node.getAttribute(a),out=maskText(v);if(out!==v)node.setAttribute(a,out);}
  [...node.childNodes].forEach(maskNode);
}
// Runs before the browser paints, so the real amount never flashes.
export function startPrivacy(root){
  new MutationObserver(list=>{if(amountsHidden())for(const m of list){if(m.type==='characterData')maskNode(m.target);else m.addedNodes.forEach(maskNode);}})
    .observe(root,{childList:true,subtree:true,characterData:true});
}
