import {test} from 'node:test';
import assert from 'node:assert/strict';
import {diagnosticarWebhook} from '../worker-pagamentos/webhook-diagnostico.mjs';
const secret='segredo-ficticio',requestId='teste-123',dataId='ORD123ABC',ts='1700000000';
const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
const mac=await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(`id:ord123abc;request-id:${requestId};ts:${ts};`));
const signature=`ts=${ts},v1=${Buffer.from(mac).toString('hex')}`;
function request({url=`https://example.test/webhook-diagnostico?type=order&data.id=${dataId}`,signatureHeader=signature,requestIdHeader=requestId,body='{"valor":"não confiar"}',extraHeaders={}}={}) {
 return new Request(url,{method:'POST',headers:{'x-signature':signatureHeader,'x-request-id':requestIdHeader,...extraHeaders},body});
}
const env={enabled:'SIM',secret};
test('valida assinatura e responde sem dados, sem consultar provedor ou conceder direitos',async()=>{
 const response=await diagnosticarWebhook(request(),env);
 assert.equal(response.status,503);assert.equal(response.headers.get('cache-control'),'no-store');
 assert.deepEqual(await response.json(),{resultado:'assinatura_verificada_sem_processar'});
});
test('recusa assinatura incorreta ou parâmetros repetidos sem devolver conteúdo interno',async()=>{
 for(const req of [request({signatureHeader:'ts=1,v1=123'}),request({requestIdHeader:'outro'}),request({url:'https://example.test/webhook-diagnostico?type=order&data.id=ORD123ABC&data.id=outro'}),request({url:'https://example.test/webhook-diagnostico?type=payment&data.id=ORD123ABC'})]) {
  const response=await diagnosticarWebhook(req,env);assert.ok([400,401].includes(response.status));assert.doesNotMatch(await response.text(),/segredo-ficticio|ORD123ABC|não confiar/);
 }
});
test('falha fechado sem ativação ou segredo; rejeita tamanho declarado excessivo',async()=>{
 for(const config of [{},{enabled:'SIM'},{enabled:'NAO',secret},{enabled:'SIM',secret:'x'.repeat(1025)}]) assert.equal((await diagnosticarWebhook(request(),config)).status,503);
 assert.equal((await diagnosticarWebhook(request({extraHeaders:{'content-length':'9000'}}),env)).status,400);
});
test('rota de saúde e caminhos não são webhook da loja',async()=>{
 assert.deepEqual(await (await diagnosticarWebhook(new Request('https://example.test/health'))).json(),{status:'diagnostico_sem_pagamentos'});
 assert.equal((await diagnosticarWebhook(new Request('https://example.test/webhook-diagnostico'))).status,404);
 assert.equal((await diagnosticarWebhook(request({url:'https://example.test/webhook?type=order&data.id=ORD123ABC'}),env)).status,404);
});
test('corpo não faz parte do manifesto verificado e nunca deve fundamentar decisões',async()=>{
 for(const body of ['{"status":"processed"}','{"status":"qualquer-outro"}']) {
  const response=await diagnosticarWebhook(request({body}),env);
  assert.equal(response.status,503);
  assert.deepEqual(await response.json(),{resultado:'assinatura_verificada_sem_processar'});
 }
});

test('limita bytes efetivos mesmo sem content-length e aceita o limite exato',async()=>{
 for(const [size,expected] of [[8192,503],[8193,413]]) {
  const response=await diagnosticarWebhook(request({body:'x'.repeat(size)}),env);
  assert.equal(response.status,expected);
 }
});
test('interrompe corpo lento e não reconhece entrega',async()=>{
 let canceled=false;
 const stream=new ReadableStream({pull(){return new Promise(()=>{});},cancel(){canceled=true;}});
 const req=new Request(`https://example.test/webhook-diagnostico?type=order&data.id=${dataId}`,{method:'POST',headers:{'x-signature':signature,'x-request-id':requestId},body:stream,duplex:'half'});
 const response=await diagnosticarWebhook(req,env,{tempoLimiteMs:15});
 assert.equal(response.status,408);assert.equal(canceled,true);
});
test('assinatura inválida é rejeitada antes da leitura do corpo',async()=>{
 let pulls=0;
 const stream=new ReadableStream({pull(){pulls++;return new Promise(()=>{});}});
 const req=new Request(`https://example.test/webhook-diagnostico?type=order&data.id=${dataId}`,{method:'POST',headers:{'x-signature':'invalida','x-request-id':requestId},body:stream,duplex:'half'});
 assert.equal((await diagnosticarWebhook(req,env)).status,401);
 // Pode haver pré-busca de um chunk pelo runtime, mas nenhuma leitura pela rotina.
 assert.ok(pulls<=1);
});

test('limitação conhecida: assinatura repetida ainda é verificada, sem proteção contra replay',async()=>{
 // Não é uma garantia de segurança: documenta o bloqueio de implantação atual.
 // Cada Request precisa de um corpo novo, mas os dados assinados são idênticos.
 for(let i=0;i<2;i++) {
  const response=await diagnosticarWebhook(request(),env);
  assert.equal(response.status,503);
  assert.deepEqual(await response.json(),{resultado:'assinatura_verificada_sem_processar'});
 }
});
