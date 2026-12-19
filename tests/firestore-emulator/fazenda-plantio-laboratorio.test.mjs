/** Somente emulador; dados, autenticação e tempo fictícios. */
import {test,before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readFileSync} from 'node:fs';
import vm from 'node:vm';
import {initializeTestEnvironment,assertFails} from '@firebase/rules-unit-testing';
import {doc,getDoc,setDoc,updateDoc,runTransaction} from 'firebase/firestore';
import {criarPlantioFazendaLaboratorio} from '../../worker-pagamentos/fazenda-plantio-laboratorio.mjs';
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8080')throw Error('Somente emulador');
const projectId='demo-good-vibes-rules',now=1700000000000,op='93d092db-33bd-4cd9-92f8-9da1b9b10f7d',op2='70d092db-33bd-4cd9-92f8-9da1b9b10f7d';
const window={};vm.runInNewContext(readFileSync(new URL('../../js/kitchen-data.js',import.meta.url),'utf8'),{window});const culturas=window.GV_KITCHEN.FARM_CROPS;let env;
before(async()=>{env=await initializeTestEnvironment({projectId,firestore:{rules:await new Promise((resolve,reject)=>readFile(new URL('../../firestore.rules',import.meta.url),'utf8',(e,s)=>e?reject(e):resolve(s)))}});});after(async()=>{if(env)await env.cleanup();});
beforeEach(async()=>{await env.clearFirestore();await env.withSecurityRulesDisabled(async c=>setDoc(doc(c.firestore(),'laboratorio_presentes_contas','alice'),{gold:100,inv:{arma_presilha:1},farm:{unlocked:6,plots:Array(24).fill(null)},wateringCan:{water:1,max:8},food:{'banana@2':5},buffs:[],congelado:false}));});
const create=(db,clock=()=>now)=>criarPlantioFazendaLaboratorio({projectId,db,doc,runTransaction,autorizar:async t=>t==='alice'?{uid:'alice'}:null,now:clock,culturas});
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
test('nega canteiro fechado, sessão errada, tempo vencido e efeito não implementado',async()=>{
 await env.withSecurityRulesDisabled(async c=>{const db=c.firestore(),farm=create(db);await assert.rejects(farm.plantar({...planting,token:'bob'}));await assert.rejects(farm.plantar({...planting,indice:6}),/Fazenda indisponível/);await farm.plantar(planting);await assert.rejects(create(db,()=>now+120000).regar(watering),/Rega indisponível/);await updateDoc(doc(db,'laboratorio_presentes_contas','alice'),{buffs:[{effectId:'farm_grow',value:0.2,expiresAt:now+1}]});await assert.rejects(farm.regar(watering),/Aceleração/);});
 assert.equal((await read()).wateringCan.water,1);
});
test('cliente não escreve conta e recibo demo',async()=>{const db=env.authenticatedContext('alice').firestore();await assertFails(updateDoc(doc(db,'laboratorio_presentes_contas','alice'),{wateringCan:{water:999}}));await assertFails(setDoc(doc(db,'laboratorio_fazenda_recibos',op),planting));});

test('colheita seca e madura gera três alimentos uma única vez',async()=>{
 await env.withSecurityRulesDisabled(async c=>{const db=c.firestore();await create(db).plantar(planting);const harvest=create(db,()=>now+120000),a=await harvest.colher(watering);assert.equal(a.quantidade,3);assert.equal(a.qualidade,1);assert.deepEqual(await harvest.colher(watering),a);});
 const state=await read();assert.equal(state.farm.plots[0],null);assert.deepEqual(state.food,{'banana@2':5,'tomate@1':3});assert.equal(state.inv.arma_presilha,1);
});
test('não colhe antes de amadurecer, com rega ou com bônus ativo',async()=>{
 await env.withSecurityRulesDisabled(async c=>{const db=c.firestore(),f=create(db);await f.plantar(planting);await assert.rejects(f.colher(watering),/Colheita indisponível/);await f.regar(watering);await assert.rejects(create(db,()=>now+120000).colher({...watering,operacaoId:'80d092db-33bd-4cd9-92f8-9da1b9b10f7d'}),/Colheita indisponível/);});
 assert.equal((await read()).farm.plots[0].water,1);
});
test('duas colheitas simultâneas não duplicam alimentos',async()=>{
 await env.withSecurityRulesDisabled(async c=>{const db=c.firestore();await create(db).plantar(planting);const f=create(db,()=>now+120000),r=await Promise.allSettled([f.colher(watering),f.colher({...watering,operacaoId:'80d092db-33bd-4cd9-92f8-9da1b9b10f7d'})]);assert.equal(r.filter(x=>x.status==='fulfilled').length,1);});assert.equal((await read()).food['tomate@1'],3);
});
