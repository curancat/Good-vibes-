import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SessaoInvalida} from '../worker-pagamentos/firebase-auth.mjs';
import {criarRotasExperimentais} from '../worker-pagamentos/rotas-experimentais.mjs';
const id='93d092db-33bd-4cd9-92f8-9da1b9b10f7d';
const selection={produto:'tema',signos:['aries']};
function setup(){
 const calls=[];
 const handle=criarRotasExperimentais({
   verifyToken:async token=>{calls.push(['auth',token]);if(token!=='valido')throw new SessaoInvalida();return {uid:'alice'};},
   checkout:async data=>{calls.push(['checkout',data]);return {orderId:data.orderId,providerOrderId:'ORD123',checkoutUrl:'https://www.mercadopago.com.br/checkout',secret:'não divulgar'};},
   rights:async uid=>{calls.push(['rights',uid]);return {};},
   webhook:async request=>{calls.push(['webhook',request.url]);return {status:200,code:'pending'};}
 });
 return {handle,calls};
}
function req(path,{body,token='valido',method='POST',...rest}={}) {return new Request(`https://example.test${path}`,{method,headers:{authorization:`Bearer ${token}`,'content-type':'application/json'},...(body!==undefined?{body:JSON.stringify(body)}:{}),...rest});}
test('checkout usa uid autenticado, sem confiar em uid ou preço no cliente',async()=>{
 const {handle,calls}=setup();
 assert.equal((await handle(req('/test/checkout',{body:{orderId:id,selection}}))).status,200);
 assert.deepEqual(calls[1],['checkout',{uid:'alice',orderId:id,selection}]);
 for(const body of [{orderId:id,selection,uid:'bob'},{orderId:id,selection:{...selection,valorCentavos:1}},{orderId:id,selection:{produto:'pacote',signos:['aries']}},{orderId:'bad',selection}]) {
   assert.equal((await handle(req('/test/checkout',{body}))).status,400);
 }
 assert.equal(calls.filter(x=>x[0]==='checkout').length,1);
});
test('autenticação obrigatória e consulta limitada à identidade verificada',async()=>{
 const {handle,calls}=setup();
 assert.equal((await handle(req('/test/rights',{method:'GET',token:'invalido'}))).status,401);
 assert.equal((await handle(new Request('https://example.test/test/rights'))).status,401);
 assert.equal((await handle(req('/test/rights?uid=bob',{method:'GET'}))).status,200);
 assert.deepEqual(calls.at(-1),['rights','alice']);
});
test('limita corpo, rejeita JSON ou tipo inválido e não encaminha erro interno',async()=>{
 const {handle,calls}=setup();
 assert.equal((await handle(req('/test/checkout',{body:{orderId:id,selection,extra:'x'.repeat(5000)}}))).status,400);
 assert.equal((await handle(new Request('https://example.test/test/checkout',{method:'POST',headers:{authorization:'Bearer valido','content-type':'text/plain'},body:'{}'}))).status,400);
 assert.equal((await handle(new Request('https://example.test/test/checkout',{method:'POST',headers:{authorization:'Bearer valido','content-type':'application/json'},body:'{'}))).status,400);
 assert.equal(calls.filter(x=>x[0]==='checkout').length,0);
});
test('webhook passa requisição ao verificador injetado; demais caminhos recusados',async()=>{
 const {handle,calls}=setup();
 assert.equal((await handle(req('/test/webhook?type=order'))).status,200);
 assert.equal(calls[0][0],'webhook');
 assert.equal((await handle(req('/checkout',{body:{orderId:id,selection}}))).status,404);
 assert.equal((await handle(req('/test/webhook',{method:'GET'}))).status,404);
});

test('respostas públicas não incluem dados internos e falham fechadas',async()=>{
 const route=(overrides={})=>criarRotasExperimentais({verifyToken:async()=>({uid:'alice'}),checkout:async()=>({orderId:id,providerOrderId:'ORD123',checkoutUrl:'https://www.mercadopago.com.br/checkout',secret:'segredo'}),rights:async()=>({aries:{tema:true,trilha:false,secret:'segredo'}}),webhook:async()=>({status:200,code:'pending'}),...overrides});
 let response=await route()(req('/test/checkout',{body:{orderId:id,selection}}));
 assert.equal(response.status,200);assert.equal((await response.json()).secret,undefined);
 response=await route()(req('/test/rights',{method:'GET'}));
 assert.deepEqual(await response.json(),{direitos:{aries:{tema:true,trilha:false}}});
 for(const checkout of [async()=>({orderId:id,providerOrderId:'ORD123',checkoutUrl:'https://malicioso.test'}),async()=>{throw Error('segredo');}]) {
  response=await route({checkout})(req('/test/checkout',{body:{orderId:id,selection}}));
  assert.equal(response.status,503);assert.doesNotMatch(await response.text(),/segredo|malicioso/);
 }
 response=await route({rights:async()=>({desconhecido:{tema:true,trilha:true}})})(req('/test/rights',{method:'GET'}));
 assert.equal(response.status,503);
 response=await route({webhook:async()=>({status:200,code:'segredo'})})(req('/test/webhook'));
 assert.equal(response.status,503);assert.doesNotMatch(await response.text(),/segredo/);
});

test('indisponibilidade de autenticação não é confundida com sessão inválida',async()=>{
 let reached=false;
 const deps={checkout:async()=>{reached=true;},rights:async()=>{reached=true;},webhook:async()=>({status:200,code:'pending'})};
 for(const [verifyToken,status] of [[async()=>{throw new SessaoInvalida();},401],[async()=>{throw new Error('detalhe privado');},503],[async()=>null,503]]) {
  const response=await criarRotasExperimentais({...deps,verifyToken})(req('/test/rights',{method:'GET'}));
  assert.equal(response.status,status);assert.doesNotMatch(await response.text(),/detalhe privado/);
 }
 assert.equal(reached,false);
});


test('corpo lento é interrompido sem chamar checkout, mesmo se cancelamento não terminar',async()=>{
 let canceled=false,called=false;
 const stream=new ReadableStream({pull(){return new Promise(()=>{});},cancel(){canceled=true;return new Promise(()=>{});}});
 const handle=criarRotasExperimentais({verifyToken:async()=>({uid:'alice'}),checkout:async()=>{called=true;},rights:async()=>({}),webhook:async()=>({status:200,code:'pending'})},{bodyTimeoutMs:15});
 const request=new Request('https://example.test/test/checkout',{method:'POST',headers:{authorization:'Bearer valido','content-type':'application/json'},body:stream,duplex:'half'});
 assert.equal((await handle(request)).status,400);
 assert.equal(canceled,true);assert.equal(called,false);
});
