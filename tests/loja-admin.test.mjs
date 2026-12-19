import {test} from 'node:test';
import assert from 'node:assert/strict';
import {criarAdminLojaExperimental} from '../js/loja-admin-experimental.mjs';
const orderId='93d092db-33bd-4cd9-92f8-9da1b9b10f7d',order={orderId,uid:'alice',status:'reservado',produto:'tema',signos:['aries'],valorCentavos:300,moeda:'BRL'};
const confirmation={referencia:'pix-ficticio-123',conferiPix:true,conferiConta:true};
test('exige conferências explícitas e só chama a concessão uma vez',async()=>{
 const states=[],calls=[];const model=criarAdminLojaExperimental({consultar:async()=>order,conceder:async data=>{calls.push(data);return 'aplicado';},onChange:s=>states.push(s)});
 await model.buscar(orderId);
 for(const args of [{...confirmation,conferiPix:false},{...confirmation,conferiConta:false},{...confirmation,referencia:'x'}])await assert.rejects(model.liberar(args));
 assert.equal(calls.length,0);await model.liberar(confirmation);
 assert.deepEqual(calls,[{orderId,referencia:confirmation.referencia}]);assert.equal(states.at(-1).pedido.status,'confirmado');
 await assert.rejects(model.liberar(confirmation));
});
test('falha exige nova consulta e não informa que liberou',async()=>{
 const states=[];const model=criarAdminLojaExperimental({consultar:async()=>order,conceder:async()=>{throw Error('erro');},onChange:s=>states.push(s)});
 await model.buscar(orderId);await assert.rejects(model.liberar(confirmation));assert.equal(states.at(-1).status,'erro');
 await assert.rejects(model.liberar(confirmation));
});
test('limpar ao trocar de conta descarta resposta tardia',async()=>{
 let resolve;const pending=new Promise(r=>resolve=r),states=[];
 const model=criarAdminLojaExperimental({consultar:()=>pending,conceder:async()=> 'aplicado',onChange:s=>states.push(s)});
 const running=model.buscar(orderId);model.limpar();resolve(order);await running;
 assert.equal(states.at(-1).status,'vazio');await assert.rejects(model.liberar(confirmation));
});
