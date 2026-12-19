/** Somente dados fictícios do emulador. */
import {test,before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readFileSync} from 'node:fs';
import vm from 'node:vm';
import {initializeTestEnvironment,assertFails} from '@firebase/rules-unit-testing';
import {doc,getDoc,setDoc,updateDoc,runTransaction} from 'firebase/firestore';
import {criarSorteioFornalhaLaboratorio} from '../../worker-pagamentos/sorteio-fornalha-laboratorio.mjs';
import {criarColetaFornalhaLaboratorio} from '../../worker-pagamentos/fornalha-coleta-laboratorio.mjs';
import {criarConsumoComidaLaboratorio} from '../../worker-pagamentos/consumo-comida-laboratorio.mjs';
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8080')throw Error('Somente emulador');
const projectId='demo-good-vibes-rules',now=1700000000000,op='93d092db-33bd-4cd9-92f8-9da1b9b10f7d',op2='70d092db-33bd-4cd9-92f8-9da1b9b10f7d';
const window={};vm.runInNewContext(readFileSync(new URL('../../js/kitchen-data.js',import.meta.url),'utf8'),{window});const kin=window.GV_KITCHEN,pratos=kin.KITCHEN_DISHES,prato=pratos.find(p=>kin.effectForDish(p,2).effectId==='gift_gold');assert.ok(prato);let env;
before(async()=>{env=await initializeTestEnvironment({projectId,firestore:{rules:await new Promise((resolve,reject)=>readFile(new URL('../../firestore.rules',import.meta.url),'utf8',(e,s)=>e?reject(e):resolve(s)))}});});after(async()=>{if(env)await env.cleanup();});
beforeEach(async()=>{await env.clearFirestore();await env.withSecurityRulesDisabled(async c=>{await setDoc(doc(c.firestore(),'laboratorio_presentes_contas','alice'),{dishes:{outro:2},buffs:[],oven:[{dishId:prato.id,quality:2,readyAt:now,cozimentoId:op},{dishId:prato.id,quality:1,readyAt:now+1,cozimentoId:op2}],congelado:false,gold:10,inv:{}});});});
const auth=async t=>t==='alice'?{uid:'alice'}:null,config=db=>({projectId,db,doc,runTransaction,autorizar:auth,now:()=>now,pratos,segredoSorteio:new Uint8Array(32).fill(42),limiteCritico:kin.EFFECT_CAPS.kitchen_crit.cap});
const args=(id=op)=>({token:'alice',uid:'alice',operacaoId:id});
async function account(){let value;await env.withSecurityRulesDisabled(async c=>{value=(await getDoc(doc(c.firestore(),'laboratorio_presentes_contas','alice'))).data();});return value;}
test('coleta prato pronto uma vez, preserva o que falta e permite consumo fictício',async()=>{
 await env.withSecurityRulesDisabled(async c=>{const db=c.firestore(),collect=criarColetaFornalhaLaboratorio(config(db)),r=await collect(args());assert.deepEqual(await collect(args()),r);
  const eat=criarConsumoComidaLaboratorio({...config(db),effectForDish:kin.effectForDish});const effect=await eat({token:'alice',uid:'alice',pratoId:prato.id,qualidade:2,operacaoId:op2});assert.equal(effect.efeito.value,kin.effectForDish(prato,2).value);});
 const a=await account();assert.deepEqual(a.dishes,{outro:2});assert.equal(a.oven.length,1);assert.equal(a.oven[0].readyAt,now+1);assert.equal(a.buffs.length,1);
});
test('coletas concorrentes não duplicam pratos',async()=>{await env.withSecurityRulesDisabled(async c=>{const collect=criarColetaFornalhaLaboratorio(config(c.firestore()));const r=await Promise.allSettled([collect(args()),collect(args(op2))]);assert.equal(r.filter(x=>x.status==='fulfilled').length,1);});assert.equal((await account()).dishes[`${prato.id}@2`],1);});
test('dose dupla usa sorteio estável e recibo protege repetição',async()=>{
 await env.withSecurityRulesDisabled(async c=>{const db=c.firestore();await updateDoc(doc(db,'laboratorio_presentes_contas','alice'),{buffs:[{effectId:'kitchen_crit',value:0.2,expiresAt:now+1}]});const collect=criarColetaFornalhaLaboratorio(config(db)),r=await collect(args());assert.deepEqual(await collect(args()),r);const roll=await criarSorteioFornalhaLaboratorio(new Uint8Array(32).fill(42))({uid:'alice',cozimentoId:op});assert.equal(r.coletados[0].quantidade,roll<0.2?2:1);assert.equal((await getDoc(doc(db,'laboratorio_presentes_contas','alice'))).data().dishes[`${prato.id}@2`],r.coletados[0].quantidade);});
});
test('recusa cozimentos duplicados, sem identificador confiável ou efeitos inválidos',async()=>{
 await env.withSecurityRulesDisabled(async c=>{const db=c.firestore(),ref=doc(db,'laboratorio_presentes_contas','alice'),collect=criarColetaFornalhaLaboratorio(config(db));await updateDoc(ref,{oven:[{dishId:prato.id,quality:2,readyAt:now},{dishId:prato.id,quality:1,readyAt:now+1,cozimentoId:op2}]});await assert.rejects(collect(args()),/Fornalha inválida/);await updateDoc(ref,{oven:[{dishId:prato.id,quality:2,readyAt:now,cozimentoId:op},{dishId:prato.id,quality:1,readyAt:now,cozimentoId:op}]});await assert.rejects(collect(args()),/Fornalha inválida/);});
});
test('cliente não grava recibo nem forno fictício',async()=>{const db=env.authenticatedContext('alice').firestore();await assertFails(setDoc(doc(db,'laboratorio_fornalha_recibos',op),args()));await assertFails(updateDoc(doc(db,'laboratorio_presentes_contas','alice'),{dishes:{x:999}}));});
