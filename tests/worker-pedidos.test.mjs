import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reserveOrder} from '../worker-pagamentos/pedidos.mjs';
const id='93d092db-33bd-4cd9-92f8-9da1b9b10f7d';
const request={uid:'conta-a',orderId:id,selection:{produto:'pacote',signos:['leao','aries','peixes']}};
function fakeStore() {
 const data = new Map();
 return {async createIfAbsent(key, record) {if (!data.has(key)) data.set(key, structuredClone(record)); return structuredClone(data.get(key));}, data};
}
test('reserva idempotente e preço derivado do servidor',async()=>{
 const store=fakeStore(); const first=await reserveOrder(store,request);
 assert.equal(first.valorCentavos,1000); assert.equal(first.status,'reservado');
 assert.deepEqual(first.signos,['aries','leao','peixes']);
 const same=await reserveOrder(store,{...request,selection:{...request.selection,signos:['peixes','aries','leao']}});
 assert.deepEqual(first,same); assert.equal(store.data.size,1);
});
test('rejeita reutilização por outra conta ou outra seleção',async()=>{
 const store=fakeStore(); await reserveOrder(store,request);
 await assert.rejects(reserveOrder(store,{...request,uid:'conta-b'}));
 await assert.rejects(reserveOrder(store,{...request,selection:{produto:'tema',signos:['aries']}}));
 await assert.rejects(reserveOrder(store,{...request,selection:{...request.selection,valorCentavos:1}}));
});
test('propaga erro de armazenamento e não libera nada',async()=>{
 await assert.rejects(reserveOrder({createIfAbsent:async()=>{throw Error('indisponível')}},request));
 await assert.rejects(reserveOrder(fakeStore(),{...request,orderId:'invalido'}));
});
