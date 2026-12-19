/** Somente emulador e preparo fictício sem minijogo. */
import {test,before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readFileSync} from 'node:fs';
import vm from 'node:vm';
import {initializeTestEnvironment,assertFails} from '@firebase/rules-unit-testing';
import {doc,getDoc,setDoc,updateDoc,runTransaction} from 'firebase/firestore';
import {criarConsumoComidaLaboratorio} from '../../worker-pagamentos/consumo-comida-laboratorio.mjs';
import {criarPresenteGoldLaboratorio} from '../../worker-pagamentos/presente-gold-laboratorio.mjs';
import {criarPreparoCozinhaLaboratorio} from '../../worker-pagamentos/preparo-cozinha-laboratorio.mjs';
import {criarColetaFornalhaLaboratorio} from '../../worker-pagamentos/fornalha-coleta-laboratorio.mjs';
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8080')throw Error('Somente emulador');
const projectId='demo-good-vibes-rules',now=1700000000000,op='93d092db-33bd-4cd9-92f8-9da1b9b10f7d',op2='70d092db-33bd-4cd9-92f8-9da1b9b10f7d',cook='80d092db-33bd-4cd9-92f8-9da1b9b10f7d',cook2='90d092db-33bd-4cd9-92f8-9da1b9b10f7d';
const window={};vm.runInNewContext(readFileSync(new URL('../../js/kitchen-data.js',import.meta.url),'utf8'),{window});const kin=window.GV_KITCHEN,pratos=kin.KITCHEN_DISHES,prato=pratos.find(p=>kin.effectForDish(p,2).effectId==='gift_gold');assert.ok(prato);let env;
before(async()=>{env=await initializeTestEnvironment({projectId,firestore:{rules:await new Promise((resolve,reject)=>readFile(new URL('../../firestore.rules',import.meta.url),'utf8',(e,s)=>e?reject(e):resolve(s)))}});});after(async()=>{if(env)await env.cleanup();});
beforeEach(async()=>{await env.clearFirestore();await env.withSecurityRulesDisabled(async c=>{const food=Object.fromEntries(prato.ingredients.map(i=>[`${i.id}@2`,i.qty]));await setDoc(doc(c.firestore(),'laboratorio_presentes_contas','alice'),{food,dishes:{},buffs:[],oven:[],congelado:false,gold:10,inv:{}});});});
const auth=async t=>t==='alice'?{uid:'alice'}:null,config=db=>({projectId,db,doc,runTransaction,autorizar:auth,now:()=>now,pratos}),args=(id=op)=>({token:'alice',uid:'alice',pratoId:prato.id,operacaoId:id});
async function read(col,id){let value;await env.withSecurityRulesDisabled(async c=>{value=(await getDoc(doc(c.firestore(),col,id))).data();});return value;}
test('desconta ingredientes e cria cozimento uma vez, pronto para coleta fictícia',async()=>{
 await env.withSecurityRulesDisabled(async c=>{const db=c.firestore(),ids=[cook,cook2],prepare=criarPreparoCozinhaLaboratorio({...config(db),gerarId:()=>ids.shift()});const r=await prepare({...args(),cozimentoId:cook2});assert.equal(r.cozimentoId,cook);assert.equal(r.qualidade,2);assert.deepEqual(await prepare(args()),r);
  const collect=criarColetaFornalhaLaboratorio({...config(db),now:()=>r.readyAt,segredoSorteio:new Uint8Array(32).fill(42),limiteCritico:kin.EFFECT_CAPS.kitchen_crit.cap});await collect({token:'alice',uid:'alice',operacaoId:op2});});
 const a=await read('laboratorio_presentes_contas','alice');assert.deepEqual(a.food,{});assert.equal(a.dishes[`${prato.id}@2`],1);assert.equal(a.oven.length,0);assert.equal((await read('laboratorio_cozimentos_ids',cook)).operacaoId,op);
});
test('preparos simultâneos não gastam mesmos ingredientes',async()=>{await env.withSecurityRulesDisabled(async c=>{const ids=[cook,cook2],prepare=criarPreparoCozinhaLaboratorio({...config(c.firestore()),gerarId:()=>ids.shift()}),results=await Promise.allSettled([prepare(args()),prepare(args(op2))]);assert.equal(results.filter(x=>x.status==='fulfilled').length,1);});assert.equal((await read('laboratorio_presentes_contas','alice')).oven.length,1);});
test('bônus de preparo e colisão de ID são recusados sem gasto',async()=>{await env.withSecurityRulesDisabled(async c=>{const db=c.firestore(),ref=doc(db,'laboratorio_presentes_contas','alice');await updateDoc(ref,{buffs:[{effectId:'oven_speed',value:0.2,expiresAt:now+1}]});await assert.rejects(criarPreparoCozinhaLaboratorio({...config(db),gerarId:()=>cook})(args()),/não implementado/);await updateDoc(ref,{buffs:[]});await setDoc(doc(db,'laboratorio_cozimentos_ids',cook),{uid:'outra'});await assert.rejects(criarPreparoCozinhaLaboratorio({...config(db),gerarId:()=>cook})(args()),/Identificador indisponível/);});assert.equal((await read('laboratorio_presentes_contas','alice')).oven.length,0);});
test('clientes não criam IDs ou recibos no laboratório',async()=>{const db=env.authenticatedContext('alice').firestore();await assertFails(setDoc(doc(db,'laboratorio_cozimentos_ids',cook),{uid:'alice'}));await assertFails(setDoc(doc(db,'laboratorio_preparo_recibos',op),args()));});

test('resposta perdida é recuperada mesmo com gerador e relógio indisponíveis',async()=>{
 await env.withSecurityRulesDisabled(async c=>{const db=c.firestore();let first=true,available=true;
  const prepare=criarPreparoCozinhaLaboratorio({...config(db),gerarId:()=>{if(!available)throw Error('gerador indisponível');return cook;},now:()=>{if(!available)throw Error('relógio indisponível');return now;},runTransaction:async(db,fn)=>{const result=await runTransaction(db,fn);if(first){first=false;available=false;throw Error('resposta perdida');}return result;}});
  await assert.rejects(prepare(args()),/resposta perdida/);const recovered=await prepare(args());assert.equal(recovered.cozimentoId,cook);
 });
 const a=await read('laboratorio_presentes_contas','alice');assert.deepEqual(a.food,{});assert.equal(a.oven.length,1);assert.equal((await read('laboratorio_cozimentos_ids',cook)).operacaoId,op);
});

test('cozinha fictícia completa: prepara, coleta, consome e aplica bônus em presente',async()=>{
 await env.withSecurityRulesDisabled(async c=>{
  const db=c.firestore(),local={...config(db),autorizar:async token=>['alice','bob'].includes(token)?{uid:token}:null};
  await setDoc(doc(db,'laboratorio_presentes_contas','bob'),{gold:100,congelado:false,buffs:[]});
  const prepare=criarPreparoCozinhaLaboratorio({...local,gerarId:()=>cook}),result=await prepare(args());
  const collect=criarColetaFornalhaLaboratorio({...local,now:()=>result.readyAt,segredoSorteio:new Uint8Array(32).fill(42),limiteCritico:kin.EFFECT_CAPS.kitchen_crit.cap});
  await collect({token:'alice',uid:'alice',operacaoId:op2});
  const eat=criarConsumoComidaLaboratorio({...local,now:()=>result.readyAt, effectForDish:kin.effectForDish});
  const eaten=await eat({token:'alice',uid:'alice',pratoId:prato.id,qualidade:result.qualidade,operacaoId:cook2});
  const gift=criarPresenteGoldLaboratorio({...local,now:()=>result.readyAt});
  await gift.enviar({token:'bob',origem:'bob',destino:'alice',quantidade:40,id:cook});
  const claim={token:'alice',uid:'alice',id:cook},received=await gift.resgatar(claim);assert.equal(received.bonus,Math.floor(40*eaten.efeito.value));assert.deepEqual(await gift.resgatar(claim),received);
  const a=(await getDoc(doc(db,'laboratorio_presentes_contas','alice'))).data(),b=(await getDoc(doc(db,'laboratorio_presentes_contas','bob'))).data();
  assert.equal(a.gold,50+received.bonus);assert.equal(b.gold,60);assert.deepEqual(a.food,{});assert.deepEqual(a.dishes,{});assert.equal(a.oven.length,0);assert.equal(a.buffs.length,1);
 });
});
