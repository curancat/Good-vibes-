/** Plano isolado; sem autenticação, rota, persistência, pagamento ou entrega.
 * NÃO ligar à economia atual. O pedido deve ser confiável e relido/recotado
 * dentro da operação atômica; a chamada aqui não impede alterações posteriores.
 */
import {criarCotacaoMateriaisPreparacao} from './cotacao-materiais-preparacao.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const UID=/^[A-Za-z0-9_-]{1,128}$/;
export function criarPlanejadorCarrinhoMateriaisPreparacao(catalogo){
 const cotar=criarCotacaoMateriaisPreparacao(catalogo);
 return function planejar(pedido){
  if(!pedido||typeof pedido!=='object'||Array.isArray(pedido)||typeof pedido.orderId!=='string'||!UUID.test(pedido.orderId)||typeof pedido.uid!=='string'||!UID.test(pedido.uid)||pedido.status!=='reservado'||pedido.moeda!=='BRL'||!Number.isSafeInteger(pedido.versaoCatalogo)||!Number.isSafeInteger(pedido.valorCentavos))throw Error('Pedido indisponível');
  const cotacao=cotar(pedido.itens);
  if(pedido.versaoCatalogo!==cotacao.versaoCatalogo||pedido.valorCentavos!==cotacao.valorCentavos)throw Error('Pedido inconsistente');
  let gold=0;const materiais=[],direitos=[];
  for(const item of cotacao.itens){
   if(item.produto==='gold')gold=item.quantidade;
   else if(item.produto==='material')materiais.push(Object.freeze({id:item.materialId,quantidade:item.quantidade}));
   else if(['tema','tema_trilha','pacote'].includes(item.produto))for(const signo of item.signos)direitos.push(Object.freeze({signo,tema:true,trilha:item.produto!=='tema'}));
   else throw Error('Produto indisponível');
  }
  return Object.freeze({orderId:pedido.orderId,uid:pedido.uid,versaoCatalogo:cotacao.versaoCatalogo,valorCentavos:cotacao.valorCentavos,gold,materiais:Object.freeze(materiais),direitos:Object.freeze(direitos),disponivelParaCompra:false});
 };
}
