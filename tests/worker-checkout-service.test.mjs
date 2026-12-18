import {test} from 'node:test';
import assert from 'node:assert/strict';
import {prepareCheckout} from '../worker-pagamentos/checkout-service.mjs';
const id='93d092db-33bd-4cd9-92f8-9da1b9b10f7d';
const args={uid:'a',orderId:id,selection:{produto:'tema',signos:['aries']},accessToken:'ficticio',linkOrder:async()=> 'linked'};
function memory() { const records = new Map(); return {records,async createIfAbsent(key, record) { if(!records.has(key)) records.set(key, structuredClone(record)); return structuredClone(records.get(key)); }}; }
test('persiste pedido antes de criar checkout e repete mesma chave de idempotência',async()=>{
 const store=memory(); let count=0;
 const fetcher=async(url,options)=>{
  assert.equal(store.records.get(id).status,'reservado');
  assert.equal(options.headers['X-Idempotency-Key'],id);
  assert.equal(JSON.parse(options.body).total_amount,'3.00'); count++;
  return Response.json({id:'ORDTST123',checkout_url:'https://www.mercadopago.com.br/checkout/v1/redirect?order_id=ORDTST123'});
 };
 assert.equal((await prepareCheckout({...args,store,fetcher})).providerOrderId,'ORDTST123');
 await prepareCheckout({...args,store,fetcher}); assert.equal(count,2); assert.equal(store.records.size,1);
});
test('não contacta provedor se reserva falhar ou identificador for de outra pessoa',async()=>{
 const store=memory(); let calls=0;
 const fetcher=async()=>{calls++; return Response.json({id:'ORDTST123',checkout_url:'https://www.mercadopago.com.br/'});};
 await prepareCheckout({...args,store,fetcher});
 await assert.rejects(prepareCheckout({...args,store,fetcher,uid:'b'}));
 await assert.rejects(prepareCheckout({...args,store:{createIfAbsent:async()=>{throw Error('erro')}},fetcher}));
 assert.equal(calls,1);
});

test('não entrega endereço se falhar vínculo ou faltar persistência',async()=>{
 const store=memory(); let calls=0;
 const fetcher=async()=>{calls++;return Response.json({id:'ORDTST123',checkout_url:'https://www.mercadopago.com.br/checkout'});};
 await assert.rejects(prepareCheckout({...args,store,fetcher,linkOrder:async()=>{throw Error('indisponível');}}));
 await assert.rejects(prepareCheckout({...args,store,fetcher,linkOrder:undefined}));
 assert.equal(calls,1);
});

test('vínculo falho é recuperado repetindo a mesma tentativa e chave',async()=>{
 const store=memory(); const keys=[]; let links=0, providerCreates=0;
 const fetcher=async(url,options)=>{
  keys.push(options.headers['X-Idempotency-Key']);providerCreates++;
  return Response.json({id:'ORDTST123',checkout_url:'https://www.mercadopago.com.br/checkout'});
 };
 const linkOrder=async()=>{links++;if(links===1)throw Error('temporário');return 'linked';};
 await assert.rejects(prepareCheckout({...args,store,fetcher,linkOrder}));
 const response=await prepareCheckout({...args,store,fetcher,linkOrder});
 assert.equal(response.providerOrderId,'ORDTST123');assert.deepEqual(keys,[id,id]);
 // Duas requisições simuladas não provam a idempotência real do Mercado Pago.
 assert.equal(providerCreates,2);assert.equal(store.records.size,1);
});
