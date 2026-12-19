import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {criarCotacaoMateriaisPreparacao} from '../worker-pagamentos/cotacao-materiais-preparacao.mjs';
import {cotarEconomiaPreparacao} from '../worker-pagamentos/catalogo-economia-preparacao.mjs';
const catalogo=JSON.parse(readFileSync('worker-pagamentos/catalogo-materiais-candidato.json','utf8'));
const cotar=criarCotacaoMateriaisPreparacao(catalogo);
test('soma itens diferentes e quantidades junto com gold, arredondando apenas no total',()=>{
 const linhas=[{produto:'material',materialId:'madeira_pinho',quantidade:3},{produto:'material',materialId:'quartzo',quantidade:2},{produto:'gold',quantidade:101}];
 const q=cotar(linhas);
 assert.equal(q.valorCentavos,46); // 15 + 20 + 10,1 centavos, arredondado para cima
 assert.equal(q.versaoCatalogo,3);assert.equal(q.moeda,'BRL');assert.equal(q.disponivelParaCompra,false);
 assert.ok(Object.isFrozen(q));assert.ok(Object.isFrozen(q.itens));
 assert.throws(()=>cotarEconomiaPreparacao(linhas),/Material inválido/);
});
test('desconhecidos, itens repetidos, quantidades inválidas e preço enviado são rejeitados',()=>{
 for(const linhas of [
  [{produto:'material',materialId:'arma_presilha',quantidade:1}],
  [{produto:'material',materialId:'madeira_pinho',quantidade:1},{produto:'material',materialId:'madeira_pinho',quantidade:2}],
  [{produto:'material',materialId:'madeira_pinho',quantidade:0}],
  [{produto:'material',materialId:'madeira_pinho',quantidade:1,valorCentavos:1}],
  [{produto:'material',materialId:'madeira_pinho',quantidade:1000001}]
 ])assert.throws(()=>cotar(linhas));
});
test('catálogo incorreto, duplicado ou com preços adulterados falha fechado',()=>{
 for(const bad of [
  {...catalogo,versao:2},{...catalogo,disponivelParaCompra:true},
  {...catalogo,materiais:[]},
  {...catalogo,materiais:[catalogo.materiais[0],catalogo.materiais[0]]},
  {...catalogo,materiais:[{...catalogo.materiais[0],valorCentavos:1}]},
  {...catalogo,materiais:[{...catalogo.materiais[0],referenciaGold:0}]}
 ])assert.throws(()=>criarCotacaoMateriaisPreparacao(bad));
});
test('catálogo é copiado na criação; alterações posteriores não mudam uma cotação',()=>{
 const copy=structuredClone(catalogo),quote=criarCotacaoMateriaisPreparacao(copy);
 copy.materiais.find(x=>x.id==='madeira_pinho').valorCentavos=999;
 assert.equal(quote([{produto:'material',materialId:'madeira_pinho',quantidade:1}]).valorCentavos,5);
});
test('cada material candidato é cotado com seu preço e quantidade, sem autorizar compra',()=>{
 for(const item of catalogo.materiais){
  const q=cotar([{produto:'material',materialId:item.id,quantidade:7}]);
  assert.equal(q.valorCentavos,item.valorCentavos*7,item.id);
  assert.equal(q.disponivelParaCompra,false);
 }
});
test('um carrinho com materiais e signo soma valores sem confiar em preço informado',()=>{
 const q=cotar([{produto:'material',materialId:'madeira_pinho',quantidade:4},{produto:'tema',signos:['aries']}]);
 assert.equal(q.valorCentavos,320);
});
