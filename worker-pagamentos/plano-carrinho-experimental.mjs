/** Planejamento isolado; não autoriza operador, não verifica Pix e não grava.
 * NÃO conectar à economia atual: clientes ainda podem alterar ou sobrescrever saldos.
 * A reserva precisa vir de armazenamento confiável, jamais de mensagem WhatsApp.
 */
import {cotarEconomiaPreparacao} from './catalogo-economia-preparacao.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const UID=/^[A-Za-z0-9_-]{1,128}$/;
const CATALOG_VERSION='preparacao-1';
export function planejarCarrinhoExperimental(pedido) {
 if(!pedido||typeof pedido!=='object'||Array.isArray(pedido)||!UUID.test(pedido.orderId||'')||!UID.test(pedido.uid||'')||pedido.status!=='reservado'||pedido.catalogo!==CATALOG_VERSION||pedido.moeda!=='BRL'||!Number.isSafeInteger(pedido.valorCentavos))throw Error('Pedido indisponível');
 const cotacao=cotarEconomiaPreparacao(pedido.itens);
 if(cotacao.valorCentavos!==pedido.valorCentavos)throw Error('Pedido inconsistente');
 let gold=0;const temas=[];
 for(const item of cotacao.itens) {
  if(item.produto==='gold')gold+=item.quantidade;
  else if(['tema','tema_trilha','pacote'].includes(item.produto)) {
   for(const signo of item.signos)temas.push(Object.freeze({signo,tema:true,trilha:item.produto!=='tema'}));
  } else throw Error('Produto indisponível');
 }
 return Object.freeze({orderId:pedido.orderId,uid:pedido.uid,catalogo:CATALOG_VERSION,gold,temas:Object.freeze(temas)});
}
