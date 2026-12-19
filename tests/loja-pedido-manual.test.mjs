import {test} from 'node:test';
import assert from 'node:assert/strict';
import {prepararPedidoManual} from '../js/loja-pedido-manual-experimental.mjs';
const pedidoId='93d092db-33bd-4cd9-92f8-9da1b9b10f7d';
const input={selecao:{produto:'tema_trilha',signos:['aries']},uid:'conta-ficticia',pedidoId};
test('prepara mensagem somente com dados necessários e valor calculado',()=>{
 const result=prepararPedidoManual(input),url=new URL(result.whatsappUrl),text=url.searchParams.get('text');
 assert.equal(url.origin,'https://wa.me');assert.equal(url.pathname,'/5584999528925');
 assert.equal(result.pixChave,'84999528925');assert.equal(result.valorCentavos,400);
 assert.match(text,/Produto: Tema \+ trilha/);assert.match(text,/Signos: Áries/);assert.match(text,/Valor informado: R\$ 4,00/);
 assert.match(text,/anexar o comprovante nesta conversa/);assert.match(text,/conferência e a liberação manual/);
 assert.equal(Object.isFrozen(result.signos),true);
});
test('preços e seleção: individuais exigem um signo e pacote exige três a sete',()=>{
 for(const [produto,signos,valor] of [['tema',['aries'],300],['tema_trilha',['peixes'],400],['pacote',['aries','touro','leao'],1000]]) assert.equal(prepararPedidoManual({...input,selecao:{produto,signos}}).valorCentavos,valor);
 for(const selecao of [{produto:'tema',signos:['aries','touro']},{produto:'pacote',signos:['aries']},{produto:'tema',signos:['aries'],valorCentavos:1},{produto:'tema',signos:['maligno']}]) assert.throws(()=>prepararPedidoManual({...input,selecao}));
});
test('recusa dados malformados e texto injetado em identificadores',()=>{
 for(const change of [{uid:'alice\nValor: R$ 0'},{uid:''},{pedidoId:'../outro'},{pedidoId:'93d092db-33bd-1cd9-92f8-9da1b9b10f7d'}]) assert.throws(()=>prepararPedidoManual({...input,...change}));
});
