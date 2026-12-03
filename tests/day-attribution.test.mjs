import test from 'node:test';
import assert from 'node:assert/strict';
import {calcDayAttribution} from '../src/intelligence.js';

const snaps=[
  {date:'2026-12-02',rate:1000,totalKRW:300,byStock:{A:100,B:200,C:50}},
  {date:'2026-12-03',rate:1000,totalKRW:300,byStock:{A:300,B:210}}
];

test('buys and sells between snapshots are not counted as price change',()=>{
  const txns=[
    {name:'A',mode:'buy',qty:1,price:0.2,curr:'USD',date:'2026. 12. 3.'},
    {name:'C',mode:'sell',qty:1,price:50,curr:'KRW',date:'2026-12-03'},
    {name:'B',mode:'buy',qty:1,price:999,curr:'KRW',date:'2026. 12. 2.'}
  ];
  const r=Object.fromEntries(calcDayAttribution(snaps,txns).rows.map(x=>[x.name,x.change]));
  assert.deepEqual(r,{A:0,B:10,C:0});
});

test('snapshot flowByStock is used when present',()=>{
  const s=[snaps[0],{...snaps[1],flowByStock:{A:200,C:-50}}];
  const r=Object.fromEntries(calcDayAttribution(s,[]).rows.map(x=>[x.name,x.change]));
  assert.deepEqual(r,{A:0,B:10,C:0});
});

test('without txns behaves as before',()=>{
  const r=Object.fromEntries(calcDayAttribution(snaps).rows.map(x=>[x.name,x.change]));
  assert.deepEqual(r,{A:200,B:10,C:-50});
});
