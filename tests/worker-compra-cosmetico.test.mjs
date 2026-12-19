import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {criarPlanejadorCosmeticoLaboratorio} from '../worker-pagamentos/compra-cosmetico-laboratorio.mjs';
const window={};
for(const file of ['js/economy-data.js','js/kitchen-data.js'])vm.runInNewContext(readFileSync(file,'utf8'),{window});
const eco=window.GV_ECO,cap=window.GV_KITCHEN.EFFECT_CAPS.shop_discount.cap;
const plan=criarPlanejadorCosmeticoLaboratorio({cosmeticos:eco.COSMETICS,molduras:eco.CARD_COSMETICS,limiteDesconto:cap});
const item=eco.COSMETICS[0],frame=eco.CARD_COSMETICS[0],now=1700000000000;
const estado={gold:10000,cosmetics:[],buffs:[]};
test('catálogo real de preparação preserva fórmulas de cosmético e moldura',()=>{
 assert.equal(eco.COSMETICS.length,1000);assert.equal(cap,0.3);
 const result=plan({estado,id:item.id,agora:now,congelado:false});
 assert.equal(result.gold,estado.gold-item.price);assert.deepEqual(result.cosmetics,[item.id]);
 assert.equal(result.ledger.delta,-item.price);assert.equal(estado.gold,10000);assert.deepEqual(estado.cosmetics,[]);
 const card=plan({estado:{...estado,buffs:[{effectId:'shop_discount',value:0.3,expiresAt:now+1}]},id:frame.id,agora:now,congelado:false});
 assert.equal(card.gold,estado.gold-frame.price);
});
test('desconto ativo soma efeitos, respeita teto e ignora efeitos vencidos',()=>{
 const buffs=[{effectId:'shop_discount',value:0.2,expiresAt:now+1},{effectId:'shop_discount',value:0.2,expiresAt:now+2},{effectId:'shop_discount',value:0.3,expiresAt:now}];
 const r=plan({estado:{...estado,buffs},id:item.id,agora:now,congelado:false});
 const price=Math.max(1,Math.floor(item.price*(1-Math.min(0.5,cap))));assert.equal(r.gold,estado.gold-price);
});
test('recusa preço forjado, saldo insuficiente, duplicata, congelamento e dados defeituosos',()=>{
 const base={estado,id:item.id,agora:now,congelado:false};
 for(const changes of [{id:'nao_existe'},{congelado:true},{estado:{...estado,gold:0}},{estado:{...estado,cosmetics:[item.id]}},{estado:{...estado,buffs:[{effectId:'shop_discount',value:Infinity,expiresAt:now+1}]}}])assert.throws(()=>plan({...base,...changes}));
 // A tentativa de acrescentar preço não tem efeito: usa apenas o catálogo injetado.
 assert.equal(plan({...base,price:1}).gold,10000-item.price);
});
test('catálogo é copiado e rejeita colisões e preços inválidos',()=>{
 const items=[{id:'abc',name:'Fictício',price:50}],p=criarPlanejadorCosmeticoLaboratorio({cosmeticos:items,molduras:[],limiteDesconto:0.3});
 items[0].price=1;assert.equal(p({estado:{gold:100,cosmetics:[]},id:'abc',agora:now,congelado:false}).gold,50);
 assert.throws(()=>criarPlanejadorCosmeticoLaboratorio({cosmeticos:items,molduras:items,limiteDesconto:0.3}));
});

test('todos os cosméticos preservam preços atuais para vários descontos válidos',()=>{
 for(const c of eco.COSMETICS)for(const discount of [0,0.1,0.2,0.3]){
  const buffs=discount?[{effectId:'shop_discount',value:discount,expiresAt:now+1}]:[];
  const r=plan({estado:{gold:100000,cosmetics:[],buffs},id:c.id,agora:now,congelado:false});
  assert.equal(r.gold,100000-Math.max(1,Math.floor(c.price*(1-Math.min(0.5,Math.min(cap,discount))))),c.id);
 }
});
