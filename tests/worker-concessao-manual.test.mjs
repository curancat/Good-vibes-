import {test} from 'node:test';
import assert from 'node:assert/strict';
import {concederManualExperimental} from '../worker-pagamentos/concessao-manual-experimental.mjs';
const orderId='93d092db-33bd-4cd9-92f8-9da1b9b10f7d',id2='70d092db-33bd-4cd9-92f8-9da1b9b10f7d';
const order={orderId,uid:'alice',produto:'tema_trilha',signos:['aries'],valorCentavos:400,moeda:'BRL',status:'reservado'};
function mock(){
 const orders=new Map([[orderId,order],[id2,{...order,orderId:id2}]]), refs=new Map(),grants=new Map();
 return {orders,grants,async getOrder(id){return structuredClone(orders.get(id));},async confirmarManualAtomico({pedido,direitos,referencia}){
  const current=orders.get(pedido.orderId),used=refs.get(referencia);
  if(used && used!==pedido.orderId) throw Error('transferência já utilizada');
  if(current.status==='confirmado') {if(used!==pedido.orderId) throw Error('referência divergente');return 'ja_aplicado';}
  if(current.status!=='reservado') throw Error('pedido indisponível');
  refs.set(referencia,pedido.orderId);grants.set(pedido.orderId,direitos);orders.set(pedido.orderId,{...current,status:'confirmado'});return 'aplicado';
 }};
}
const args=store=>({credencialOperador:'sessao-ficticia-privada',orderId,referencia:'pix-ficticio-123',autorizar:async value=>value==='sessao-ficticia-privada'?{uid:'operador-ficticio'}:null,store});
test('somente confirmação autorizada permite concessão idempotente em armazenamento simulado',async()=>{
 const store=mock(),input=args(store);
 assert.equal(await concederManualExperimental(input),'aplicado');
 assert.equal(await concederManualExperimental(input),'ja_aplicado');
 assert.deepEqual(store.grants.get(orderId),[{uid:'alice',orderId,signo:'aries',tema:true,trilha:true}]);
 assert.equal(store.grants.size,1);
});
test('operador não autorizado e pedido inconsistente não concedem',async()=>{
 const store=mock();await assert.rejects(concederManualExperimental({...args(store),autorizar:async()=>false}));
 store.orders.set(orderId,{...order,valorCentavos:1});await assert.rejects(concederManualExperimental(args(store)));
 assert.equal(store.grants.size,0);
});
test('referência de transferência não pode ser reutilizada em outro pedido no armazenamento simulado',async()=>{
 const store=mock();await concederManualExperimental(args(store));
 await assert.rejects(concederManualExperimental({...args(store),orderId:id2}));
 assert.equal(store.grants.size,1);
});
test('revisão, falhas e resultados desconhecidos não são relatados como sucesso',async()=>{
 const store=mock();store.orders.set(orderId,{...order,status:'revisao'});
 await assert.rejects(concederManualExperimental(args(store)));
 store.orders.set(orderId,order);store.confirmarManualAtomico=async()=>{throw Error('falha simulada');};
 await assert.rejects(concederManualExperimental(args(store)));
 store.confirmarManualAtomico=async()=> 'outro';await assert.rejects(concederManualExperimental(args(store)));
 assert.equal(store.grants.size,0);
});


test('apenas UID verificado, nunca a credencial de sessão, segue para armazenamento',async()=>{
 const store=mock(),original=store.confirmarManualAtomico;
 store.confirmarManualAtomico=async data=>{assert.equal(data.operador,'operador-ficticio');assert.doesNotMatch(JSON.stringify(data),/sessao-ficticia-privada/);return original(data);};
 assert.equal(await concederManualExperimental(args(store)),'aplicado');
});
