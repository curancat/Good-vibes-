import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,stat,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {criarUmaOrder} from '../tools/criar-order-teste.mjs';

async function fixture(fn){const dir=await mkdtemp(join(tmpdir(),'gv-order-test-'));try{await fn(join(dir,'estado.jsonl'));}finally{await rm(dir,{recursive:true,force:true});}}
test('registra antes da rede e cria uma única Order sem salvar token',()=>fixture(async statePath=>{
 let calls=0;
 const fetcher=async(url,options)=>{
  calls++;assert.equal(url,'https://api.mercadopago.com/v1/orders');assert.equal(options.redirect,'error');assert.equal(options.method,'POST');
  const initial=JSON.parse((await readFile(statePath,'utf8')).trim());assert.equal(initial.fase,'iniciada');
  assert.equal(options.headers['X-Idempotency-Key'],initial.orderId);
  const payload=JSON.parse(options.body);assert.equal(payload.processing_mode,'manual');assert.equal(payload.total_amount,'3.00');assert.equal(payload.external_reference,initial.orderId);
  return Response.json({id:'ORDficticio',checkout_url:'https://www.mercadopago.com.br/checkout/ficticio'});
 };
 assert.equal(await criarUmaOrder({token:'token-ficticio',statePath,fetcher}),'order_criada');
 const text=await readFile(statePath,'utf8');assert.ok(!text.includes('token-ficticio'));assert.equal(JSON.parse(text.trim().split('\n')[1]).fase,'criada');
 assert.equal((await stat(statePath)).mode&0o777,0o600);
 assert.equal(await criarUmaOrder({token:'token-ficticio',statePath,fetcher}),'tentativa_ja_registrada');assert.equal(calls,1);
}));
test('resposta perdida bloqueia nova tentativa e não divulga segredos',()=>fixture(async statePath=>{
 let calls=0;const fetcher=async()=>{calls++;throw Error('token-ficticio');};
 assert.equal(await criarUmaOrder({token:'token-ficticio',statePath,fetcher}),'resultado_indeterminado');
 assert.equal(await criarUmaOrder({token:'token-ficticio',statePath,fetcher}),'tentativa_ja_registrada');assert.equal(calls,1);
 assert.ok(!(await readFile(statePath,'utf8')).includes('token-ficticio'));
}));
test('entrada inválida ou arquivo indisponível não enviam requisição',()=>fixture(async statePath=>{
 let calls=0;const fetcher=async()=>{calls++;};
 assert.equal(await criarUmaOrder({token:'x\n',statePath,fetcher}),'dados_invalidos');
 assert.equal(await criarUmaOrder({token:'token-ficticio',statePath:join(statePath,'impossivel'),fetcher}),'registro_indisponivel');
 assert.equal(calls,0);
}));
