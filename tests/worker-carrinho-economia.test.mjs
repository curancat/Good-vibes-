import {test} from 'node:test';
import assert from 'node:assert/strict';
import {criarCotadorEconomiaExperimental} from '../worker-pagamentos/carrinho-economia-experimental.mjs';
// Preços fictícios servem apenas para verificar cálculos, não são oferta real.
const cotar=criarCotadorEconomiaExperimental({goldPorCentavo:10,materiais:{madeira_ficticia:8,diamante_ficticio:400}});
test('calcula quantidade livre, material e tema em centavos inteiros',()=>{
 const result=cotar([{produto:'gold',quantidade:100},{produto:'material',materialId:'madeira_ficticia',quantidade:10},{produto:'tema',signos:['aries']}]);
 assert.equal(result.valorCentavos,318);assert.equal(result.disponivelParaCompra,false);
});
test('frações de centavo são agregadas e arredondadas para cima no total',()=>{
 assert.equal(cotar([{produto:'gold',quantidade:1}]).valorCentavos,1);
 assert.equal(cotar([{produto:'gold',quantidade:2},{produto:'material',materialId:'madeira_ficticia',quantidade:1}]).valorCentavos,1);
 assert.equal(cotar([{produto:'material',materialId:'diamante_ficticio',quantidade:1}]).valorCentavos,40);
});
test('recusa adulteração, itens desconhecidos, quantidades e repetição',()=>{
 for(const lines of [[],[{produto:'gold',quantidade:0}],[{produto:'gold',quantidade:1.5}],[{produto:'gold',quantidade:10,valorCentavos:0}],[{produto:'material',materialId:'arma_relogio_de_bolso',quantidade:1}],[{produto:'material',materialId:'madeira_ficticia',quantidade:1000001}],[{produto:'gold',quantidade:1},{produto:'gold',quantidade:2}],[{produto:'tema',signos:['aries']},{produto:'tema_trilha',signos:['aries']}]] )assert.throws(()=>cotar(lines));
});
test('catálogo copiado não muda se configuração externa for alterada',()=>{
 const prices={item_ficticio:8};const safe=criarCotadorEconomiaExperimental({goldPorCentavo:10,materiais:prices});prices.item_ficticio=1;
 assert.equal(safe([{produto:'material',materialId:'item_ficticio',quantidade:10}]).valorCentavos,8);
 assert.throws(()=>criarCotadorEconomiaExperimental({goldPorCentavo:0,materiais:{}}));
});
