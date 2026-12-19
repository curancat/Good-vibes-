import {test} from 'node:test';
import assert from 'node:assert/strict';
import {criarAdminCarrinhoLaboratorio} from '../js/loja-admin-carrinho-laboratorio.mjs';
const id='93d092db-33bd-4cd9-92f8-9da1b9b10f7d';
const pedido=()=>({orderId:id,uid:'conta-ficticia',status:'reservado',moeda:'BRL',valorCentavos:321,itens:[{produto:'gold',quantidade:100},{produto:'material',materialId:'madeira_ficticia',quantidade:10},{produto:'tema',signos:['aries']}]});
function setup(response=pedido()){
 const states=[],calls=[];const admin=criarAdminCarrinhoLaboratorio({consultar:async()=>response,liberar:async x=>{calls.push(x);return 'aplicado';},onChange:s=>states.push(s)});return {admin,states,calls};
}
test('exibe resumo isolado, exige conferência e envia apenas pedido e referência',async()=>{
 const raw=pedido(),{admin,states,calls}=setup(raw);await admin.buscar(id);const view=states.at(-1).pedido;
 assert.deepEqual(view.itens,raw.itens);assert.ok(Object.isFrozen(view.itens[2].signos));raw.itens[1].quantidade=999;raw.uid='outra';assert.equal(view.itens[1].quantidade,10);assert.equal(view.uid,'conta-ficticia');
 for(const payload of [{referencia:'pix-ficticio-123',conferiPix:false,conferiConta:true},{referencia:'x',conferiPix:true,conferiConta:true}])await assert.rejects(admin.confirmar(payload));
 await admin.confirmar({referencia:'pix-ficticio-123',conferiPix:true,conferiConta:true,uid:'outra',quantidade:999});
 assert.deepEqual(calls,[{orderId:id,referencia:'pix-ficticio-123'}]);assert.equal(states.at(-1).pedido.status,'confirmado');await assert.rejects(admin.confirmar({referencia:'pix-ficticio-123',conferiPix:true,conferiConta:true}));
});
test('não libera pedido que não foi consultado ou que está em revisão',async()=>{
 const {admin,calls}=setup({...pedido(),status:'revisao'});await assert.rejects(admin.confirmar({referencia:'pix-ficticio-123',conferiPix:true,conferiConta:true}));await admin.buscar(id);await assert.rejects(admin.confirmar({referencia:'pix-ficticio-123',conferiPix:true,conferiConta:true}));assert.equal(calls.length,0);
});
test('dados inconsistentes e repetidos são recusados pelo modelo',async()=>{
 for(const patch of [{uid:'../outra'},{valorCentavos:0},{itens:[{produto:'gold',quantidade:0}]},{itens:[{produto:'material',materialId:'../x',quantidade:1}]},{itens:[{produto:'tema',signos:['aries']},{produto:'tema_trilha',signos:['aries']}]},{itens:[{produto:'pacote',signos:['aries']}]}]){
  const {admin,states}=setup({...pedido(),...patch});await assert.rejects(admin.buscar(id));assert.equal(states.at(-1).status,'erro');assert.equal(states.at(-1).pedido,null);
 }
});
test('limpar invalida consulta pendente e erro de entrega exige nova consulta',async()=>{
 let resolver;const events=[],admin=criarAdminCarrinhoLaboratorio({consultar:()=>new Promise(r=>{resolver=r;}),liberar:async()=>{throw Error('falha');},onChange:e=>events.push(e)});
 const first=admin.buscar(id);admin.limpar();resolver(pedido());await first;assert.equal(events.at(-1).status,'vazio');
 const second=admin.buscar(id);resolver(pedido());await second;await assert.rejects(admin.confirmar({referencia:'pix-ficticio-123',conferiPix:true,conferiConta:true}));assert.equal(events.at(-1).status,'erro');assert.equal(events.at(-1).pedido,null);
});
test('limpar durante entrega não cancela o servidor nem confunde a nova tela',async()=>{
 let resolver;const events=[];let called=0;
 const admin=criarAdminCarrinhoLaboratorio({consultar:async()=>pedido(),liberar:()=>{called++;return new Promise(r=>{resolver=r;});},onChange:e=>events.push(e)});
 await admin.buscar(id);const pending=admin.confirmar({referencia:'pix-ficticio-123',conferiPix:true,conferiConta:true});
 await assert.rejects(admin.buscar(id));admin.limpar();resolver('aplicado');await pending;
 assert.equal(called,1);assert.equal(events.at(-1).status,'vazio');assert.equal(events.at(-1).pedido,null);
});
