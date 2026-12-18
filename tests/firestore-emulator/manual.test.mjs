/** Somente emulador e dados fictícios; não comprova IAM ou autenticação real. */
import {test,before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {initializeTestEnvironment,assertFails} from '@firebase/rules-unit-testing';
import {doc,setDoc,getDoc,getDocs,collection} from 'firebase/firestore';
import {firestoreConcessaoManual} from '../../worker-pagamentos/firestore-concessao-manual.mjs';
import {concederManualExperimental} from '../../worker-pagamentos/concessao-manual-experimental.mjs';
import {consultarDireitos} from '../../worker-pagamentos/consulta-direitos.mjs';
import {firestoreRevisaoManual} from '../../worker-pagamentos/firestore-revisao-manual.mjs';
import {firestorePedidoManual} from '../../worker-pagamentos/firestore-pedido-manual.mjs';
import {reserveOrder} from '../../worker-pagamentos/pedidos.mjs';
const projectId='demo-good-vibes-rules',ids=['93d092db-33bd-4cd9-92f8-9da1b9b10f7d','70d092db-33bd-4cd9-92f8-9da1b9b10f7d'];
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8080') throw Error('Emulador local obrigatório');
const fetcher=(url,opts)=>{
 const u=new URL(url);
 if(u.origin!=='https://firestore.googleapis.com'||!u.pathname.startsWith(`/v1/projects/${projectId}/databases/(default)/documents`)) throw Error('Rede externa proibida');
 return fetch(`http://127.0.0.1:8080${u.pathname}${u.search}`,opts);
};
const config={projectId,fetcher,getAccessToken:async()=> 'owner'};
const store=firestoreConcessaoManual(config);
const args=id=>({credencialOperador:'sessao-ficticia-privada',orderId:id,referencia:'pix-ficticio-123',autorizar:async()=>({uid:'operador-ficticio'}),store});
let env;
before(async()=>{env=await initializeTestEnvironment({projectId});});
after(async()=>{if(env)await env.cleanup();});
beforeEach(async()=>{
 await env.clearFirestore();
 await env.withSecurityRulesDisabled(async ctx=>{
  for(const id of ids) await setDoc(doc(ctx.firestore(),'manual_store_orders',id),{uid:'alice',orderId:id,produto:'tema_trilha',signos:['aries'],valorCentavos:400,moeda:'BRL',status:'reservado'});
 });
});

test('concede atomicamente e recusa reuso da transferência em outro pedido',async()=>{
 assert.equal(await concederManualExperimental(args(ids[0])),'aplicado');
 assert.equal(await concederManualExperimental(args(ids[0])),'ja_aplicado');
 await assert.rejects(concederManualExperimental(args(ids[1])));
 assert.equal((await store.getOrder(ids[1])).status,'reservado');
 assert.deepEqual((await consultarDireitos({...config,uid:'alice'})).aries,{tema:true,trilha:true});
 assert.deepEqual(Object.keys(await consultarDireitos({...config,uid:'bob'})),[]);
 await env.withSecurityRulesDisabled(async ctx=>{
  const docs=await getDocs(collection(ctx.firestore(),'manual_pix_references'));
  assert.equal(docs.size,1);assert.equal(docs.docs[0].data().operador,'operador-ficticio');
  assert.doesNotMatch(JSON.stringify(docs.docs[0].data()),/sessao-ficticia-privada/);
 });
});

test('repetições concorrentes não duplicam concessão nem reutilizam referência',async()=>{
 const outcomes=await Promise.allSettled([concederManualExperimental(args(ids[0])),concederManualExperimental(args(ids[1]))]);
 assert.equal(outcomes.filter(x=>x.status==='fulfilled').length,1);
 const states=await Promise.all(ids.map(id=>store.getOrder(id)));
 assert.equal(states.filter(x=>x.status==='confirmado').length,1);
 assert.equal(states.filter(x=>x.status==='reservado').length,1);
});

test('resultado perdido só é reconciliado se os três documentos conferem',async()=>{
 let lost=false;
 const wrapped=firestoreConcessaoManual({...config,fetcher:async(url,opts)=>{
  const response=await fetcher(url,opts);
  if(url.endsWith('/documents:commit')&&!lost){lost=true;throw Error('falha fictícia');}
  return response;
 }});
 assert.equal(await concederManualExperimental({...args(ids[0]),store:wrapped}),'ja_aplicado');
 assert.equal(lost,true);
 await env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),'store_grants',ids[0]),{uid:'bob'}));
 await assert.rejects(concederManualExperimental({...args(ids[0]),store:wrapped}));
});

test('clientes não podem criar pedidos manuais, concessões ou referências por conta própria',async()=>{
 const db=env.authenticatedContext('alice').firestore();
 await assertFails(setDoc(doc(db,'manual_store_orders',ids[1]),{uid:'alice',status:'confirmado'}));
 await assertFails(setDoc(doc(db,'store_grants',ids[1]),{uid:'alice'}));
 await assertFails(setDoc(doc(db,'manual_pix_references','ficticio'),{uid:'alice'}));
 await assertFails(getDoc(doc(db,'manual_pix_references','ficticio')));
});


test('reserva manual usa conta e preço do servidor, é idempotente e isolada das Orders Mercado Pago',async()=>{
 const manual=firestorePedidoManual(config);
 const id='20d092db-33bd-4cd9-92f8-9da1b9b10f7d';
 const request={uid:'alice',orderId:id,selection:{produto:'tema',signos:['peixes']}};
 const first=await reserveOrder(manual,request);
 assert.equal(first.valorCentavos,300);assert.equal(first.status,'reservado');
 assert.deepEqual(await reserveOrder(manual,request),first);
 await assert.rejects(reserveOrder(manual,{...request,uid:'bob'}));
 await assert.rejects(reserveOrder(manual,{...request,selection:{produto:'tema',signos:['aries']}}));
 assert.deepEqual(await store.getOrder(id),first);
 assert.deepEqual(Object.keys(await consultarDireitos({...config,uid:'alice'})),[]);
 await env.withSecurityRulesDisabled(async ctx=>{
  assert.equal((await getDoc(doc(ctx.firestore(),'store_orders',id))).exists(),false);
 });
});

test('fluxo manual simulado: reserva autenticada, nenhuma concessão antes da aprovação e liberação isolada',async()=>{
 const {reservarPedidoManualExperimental}=await import('../../worker-pagamentos/pedido-manual-experimental.mjs');
 const id='30d092db-33bd-4cd9-92f8-9da1b9b10f7d';
 const verify=async token=>{if(token!=='sessao-ficticia-alice')throw Error('sessão inválida');return {uid:'alice'};};
 const request={token:'sessao-ficticia-alice',orderId:id,selection:{produto:'pacote',signos:['aries','touro','peixes']},verificarSessao:verify,store:firestorePedidoManual(config)};
 const pedido=await reservarPedidoManualExperimental(request);
 assert.equal(pedido.uid,'alice');assert.equal(pedido.valorCentavos,1000);
 assert.deepEqual(Object.keys(await consultarDireitos({...config,uid:'alice'})),[]);
 const autorizacao={credencialOperador:'sessao-ficticia-privada',orderId:id,referencia:'pix-ficticio-456',autorizar:async()=>({uid:'operador-ficticio'}),store};
 await assert.rejects(concederManualExperimental({...autorizacao,autorizar:async()=>false}));
 assert.deepEqual(Object.keys(await consultarDireitos({...config,uid:'alice'})),[]);
 assert.equal(await concederManualExperimental(autorizacao),'aplicado');
 assert.equal(await concederManualExperimental(autorizacao),'ja_aplicado');
 const rights=await consultarDireitos({...config,uid:'alice'});
 for(const sign of ['aries','touro','peixes']) assert.deepEqual(rights[sign],{tema:true,trilha:true});
 assert.deepEqual(Object.keys(await consultarDireitos({...config,uid:'bob'})),[]);
});

test('composição Firebase simulada e Firestore emulado: sessão verificada e operador separado',async()=>{
 const {criarServicoManualExperimental}=await import('../../worker-pagamentos/servico-manual-experimental.mjs');
 const {criarRotasManuaisExperimentais}=await import('../../worker-pagamentos/rotas-manuais-experimentais.mjs');
 const {criarClienteManualExperimental}=await import('../../js/loja-manual-cliente-experimental.mjs');
 const now=1700000000, apiKey='chave-ficticia',id='40d092db-33bd-4cd9-92f8-9da1b9b10f7d';
 const keys=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
 const jwk={...await crypto.subtle.exportKey('jwk',keys.publicKey),kid:'chave-ficticia',alg:'RS256'};
 const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
 async function sign(sub){
  const msg=`${enc({alg:'RS256',kid:jwk.kid})}.${enc({aud:projectId,iss:`https://securetoken.google.com/${projectId}`,sub,iat:now-1,exp:now+600,auth_time:now-100})}`;
  return `${msg}.${Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',keys.privateKey,new TextEncoder().encode(msg))).toString('base64url')}`;
 }
 const authFetch=async(url,opts)=>{
  if(url.startsWith('https://www.googleapis.com/service_accounts/'))return Response.json({keys:[jwk]});
  if(url===`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${apiKey}`){
   const sub=JSON.parse(Buffer.from(JSON.parse(opts.body).idToken.split('.')[1],'base64url')).sub;
   return Response.json({users:[{localId:sub,disabled:false,validSince:String(now-100)}]});
  }
  throw Error('Rede externa proibida');
 };
 const service=criarServicoManualExperimental({projectId,apiKey,uidOperador:'operador-ficticio',now,fetcher:authFetch,storePedido:firestorePedidoManual(config),storeConcessao:firestoreConcessaoManual(config),storeRevisao:firestoreRevisaoManual(config),consultarDireitos:uid=>consultarDireitos({...config,uid})});
 const buyer=await sign('alice'),operator=await sign('operador-ficticio');
 const router=criarRotasManuaisExperimentais({service,origin:'https://app-ficticio.test'});
 const user={uid:'alice',getIdToken:async()=>buyer};
 const client=criarClienteManualExperimental({getCurrentUser:()=>user,transport:(path,options)=>router(new Request(`https://app-ficticio.test${path}`,{...options,headers:{...options.headers,origin:'https://app-ficticio.test'}}))});
 const reserved=await client.reservar({orderId:id,selecao:{produto:'tema_trilha',signos:['touro']}});
 assert.equal(reserved.pedido.uid,'alice');assert.equal(reserved.pedido.valorCentavos,400);
 assert.equal((await service.meuPedido({token:buyer,orderId:id})).status,'reservado');
 assert.equal((await service.pedidoOperador({token:operator,orderId:id})).uid,'alice');
 await assert.rejects(service.meuPedido({token:operator,orderId:id}));
 await assert.rejects(service.pedidoOperador({token:buyer,orderId:id}));
 await assert.rejects(service.conceder({token:buyer,orderId:id,referencia:'pix-ficticio-789'}));
 assert.deepEqual(Object.keys(await service.direitos({token:buyer,uid:'operador-ficticio'})),[]);
 assert.equal(await service.conceder({token:operator,orderId:id,referencia:'pix-ficticio-789'}),'aplicado');
 assert.deepEqual((await service.direitos({token:buyer})).touro,{tema:true,trilha:true});
 assert.deepEqual(Object.keys(await service.direitos({token:operator,uid:'alice'})),[]);
 await assert.rejects(service.revisar({token:buyer,orderId:id,motivo:'erro'}));
 assert.equal(await service.revisar({token:operator,orderId:id,motivo:'reembolso_integral'}),'revisado');
 assert.equal(await service.revisar({token:operator,orderId:id,motivo:'reembolso_integral'}),'ja_revisado');
 assert.equal((await service.meuPedido({token:buyer,orderId:id})).status,'revisao');
 assert.deepEqual(Object.keys(await service.direitos({token:buyer})),[]);
 const repeat=await client.reservar({orderId:id,selecao:{produto:'tema_trilha',signos:['touro']}});
 assert.equal(repeat.pedido.status,'revisao');assert.equal(repeat.pixChave,null);
 await assert.rejects(service.conceder({token:operator,orderId:id,referencia:'pix-ficticio-789'}));
});

test('revisão atômica preserva outras compras, referência e evita reconcessão',async()=>{
 const reviews=firestoreRevisaoManual(config);
 await concederManualExperimental(args(ids[0]));
 await concederManualExperimental({...args(ids[1]),referencia:'pix-ficticio-outra'});
 const first=await store.getOrder(ids[0]);
 assert.equal(await reviews.revisar({pedido:first,operador:'operador-ficticio',motivo:'contestacao'}),'revisado');
 assert.equal(await reviews.revisar({pedido:first,operador:'operador-ficticio',motivo:'contestacao'}),'ja_revisado');
 await assert.rejects(reviews.revisar({pedido:first,operador:'operador-ficticio',motivo:'erro'}));
 assert.deepEqual((await consultarDireitos({...config,uid:'alice'})).aries,{tema:true,trilha:true});
 assert.equal((await store.getOrder(ids[0])).status,'revisao');
 await assert.rejects(concederManualExperimental(args(ids[0])));
 await env.withSecurityRulesDisabled(async ctx=>{
  const db=ctx.firestore();
  assert.equal((await getDocs(collection(db,'manual_pix_references'))).size,2);
  assert.equal((await getDocs(collection(db,'manual_store_reviews'))).size,1);
 });
 const db=env.authenticatedContext('alice').firestore();
 await assertFails(getDoc(doc(db,'manual_store_reviews',ids[0])));
 await assertFails(setDoc(doc(db,'manual_store_reviews',ids[0]),{motivo:'erro'}));
});

test('revisão reconcilia resposta perdida e recusa registro inconsistente',async()=>{
 await concederManualExperimental(args(ids[0]));const pedido=await store.getOrder(ids[0]);let lost=false;
 const reviews=firestoreRevisaoManual({...config,fetcher:async(url,opts)=>{
  const response=await fetcher(url,opts);
  if(url.endsWith('/documents:commit')&&!lost){lost=true;throw Error('resposta perdida');}
  return response;
 }});
 assert.equal(await reviews.revisar({pedido,operador:'operador-ficticio',motivo:'erro'}),'ja_revisado');
 assert.equal(lost,true);
 await env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),'manual_store_reviews',ids[0]),{uid:'bob'}));
 await assert.rejects(reviews.revisar({pedido,operador:'operador-ficticio',motivo:'erro'}));
});
