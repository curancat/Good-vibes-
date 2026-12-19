import {test} from 'node:test';
import assert from 'node:assert/strict';
import {criarPlanejadorMateriaisLaboratorio} from '../worker-pagamentos/plano-materiais-laboratorio.mjs';
import {cotarEconomiaPreparacao} from '../worker-pagamentos/catalogo-economia-preparacao.mjs';
const prices={madeira_ficticia:8,lingote_fictício:25};
const plan=criarPlanejadorMateriaisLaboratorio({catalogo:'laboratorio-1',materiais:prices,goldPorCentavo:10});
const pedido={orderId:'93d092db-33bd-4cd9-92f8-9da1b9b10f7d',uid:'comprador-ficticio',status:'reservado',catalogo:'laboratorio-1',moeda:'BRL',valorCentavos:321,itens:[{produto:'material',materialId:'madeira_ficticia',quantidade:10},{produto:'material',materialId:'lingote_fictício',quantidade:1},{produto:'gold',quantidade:100},{produto:'tema',signos:['aries']}]};
test('pedido fictício produz plano imutável de material, gold e tema',()=>{
 const p=plan(pedido);assert.equal(p.gold,100);assert.deepEqual(p.materiais,[{id:'madeira_ficticia',quantidade:10},{id:'lingote_fictício',quantidade:1}]);assert.deepEqual(p.temas,[{signo:'aries',tema:true,trilha:false}]);assert.ok(Object.isFrozen(p.materiais[0]));
 prices.madeira_ficticia=99999;assert.deepEqual(plan(pedido),p);
});
test('não aceita valores, catálogo, conta, itens ou estado adulterados',()=>{
 for(const patch of [{valorCentavos:1},{status:'confirmado'},{catalogo:'preparacao-1'},{uid:'../a'},{moeda:'USD'},{itens:[{produto:'material',materialId:'madeira_ficticia',quantidade:10,valor:1}]},{itens:[{produto:'material',materialId:'nao_aprovado',quantidade:1}]},{itens:[...pedido.itens,pedido.itens[0]]}])assert.throws(()=>plan({...pedido,...patch}));
 assert.throws(()=>criarPlanejadorMateriaisLaboratorio({catalogo:'preparacao-1',materiais:{},goldPorCentavo:10}));
});
test('catálogo padrão continua recusando materiais reais e itens especiais',()=>{
 for(const id of ['madeira_pinho','lingote_enfeitiçado','arma_presilha'])assert.throws(()=>cotarEconomiaPreparacao([{produto:'material',materialId:id,quantidade:1}]));
});
