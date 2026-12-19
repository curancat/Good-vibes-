import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reservarPedidoManualExperimental} from '../worker-pagamentos/pedido-manual-experimental.mjs';
const orderId='93d092db-33bd-4cd9-92f8-9da1b9b10f7d';
function fakeStore(){const map=new Map();return {map,async createIfAbsent(id,record){if(!map.has(id))map.set(id,structuredClone(record));return structuredClone(map.get(id));}};}
const args=store=>({token:'token-ficticio',orderId,selection:{produto:'tema',signos:['aries']},verificarSessao:async()=>({uid:'alice'}),store});
test('reserva com a identidade verificada, preço calculado e sem conceder itens',async()=>{
 const store=fakeStore(),result=await reservarPedidoManualExperimental(args(store));
 assert.equal(result.uid,'alice');assert.equal(result.valorCentavos,300);assert.equal(result.status,'reservado');
 assert.deepEqual(await reservarPedidoManualExperimental(args(store)),result);assert.equal(store.map.size,1);
});
test('falha de autenticação ou tentativa de reutilização por outra conta não altera o pedido',async()=>{
 const store=fakeStore(),input=args(store);
 await assert.rejects(reservarPedidoManualExperimental({...input,verificarSessao:async()=>{throw Error('sessão inválida');}}));
 assert.equal(store.map.size,0);await reservarPedidoManualExperimental(input);
 await assert.rejects(reservarPedidoManualExperimental({...input,verificarSessao:async()=>({uid:'bob'})}));
 assert.equal(store.map.get(orderId).uid,'alice');
});
test('campos e preços extras na seleção são recusados',async()=>{
 const store=fakeStore();
 await assert.rejects(reservarPedidoManualExperimental({...args(store),selection:{produto:'tema',signos:['aries'],valorCentavos:1,uid:'bob'}}));
 assert.equal(store.map.size,0);
});
