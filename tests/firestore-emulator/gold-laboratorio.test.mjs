/** Apenas Firestore emulado e operadores fictícios: não demonstra segurança real. */
import {test,before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {initializeTestEnvironment,assertFails} from '@firebase/rules-unit-testing';
import {doc,setDoc,getDoc,updateDoc} from 'firebase/firestore';
import {criarEntregaGoldLaboratorio} from '../../worker-pagamentos/firestore-gold-laboratorio.mjs';
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8080')throw Error('Emulador local obrigatório');
const projectId='demo-good-vibes-rules',ids=['93d092db-33bd-4cd9-92f8-9da1b9b10f7d','70d092db-33bd-4cd9-92f8-9da1b9b10f7d'];
const fetcher=(url,opts)=>{const u=new URL(url);if(u.origin!=='https://firestore.googleapis.com'||!u.pathname.startsWith(`/v1/projects/${projectId}/databases/(default)/documents`))throw Error('Rede externa proibida');return fetch(`http://127.0.0.1:8080${u.pathname}${u.search}`,opts);};
const config={projectId,fetcher,getAccessToken:async()=> 'owner',autorizar:async token=>{if(token!=='sessao-ficticia')throw Error('Não autorizado');return {uid:'operador-ficticio'};}};
const args=(orderId=ids[0])=>({credencialOperador:'sessao-ficticia',orderId,referencia:'pix-ficticio-123'});
let env;
before(async()=>{env=await initializeTestEnvironment({projectId,firestore:{rules:await readFile(new URL('../../firestore.rules',import.meta.url),'utf8')}});});
after(async()=>{if(env)await env.cleanup();});
beforeEach(async()=>{
 await env.clearFirestore();
 await env.withSecurityRulesDisabled(async ctx=>{
  const db=ctx.firestore();await setDoc(doc(db,'users','alice'),{gold:100,inv:{madeira:2}});
  for(const id of ids)await setDoc(doc(db,'laboratorio_gold_orders',id),{orderId:id,uid:'alice',catalogo:'preparacao-1',status:'reservado',moeda:'BRL',valorCentavos:10,itens:[{produto:'gold',quantidade:100}]});
 });
});
async function get(col,id){let data;await env.withSecurityRulesDisabled(async ctx=>{data=(await getDoc(doc(ctx.firestore(),col,id))).data();});return data;}
test('crédito é atômico, idempotente e usa valor salvo no pedido',async()=>{
 const entrega=criarEntregaGoldLaboratorio(config);
 assert.equal(await entrega({...args(),gold:999999,uid:'bob'}),'aplicado');
 assert.equal(await entrega(args()),'ja_aplicado');
 assert.equal((await get('users','alice')).gold,200);assert.equal((await get('users','alice')).inv.madeira,2);
 assert.equal((await get('laboratorio_gold_receipts',ids[0])).gold,100);
 assert.equal((await get('laboratorio_gold_receipts',ids[0])).operador,'operador-ficticio');
 assert.doesNotMatch(JSON.stringify(await get('laboratorio_gold_receipts',ids[0])),/sessao-ficticia|pix-ficticio-123/);
 await assert.rejects(entrega({...args(ids[1]),referencia:'pix-ficticio-123'}));
 assert.equal((await get('users','alice')).gold,200);assert.equal((await get('laboratorio_gold_orders',ids[1])).status,'reservado');
});
test('duas entregas concorrentes para a mesma conta não perdem atualização',async()=>{
 const entrega=criarEntregaGoldLaboratorio(config);
 const one=args(ids[0]),two={...args(ids[1]),referencia:'pix-ficticio-456'};
 const results=await Promise.allSettled([entrega(one),entrega(two)]);
 assert.ok(results.some(x=>x.status==='fulfilled'));
 // O perdedor deve ser tentado novamente com mesmo pedido e referência.
 await entrega(one);await entrega(two);
 assert.equal((await get('users','alice')).gold,300);
});
test('resposta perdida é reconciliada sem creditar novamente',async()=>{
 let lost=false;const entrega=criarEntregaGoldLaboratorio({...config,fetcher:async(url,opts)=>{
  const response=await fetcher(url,opts);if(url.endsWith('/documents:commit')&&!lost){lost=true;throw Error('falha simulada');}return response;
 }});
 assert.equal(await entrega(args()),'ja_aplicado');assert.equal(lost,true);assert.equal((await get('users','alice')).gold,200);
});
test('operador inválido, preço adulterado e reuso de referência não creditam',async()=>{
 const entrega=criarEntregaGoldLaboratorio(config);
 await assert.rejects(entrega({...args(),credencialOperador:'comprador'}));
 await env.withSecurityRulesDisabled(ctx=>updateDoc(doc(ctx.firestore(),'laboratorio_gold_orders',ids[0]),{valorCentavos:1}));
 await assert.rejects(entrega(args()));assert.equal((await get('users','alice')).gold,100);
});
test('clientes não podem criar pedidos, recibos ou referências de laboratório',async()=>{
 const db=env.authenticatedContext('alice').firestore();
 for(const c of ['laboratorio_gold_orders','laboratorio_gold_receipts','laboratorio_gold_referencias'])await assertFails(setDoc(doc(db,c,'ficticio'),{uid:'alice',gold:999999}));
});


test('corrida com mesmo pedido e referências diferentes não duplica crédito',async()=>{
 const entrega=criarEntregaGoldLaboratorio(config);
 const results=await Promise.allSettled([entrega(args()),entrega({...args(),referencia:'pix-ficticio-789'})]);
 assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
 assert.equal((await get('users','alice')).gold,200);
});
test('repetição recusa recibo de auditoria incompleto',async()=>{
 const entrega=criarEntregaGoldLaboratorio(config);await entrega(args());
 await env.withSecurityRulesDisabled(ctx=>updateDoc(doc(ctx.firestore(),'laboratorio_gold_receipts',ids[0]),{operador:''}));
 await assert.rejects(entrega(args()));assert.equal((await get('users','alice')).gold,200);
});
