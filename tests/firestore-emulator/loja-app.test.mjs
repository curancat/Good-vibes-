/** Cliente + roteador + Firestore emulado; autenticação e provedor fictícios.
 * Não conecta a app real, Mercado Pago, conta Firebase real ou cobranças.
 */
import {test,before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {initializeTestEnvironment} from '@firebase/rules-unit-testing';
import {criarClienteLojaExperimental} from '../../js/loja-cliente-experimental.mjs';
import {criarModeloDireitosExperimental,textoDireitosExperimental} from '../../js/loja-direitos-experimental.mjs';
import {SessaoInvalida} from '../../worker-pagamentos/firebase-auth.mjs';
import {criarRotasExperimentais} from '../../worker-pagamentos/rotas-experimentais.mjs';
import {firestoreOrderStore} from '../../worker-pagamentos/firestore-pedidos.mjs';
import {firestoreConfirmationStore} from '../../worker-pagamentos/firestore-confirmacao.mjs';
import {firestoreVinculoOrder} from '../../worker-pagamentos/firestore-vinculo-order.mjs';
import {prepareCheckout} from '../../worker-pagamentos/checkout-service.mjs';
import {consultarDireitos} from '../../worker-pagamentos/consulta-direitos.mjs';
import {processTestWebhook} from '../../worker-pagamentos/webhook-service.mjs';
const projectId='demo-good-vibes-rules', orderId='93d092db-33bd-4cd9-92f8-9da1b9b10f7d', providerId='ORDTST123';
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8080') throw Error('Emulador local obrigatório');
const firestore=(url,opts)=>{
 const source=new URL(url);
 if(source.origin!=='https://firestore.googleapis.com' || !source.pathname.startsWith(`/v1/projects/${projectId}/databases/(default)/documents`)) throw Error('Rede externa bloqueada');
 return fetch(`http://127.0.0.1:8080${source.pathname}${source.search}`,opts);
};
const config={projectId,getAccessToken:async()=> 'owner',fetcher:firestore};
const orderStore=firestoreOrderStore(config), fulfillment=firestoreConfirmationStore(config), linkOrder=firestoreVinculoOrder(config);
let env;
before(async()=>{env=await initializeTestEnvironment({projectId});});
after(async()=>{if(env)await env.cleanup();});
beforeEach(async()=>{await env.clearFirestore();});

test('cliente exibe concessão só na conta correta e a remove após revisão simulada',async()=>{
 let status='action_required',detail='waiting_transfer';
 const fakeProvider=async url=>{
  if(url==='https://api.mercadopago.com/v1/orders') return Response.json({id:providerId,checkout_url:'https://www.mercadopago.com.br/checkout/v1/redirect?order_id=ORDTST123'});
  if(url===`https://api.mercadopago.com/v1/orders/${providerId}`) return Response.json({id:providerId,external_reference:orderId,user_id:'12345',integration_data:{application_id:'67890'},live_mode:false,currency:'BRL',type:'online',processing_mode:'manual',total_amount:'4.00',total_paid_amount:'4.00',status,status_detail:detail,transactions:{payments:[{status:'processed',status_detail:'accredited',paid_amount:'4.00'}]}});
  throw Error('Rede externa bloqueada');
 };
 const secret='segredo-ficticio', requestId='requisicao-1',ts='1700000000';
 const webhook=request=>processTestWebhook({request,secret,accessToken:'falso',sellerId:'12345',applicationId:'67890',store:fulfillment,fetcher:fakeProvider});
 const route=criarRotasExperimentais({
  verifyToken:async token=>{if(!['alice','bob'].includes(token))throw new SessaoInvalida();return {uid:token};},
  checkout:args=>prepareCheckout({...args,store:orderStore,accessToken:'falso',fetcher:fakeProvider,linkOrder}),
  rights:uid=>consultarDireitos({...config,uid}),webhook
 });
 const alice={uid:'alice',getIdToken:async()=> 'alice'},bob={uid:'bob',getIdToken:async()=> 'bob'};
 let user=alice;
 const client=criarClienteLojaExperimental({getCurrentUser:()=>user,transport:(path,options)=>route(new Request(`https://example.test${path}`,options))});
 const model=criarModeloDireitosExperimental({consultar:()=>client.consultarDireitos(),onChange:()=>{}});
 async function notify(){
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const mac=await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(`id:${providerId.toLowerCase()};request-id:${requestId};ts:${ts};`));
  const request=new Request(`https://example.test/test/webhook?type=order&data.id=${providerId}`,{method:'POST',headers:{'x-request-id':requestId,'x-signature':`ts=${ts},v1=${Buffer.from(mac).toString('hex')}`}});
  return (await route(request)).json();
 }
 model.definirConta(alice);await model.atualizar();assert.match(textoDireitosExperimental(model.estado()),/Nenhum item/);
 const checkout=await client.iniciarCheckout({orderId,selection:{produto:'tema_trilha',signos:['aries']}});assert.equal(checkout.providerOrderId,providerId);
 assert.equal((await notify()).code,'pending');await model.atualizar();assert.match(textoDireitosExperimental(model.estado()),/Nenhum item/);
 status='processed';detail='accredited';assert.equal((await notify()).code,'applied');
 assert.equal((await notify()).code,'already_applied');await model.atualizar();assert.match(textoDireitosExperimental(model.estado()),/Áries: tema e trilha/);
 user=bob;model.definirConta(bob);assert.deepEqual(Object.keys(model.estado().direitos),[]);await model.atualizar();assert.match(textoDireitosExperimental(model.estado()),/Nenhum item/);
 user=alice;model.definirConta(alice);await model.atualizar();assert.match(textoDireitosExperimental(model.estado()),/Áries/);
 detail='refunded';assert.equal((await notify()).code,'reviewed');await model.atualizar();assert.match(textoDireitosExperimental(model.estado()),/Nenhum item/);
 user=null;model.definirConta(null);assert.equal(model.estado().status,'desconectado');assert.deepEqual(Object.keys(model.estado().direitos),[]);
});
