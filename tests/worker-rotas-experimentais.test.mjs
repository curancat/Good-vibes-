import {test} from 'node:test';
import assert from 'node:assert/strict';
import {criarRotasExperimentais} from '../worker-pagamentos/rotas-experimentais.mjs';
const id='93d092db-33bd-4cd9-92f8-9da1b9b10f7d';
const selection={produto:'tema',signos:['aries']};
function setup(){
 const calls=[];
 const handle=criarRotasExperimentais({
   verifyToken:async token=>{calls.push(['auth',token]);if(token!=='valido')throw Error();return {uid:'alice'};},
   checkout:async data=>{calls.push(['checkout',data]);return {orderId:data.orderId};},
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
