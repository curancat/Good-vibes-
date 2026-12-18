/** Só emulador: contas e autorização fictícias. Não valida Firebase real. */
import {test,before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readFileSync} from 'node:fs';
import vm from 'node:vm';
import {initializeTestEnvironment} from '@firebase/rules-unit-testing';
import {doc,getDoc,setDoc,updateDoc,runTransaction} from 'firebase/firestore';
import {criarTrabalhoTransacaoLaboratorio} from '../../worker-pagamentos/trabalho-transacao-laboratorio.mjs';
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8080')throw Error('Somente emulador');
const projectId='demo-good-vibes-rules',uid='alice',op='93d092db-33bd-4cd9-92f8-9da1b9b10f7d',op2='70d092db-33bd-4cd9-92f8-9da1b9b10f7d',now=1700000000000;
const window={};for(const f of ['js/economy-data.js','js/kitchen-data.js'])vm.runInNewContext(readFileSync(new URL(`../../${f}`,import.meta.url),'utf8'),{window});
const job=window.GV_ECO.JOBS[0];let env;
before(async()=>{env=await initializeTestEnvironment({projectId,firestore:{rules:await new Promise((resolve,reject)=>readFile(new URL('../../firestore.rules',import.meta.url),'utf8',(e,s)=>e?reject(e):resolve(s)))}});});
after(async()=>{if(env)await env.cleanup();});
beforeEach(async()=>{await env.clearFirestore();await env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),'laboratorio_trabalho_contas',uid),{gold:10,inv:{},jobCd:{},buffs:[],wateringCan:{water:3,max:8},congelado:false,emprestimo:null,perfil:'preservado'}));});
const args=(operacaoId=op)=>({token:'sessao-ficticia',uid,jobId:job.id,operacaoId});
const executar=db=>criarTrabalhoTransacaoLaboratorio({projectId,db,doc,runTransaction,autorizar:async token=>{if(token!=='sessao-ficticia')throw Error('Não autorizado');return {uid};},now:()=>now,sortear:()=>0.99,jobs:window.GV_ECO.JOBS,effectCaps:window.GV_KITCHEN.EFFECT_CAPS});
async function read(col,id){let data;await env.withSecurityRulesDisabled(async ctx=>{data=(await getDoc(doc(ctx.firestore(),col,id))).data();});return data;}
test('trabalho e recibo são atômicos e repetição não paga duas vezes',async()=>{
 await env.withSecurityRulesDisabled(async ctx=>{const work=executar(ctx.firestore()),a=await work(args()),b=await work(args());assert.deepEqual(a,b);});
 const account=await read('laboratorio_trabalho_contas',uid),receipt=await read('laboratorio_trabalho_recibos',op);
 assert.equal(account.gold,10+job.goldMax);assert.equal(account.wateringCan.water,5);assert.equal(account.perfil,'preservado');assert.equal(receipt.resultado.ganho,job.goldMax);
});
test('duas operações simultâneas não ignoram o mesmo cooldown',async()=>{
 await env.withSecurityRulesDisabled(async ctx=>{const work=executar(ctx.firestore());const results=await Promise.allSettled([work(args()),work(args(op2))]);assert.equal(results.filter(x=>x.status==='fulfilled').length,1);});
 assert.equal((await read('laboratorio_trabalho_contas',uid)).gold,10+job.goldMax);
});
test('id repetido com outro trabalho e sessão errada são rejeitados',async()=>{
 await env.withSecurityRulesDisabled(async ctx=>{const work=executar(ctx.firestore());await work(args());await assert.rejects(work({...args(),jobId:window.GV_ECO.JOBS[1].id}));await assert.rejects(work({...args(op2),token:'outro'}));});
});
test('conta congelada não recebe trabalho nem recibo',async()=>{
 await env.withSecurityRulesDisabled(async ctx=>{const db=ctx.firestore();await updateDoc(doc(db,'laboratorio_trabalho_contas',uid),{congelado:true});await assert.rejects(executar(db)(args()));});
 assert.equal((await read('laboratorio_trabalho_contas',uid)).gold,10);assert.equal(await read('laboratorio_trabalho_recibos',op),undefined);
});
test('clientes comuns não podem gravar as coleções fictícias de trabalho',async()=>{
 const {assertFails}=await import('@firebase/rules-unit-testing');
 const db=env.authenticatedContext(uid).firestore();
 await assertFails(setDoc(doc(db,'laboratorio_trabalho_contas',uid),{gold:999999}));
 await assertFails(setDoc(doc(db,'laboratorio_trabalho_recibos',op),{uid}));
});
test('resposta perdida após commit permite recuperar o mesmo recibo sem pagar duas vezes',async()=>{
 await env.withSecurityRulesDisabled(async ctx=>{
  const db=ctx.firestore();let lost=true;
  const work=criarTrabalhoTransacaoLaboratorio({projectId,db,doc,runTransaction:async(db,fn)=>{const result=await runTransaction(db,fn);if(lost){lost=false;throw Error('resposta perdida');}return result;},autorizar:async()=>({uid}),now:()=>now,sortear:()=>0.99,jobs:window.GV_ECO.JOBS,effectCaps:window.GV_KITCHEN.EFFECT_CAPS});
  await assert.rejects(work(args()),/resposta perdida/);
  const recovered=await work(args());assert.equal(recovered.ganho,job.goldMax);
 });
 assert.equal((await read('laboratorio_trabalho_contas',uid)).gold,10+job.goldMax);
});
test('crédito e trabalho transacionais concorrentes preservam os dois valores',async()=>{
 await env.withSecurityRulesDisabled(async ctx=>{
  const db=ctx.firestore(),ref=doc(db,'laboratorio_trabalho_contas',uid);
  await Promise.all([executar(db)(args()),runTransaction(db,async tx=>{const snap=await tx.get(ref);tx.update(ref,{gold:snap.data().gold+100});})]);
 });
 assert.equal((await read('laboratorio_trabalho_contas',uid)).gold,110+job.goldMax);
});
