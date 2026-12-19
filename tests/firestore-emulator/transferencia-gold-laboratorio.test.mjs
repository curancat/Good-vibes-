/** Somente emulador e contas fictícias. Não testa autorização real. */
import {test,before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {initializeTestEnvironment,assertFails} from '@firebase/rules-unit-testing';
import {doc,getDoc,setDoc,updateDoc,runTransaction} from 'firebase/firestore';
import {criarTransferenciaGoldLaboratorio} from '../../worker-pagamentos/transferencia-gold-laboratorio.mjs';
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8080')throw Error('Somente emulador');
const projectId='demo-good-vibes-rules',op='93d092db-33bd-4cd9-92f8-9da1b9b10f7d',op2='70d092db-33bd-4cd9-92f8-9da1b9b10f7d';let env;
before(async()=>{env=await initializeTestEnvironment({projectId,firestore:{rules:await readFile(new URL('../../firestore.rules',import.meta.url),'utf8')}});});
after(async()=>{if(env)await env.cleanup();});
beforeEach(async()=>{await env.clearFirestore();await env.withSecurityRulesDisabled(async ctx=>{const db=ctx.firestore();await setDoc(doc(db,'laboratorio_transferencia_contas','alice'),{gold:100,congelado:false,perfil:'preservado'});await setDoc(doc(db,'laboratorio_transferencia_contas','bob'),{gold:10,congelado:false});});});
const args=(id=op)=>({token:'ficticio',origem:'alice',destino:'bob',quantidade:60,operacaoId:id});
const executar=(db,transaction=runTransaction)=>criarTransferenciaGoldLaboratorio({projectId,db,doc,runTransaction:transaction,autorizar:async token=>token==='ficticio'?{uid:'alice'}:null});
async function read(col,id){let value;await env.withSecurityRulesDisabled(async ctx=>{value=(await getDoc(doc(ctx.firestore(),col,id))).data();});return value;}
test('transferência e recibo atômicos, repetição não duplica',async()=>{
 await env.withSecurityRulesDisabled(async ctx=>{const send=executar(ctx.firestore());assert.deepEqual(await send(args()),await send(args()));await assert.rejects(send({...args(),quantidade:61}),/inconsistente/);});
 assert.equal((await read('laboratorio_transferencia_contas','alice')).gold,40);assert.equal((await read('laboratorio_transferencia_contas','alice')).perfil,'preservado');assert.equal((await read('laboratorio_transferencia_contas','bob')).gold,70);assert.equal((await read('laboratorio_transferencia_recibos',op)).quantidade,60);
});
test('transferências concorrentes não gastam o mesmo saldo duas vezes',async()=>{
 await env.withSecurityRulesDisabled(async ctx=>{const send=executar(ctx.firestore());const results=await Promise.allSettled([send(args()),send(args(op2))]);assert.equal(results.filter(x=>x.status==='fulfilled').length,1);});
 assert.equal((await read('laboratorio_transferencia_contas','alice')).gold,40);assert.equal((await read('laboratorio_transferencia_contas','bob')).gold,70);
});
test('resposta perdida pode ser recuperada sem duplicar',async()=>{
 await env.withSecurityRulesDisabled(async ctx=>{let lost=true;const send=executar(ctx.firestore(),async(db,fn)=>{const result=await runTransaction(db,fn);if(lost){lost=false;throw Error('resposta perdida');}return result;});await assert.rejects(send(args()),/resposta perdida/);await send(args());});
 assert.equal((await read('laboratorio_transferencia_contas','bob')).gold,70);
});
test('rejeita identidade, quantidade inválida e conta congelada',async()=>{
 await env.withSecurityRulesDisabled(async ctx=>{const db=ctx.firestore(),send=executar(db);for(const data of [{token:'outra'},{quantidade:0},{quantidade:1.5},{destino:'alice'},{destino:'inexistente'}])await assert.rejects(send({...args(),...data}));await updateDoc(doc(db,'laboratorio_transferencia_contas','bob'),{congelado:true});await assert.rejects(send(args()));});
 assert.equal((await read('laboratorio_transferencia_contas','alice')).gold,100);assert.equal(await read('laboratorio_transferencia_recibos',op),undefined);
});
test('clientes não escrevem contas nem recibos fictícios',async()=>{const db=env.authenticatedContext('alice').firestore();await assertFails(setDoc(doc(db,'laboratorio_transferencia_contas','alice'),{gold:999}));await assertFails(setDoc(doc(db,'laboratorio_transferencia_recibos',op),args()));});
