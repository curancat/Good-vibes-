import {test} from 'node:test';
import assert from 'node:assert/strict';
import {criarClienteManualExperimental} from '../js/loja-manual-cliente-experimental.mjs';
const orderId='93d092db-33bd-4cd9-92f8-9da1b9b10f7d',selecao={produto:'tema',signos:['aries']};
const user=()=>({uid:'alice',getIdToken:async()=> 'token.ficticio'});
const record={orderId,uid:'alice',produto:'tema',signos:['aries'],valorCentavos:300,moeda:'BRL',status:'reservado'};
test('reserva usa token sem UID nem preço no pedido e não envia mensagem',async()=>{
 const u=user();let sent;
 const cliente=criarClienteManualExperimental({getCurrentUser:()=>u,transport:async(path,options)=>{sent={path,options};return Response.json(record);}});
 const result=await cliente.reservar({orderId,selecao});
 assert.equal(sent.path,'/manual-test/orders');assert.deepEqual(JSON.parse(sent.options.body),{orderId,selection:selecao});
 assert.equal(sent.options.headers.authorization,'Bearer token.ficticio');assert.equal(sent.options.redirect,'error');
 assert.equal(result.pedido.valorCentavos,300);assert.equal(result.pixChave,'84999528925');assert.ok(result.whatsappUrl.startsWith('https://wa.me/5584999528925?text='));
});
test('resposta inconsistente não produz chave ou link',async()=>{
 const u=user();for(const patch of [{uid:'bob'},{valorCentavos:1},{signos:['touro']},{status:'pago'},{orderId:'outra'}]){
  const cliente=criarClienteManualExperimental({getCurrentUser:()=>u,transport:async()=>Response.json({...record,...patch})});
  await assert.rejects(cliente.reservar({orderId,selecao}));
 }
});
test('troca de conta durante token, transporte ou leitura cancela resultado',async()=>{
 let current=user(),release;const pending=new Promise(resolve=>{release=resolve;});
 current.getIdToken=()=>pending;let calls=0;
 const cliente=criarClienteManualExperimental({getCurrentUser:()=>current,transport:async()=>{calls++;return Response.json(record);}});
 const p=cliente.reservar({orderId,selecao});current=user();release('token.ficticio');await assert.rejects(p);assert.equal(calls,0);
 current=user();const changed=criarClienteManualExperimental({getCurrentUser:()=>current,transport:async()=>{current=user();return Response.json(record);}});
 await assert.rejects(changed.reservar({orderId,selecao}));
 current=user();const read=criarClienteManualExperimental({getCurrentUser:()=>current,transport:async()=>({ok:true,json:async()=>{current=user();return record;}})});
 await assert.rejects(read.reservar({orderId,selecao}));
});


test('repetição de pedido confirmado ou em revisão não induz novo pagamento',async()=>{
 const u=user();for(const status of ['confirmado','revisao']){
  const cliente=criarClienteManualExperimental({getCurrentUser:()=>u,transport:async()=>Response.json({...record,status})});
  const result=await cliente.reservar({orderId,selecao});
  assert.equal(result.pixChave,null);assert.equal(result.whatsappUrl,null);
 }
});
