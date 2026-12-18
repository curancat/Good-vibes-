import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import worker, { quote, SIGNS } from '../worker-pagamentos/worker.mjs';

test('preços e regras dos produtos são calculados no servidor', () => {
  assert.deepEqual(quote({produto:'tema', signos:['aries']}), {produto:'tema',signos:['aries'],valorCentavos:300,moeda:'BRL',disponivelParaCompra:false});
  assert.equal(quote({produto:'tema_trilha', signos:['peixes']}).valorCentavos, 400);
  for (const n of [3, 7]) assert.equal(quote({produto:'pacote', signos:SIGNS.slice(0,n)}).valorCentavos, 1000);
});
test('não aceita preços enviados pelo cliente, repetidos ou quantidades fora da regra', () => {
  for (const input of [{produto:'tema',signos:['aries'],valorCentavos:1},{produto:'pacote',signos:['aries','aries','leao']},{produto:'pacote',signos:SIGNS.slice(0,2)},{produto:'pacote',signos:SIGNS.slice(0,8)},{produto:'tema',signos:['outro']},{produto:'toString',signos:['aries']}]) assert.throws(() => quote(input));
});
test('endpoint só faz simulação; checkout e webhook indisponíveis', async () => {
  let r = await worker.fetch(new Request('https://example.test/health')); assert.equal((await r.json()).pagamentos, false);
  r = await worker.fetch(new Request('https://example.test/quote', {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({produto:'pacote',signos:['aries','leao','peixes']})})); assert.equal((await r.json()).valorCentavos,1000);
  r = await worker.fetch(new Request('https://example.test/quote', {method:'POST',headers:{'content-type':'application/json'},body:'{}'})); assert.equal(r.status,400);
  for (const route of ['/checkout','/webhook']) { r = await worker.fetch(new Request('https://example.test'+route,{method:'POST'})); assert.equal(r.status,404); }
});

test('regra genérica de DM limita também restaurações a coleções dm_', () => {
  const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  const generic = rules.split('match /{dmRoom}/{messageId} {')[1].split('// ---------- ÍNDICE DE PVs ----------')[0];
  assert.match(generic, /dmRoom\.matches\('dm_\.\*'\) && canRestore4/);
  assert.match(generic, /dmRoom\.matches\('dm_\.\*'\) && canRestoreDelete4/);
});

test('proposta de regras da loja não concede escrita direta ao cliente', () => {
  const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  for (const path of ['store_orders','store_grants']) {
    const block = rules.split(`match /${path}/{orderId} {`)[1]?.split('}')[0];
    assert.ok(block);
    assert.match(block, /resource\.data\.uid == request\.auth\.uid/);
    assert.match(block, /allow write: if false/);
  }
});

test('quote limita a leitura de corpo em fluxo sem confiar no content-length',async()=>{
 let cancelled=false;
 const stream=new ReadableStream({pull(controller){controller.enqueue(new Uint8Array(1024));},cancel(){cancelled=true;}});
 const request=new Request('https://example.test/quote',{method:'POST',headers:{'content-type':'application/json','content-length':'1'},body:stream,duplex:'half'});
 const response=await worker.fetch(request);assert.equal(response.status,413);assert.equal(cancelled,true);
});
test('quote recusa tamanho inválido, JSON inválido e tipo parecido com JSON',async()=>{
 for(const [headers,body,status] of [[{'content-type':'application/json','content-length':'xyz'},'{}',413],[{'content-type':'application/json'},'{',400],[{'content-type':'application/jsonp'},'{}',415]]){
  assert.equal((await worker.fetch(new Request('https://example.test/quote',{method:'POST',headers,body}))).status,status);
 }
});
