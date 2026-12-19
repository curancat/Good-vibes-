/** Apenas emulador demo; nenhuma conta real ou identidade real. */
import {test,before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {initializeTestEnvironment,assertFails} from '@firebase/rules-unit-testing';
import {doc,getDoc,setDoc,updateDoc,runTransaction} from 'firebase/firestore';
import {criarPresenteGoldLaboratorio} from '../../worker-pagamentos/presente-gold-laboratorio.mjs';
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8080')throw Error('Somente emulador');
const projectId='demo-good-vibes-rules',id='93d092db-33bd-4cd9-92f8-9da1b9b10f7d',id2='70d092db-33bd-4cd9-92f8-9da1b9b10f7d';let env;
before(async()=>{env=await initializeTestEnvironment({projectId,firestore:{rules:await readFile(new URL('../../firestore.rules',import.meta.url),'utf8')}});});
after(async()=>{if(env)await env.cleanup();});
beforeEach(async()=>{await env.clearFirestore();await env.withSecurityRulesDisabled(async c=>{const db=c.firestore();await setDoc(doc(db,'laboratorio_presentes_contas','alice'),{gold:100,congelado:false});await setDoc(doc(db,'laboratorio_presentes_contas','bob'),{gold:10,congelado:false,buffs:[]});});});
const criar=(db,transaction=runTransaction)=>criarPresenteGoldLaboratorio({projectId,db,doc,runTransaction:transaction,now:()=>1700000000000,autorizar:async token=>['alice','bob'].includes(token)?{uid:token}:null});
const send=(gift=id)=>({token:'alice',origem:'alice',destino:'bob',quantidade:60,id:gift});const claim={token:'bob',uid:'bob',id};
async function read(col,key){let value;await env.withSecurityRulesDisabled(async c=>{value=(await getDoc(doc(c.firestore(),col,key))).data();});return value;}
test('envio retira saldo e resgate repetido credita uma vez',async()=>{
 await env.withSecurityRulesDisabled(async c=>{const api=criar(c.firestore());await api.enviar(send());await api.enviar(send());await api.resgatar(claim);await api.resgatar(claim);await api.enviar(send());await assert.rejects(api.enviar({...send(),quantidade:61}),/inconsistente/);});
 assert.equal((await read('laboratorio_presentes_contas','alice')).gold,40);assert.equal((await read('laboratorio_presentes_contas','bob')).gold,70);assert.equal((await read('laboratorio_presentes',id)).status,'resgatado');
});
test('envios concorrentes não reutilizam o mesmo saldo',async()=>{
 await env.withSecurityRulesDisabled(async c=>{const api=criar(c.firestore());const results=await Promise.allSettled([api.enviar(send()),api.enviar(send(id2))]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1);});
 assert.equal((await read('laboratorio_presentes_contas','alice')).gold,40);
});
test('resgates concorrentes são idempotentes',async()=>{
 await env.withSecurityRulesDisabled(async c=>{const api=criar(c.firestore());await api.enviar(send());const [a,b]=await Promise.all([api.resgatar(claim),api.resgatar(claim)]);assert.deepEqual(a,b);});
 assert.equal((await read('laboratorio_presentes_contas','bob')).gold,70);
});
test('resposta perdida após envio é recuperável sem novo débito',async()=>{
 await env.withSecurityRulesDisabled(async c=>{let lost=true;const api=criar(c.firestore(),async(db,fn)=>{const result=await runTransaction(db,fn);if(lost){lost=false;throw Error('resposta perdida');}return result;});await assert.rejects(api.enviar(send()),/resposta perdida/);await api.enviar(send());});
 assert.equal((await read('laboratorio_presentes_contas','alice')).gold,40);assert.equal((await read('laboratorio_presentes',id)).status,'pendente');
});
test('outra pessoa não resgata e conta congelada não recebe',async()=>{
 await env.withSecurityRulesDisabled(async c=>{const db=c.firestore(),api=criar(db);await api.enviar(send());await assert.rejects(api.resgatar({token:'alice',uid:'alice',id}));await updateDoc(doc(db,'laboratorio_presentes_contas','bob'),{congelado:true});await assert.rejects(api.resgatar(claim),/Conta indisponível/);});
 assert.equal((await read('laboratorio_presentes_contas','bob')).gold,10);assert.equal((await read('laboratorio_presentes',id)).status,'pendente');
});
test('clientes não criam presentes nem alteram contas fictícias',async()=>{const db=env.authenticatedContext('alice').firestore();await assertFails(setDoc(doc(db,'laboratorio_presentes',id),send()));await assertFails(updateDoc(doc(db,'laboratorio_presentes_contas','alice'),{gold:999}));});

test('bônus é registrado no resgate e não muda se efeitos mudarem depois',async()=>{
 await env.withSecurityRulesDisabled(async c=>{const db=c.firestore(),api=criar(db);await updateDoc(doc(db,'laboratorio_presentes_contas','bob'),{buffs:[{effectId:'gift_gold',value:0.25,expiresAt:1700000000001}]});await api.enviar(send());const first=await api.resgatar(claim);assert.equal(first.bonus,15);await updateDoc(doc(db,'laboratorio_presentes_contas','bob'),{buffs:[]});assert.deepEqual(await api.resgatar(claim),first);});
 assert.equal((await read('laboratorio_presentes_contas','bob')).gold,85);assert.equal((await read('laboratorio_presentes',id)).bonus,15);
});
test('efeito inválido não altera saldo nem marca presente como resgatado',async()=>{
 await env.withSecurityRulesDisabled(async c=>{const db=c.firestore(),api=criar(db);await api.enviar(send());await updateDoc(doc(db,'laboratorio_presentes_contas','bob'),{buffs:[{effectId:'gift_gold',value:-1,expiresAt:1700000000001}]});await assert.rejects(api.resgatar(claim),/Efeito inválido/);});
 assert.equal((await read('laboratorio_presentes_contas','bob')).gold,10);assert.equal((await read('laboratorio_presentes',id)).status,'pendente');
});
