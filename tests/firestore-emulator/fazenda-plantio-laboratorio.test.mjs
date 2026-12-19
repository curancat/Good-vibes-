/** Somente emulador; dados, autenticação e tempo fictícios. */
import {test,before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readFileSync} from 'node:fs';
import vm from 'node:vm';
import {initializeTestEnvironment,assertFails} from '@firebase/rules-unit-testing';
import {doc,getDoc,setDoc,updateDoc,runTransaction} from 'firebase/firestore';
import {criarSorteioFazendaLaboratorio} from '../../worker-pagamentos/sorteio-fazenda-laboratorio.mjs';
import {criarPlantioFazendaLaboratorio} from '../../worker-pagamentos/fazenda-plantio-laboratorio.mjs';
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8080')throw Error('Somente emulador');
const projectId='demo-good-vibes-rules',now=1700000000000,op='93d092db-33bd-4cd9-92f8-9da1b9b10f7d',op2='70d092db-33bd-4cd9-92f8-9da1b9b10f7d';
const window={};vm.runInNewContext(readFileSync(new URL('../../js/kitchen-data.js',import.meta.url),'utf8'),{window});const culturas=window.GV_KITCHEN.FARM_CROPS;let env;
before(async()=>{env=await initializeTestEnvironment({projectId,firestore:{rules:await new Promise((resolve,reject)=>readFile(new URL('../../firestore.rules',import.meta.url),'utf8',(e,s)=>e?reject(e):resolve(s)))}});});after(async()=>{if(env)await env.cleanup();});
beforeEach(async()=>{await env.clearFirestore();await env.withSecurityRulesDisabled(async c=>setDoc(doc(c.firestore(),'laboratorio_presentes_contas','alice'),{gold:100,inv:{arma_presilha:1},farm:{unlocked:6,plots:Array(24).fill(null)},wateringCan:{water:1,max:8},food:{'banana@2':5},buffs:[],congelado:false}));});
const create=(db,clock=()=>now)=>criarPlantioFazendaLaboratorio({projectId,db,doc,runTransaction,autorizar:async t=>t==='alice'?{uid:'alice'}:null,now:clock,culturas,tetos:window.GV_KITCHEN.EFFECT_CAPS,gerarId:()=> '90d092db-33bd-4cd9-92f8-9da1b9b10f7d',segredoSorteio:new Uint8Array(32).fill(42)});
const planting={token:'alice',uid:'alice',operacaoId:op,indice:0,cultura:'tomate'},watering={token:'alice',uid:'alice',operacaoId:op2,indice:0};
async function read(){let value;await env.withSecurityRulesDisabled(async c=>{value=(await getDoc(doc(c.firestore(),'laboratorio_presentes_contas','alice'))).data();});return value;}
test('plantio e rega preservam outros dados e repetição não gasta água',async()=>{
 await env.withSecurityRulesDisabled(async c=>{const farm=create(c.firestore()),p=await farm.plantar(planting);assert.deepEqual(await farm.plantar(planting),p);const w=await farm.regar(watering);assert.deepEqual(await farm.regar(watering),w);await assert.rejects(farm.plantar({...planting,cultura:'alface'}),/inconsistente/);});
 const a=await read();assert.equal(a.farm.plots[0].crop,'tomate');assert.equal(a.farm.plots[0].water,1);assert.equal(a.wateringCan.water,0);assert.equal(a.gold,100);assert.equal(a.inv.arma_presilha,1);
});
test('rega concorrente não usa a mesma água duas vezes',async()=>{
 await env.withSecurityRulesDisabled(async c=>{const farm=create(c.firestore());await farm.plantar(planting);const r=await Promise.allSettled([farm.regar(watering),farm.regar({...watering,operacaoId:'80d092db-33bd-4cd9-92f8-9da1b9b10f7d'})]);assert.equal(r.filter(x=>x.status==='fulfilled').length,1);});
 const a=await read();assert.equal(a.farm.plots[0].water,1);assert.equal(a.wateringCan.water,0);
});
test('nega canteiro fechado, sessão errada, tempo vencido e efeito inválido',async()=>{
 await env.withSecurityRulesDisabled(async c=>{const db=c.firestore(),farm=create(db);await assert.rejects(farm.plantar({...planting,token:'bob'}));await assert.rejects(farm.plantar({...planting,indice:6}),/Fazenda indisponível/);await farm.plantar(planting);await assert.rejects(create(db,()=>now+120000).regar(watering),/Rega indisponível/);await updateDoc(doc(db,'laboratorio_presentes_contas','alice'),{buffs:[{effectId:'farm_grow',value:-0.2,expiresAt:now+1}]});await assert.rejects(farm.regar(watering),/Efeito inválido/);});
 assert.equal((await read()).wateringCan.water,1);
});
test('cliente não escreve conta e recibo demo',async()=>{const db=env.authenticatedContext('alice').firestore();await assertFails(updateDoc(doc(db,'laboratorio_presentes_contas','alice'),{wateringCan:{water:999}}));await assertFails(setDoc(doc(db,'laboratorio_fazenda_recibos',op),planting));});

test('colheita seca e madura gera três alimentos uma única vez',async()=>{
 await env.withSecurityRulesDisabled(async c=>{const db=c.firestore();await create(db).plantar(planting);const harvest=create(db,()=>now+120000),a=await harvest.colher(watering);assert.equal(a.quantidade,3);assert.equal(a.qualidade,1);assert.deepEqual(await harvest.colher(watering),a);});
 const state=await read();assert.equal(state.farm.plots[0],null);assert.deepEqual(state.food,{'banana@2':5,'tomate@1':3});assert.equal(state.inv.arma_presilha,1);
});
test('colhe planta regada com sorteio estável e recusa colheita antes da hora',async()=>{
 await env.withSecurityRulesDisabled(async c=>{const db=c.firestore(),f=create(db);await f.plantar(planting);await assert.rejects(f.colher(watering),/Colheita indisponível/);await f.regar(watering);const mature=create(db,()=>now+120000),args={...watering,operacaoId:'80d092db-33bd-4cd9-92f8-9da1b9b10f7d'};const r=await mature.colher(args),roll=await criarSorteioFazendaLaboratorio(new Uint8Array(32).fill(42))({uid:'alice',plantioId:'90d092db-33bd-4cd9-92f8-9da1b9b10f7d'});assert.equal(r.qualidade,roll<0.5?2:1);assert.equal(r.quantidade,2+r.qualidade);assert.deepEqual(await mature.colher(args),r);assert.equal((await getDoc(doc(db,'laboratorio_presentes_contas','alice'))).data().food[`tomate@${r.qualidade}`],r.quantidade);});
});
test('efeito inválido e índice de plantio adulterado impedem colheita',async()=>{
 await env.withSecurityRulesDisabled(async c=>{const db=c.firestore(),f=create(db);await f.plantar(planting);const acc=doc(db,'laboratorio_presentes_contas','alice'),idx=doc(db,'laboratorio_fazenda_plantios','90d092db-33bd-4cd9-92f8-9da1b9b10f7d');await updateDoc(acc,{buffs:[{effectId:'farm_yield',value:-1,expiresAt:now+120001}]});await assert.rejects(create(db,()=>now+120000).colher(watering),/Efeito inválido/);await updateDoc(acc,{buffs:[]});await updateDoc(idx,{cultura:'alface'});await assert.rejects(create(db,()=>now+120000).colher(watering),/Plantio inconsistente/);});
 assert.equal((await read()).farm.plots[0].crop,'tomate');
});
test('duas colheitas simultâneas não duplicam alimentos',async()=>{
 await env.withSecurityRulesDisabled(async c=>{const db=c.firestore();await create(db).plantar(planting);const f=create(db,()=>now+120000),r=await Promise.allSettled([f.colher(watering),f.colher({...watering,operacaoId:'80d092db-33bd-4cd9-92f8-9da1b9b10f7d'})]);assert.equal(r.filter(x=>x.status==='fulfilled').length,1);});assert.equal((await read()).food['tomate@1'],3);
});

test('cliente não pode adulterar índice de plantio fictício',async()=>{const db=env.authenticatedContext('alice').firestore();await assertFails(setDoc(doc(db,'laboratorio_fazenda_plantios','90d092db-33bd-4cd9-92f8-9da1b9b10f7d'),{uid:'alice'}));});
test('as quatro quantidades de rega seguem a fórmula de qualidade do app',async()=>{
 for(let waters=0;waters<=4;waters++){
  await env.clearFirestore();await env.withSecurityRulesDisabled(async c=>{
   const db=c.firestore(),ref=doc(db,'laboratorio_presentes_contas','alice');await setDoc(ref,{gold:100,inv:{},farm:{unlocked:6,plots:Array(24).fill(null)},wateringCan:{water:8,max:8},food:{},buffs:[],congelado:false});
   const f=create(db);await f.plantar(planting);
   for(let i=0;i<waters;i++)await f.regar({...watering,operacaoId:`${i+1}0d092db-33bd-4cd9-92f8-9da1b9b10f7d`});
   const harvested=await create(db,()=>now+120000).colher({...watering,operacaoId:'80d092db-33bd-4cd9-92f8-9da1b9b10f7d'});
   const roll=await criarSorteioFazendaLaboratorio(new Uint8Array(32).fill(42))({uid:'alice',plantioId:'90d092db-33bd-4cd9-92f8-9da1b9b10f7d'});
   assert.equal(harvested.qualidade,window.GV_KITCHEN.farmQualityFor(waters,roll));assert.equal(harvested.quantidade,2+harvested.qualidade);
  });
 }
});
test('identificador de plantio já registrado não pode ser reutilizado',async()=>{
 await env.withSecurityRulesDisabled(async c=>{const db=c.firestore(),f=create(db);await f.plantar(planting);await assert.rejects(f.plantar({...planting,indice:1,operacaoId:op2}),/Identificador indisponível/);});
 assert.equal((await read()).farm.plots[1],null);
});

test('bônus fictícios aceleram maturação e aplicam qualidade e quantidade com teto',async()=>{
 await env.withSecurityRulesDisabled(async c=>{const db=c.firestore(),f=create(db);await f.plantar(planting);await updateDoc(doc(db,'laboratorio_presentes_contas','alice'),{buffs:[{effectId:'farm_grow',value:1,expiresAt:now+120001},{effectId:'farm_quality',value:1,expiresAt:now+120001},{effectId:'farm_yield',value:5,expiresAt:now+120001}]});
  const h=create(db,()=>now+54000),r=await h.colher(watering),roll=await criarSorteioFazendaLaboratorio(new Uint8Array(32).fill(42))({uid:'alice',plantioId:'90d092db-33bd-4cd9-92f8-9da1b9b10f7d',tipo:'qualidade'});
  assert.equal(r.qualidade,roll<window.GV_KITCHEN.EFFECT_CAPS.farm_quality.cap?2:1);assert.equal(r.quantidade,2+r.qualidade+2);assert.deepEqual(await h.colher(watering),r);
 });
});


test('efeitos somam até o teto e expiram exatamente no instante indicado',async()=>{
 await env.withSecurityRulesDisabled(async c=>{
  const db=c.firestore(),ref=doc(db,'laboratorio_presentes_contas','alice');await create(db).plantar(planting);
  const expiry=now+60000;await updateDoc(ref,{buffs:[
   {effectId:'farm_grow',value:0.3,expiresAt:expiry},{effectId:'farm_grow',value:0.3,expiresAt:expiry},
   {effectId:'farm_yield',value:0.6,expiresAt:expiry},{effectId:'farm_yield',value:0.6,expiresAt:expiry},
   {effectId:'farm_yield',value:99,expiresAt:now+1}
  ]});
  await assert.rejects(create(db,()=>now+53999).colher(watering),/Colheita indisponível/);
  await assert.rejects(create(db,()=>expiry).colher(watering),/Colheita indisponível/);
  const h=create(db,()=>expiry-1),r=await h.colher(watering);assert.equal(r.qualidade,1);assert.equal(r.quantidade,4);
 });
});

test('colheitas simultâneas com bônus não duplicam e repetição mantém recibo após expiração',async()=>{
 await env.withSecurityRulesDisabled(async c=>{
  const db=c.firestore(),ref=doc(db,'laboratorio_presentes_contas','alice');await create(db).plantar(planting);
  await updateDoc(ref,{buffs:[{effectId:'farm_yield',value:5,expiresAt:now+120001}]});
  const f=create(db,()=>now+120000),other={...watering,operacaoId:'80d092db-33bd-4cd9-92f8-9da1b9b10f7d'};
  const results=await Promise.allSettled([f.colher(watering),f.colher(other)]),winners=results.filter(x=>x.status==='fulfilled');assert.equal(winners.length,1);
  const r=winners[0].value;assert.equal(r.quantidade,5);assert.deepEqual(await create(db,()=>now+200000).colher(r.operacaoId===watering.operacaoId?watering:other),r);
  assert.equal((await getDoc(ref)).data().food['tomate@1'],5);
 });
});
