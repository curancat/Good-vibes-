import {test, before, after, beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {initializeTestEnvironment} from '@firebase/rules-unit-testing';
import {firestoreOrderStore} from '../../worker-pagamentos/firestore-pedidos.mjs';
import {firestoreConfirmationStore} from '../../worker-pagamentos/firestore-confirmacao.mjs';
import {reserveOrder} from '../../worker-pagamentos/pedidos.mjs';
import {planejarDireitos} from '../../worker-pagamentos/direitos.mjs';
import {consultarDireitos} from '../../worker-pagamentos/consulta-direitos.mjs';

// Restrição deliberada: nenhum teste deste arquivo pode contatar o Firestore real.
const projectId='demo-good-vibes-rules';
if (process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8080') throw new Error('Esperado emulador local 127.0.0.1:8080');
const fetcher=(url,options)=>{
 const source=new URL(url);
 if(source.origin!=='https://firestore.googleapis.com' || !source.pathname.startsWith(`/v1/projects/${projectId}/databases/(default)/documents`)) throw new Error('Destino não permitido');
 return fetch(`http://127.0.0.1:8080${source.pathname}${source.search}`,options);
};
const config={projectId,getAccessToken:async()=> 'owner',fetcher};
const store=firestoreOrderStore(config), fulfillment=firestoreConfirmationStore(config);
const ids=['93d092db-33bd-4cd9-92f8-9da1b9b10f7d','70d092db-33bd-4cd9-92f8-9da1b9b10f7d'];
const reserve=(orderId,produto='tema_trilha')=>reserveOrder(store,{uid:'alice',orderId,selection:{produto,signos:['aries']}});
const rights=order=>planejarDireitos(order,{resultado:'confirmado',uid:order.uid,orderId:order.orderId});
const getRights=uid=>consultarDireitos({...config,uid});
let env;
before(async()=>{env=await initializeTestEnvironment({projectId});});
after(async()=>{if(env) await env.cleanup();});
beforeEach(async()=>{await env.clearFirestore();});

test('reserva idempotente e concorrência de confirmação no emulador',async()=>{
 const order=await reserve(ids[0]);
 assert.deepEqual(await reserve(ids[0]),order);
 await assert.rejects(reserveOrder(store,{uid:'bob',orderId:ids[0],selection:{produto:'tema_trilha',signos:['aries']}}));
 const outcomes=await Promise.allSettled(Array.from({length:4},()=>fulfillment.applyConfirmedOnce({order,providerId:'ORDTST123',rights:rights(order)})));
 // A corrida pode gerar falhas transitórias; repetições não podem criar concessões extras.
 assert.ok(outcomes.some(x=>x.status==='fulfilled' && ['applied','already_applied'].includes(x.value)));
 const saved=await fulfillment.getOrder(ids[0]);
 assert.equal(saved.status,'confirmado');
 assert.equal(await fulfillment.applyConfirmedOnce({order:saved,providerId:'ORDTST123',rights:rights(saved)}),'already_applied');
 assert.deepEqual((await getRights('alice')).aries,{tema:true,trilha:true});
 assert.deepEqual(Object.keys(await getRights('bob')),[]);
});

test('revisão suspende apenas pedido correspondente e duplicata não restaura direito',async()=>{
 const a=await reserve(ids[0]), b=await reserve(ids[1],'tema');
 await fulfillment.applyConfirmedOnce({order:a,providerId:'ORDTST123',rights:rights(a)});
 await fulfillment.applyConfirmedOnce({order:b,providerId:'ORDTST456',rights:rights(b)});
 const confirmed=await fulfillment.getOrder(ids[0]);
 assert.equal(await fulfillment.applyReviewOnce({order:confirmed,providerId:'ORDTST123'}),'reviewed');
 assert.deepEqual((await getRights('alice')).aries,{tema:true,trilha:false});
 const revised=await fulfillment.getOrder(ids[0]);
 assert.equal(revised.status,'revisao');
 assert.equal(await fulfillment.applyReviewOnce({order:revised,providerId:'ORDTST123'}),'already_reviewed');
 await assert.rejects(fulfillment.applyConfirmedOnce({order:confirmed,providerId:'ORDTST123',rights:rights(confirmed)}));
 assert.deepEqual((await getRights('alice')).aries,{tema:true,trilha:false});
});

test('vincula Order do provedor sem duplicar ou sobrescrever outra',async()=>{
 const {firestoreVinculoOrder}=await import('../../worker-pagamentos/firestore-vinculo-order.mjs');
 const link=firestoreVinculoOrder(config), order=await reserve(ids[0]);
 assert.equal(await link({order,providerId:'ORDTST123'}),'linked');
 assert.equal(await link({order,providerId:'ORDTST123'}),'already_linked');
 await assert.rejects(link({order,providerId:'ORDTSTOUTRO'}));
 await assert.rejects(link({order:{...order,uid:'bob'},providerId:'ORDTST123'}));
 const saved=await fulfillment.getOrder(ids[0]); assert.equal(saved.status,'reservado');
 await fulfillment.applyConfirmedOnce({order:saved,providerId:'ORDTST123',rights:rights(saved)});
 assert.deepEqual((await getRights('alice')).aries,{tema:true,trilha:true});
});

test('resposta de vínculo perdida pode ser reconciliada sem novo vínculo',async()=>{
 const {firestoreVinculoOrder}=await import('../../worker-pagamentos/firestore-vinculo-order.mjs');
 const order=await reserve(ids[0]);let lost=false;
 const link=firestoreVinculoOrder({...config,fetcher:async(url,opts)=>{
  const response=await fetcher(url,opts);
  if(url.endsWith('/documents:commit') && !lost){lost=true;throw new Error('resposta perdida');}
  return response;
 }});
 assert.equal(await link({order,providerId:'ORDTST123'}),'already_linked');
 assert.equal(lost,true);
});
