/** Apenas emulador e dados fictícios; não configura nem acessa contas reais. */
import {test,before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {initializeTestEnvironment,assertFails} from '@firebase/rules-unit-testing';
import {doc,getDoc,setDoc,updateDoc,runTransaction} from 'firebase/firestore';
import {criarReservaTrabalhoLaboratorio} from '../../worker-pagamentos/reserva-trabalho-laboratorio.mjs';
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8080')throw Error('Somente emulador');
const projectId='demo-good-vibes-rules',now=1700000000000,id1='93d092db-33bd-4cd9-92f8-9da1b9b10f7d',id2='70d092db-33bd-4cd9-92f8-9da1b9b10f7d';
let env;
before(async()=>{env=await initializeTestEnvironment({projectId,firestore:{rules:await readFile(new URL('../../firestore.rules',import.meta.url),'utf8')}});});
after(async()=>{if(env)await env.cleanup();});
beforeEach(async()=>{await env.clearFirestore();await env.withSecurityRulesDisabled(async ctx=>{for(const uid of ['alice','bob'])await setDoc(doc(ctx.firestore(),'laboratorio_presentes_contas',uid),{congelado:false,jobCd:{}});});});
const create=(db,ids,uid='alice')=>criarReservaTrabalhoLaboratorio({projectId,db,doc,runTransaction,autorizar:async token=>{if(token!=='ficticio')throw Error('Não autorizado');return {uid};},now:()=>now,gerarId:()=>ids.shift(),jobs:[{id:'freelancer'},{id:'minerador'}]});
const args=(uid='alice')=>({token:'ficticio',uid,jobId:'freelancer'});
async function read(col,id){let data;await env.withSecurityRulesDisabled(async ctx=>{data=(await getDoc(doc(ctx.firestore(),col,id))).data();});return data;}
test('servidor reserva identificador e ignora identificador oferecido pelo cliente',async()=>{
 await env.withSecurityRulesDisabled(async ctx=>{const reservar=create(ctx.firestore(),[id1,id2]);assert.deepEqual(await reservar({...args(),operacaoId:id2}),{operacaoId:id1,jobId:'freelancer'});assert.deepEqual(await reservar(args()),{operacaoId:id1,jobId:'freelancer'});});
 assert.equal((await read('laboratorio_trabalho_reservas','alice')).operacaoId,id1);assert.equal((await read('laboratorio_trabalho_ids',id1)).uid,'alice');assert.equal(await read('laboratorio_trabalho_ids',id2),undefined);
});
test('duas reservas concorrentes da mesma conta retornam o mesmo identificador',async()=>{
 await env.withSecurityRulesDisabled(async ctx=>{const reservar=create(ctx.firestore(),[id1,id2]);const [a,b]=await Promise.all([reservar(args()),reservar(args())]);assert.deepEqual(a,b);});
});
test('outro trabalho não substitui uma reserva pendente',async()=>{
 await env.withSecurityRulesDisabled(async ctx=>{const reservar=create(ctx.firestore(),[id1,id2]);await reservar(args());await assert.rejects(reservar({...args(),jobId:'minerador'}));});
 assert.equal((await read('laboratorio_trabalho_reservas','alice')).operacaoId,id1);
});
test('colisão de identificador não pode vincular duas contas',async()=>{
 await env.withSecurityRulesDisabled(async ctx=>{const db=ctx.firestore();await create(db,[id1])(args());await assert.rejects(create(db,[id1],'bob')(args('bob')));});
 assert.equal(await read('laboratorio_trabalho_reservas','bob'),undefined);assert.equal((await read('laboratorio_trabalho_ids',id1)).uid,'alice');
});
test('congelamento, cooldown e índice adulterado falham sem substituir reserva',async()=>{
 await env.withSecurityRulesDisabled(async ctx=>{
  const db=ctx.firestore(),ref=doc(db,'laboratorio_presentes_contas','alice');
  await updateDoc(ref,{congelado:true});await assert.rejects(create(db,[id1])(args()));
  await updateDoc(ref,{congelado:false,jobCd:{freelancer:now+1}});await assert.rejects(create(db,[id1])(args()));
  await updateDoc(ref,{jobCd:{}});const reservar=create(db,[id1,id2]);await reservar(args());
  await updateDoc(doc(db,'laboratorio_trabalho_ids',id1),{uid:'bob'});await assert.rejects(reservar(args()));
 });
 assert.equal((await read('laboratorio_trabalho_reservas','alice')).operacaoId,id1);
});
test('resposta perdida recupera reserva já gravada',async()=>{
 await env.withSecurityRulesDisabled(async ctx=>{
  const db=ctx.firestore();let lost=true;const ids=[id1,id2];
  const reservar=criarReservaTrabalhoLaboratorio({projectId,db,doc,runTransaction:async(db,fn)=>{const value=await runTransaction(db,fn);if(lost){lost=false;throw Error('resposta perdida');}return value;},autorizar:async()=>({uid:'alice'}),now:()=>now,gerarId:()=>ids.shift(),jobs:[{id:'freelancer'}]});
  await assert.rejects(reservar(args()),/resposta perdida/);assert.equal((await reservar(args()).then(x=>x.operacaoId)),id1);
 });
});
test('clientes não escrevem reservas ou índice fictícios',async()=>{
 const db=env.authenticatedContext('alice').firestore();await assertFails(setDoc(doc(db,'laboratorio_trabalho_reservas','alice'),{operacaoId:id2}));await assertFails(setDoc(doc(db,'laboratorio_trabalho_ids',id2),{uid:'alice'}));
});
