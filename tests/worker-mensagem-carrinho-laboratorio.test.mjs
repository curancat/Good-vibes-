import {test} from 'node:test';
import assert from 'node:assert/strict';
import {criarCotadorEconomiaExperimental} from '../worker-pagamentos/carrinho-economia-experimental.mjs';
import {criarMensagemCarrinhoLaboratorio} from '../worker-pagamentos/mensagem-carrinho-laboratorio.mjs';
const cotar=criarCotadorEconomiaExperimental({goldPorCentavo:10,materiais:{madeira_ficticia:8}});
const montar=criarMensagemCarrinhoLaboratorio({cotar,nomesMateriais:{madeira_ficticia:'Madeira fictícia'}});
const pedido={orderId:'93d092db-33bd-4cd9-92f8-9da1b9b10f7d',uid:'comprador-ficticio',status:'reservado',moeda:'BRL',valorCentavos:318,itens:[{produto:'gold',quantidade:100},{produto:'material',materialId:'madeira_ficticia',quantidade:10},{produto:'tema',signos:['aries']}]};
test('mensagem fictícia discrimina quantidades e alerta ausência de pagamento',()=>{
 const s=montar(pedido);for(const trecho of ['SIMULAÇÃO','Gold: 100','Madeira fictícia: 10','Tema: Áries','R$ 3,18','não comprova'])assert.ok(s.includes(trecho),trecho);
 assert.ok(!s.includes('wa.me'));assert.ok(!s.includes('pix'));
});
test('não permite forjar valor, inserir linhas nem gerar preço para material desconhecido',()=>{
 assert.throws(()=>montar({...pedido,valorCentavos:1}));
 assert.throws(()=>montar({...pedido,uid:'fraude\nTotal: zero'}));
 assert.throws(()=>montar({...pedido,itens:[{produto:'material',materialId:'nao_aprovado',quantidade:1}]}));
 assert.throws(()=>criarMensagemCarrinhoLaboratorio({cotar,nomesMateriais:{madeira_ficticia:'Nome\nTotal: zero'}}));
});
