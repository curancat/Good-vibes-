import {test} from 'node:test';
import assert from 'node:assert/strict';
import {criarClienteLojaExperimental} from '../js/loja-cliente-experimental.mjs';
import {criarRotasExperimentais} from '../worker-pagamentos/rotas-experimentais.mjs';
const id='93d092db-33bd-4cd9-92f8-9da1b9b10f7d';
const account={uid:'alice',getIdToken:async()=> 'token.ficticio'};
const selection={produto:'tema_trilha',signos:['aries']};

test('cliente de laboratório interage com rotas simuladas sem enviar uid ou preço',async()=>{
 let saved;
 const route=criarRotasExperimentais({verifyToken:async token=>{assert.equal(token,'token.ficticio');return {uid:'alice'};},checkout:async args=>{saved=args;return {orderId:args.orderId,providerOrderId:'ORDTST123',checkoutUrl:'https://www.mercadopago.com.br/checkout/v1/redirect'};},rights:async uid=>{assert.equal(uid,'alice');return {aries:{tema:true,trilha:true}};},webhook:async()=>({status:200,code:'pending'})});
 const transport=async(path,options)=>{assert.ok(path.startsWith('/test/'));assert.equal(options.credentials,'omit');assert.equal(options.redirect,'error');return route(new Request(`https://fake.test${path}`,options));};
 const client=criarClienteLojaExperimental({getCurrentUser:()=>account,transport});
 assert.deepEqual({...await client.consultarDireitos()},{aries:{tema:true,trilha:true}});
 const result=await client.iniciarCheckout({orderId:id,selection});
 assert.equal(result.providerOrderId,'ORDTST123');assert.deepEqual(saved,{uid:'alice',orderId:id,selection});
});
test('rejeita seleções inválidas antes de chamar a rede',async()=>{
 let calls=0;const client=criarClienteLojaExperimental({getCurrentUser:()=>account,transport:async()=>{calls++;}});
 for(const s of [{produto:'tema',signos:['aries','touro']},{produto:'pacote',signos:['aries','aries','leao']},{...selection,valorCentavos:1}]) await assert.rejects(client.iniciarCheckout({orderId:id,selection:s}));
 await assert.rejects(client.iniciarCheckout({orderId:'inválido',selection}));assert.equal(calls,0);
});
test('troca de conta durante solicitação descarta resultado',async()=>{
 let user=account;
 const client=criarClienteLojaExperimental({getCurrentUser:()=>user,transport:async()=>{user={uid:'bob',getIdToken:async()=> 'outro'};return Response.json({direitos:{aries:{tema:true,trilha:true}}});}});
 await assert.rejects(client.consultarDireitos(),{message:'Sessão alterada'});
});
test('não aceita resposta adulterada nem endereço de checkout fora do Mercado Pago',async()=>{
 const response=body=>criarClienteLojaExperimental({getCurrentUser:()=>account,transport:async()=>Response.json(body)});
 await assert.rejects(response({direitos:{aries:{tema:false,trilha:true}}}).consultarDireitos());
 await assert.rejects(response({direitos:{inexistente:{tema:true,trilha:true}}}).consultarDireitos());
 await assert.rejects(response({orderId:id,providerOrderId:'ORDTST123',checkoutUrl:'https://fraude.example/'}).iniciarCheckout({orderId:id,selection}));
 await assert.rejects(response({orderId:id,providerOrderId:'ORDTST123',checkoutUrl:'https://www.mercadopago.com.br.evil.example/'}).iniciarCheckout({orderId:id,selection}));
});
test('sessão ausente ou erro não devolvem direitos',async()=>{
 const client=criarClienteLojaExperimental({getCurrentUser:()=>null,transport:async()=>{throw Error('não deveria chamar');}});
 await assert.rejects(client.consultarDireitos(),{message:'Entre na conta'});
 const unavailable=criarClienteLojaExperimental({getCurrentUser:()=>account,transport:async()=>new Response('',{status:503})});
 await assert.rejects(unavailable.consultarDireitos(),{message:'Serviço indisponível'});
});
