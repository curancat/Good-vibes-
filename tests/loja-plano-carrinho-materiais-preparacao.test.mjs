import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {criarPlanejadorCarrinhoMateriaisPreparacao} from '../worker-pagamentos/plano-carrinho-materiais-preparacao.mjs';
const catalogo=JSON.parse(readFileSync('worker-pagamentos/catalogo-materiais-candidato.json','utf8'));
const planejar=criarPlanejadorCarrinhoMateriaisPreparacao(catalogo);
const base=()=>({orderId:'93d092db-33bd-4cd9-92f8-9da1b9b10f7d',uid:'comprador-ficticio',status:'reservado',moeda:'BRL',versaoCatalogo:3,valorCentavos:445,itens:[{produto:'material',materialId:'madeira_pinho',quantidade:3},{produto:'material',materialId:'quartzo',quantidade:2},{produto:'gold',quantidade:100},{produto:'tema_trilha',signos:['aries']}]});
test('recota e monta plano misto imutável, ainda indisponível para compra',()=>{
 const p=planejar(base());assert.equal(p.valorCentavos,445);assert.equal(p.gold,100);assert.equal(p.versaoCatalogo,3);assert.equal(p.disponivelParaCompra,false);
 assert.deepEqual(p.materiais,[{id:'madeira_pinho',quantidade:3},{id:'quartzo',quantidade:2}]);
 assert.deepEqual(p.direitos,[{signo:'aries',tema:true,trilha:true}]);
 assert.ok(Object.isFrozen(p));assert.ok(Object.isFrozen(p.materiais));assert.ok(Object.isFrozen(p.materiais[0]));assert.ok(Object.isFrozen(p.direitos[0]));
});

test('recusa estado, valor, versão, conta ou produtos adulterados',()=>{
 for(const patch of [{valorCentavos:444},{versaoCatalogo:2},{status:'confirmado'},{uid:'../conta'},{moeda:'USD'},{itens:[{produto:'material',materialId:'madeira_pinho',quantidade:3,valorCentavos:0}]},{itens:[{produto:'material',materialId:'arma_presilha',quantidade:1}]},{itens:[...base().itens,base().itens[0]]}])assert.throws(()=>planejar({...base(),...patch}));
});
test('alterar quantidades após cotação invalida o plano mesmo que arredondamento pareça próximo',()=>{
 const pedido=base();pedido.itens[0].quantidade=4;assert.throws(()=>planejar(pedido),/inconsistente/);
});
test('não concede trilha quando pedido é apenas tema',()=>{
 const pedido={...base(),valorCentavos:345,itens:[...base().itens.slice(0,3),{produto:'tema',signos:['aries']}]};
 assert.deepEqual(planejar(pedido).direitos,[{signo:'aries',tema:true,trilha:false}]);
});
