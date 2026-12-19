import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {calcularBonusPresenteLaboratorio as calcular} from '../worker-pagamentos/bonus-presente-laboratorio.mjs';
const window={};vm.runInNewContext(readFileSync(new URL('../js/kitchen-data.js',import.meta.url),'utf8'),{window});
const cap=window.GV_KITCHEN.EFFECT_CAPS,agora=1700000000000;
const efeitos=[{effectId:'gift_gold',value:0.25,expiresAt:agora+1},{effectId:'market_luck',value:0.35,expiresAt:agora+1}];
test('limites usados no experimento correspondem aos dados versionados',()=>{assert.equal(cap.gift_gold.cap,0.5);assert.equal(cap.market_luck.cap,0.5);});
test('fórmula e arredondamento reproduzem cenários do app com bônus confiáveis simulados',()=>{
 for(const tipo of ['normal','job','market'])for(const quantidade of [1,2,31,100,101]){
  const result=calcular({quantidade,tipo,buffs:efeitos,agora}),esperado=Math.floor(quantidade*(0.25+(tipo==='market'?0.35:0)));
  assert.deepEqual(result,{bonus:esperado,total:quantidade+esperado});
 }
});
test('expirados não contam e acúmulo respeita teto',()=>{
 const buffs=[{effectId:'gift_gold',value:0.4,expiresAt:agora+1},{effectId:'gift_gold',value:0.4,expiresAt:agora+1},{effectId:'market_luck',value:0.5,expiresAt:agora},{effectId:'irrelevante'}];
 assert.deepEqual(calcular({quantidade:100,tipo:'market',buffs,agora}),{bonus:50,total:150});
});
test('rejeita dados inválidos e extrapolação',()=>{
 for(const change of [{quantidade:0},{quantidade:0.5},{tipo:'desconhecido'},{buffs:null},{agora:-1},{buffs:[{effectId:'gift_gold',value:-1,expiresAt:agora+1}]},{buffs:[{effectId:'gift_gold',value:NaN,expiresAt:agora+1}]},{quantidade:Number.MAX_SAFE_INTEGER,buffs:efeitos}])assert.throws(()=>calcular({quantidade:100,tipo:'normal',buffs:efeitos,agora,...change}));
});
