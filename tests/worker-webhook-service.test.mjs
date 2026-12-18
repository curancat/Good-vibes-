import {test} from 'node:test';
import assert from 'node:assert/strict';
import {processTestWebhook} from '../worker-pagamentos/webhook-service.mjs';
const id='ORDTST123', orderId='93d092db-33bd-4cd9-92f8-9da1b9b10f7d';
const secret='segredo-ficticio', requestId='request-123', ts='1700000000';
const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
const bytes=await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(`id:${id.toLowerCase()};request-id:${requestId};ts:${ts};`));
const sig=`ts=${ts},v1=${Buffer.from(bytes).toString('hex')}`;
const saved={uid:'user-a',orderId,providerOrderId:id,status:'reservado',produto:'tema_trilha',signos:['aries'],valorCentavos:400,moeda:'BRL'};
const provider={id,external_reference:orderId,user_id:'12345',integration_data:{application_id:'67890'},live_mode:false,currency:'BRL',type:'online',processing_mode:'manual',total_amount:'4.00',total_paid_amount:'4.00',status:'processed',status_detail:'accredited',transactions:{payments:[{status:'processed',status_detail:'accredited',paid_amount:'4.00'}]}};
function request(signature=sig, path=`?type=order&data.id=${id}`) {return new Request(`https://example.test/webhook${path}`,{method:'POST',headers:{'x-request-id':requestId,'x-signature':signature}});}
function store() {
 let result=null; return { get result(){return result;}, async getOrder(id){return id===orderId?saved:null;}, async applyConfirmedOnce(input){if(result)return 'already_applied';result=input;return 'applied';} };
}
function params(s, overrides={}) {return {request:request(),secret,accessToken:'token-ficticio',sellerId:'12345',applicationId:'67890',store:s,fetcher:async()=>Response.json(provider),...overrides};}
test('assinatura e consulta aprovadas: gravação idempotente simulada',async()=>{
 const s=store(); assert.equal((await processTestWebhook(params(s))).code,'applied');
 assert.deepEqual(s.result.rights,[{uid:'user-a',orderId,signo:'aries',tema:true,trilha:true}]);
 assert.equal((await processTestWebhook(params(s))).code,'already_applied');
});
test('notificação adulterada nunca acessa rede nem grava direitos',async()=>{
 const s=store(); let calls=0;
 const response=await processTestWebhook(params(s,{request:request('ts=1,v1=abc'),fetcher:async()=>{calls++;throw Error();}}));
 assert.equal(response.status,401); assert.equal(calls,0); assert.equal(s.result,null);
});
test('pagamento pendente, valor divergente, produção e reembolso não concedem direitos',async()=>{
 for (const [change,code] of [[{status:'action_required',status_detail:'waiting_transfer'},'pending'],[{total_amount:'0.01'},'inconsistent'],[{live_mode:true},'inconsistent'],[{integration_data:{application_id:'99999'}},'inconsistent'],[{status:'refunded',status_detail:'refunded'},'manual_review_required']]) {
  const s=store(); const out=await processTestWebhook(params(s,{fetcher:async()=>Response.json({...provider,...change})}));
  assert.equal(out.code,code); assert.equal(s.result,null);
 }
});
test('falha de persistência não confirma recebimento; dados ambíguos rejeitados',async()=>{
 const s=store(); s.applyConfirmedOnce=async()=>{throw Error('falha');};
 assert.equal((await processTestWebhook(params(s))).status,503);
 assert.equal((await processTestWebhook(params(s,{request:request(sig,`?type=order&data.id=${id}&data.id=outro`)}))).status,400);
});

test('reembolso chama suspensão transacional somente do pedido confirmado',async()=>{
 const s=store(); let suspended=0;
 s.applyReviewOnce=async ({order,providerId})=>{assert.equal(order.uid,'user-a');assert.equal(providerId,id);suspended++;return 'reviewed';};
 const result=await processTestWebhook(params(s,{fetcher:async()=>Response.json({...provider,status:'refunded',status_detail:'refunded'})}));
 assert.equal(result.code,'reviewed'); assert.equal(suspended,1); assert.equal(s.result,null);
});

test('notificação antes do vínculo pede repetição; Order divergente não libera',async()=>{
 for(const [linked,code,status] of [[undefined,'awaiting_link',503],['ORDOUTRO','provider_mismatch',422]]) {
  const s=store();s.getOrder=async()=>({...saved,providerOrderId:linked});
  const result=await processTestWebhook(params(s));
  assert.equal(result.code,code);assert.equal(result.status,status);assert.equal(s.result,null);
 }
});

test('reconciliação interna consulta Order vinculada sem exigir notificação',async()=>{
 const {reconcileTestOrder}=await import('../worker-pagamentos/webhook-service.mjs');
 const s=store(), args=params(s);delete args.request;delete args.secret;
 assert.equal((await reconcileTestOrder({...args,orderId})).code,'applied');
 assert.equal((await reconcileTestOrder({...args,orderId})).code,'already_applied');
 assert.equal(s.result.providerId,id);
});

test('reconciliação não aceita referência de outro pedido ou resposta indisponível',async()=>{
 const {reconcileTestOrder}=await import('../worker-pagamentos/webhook-service.mjs');
 const s=store(), args=params(s);delete args.request;delete args.secret;
 assert.equal((await reconcileTestOrder({...args,orderId,fetcher:async()=>Response.json({...provider,external_reference:'70d092db-33bd-4cd9-92f8-9da1b9b10f7d'})})).code,'invalid_reference');
 assert.equal((await reconcileTestOrder({...args,orderId,fetcher:async()=>new Response('',{status:503})})).status,503);
 assert.equal((await reconcileTestOrder({...args,orderId:'invalido'})).status,400);
 assert.equal(s.result,null);
});

test('reconciliação não prossegue sem Order vinculada',async()=>{
 const {reconcileTestOrder}=await import('../worker-pagamentos/webhook-service.mjs');
 const s=store();s.getOrder=async()=>({...saved,providerOrderId:undefined});let calls=0;
 const args=params(s,{fetcher:async()=>{calls++;throw Error();}});delete args.request;delete args.secret;
 assert.equal((await reconcileTestOrder({...args,orderId})).code,'awaiting_link');
 assert.equal(calls,0);
});

test('Order creditada sem ambiente ou identificação da aplicação não libera nem na reconciliação',async()=>{
 const {reconcileTestOrder}=await import('../worker-pagamentos/webhook-service.mjs');
 const semAmbiente={...provider}; delete semAmbiente.live_mode;
 const semAplicacao={...provider}; delete semAplicacao.integration_data;
 for(const resposta of [semAmbiente,semAplicacao]) {
  const s=store(); let revisoes=0;
  s.applyReviewOnce=async()=>{revisoes++;return 'reviewed';};
  const args=params(s,{fetcher:async()=>Response.json(resposta)});
  assert.deepEqual(await processTestWebhook(args),{status:422,code:'inconsistent'});
  const {request:_,secret:__,...internos}=args;
  assert.deepEqual(await reconcileTestOrder({...internos,orderId}),{status:422,code:'inconsistent'});
  assert.equal(s.result,null);assert.equal(revisoes,0);
 }
});

test('falha de consulta não tenta outra credencial nem libera direitos',async()=>{
 const {reconcileTestOrder}=await import('../worker-pagamentos/webhook-service.mjs');
 const s=store(), autorizacoes=[];
 const fetcher=async (_url,options)=>{
  autorizacoes.push(options.headers.Authorization);
  return new Response('',{status:401});
 };
 const args=params(s,{fetcher});
 assert.deepEqual(await processTestWebhook(args),{status:503,code:'retry_later'});
 const {request:_,secret:__,...internos}=args;
 assert.deepEqual(await reconcileTestOrder({...internos,orderId}),{status:503,code:'retry_later'});
 assert.deepEqual(autorizacoes,['Bearer token-ficticio','Bearer token-ficticio']);
 assert.equal(s.result,null);
});
