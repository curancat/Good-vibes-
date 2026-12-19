import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planejarCarrinhoExperimental} from '../worker-pagamentos/plano-carrinho-experimental.mjs';
const pedido={orderId:'93d092db-33bd-4cd9-92f8-9da1b9b10f7d',uid:'comprador-ficticio',status:'reservado',catalogo:'preparacao-1',moeda:'BRL',valorCentavos:410,itens:[{produto:'gold',quantidade:100},{produto:'tema_trilha',signos:['aries']}]};
test('plano reproduz o pedido salvo e não altera saldo ou concede itens',()=>{
 const plan=planejarCarrinhoExperimental(pedido);
 assert.equal(plan.gold,100);assert.deepEqual(plan.temas,[{signo:'aries',tema:true,trilha:true}]);assert.equal(plan.uid,pedido.uid);
 assert.ok(Object.isFrozen(plan));assert.ok(Object.isFrozen(plan.temas[0]));
});
test('recusa pedido inconsistente, catálogo não reconhecido e status inadequado',()=>{
 for(const patch of [{valorCentavos:1},{moeda:'USD'},{catalogo:'outro'},{status:'confirmado'},{uid:''},{orderId:'../outro'},{itens:[{produto:'gold',quantidade:9999999}]}])assert.throws(()=>planejarCarrinhoExperimental({...pedido,...patch}));
});
test('material não revisado ou valor alterado no item não pode chegar ao plano',()=>{
 assert.throws(()=>planejarCarrinhoExperimental({...pedido,itens:[{produto:'material',materialId:'diamante',quantidade:1}]}));
 assert.throws(()=>planejarCarrinhoExperimental({...pedido,itens:[{produto:'gold',quantidade:100,valorCentavos:1}]}));
});
