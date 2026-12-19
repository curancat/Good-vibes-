/** Paridade em cenários escolhidos. Não prova integridade de ingredientes reais. */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {planejarIngredientesCozinhaLaboratorio as planejar} from '../worker-pagamentos/ingredientes-cozinha-laboratorio.mjs';
const window={};vm.runInNewContext(readFileSync('js/kitchen-data.js','utf8'),{window});const dishes=window.GV_KITCHEN.KITCHEN_DISHES;
const src=readFileSync('js/app.js','utf8'),start=src.indexOf('function consumeForDish(dish) {'),end=src.indexOf('function startKitchenCook(',start);assert.ok(start>=0&&end>start);
const plain=x=>JSON.parse(JSON.stringify(x));
test('reproduz a seleção de ingredientes e qualidade do app nas receitas atuais',()=>{
 for(const dish of dishes)for(const roll of [0,0.5,0.999])for(const bonusQualidade of [0,0.3]){
  const food={'outro@2':3};for(const ing of dish.ingredients){food[`${ing.id}@1`]=Math.floor(ing.qty/3);food[`${ing.id}@2`]=Math.ceil(ing.qty/3);food[`${ing.id}@3`]=ing.qty;}
  const math=Object.create(Math);math.random=()=>roll;
  const ctx={economyState:{food},Math:math,foodKeyOf:(id,q)=>`${id}@${q}`,foodCountAll:id=>[1,2,3].reduce((n,q)=>n+(food[`${id}@${q}`]||0),0),buffValue:()=>bonusQualidade};
  vm.runInNewContext(src.slice(start,end)+'\nthis.run=consumeForDish;',ctx);const actual=plain(ctx.run(dish)),plan=planejar({dish,food,bonusQualidade,sorteio:roll});
  assert.deepEqual(plan,{food:actual.food,qualidade:actual.quality},dish.id);
 }
});
test('rejeita falta de ingrediente, receita duplicada e valores adulterados sem alterar entrada',()=>{
 const dish={ingredients:[{id:'maçã',qty:2}]},food={'maçã@1':1,'maçã@2':0};assert.throws(()=>planejar({dish,food,bonusQualidade:0,sorteio:0}));assert.deepEqual(food,{'maçã@1':1,'maçã@2':0});
 assert.throws(()=>planejar({dish:{ingredients:[{id:'a',qty:1},{id:'a',qty:1}]},food:{'a@1':2},bonusQualidade:0,sorteio:0}));
 assert.throws(()=>planejar({dish,food:{'maçã@1':-1},bonusQualidade:0,sorteio:0}));assert.throws(()=>planejar({dish,food,bonusQualidade:0,sorteio:1}));
});
