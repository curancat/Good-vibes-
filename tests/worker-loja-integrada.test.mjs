/** Teste integrado 100% local: não contata Firebase nem Mercado Pago. */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {firestoreOrderStore} from '../worker-pagamentos/firestore-pedidos.mjs';
import {firestoreConfirmationStore} from '../worker-pagamentos/firestore-confirmacao.mjs';
import {firestoreVinculoOrder} from '../worker-pagamentos/firestore-vinculo-order.mjs';
import {consultarDireitos} from '../worker-pagamentos/consulta-direitos.mjs';
import {prepareCheckout} from '../worker-pagamentos/checkout-service.mjs';
import {processTestWebhook} from '../worker-pagamentos/webhook-service.mjs';
import {verifyFirebaseIdToken} from '../worker-pagamentos/firebase-auth.mjs';
const orderId='93d092db-33bd-4cd9-92f8-9da1b9b10f7d', providerId='ORDTST123', project='good-vibes-8a13d';
const uid='comprador-a', secret='segredo-ficticio', requestId='req-123', ts='1700000000';
const accountId='12345', getAccessToken=async()=> 'oauth-ficticio';

function makeFakeServices() {
 let orderDoc=null, grantDoc=null, version=1, providerStatus='action_required', providerDetail='waiting_transfer';
 const calls=[];
 const fetcher=async(url,options={})=>{
  calls.push([url,options.method || 'GET']);
  const payload=options.body ? JSON.parse(options.body) : null;
  if(url.startsWith('https://firestore.googleapis.com/')) {
   assert.equal(options.headers.Authorization,'Bearer oauth-ficticio');
   if(url.includes('/store_orders?documentId=')) {
    assert.equal(options.method,'POST');
    if(orderDoc) return new Response('',{status:409});
    orderDoc={fields:payload.fields,updateTime:`2025-01-01T00:00:0${version}.000000Z`}; return Response.json(orderDoc);
   }
   if(url.endsWith(`/store_orders/${orderId}`)) return orderDoc ? Response.json(orderDoc) : new Response('',{status:404});
   if(url.endsWith(`/store_grants/${orderId}`)) return grantDoc ? Response.json(grantDoc) : new Response('',{status:404});
   if(url.endsWith('/documents:commit')) {
    const [change,grant]=payload.writes;
    if(change.currentDocument.updateTime!==orderDoc.updateTime) return new Response('',{status:409});
    if(change.updateMask.fieldPaths[0]==='providerOrderId') {
     orderDoc.fields.providerOrderId=change.update.fields.providerOrderId;
    } else {
     if(grantDoc) return new Response('',{status:409});
     orderDoc.fields.status=change.update.fields.status; grantDoc={fields:grant.update.fields};
    }
    version++;orderDoc.updateTime=`2025-01-01T00:00:0${version}.000000Z`;
    return Response.json({writeResults:[{},{}]});
   }
   if(url.endsWith('/documents:runQuery')) {
    assert.equal(payload.structuredQuery.where.fieldFilter.value.stringValue,uid);
    return Response.json(grantDoc ? [{document:grantDoc}] : [{readTime:'2025-01-01T00:00:00Z'}]);
   }
  }
  if(url==='https://api.mercadopago.com/v1/orders') {
   assert.equal(options.headers['X-Idempotency-Key'],orderId);
   assert.equal(payload.total_amount,'4.00'); assert.equal(payload.external_reference,orderId);
   return Response.json({id:providerId,checkout_url:`https://www.mercadopago.com.br/checkout/v1/redirect?order_id=${providerId}`});
  }
  if(url===`https://api.mercadopago.com/v1/orders/${providerId}`) return Response.json({id:providerId,external_reference:orderId,user_id:accountId,integration_data:{application_id:'67890'},live_mode:false,currency:'BRL',type:'online',processing_mode:'manual',total_amount:'4.00',total_paid_amount:providerStatus==='processed'?'4.00':'0.00',status:providerStatus,status_detail:providerDetail,transactions:{payments:[{status:providerStatus,status_detail:providerDetail,paid_amount:providerStatus==='processed'?'4.00':'0.00'}]}});
  throw new Error(`Rede não simulada: ${url}`);
 };
 return {fetcher,calls,approve(){providerStatus='processed';providerDetail='accredited';},get grant(){return grantDoc;}};
}
async function signedNotification() {
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const data=`id:${providerId.toLowerCase()};request-id:${requestId};ts:${ts};`;
 const mac=await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(data));
 return new Request(`https://example.test/webhook?type=order&data.id=${providerId}`,{method:'POST',headers:{'x-request-id':requestId,'x-signature':`ts=${ts},v1=${Buffer.from(mac).toString('hex')}`}});
}
async function fakeLogin() {
 const keypair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
 const jwk={...await crypto.subtle.exportKey('jwk',keypair.publicKey),kid:'test-key',alg:'RS256'};
 const now=1700000000, enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
 const head=enc({alg:'RS256',kid:'test-key'}),body=enc({aud:project,iss:`https://securetoken.google.com/${project}`,sub:uid,iat:now-2,exp:now+3600,auth_time:now-2}), message=`${head}.${body}`;
 const sig=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',keypair.privateKey,new TextEncoder().encode(message));
 return verifyFirebaseIdToken(`${message}.${Buffer.from(sig).toString('base64url')}`,project,{now,fetcher:async()=>Response.json({keys:[jwk]})});
}

test('fluxo simulado: login, pedido, Pix pendente, confirmação, concessão e duplicata',async()=>{
 const {uid:verifiedUid}=await fakeLogin(); assert.equal(verifiedUid,uid);
 const fake=makeFakeServices();
 const orders=firestoreOrderStore({projectId:project,getAccessToken,fetcher:fake.fetcher});
 const fulfillment=firestoreConfirmationStore({projectId:project,getAccessToken,fetcher:fake.fetcher});
 const linkOrder=firestoreVinculoOrder({projectId:project,getAccessToken,fetcher:fake.fetcher});
 const created=await prepareCheckout({store:orders,uid:verifiedUid,orderId,selection:{produto:'tema_trilha',signos:['aries']},accessToken:'mp-ficticio',fetcher:fake.fetcher,linkOrder});
 assert.equal(created.providerOrderId,providerId);
 const webhookArgs={secret,accessToken:'mp-ficticio',sellerId:accountId,applicationId:'67890',store:fulfillment,fetcher:fake.fetcher};
 assert.equal((await processTestWebhook({...webhookArgs,request:await signedNotification()})).code,'pending');
 assert.equal(fake.grant,null);
 fake.approve();
 assert.equal((await processTestWebhook({...webhookArgs,request:await signedNotification()})).code,'applied');
 assert.equal((await processTestWebhook({...webhookArgs,request:await signedNotification()})).code,'already_applied');
 const rights=await consultarDireitos({projectId:project,uid:verifiedUid,getAccessToken,fetcher:fake.fetcher});
 assert.deepEqual(rights.aries,{tema:true,trilha:true});
 const commits=fake.calls.filter(([url])=>url.endsWith('/documents:commit'));
 assert.equal(commits.length,2);
});

test('rotas experimentais integram checkout, webhook e direitos exclusivamente com serviços falsos',async()=>{
 const {criarRotasExperimentais}=await import('../worker-pagamentos/rotas-experimentais.mjs');
 const fake=makeFakeServices(), identity={uid};
 const orders=firestoreOrderStore({projectId:project,getAccessToken,fetcher:fake.fetcher});
 const fulfillment=firestoreConfirmationStore({projectId:project,getAccessToken,fetcher:fake.fetcher});
 const linkOrder=firestoreVinculoOrder({projectId:project,getAccessToken,fetcher:fake.fetcher});
 const route=criarRotasExperimentais({
  verifyToken:async token=>{if(token!=='ficticio') throw Error('inválido');return identity;},
  checkout:args=>prepareCheckout({...args,store:orders,accessToken:'mp-ficticio',fetcher:fake.fetcher,linkOrder}),
  rights:verifiedUid=>consultarDireitos({projectId:project,uid:verifiedUid,getAccessToken,fetcher:fake.fetcher}),
  webhook:request=>processTestWebhook({request,secret,accessToken:'mp-ficticio',sellerId:accountId,applicationId:'67890',store:fulfillment,fetcher:fake.fetcher})
 });
 const created=await route(new Request('https://example.test/test/checkout',{method:'POST',headers:{authorization:'Bearer ficticio','content-type':'application/json'},body:JSON.stringify({orderId,selection:{produto:'tema_trilha',signos:['aries']}})}));
 assert.equal(created.status,200);
 async function hook(){const signed=await signedNotification();return route(new Request(signed.url.replace('/webhook','/test/webhook'),signed));}
 assert.equal((await (await hook()).json()).code,'pending');
 fake.approve();
 assert.equal((await (await hook()).json()).code,'applied');
 assert.equal((await (await hook()).json()).code,'already_applied');
 const got=await route(new Request('https://example.test/test/rights',{headers:{authorization:'Bearer ficticio'}}));
 assert.deepEqual((await got.json()).direitos.aries,{tema:true,trilha:true});
});

test('composição completa utiliza autenticação assinada e OAuth fictícios, sem rede real',async()=>{
 const {montarLojaExperimental}=await import('../worker-pagamentos/loja-experimental.mjs');
 const algorithm={name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'};
 const signing=await crypto.subtle.generateKey(algorithm,true,['sign','verify']);
 const service=await crypto.subtle.generateKey(algorithm,true,['sign','verify']);
 const servicePem=`-----BEGIN PRIVATE KEY-----\n${Buffer.from(await crypto.subtle.exportKey('pkcs8',service.privateKey)).toString('base64').match(/.{1,64}/g).join('\n')}\n-----END PRIVATE KEY-----`;
 const jwk={...await crypto.subtle.exportKey('jwk',signing.publicKey),kid:'integration-unique-key',alg:'RS256'};
 const demoProject='demo-good-vibes-lab';
 assert.throws(()=>montarLojaExperimental({projectId:project,clientEmail:`service@${project}.iam.gserviceaccount.com`,privateKey:servicePem,mpToken:'simulado-mercadopago',webhookSecret:'simulado-segredo',sellerId:accountId,applicationId:'67890',apiKey:'simulado-chave',fetcher:async()=>{}}));
 assert.throws(()=>montarLojaExperimental({projectId:demoProject,clientEmail:`service@${demoProject}.iam.gserviceaccount.com`,privateKey:servicePem,mpToken:'outro-token',webhookSecret:'simulado-segredo',sellerId:accountId,applicationId:'67890',apiKey:'simulado-chave',fetcher:async()=>{}}));
 const now=Math.floor(Date.now()/1000), enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
 const message=`${enc({alg:'RS256',kid:jwk.kid})}.${enc({aud:demoProject,iss:`https://securetoken.google.com/${demoProject}`,sub:uid,iat:now-1,exp:now+600,auth_time:now-1})}`;
 const sig=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',signing.privateKey,new TextEncoder().encode(message));
 const loginToken=`${message}.${Buffer.from(sig).toString('base64url')}`;
 const fake=makeFakeServices(); let tokenCalls=0, keyCalls=0;
 const fetcher=async(url,options={})=>{
  if(url==='https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com') {keyCalls++;return Response.json({keys:[jwk]});}
  if(url==='https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=simulado-chave') return Response.json({users:[{localId:uid,disabled:false,validSince:String(now-5)}]});
  if(url==='https://oauth2.googleapis.com/token') {
   tokenCalls++;
   const assertion=new URLSearchParams(options.body).get('assertion').split('.');
   assert.equal(await crypto.subtle.verify('RSASSA-PKCS1-v1_5',service.publicKey,Buffer.from(assertion[2],'base64url'),new TextEncoder().encode(`${assertion[0]}.${assertion[1]}`)),true);
   return Response.json({access_token:'oauth-ficticio',token_type:'Bearer',expires_in:3600});
  }
  return fake.fetcher(url,options);
 };
 const route=montarLojaExperimental({projectId:demoProject,clientEmail:`service@${demoProject}.iam.gserviceaccount.com`,privateKey:servicePem,mpToken:'simulado-mercadopago',webhookSecret:'simulado-segredo',sellerId:accountId,applicationId:'67890',apiKey:'simulado-chave',fetcher});
 const request=(path,opts={})=>new Request(`https://example.test${path}`,{...opts,headers:{authorization:`Bearer ${loginToken}`,...opts.headers}});
 const created=await route(request('/test/checkout',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({orderId,selection:{produto:'tema_trilha',signos:['aries']}})}));
 assert.equal(created.status,200);
 async function hook(){
  const k=await crypto.subtle.importKey('raw',new TextEncoder().encode('simulado-segredo'),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const mac=await crypto.subtle.sign('HMAC',k,new TextEncoder().encode(`id:${providerId.toLowerCase()};request-id:${requestId};ts:${ts};`));
  return route(new Request(`https://example.test/test/webhook?type=order&data.id=${providerId}`,{method:'POST',headers:{'x-request-id':requestId,'x-signature':`ts=${ts},v1=${Buffer.from(mac).toString('hex')}`}}));
 }
 assert.equal((await (await hook()).json()).code,'pending');fake.approve();
 assert.equal((await (await hook()).json()).code,'applied');
 assert.equal((await (await hook()).json()).code,'already_applied');
 const result=await route(request('/test/rights'));assert.deepEqual((await result.json()).direitos.aries,{tema:true,trilha:true});
 assert.equal(tokenCalls,1);assert.ok(keyCalls>=1);
 assert.equal((await route(request('/test/checkout',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer invalido'},body:'{}'}))).status,401);
 const blocked=makeFakeServices();
 const disabledRoute=montarLojaExperimental({projectId:demoProject,clientEmail:`service@${demoProject}.iam.gserviceaccount.com`,privateKey:servicePem,mpToken:'simulado-mercadopago',webhookSecret:'simulado-segredo',sellerId:accountId,applicationId:'67890',apiKey:'simulado-chave',fetcher:async(url,opts)=>{
  if(url==='https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=simulado-chave') return Response.json({users:[{localId:uid,disabled:true,validSince:String(now-5)}]});
  if(url.startsWith('https://www.googleapis.com/')) return Response.json({keys:[jwk]});
  return blocked.fetcher(url,opts);
 }});
 const disabled=await disabledRoute(request('/test/checkout',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({orderId,selection:{produto:'tema_trilha',signos:['aries']}})}));
 assert.equal(disabled.status,401);assert.equal(blocked.calls.length,0);
 const untouched=makeFakeServices();
 const failing=montarLojaExperimental({projectId:demoProject,clientEmail:`service@${demoProject}.iam.gserviceaccount.com`,privateKey:servicePem,mpToken:'simulado-mercadopago',webhookSecret:'simulado-segredo',sellerId:accountId,applicationId:'67890',apiKey:'simulado-chave',fetcher:async(url,opts)=>{
  if(url==='https://oauth2.googleapis.com/token') return new Response('',{status:503});
  if(url==='https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=simulado-chave') return Response.json({users:[{localId:uid,disabled:false,validSince:String(now-5)}]});
  if(url.startsWith('https://www.googleapis.com/')) return Response.json({keys:[jwk]});
  return untouched.fetcher(url,opts);
 }});
 const failed=await failing(request('/test/checkout',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({orderId,selection:{produto:'tema_trilha',signos:['aries']}})}));
 assert.equal(failed.status,503);assert.equal(untouched.calls.length,0);
});
