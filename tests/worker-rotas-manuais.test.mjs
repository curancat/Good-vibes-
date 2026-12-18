import {test} from 'node:test';
import assert from 'node:assert/strict';
import {criarRotasManuaisExperimentais} from '../worker-pagamentos/rotas-manuais-experimentais.mjs';
const origin='https://exemplo.test',id='93d092db-33bd-4cd9-92f8-9da1b9b10f7d';
function setup(){
 const seen=[],service=Object.fromEntries(['reservar','meuPedido','pedidoOperador','direitos','conceder','revisar'].map(name=>[name,async input=>{seen.push({name,input});return name==='direitos'?{}:name==='conceder'?'aplicado':{orderId:id};}]));
 const handle=criarRotasManuaisExperimentais({service,origin,bodyTimeoutMs:30});
 const req=(path,body,headers={})=>new Request(`https://backend.test${path}`,{method:'POST',headers:{origin,authorization:'Bearer sessao.ficticia','content-type':'application/json',...headers},body:typeof body==='string'?body:JSON.stringify(body)});
 return {seen,handle,req};
}
test('aceita apenas campos e sessão previstos; não passa UID ou preço controlado pelo cliente',async()=>{
 const x=setup(),body={orderId:id,selection:{produto:'tema',signos:['aries']}};
 assert.equal((await x.handle(x.req('/manual-test/orders',body))).status,200);
 assert.deepEqual(x.seen[0],{name:'reservar',input:{...body,token:'sessao.ficticia'}});
 for(const extra of [{uid:'operador'}, {valorCentavos:1},{token:'forjado'}]) assert.equal((await x.handle(x.req('/manual-test/orders',{...body,...extra}))).status,400);
 assert.equal(x.seen.length,1);
});
test('recusa origens, URL com parâmetros, autorização inválida e corpo excessivo',async()=>{
 const x=setup();
 assert.equal((await x.handle(x.req('/manual-test/rights',{}, {origin:'https://outro.test'}))).status,403);
 assert.equal((await x.handle(x.req('/manual-test/rights?token=x',{}))).status,404);
 assert.equal((await x.handle(x.req('/manual-test/rights',{}, {authorization:'Bearer a b'}))).status,401);
 assert.equal((await x.handle(x.req('/manual-test/orders','x'.repeat(5000)))).status,400);
 assert.equal(x.seen.length,0);
});
test('falha do serviço não revela credenciais ou mensagens internas',async()=>{
 const service=Object.fromEntries(['reservar','meuPedido','pedidoOperador','direitos','conceder','revisar'].map(name=>[name,async()=>{throw Error('segredo fictício');}]));
 const handle=criarRotasManuaisExperimentais({service,origin});
 const response=await handle(new Request('https://backend.test/manual-test/rights',{method:'POST',headers:{origin,authorization:'Bearer sessao','content-type':'application/json'},body:'{}'}));
 assert.equal(response.status,503);assert.doesNotMatch(await response.text(),/segredo|sessao/);
});


test('preflight e resposta aceitam apenas origem e cabeçalhos estritos, sem cookies',async()=>{
 const x=setup();
 const preflight=headers=>new Request('https://backend.test/manual-test/orders',{method:'OPTIONS',headers:{origin,'access-control-request-method':'POST','access-control-request-headers':'authorization, content-type',...headers}});
 const response=await x.handle(preflight({}));assert.equal(response.status,204);
 assert.equal(response.headers.get('access-control-allow-origin'),origin);assert.equal(response.headers.get('access-control-allow-credentials'),null);assert.equal(response.headers.get('vary'),'Origin');
 assert.equal((await x.handle(preflight({'access-control-request-headers':'authorization, x-imprevisto'}))).status,403);
 assert.equal((await x.handle(preflight({origin:'https://outro.test'}))).headers.get('access-control-allow-origin'),null);
 const actual=await x.handle(x.req('/manual-test/rights',{}));assert.equal(actual.headers.get('access-control-allow-origin'),origin);
});
