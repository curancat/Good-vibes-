/** Compara cenário determinístico e restrito, sem rega nem efeitos. */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const window={};vm.runInNewContext(readFileSync('js/kitchen-data.js','utf8'),{window});const KIN=window.GV_KITCHEN,now=1700000000000;
const src=readFileSync('js/app.js','utf8'),start=src.indexOf('async function farmHarvest(idx) {'),end=src.indexOf('async function farmHarvestAll(',start);assert.ok(start>=0&&end>start);
test('colheita sem rega e bônus gera três ingredientes de qualidade 1 em todas as culturas',async()=>{
 for(const crop of KIN.FARM_CROPS){
  const state={food:{'outro@2':4},farm:{unlocked:6,plots:[{crop:crop.id,plantedAt:now-crop.growSec*1000,water:0},...Array(23).fill(null)]}};
  const ctx={economyState:state,KIN,Date:{now:()=>now},farmStateOf:()=>({unlocked:state.farm.unlocked,plots:[...state.farm.plots]}),farmGrowMsNow:c=>c.growSec*1000,farmQualityBump:q=>q,FARM_PLOT_YIELD:q=>2+q,buffValue:()=>0,foodKeyOf:(id,q)=>`${id}@${q}`,saveEconomy:async patch=>Object.assign(state,patch),vibrate:()=>{},showToast:()=>{},starStr:()=>''};
  vm.runInNewContext(src.slice(start,end)+'\nthis.run=farmHarvest;',ctx);await ctx.run(0);
  assert.equal(state.farm.plots[0],null,crop.id);assert.equal(state.food[`${crop.id}@1`],3,crop.id);assert.equal(state.food['outro@2'],4,crop.id);
 }
});
