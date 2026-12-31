import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const views=readFileSync(new URL('../src/views.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../src/styles.css',import.meta.url),'utf8');

test('drawer holds only actions on a phone and never repeats holdings or totals',()=>{
  const drawer=views.slice(views.indexOf('export function mkTabs()'),views.indexOf('// Gain and return for a period'));
  for(const id of ['btnAdd','btnShot','btnSettings','btnAnalysisCopy','btnAnalysisCsv'])assert.ok(drawer.includes(id),id);
  assert.doesNotMatch(drawer,/holdingCards|총자산|<details/);
  assert.match(css,/@media\(max-width:899px\)\{\.drawer-nav\{display:none\}/);
});
