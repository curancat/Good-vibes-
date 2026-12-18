import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCheckoutOrder} from '../worker-pagamentos/mercadopago-orders.mjs';
const orderId='8f7f2a96-bb31-42f4-81b4-4c3d42323898';
const args={selection:{produto:'pacote',signos:['aries','touro','leao']},orderId,accessToken:'token-ficticio'};
test('monta pedido com preço do servidor e idempotência estável; não efetua rede',async()=>{
 let calls=0;
 const fetcher=async(url,options)=>{
   calls++; assert.equal(url,'https://api.mercadopago.com/v1/orders'); assert.equal(options.redirect,'error');
   assert.equal(options.headers['X-Idempotency-Key'],orderId);
   const body=JSON.parse(options.body);
   assert.equal(body.total_amount,'10.00'); assert.equal(body.items[0].unit_price,'10.00');
   assert.equal(body.processing_mode,'manual'); assert.equal(body.external_reference,orderId);
   return Response.json({id:'ORDTST123',checkout_url:'https://www.mercadopago.com.br/checkout/v1/redirect?order_id=ORDTST123'});
 };
 assert.equal((await createCheckoutOrder(args,fetcher)).orderId,'ORDTST123'); assert.equal(calls,1);
});
test('rejeita valor fornecido pelo cliente e respostas inseguras',async()=>{
 await assert.rejects(createCheckoutOrder({...args,selection:{...args.selection,valorCentavos:1}},()=>{throw Error('não deveria chamar');}));
 await assert.rejects(createCheckoutOrder(args,async()=>Response.json({id:'ORDTST123',checkout_url:'https://fraude.example/'})));
 await assert.rejects(createCheckoutOrder(args,async()=>new Response('erro',{status:500})));
});
