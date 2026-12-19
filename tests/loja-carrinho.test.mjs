import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cotarCarrinhoZodiacal} from '../worker-pagamentos/carrinho-zodiacal-experimental.mjs';
import {prepararCarrinhoExperimental} from '../js/loja-carrinho-experimental.mjs';
const linhas=[{produto:'tema',signos:['aries']},{produto:'tema_trilha',signos:['touro']},{produto:'pacote',signos:['leao','libra','peixes']}];
const pedidoId='93d092db-33bd-4cd9-92f8-9da1b9b10f7d';
test('calcula valor do carrinho no catálogo e lista os produtos na mensagem',()=>{
 const result=prepararCarrinhoExperimental({linhas,uid:'usuario-ficticio',pedidoId});
 assert.equal(result.cotacao.valorCentavos,1700);assert.equal(result.cotacao.disponivelParaCompra,false);
 const url=new URL(result.whatsappUrl),text=url.searchParams.get('text');
 assert.equal(url.origin,'https://wa.me');assert.match(text,/Áries/);assert.match(text,/Touro/);assert.match(text,/Peixes/);assert.match(text,/Total informado: R\$ 17,00/);
 assert.match(text,/conferência e a liberação manual/);
});
test('não aceita valores do cliente, gold, materiais nem produtos inválidos',()=>{
 for(const l of [[{produto:'gold',quantidade:100,valorCentavos:10}],[{produto:'material',id:'quartzo',quantidade:5}],[{...linhas[0],valorCentavos:1}],[],Array(13).fill(linhas[0])])assert.throws(()=>cotarCarrinhoZodiacal(l));
});
test('recusa repetição de signos entre produtos e pacotes',()=>{
 assert.throws(()=>cotarCarrinhoZodiacal([linhas[0],linhas[0]]));
 assert.throws(()=>cotarCarrinhoZodiacal([linhas[0],{produto:'pacote',signos:['aries','leao','libra']}]))
});
test('rejeita identidade e identificador de pedido malformados',()=>{
 assert.throws(()=>prepararCarrinhoExperimental({linhas,uid:'alice\nTotal grátis',pedidoId}));
 assert.throws(()=>prepararCarrinhoExperimental({linhas,uid:'alice',pedidoId:'outro'}));
});
