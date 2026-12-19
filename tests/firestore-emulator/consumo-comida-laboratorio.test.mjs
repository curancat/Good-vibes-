/** Emulador apenas; comida e identidades fictícias. */
import {test,before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readFileSync} from 'node:fs';
import vm from 'node:vm';
import {initializeTestEnvironment,assertFails} from '@firebase/rules-unit-testing';
import {doc,getDoc,setDoc,runTransaction} from 'firebase/firestore';
import {criarConsumoComidaLaboratorio} from '../../worker-pagamentos/consumo-comida-laboratorio.mjs';
import {criarPresenteGoldLaboratorio} from '../../worker-pagamentos/presente-gold-laboratorio.mjs';
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8080')throw Error('Somente emulador');
const projectId='demo-good-vibes-rules',now=1700000000000,op='93d092db-33bd-4cd9-92f8-9da1b9b10f7d',op2='70d092db-33bd-4cd9-92f8-9da1b9b10f7d';
const window={};vm.runInNewContext(readFileSync(new URL('../../js/kitchen-data.js',import.meta.url),'utf8'),{window});const kin=window.GV_KITCHEN,pratos=kin.KITCHEN_DISHES,prato=pratos.find(p=>kin.effectForDish(p,2).effectId==='gift_gold');assert.ok(prato);
let env;before(async()=>{env=await initializeTestEnvironment({projectId,firestore:{rules:await new Promise((resolve,reject)=>readFile(new URL('../../firestore.rules',import.meta.url),'utf8',(e,s)=>e?reject(e):resolve(s)))}});});after(async()=>{if(env)await env.cleanup();});
beforeEach(async()=>{await env.clearFirestore();await env.withSecurityRulesDisabled(async c=>{const db=c.firestore();await setDoc(doc(db,'laboratorio_presentes_contas','alice'),{gold:100,buffs:[],dishes:{},congelado:false});await setDoc(doc(db,'laboratorio_presentes_contas','bob'),{gold:10,buffs:[],dishes:{[`${prato.id}@2`]:1},congelado:false});});});
const auth=async token=>['alice','bob'].includes(token)?{uid:token}:null;
const consumo=db=>criarConsumoComidaLaboratorio({projectId,db,doc,runTransaction,autorizar:auth,now:()=>now,pratos,effectForDish:kin.effectForDish});
const args=(id=op)=>({token:'bob',uid:'bob',pratoId:prato.id,qualidade:2,operacaoId:id});
async function account(uid){let result;await env.withSecurityRulesDisabled(async c=>{result=(await getDoc(doc(c.firestore(),'laboratorio_presentes_contas',uid))).data();});return result;}
test('consome uma vez, salva efeito do catálogo e aplica bônus em resgate fictício',async()=>{
 await env.withSecurityRulesDisabled(async c=>{const db=c.firestore(),eat=consumo(db),r=await eat(args());assert.deepEqual(await eat(args()),r);assert.equal(r.efeito.value,kin.effectForDish(prato,2).value);
  const gifts=criarPresenteGoldLaboratorio({projectId,db,doc,runTransaction,autorizar:auth,now:()=>now});await gifts.enviar({token:'alice',origem:'alice',destino:'bob',quantidade:60,id:op2});const result=await gifts.resgatar({token:'bob',uid:'bob',id:op2});assert.equal(result.bonus,Math.floor(60*r.efeito.value));});
 const bob=await account('bob');assert.deepEqual(bob.dishes,{});assert.equal(bob.buffs.length,1);assert.equal(bob.gold,70+Math.floor(60*kin.effectForDish(prato,2).value));
});
test('consumos concorrentes não usam o mesmo prato duas vezes',async()=>{await env.withSecurityRulesDisabled(async c=>{const eat=consumo(c.firestore()),r=await Promise.allSettled([eat(args()),eat(args(op2))]);assert.equal(r.filter(x=>x.status==='fulfilled').length,1);});assert.equal((await account('bob')).buffs.length,1);});
test('rejeita efeitos não implementados e outra identidade',async()=>{await env.withSecurityRulesDisabled(async c=>{const eat=consumo(c.firestore()),other=pratos.find(p=>kin.effectForDish(p,2).effectId!=='gift_gold');await assert.rejects(eat({...args(),token:'alice'}));await assert.rejects(eat({...args(),pratoId:other.id}));});assert.equal((await account('bob')).buffs.length,0);});
test('cliente não altera conta ou recibo de laboratório',async()=>{const db=env.authenticatedContext('bob').firestore();await assertFails(setDoc(doc(db,'laboratorio_comida_recibos',op),args()));await assertFails(setDoc(doc(db,'laboratorio_presentes_contas','bob'),{gold:999}));});
