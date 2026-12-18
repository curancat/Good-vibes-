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

test('checkout vincula Order antes da notificação simulada liberar direitos',async()=>{
 const {firestoreVinculoOrder}=await import('../../worker-pagamentos/firestore-vinculo-order.mjs');
 const {prepareCheckout}=await import('../../worker-pagamentos/checkout-service.mjs');
 const {processTestWebhook,reconcileTestOrder}=await import('../../worker-pagamentos/webhook-service.mjs');
 const providerId='ORDTST123', secret='segredo-falso', requestId='request-1', timestamp='1700000000';
 const provider={id:providerId,external_reference:ids[0],user_id:'12345',integration_data:{application_id:'67890'},live_mode:false,currency:'BRL',type:'online',processing_mode:'manual',total_amount:'4.00',total_paid_amount:'4.00',status:'processed',status_detail:'accredited',transactions:{payments:[{status:'processed',status_detail:'accredited',paid_amount:'4.00'}]}};
 const fakeProvider=async(url)=>{
  if(url==='https://api.mercadopago.com/v1/orders') return Response.json({id:providerId,checkout_url:'https://www.mercadopago.com.br/checkout/v1/redirect?order_id=ORDTST123'});
  if(url===`https://api.mercadopago.com/v1/orders/${providerId}`) return Response.json(provider);
  throw new Error('Rede externa não permitida');
 };
 const result=await prepareCheckout({store,uid:'alice',orderId:ids[0],selection:{produto:'tema_trilha',signos:['aries']},accessToken:'falso',fetcher:fakeProvider,linkOrder:firestoreVinculoOrder(config)});
 assert.equal(result.providerOrderId,providerId);
 assert.equal((await fulfillment.getOrder(ids[0])).providerOrderId,providerId);
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const mac=await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(`id:${providerId.toLowerCase()};request-id:${requestId};ts:${timestamp};`));
 const request=new Request(`https://example.test/test/webhook?data.id=${providerId}&type=order`,{method:'POST',headers:{'x-request-id':requestId,'x-signature':`ts=${timestamp},v1=${Buffer.from(mac).toString('hex')}`}});
 const reconcile=await reconcileTestOrder({orderId:ids[0],accessToken:'falso',sellerId:'12345',applicationId:'67890',store:fulfillment,fetcher:fakeProvider});
 assert.equal(reconcile.code,'applied');
 const response=await processTestWebhook({request,secret,accessToken:'falso',sellerId:'12345',applicationId:'67890',store:fulfillment,fetcher:fakeProvider});
 assert.equal(response.code,'already_applied');
 assert.deepEqual((await getRights('alice')).aries,{tema:true,trilha:true});
});

test('resposta antiga de aprovação não restaura compra suspensa por reembolso',async()=>{
 const {firestoreVinculoOrder}=await import('../../worker-pagamentos/firestore-vinculo-order.mjs');
 const {reconcileTestOrder}=await import('../../worker-pagamentos/webhook-service.mjs');
 const order=await reserve(ids[0]), providerId='ORDTST123';
 await firestoreVinculoOrder(config)({order,providerId});
 await fulfillment.applyConfirmedOnce({order,providerId,rights:rights(order)});
 const approved={id:providerId,external_reference:ids[0],user_id:'12345',integration_data:{application_id:'67890'},live_mode:false,currency:'BRL',type:'online',processing_mode:'manual',total_amount:'4.00',total_paid_amount:'4.00',status:'processed',status_detail:'accredited',transactions:{payments:[{status:'processed',status_detail:'accredited',paid_amount:'4.00'}]}};
 let current={...approved,transactions:{...approved.transactions,refunds:[{status:'processed'}]}};
 const fakeProvider=async url=>{
  if(url!==`https://api.mercadopago.com/v1/orders/${providerId}`) throw Error('Rede externa não permitida');
  return Response.json(current);
 };
 const args={orderId:ids[0],accessToken:'falso',sellerId:'12345',applicationId:'67890',store:fulfillment,fetcher:fakeProvider};
 assert.equal((await reconcileTestOrder(args)).code,'reviewed');
 assert.deepEqual(Object.keys(await getRights('alice')),[]);
 current=approved; // Uma leitura atrasada de um estado anteriormente aprovado.
 assert.equal((await reconcileTestOrder(args)).status,503);
 assert.equal((await fulfillment.getOrder(ids[0])).status,'revisao');
 assert.deepEqual(Object.keys(await getRights('alice')),[]);
});

test('Order creditada sem live_mode não concede direitos no emulador, mesmo após repetição',async()=>{
 const {firestoreVinculoOrder}=await import('../../worker-pagamentos/firestore-vinculo-order.mjs');
 const {reconcileTestOrder,processTestWebhook}=await import('../../worker-pagamentos/webhook-service.mjs');
 const order=await reserve(ids[0]), providerId='ORDTST123';
 await firestoreVinculoOrder(config)({order,providerId});
 const provider={id:providerId,external_reference:ids[0],user_id:'12345',integration_data:{application_id:'67890'},currency:'BRL',type:'online',processing_mode:'manual',total_amount:'4.00',total_paid_amount:'4.00',status:'processed',status_detail:'accredited',transactions:{payments:[{status:'processed',status_detail:'accredited',paid_amount:'4.00'}]}};
 const fetcher=async url=>{
  assert.equal(url,`https://api.mercadopago.com/v1/orders/${providerId}`);
  return Response.json(provider);
 };
 const args={orderId:ids[0],accessToken:'falso',sellerId:'12345',applicationId:'67890',store:fulfillment,fetcher};
 for(let i=0;i<2;i++) assert.deepEqual(await reconcileTestOrder(args),{status:422,code:'inconsistent'});
 const secret='segredo-sintetico',requestId='teste-1',ts='1700000000';
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const digest=await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(`id:${providerId.toLowerCase()};request-id:${requestId};ts:${ts};`));
 const request=new Request(`https://example.test/test/webhook?data.id=${providerId}&type=order`,{method:'POST',headers:{'x-request-id':requestId,'x-signature':`ts=${ts},v1=${Buffer.from(digest).toString('hex')}`}});
 assert.deepEqual(await processTestWebhook({...args,request,secret}),{status:422,code:'inconsistent'});
 assert.equal((await fulfillment.getOrder(ids[0])).status,'reservado');
 assert.deepEqual(Object.keys(await getRights('alice')),[]);
});

test('revisão concorrente com confirmação pode ser repetida sem restaurar concessão',async()=>{
 const {firestoreVinculoOrder}=await import('../../worker-pagamentos/firestore-vinculo-order.mjs');
 const order=await reserve(ids[0]),providerId='ORDTST123';
 await firestoreVinculoOrder(config)({order,providerId});
 // As duas operações competem sobre a mesma versão. A tentativa que perder
 // pode falhar transitoriamente; a revisão precisa poder ser repetida.
 const outcomes=await Promise.allSettled([
  fulfillment.applyConfirmedOnce({order,providerId,rights:rights(order)}),
  fulfillment.applyReviewOnce({order,providerId})
 ]);
 assert.ok(outcomes.some(result=>result.status==='fulfilled'));
 const latest=await fulfillment.getOrder(ids[0]);
 assert.ok(['reservado','confirmado','revisao'].includes(latest.status));
 assert.ok(['reviewed','already_reviewed'].includes(await fulfillment.applyReviewOnce({order:latest,providerId})));
 assert.equal((await fulfillment.getOrder(ids[0])).status,'revisao');
 assert.deepEqual(Object.keys(await getRights('alice')),[]);
 await assert.rejects(fulfillment.applyConfirmedOnce({order,providerId,rights:rights(order)}));
 assert.deepEqual(Object.keys(await getRights('alice')),[]);
});
