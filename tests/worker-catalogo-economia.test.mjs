import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cotarEconomiaPreparacao,GOLD_POR_CENTAVO} from '../worker-pagamentos/catalogo-economia-preparacao.mjs';
test('tabela de preparação calcula 100 gold por 10 centavos',()=>{
 assert.equal(GOLD_POR_CENTAVO,10);
 for(const [quantidade,valorCentavos] of [[1,1],[10,1],[11,2],[100,10],[1000,100],[10000,1000]]) {
  const result=cotarEconomiaPreparacao([{produto:'gold',quantidade}]);
  assert.equal(result.valorCentavos,valorCentavos);assert.equal(result.disponivelParaCompra,false);
 }
});
test('nenhum material é aceito antes da revisão individual',()=>{
 for(const materialId of ['madeira_pinho','diamante','arma_presilha'])
  assert.throws(()=>cotarEconomiaPreparacao([{produto:'material',materialId,quantidade:1}]));
});
test('mistura tema e gold mas não usa valor fornecido pelo cliente',()=>{
 const result=cotarEconomiaPreparacao([{produto:'tema',signos:['aries']},{produto:'gold',quantidade:100}]);
 assert.equal(result.valorCentavos,310);
 assert.throws(()=>cotarEconomiaPreparacao([{produto:'gold',quantidade:100,valorCentavos:1}]));
});
