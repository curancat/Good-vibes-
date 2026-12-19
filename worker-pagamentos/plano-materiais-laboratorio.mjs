/** Apenas laboratório. Catálogo e preços recebidos por configuração confiável;
 * não autoriza o operador, não consulta Pix, não grava nem entrega itens.
 * Nunca configurar com preços reais ou ligar ao app antes da migração econômica.
 */
import {criarCotadorEconomiaExperimental} from './carrinho-economia-experimental.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const UID=/^[A-Za-z0-9_-]{1,128}$/;
const VERSION=/^laboratorio-[a-z0-9-]{1,40}$/;
export function criarPlanejadorMateriaisLaboratorio({catalogo,materiais,goldPorCentavo}) {
 if(typeof catalogo!=='string'||!VERSION.test(catalogo))throw Error('Catálogo inválido');
 const cotar=criarCotadorEconomiaExperimental({materiais,goldPorCentavo});
 return function planejar(pedido) {
  if(!pedido||typeof pedido!=='object'||Array.isArray(pedido)||typeof pedido.orderId!=='string'||!UUID.test(pedido.orderId)||typeof pedido.uid!=='string'||!UID.test(pedido.uid)||pedido.status!=='reservado'||pedido.catalogo!==catalogo||pedido.moeda!=='BRL'||!Number.isSafeInteger(pedido.valorCentavos))throw Error('Pedido indisponível');
  const quote=cotar(pedido.itens);
  if(quote.valorCentavos!==pedido.valorCentavos)throw Error('Pedido inconsistente');
  let gold=0;const temas=[],entregas=[];
  for(const item of quote.itens) {
   if(item.produto==='gold')gold=item.quantidade;
   else if(item.produto==='material')entregas.push(Object.freeze({id:item.materialId,quantidade:item.quantidade}));
   else if(['tema','tema_trilha','pacote'].includes(item.produto))for(const signo of item.signos)temas.push(Object.freeze({signo,tema:true,trilha:item.produto!=='tema'}));
   else throw Error('Produto indisponível');
  }
  return Object.freeze({orderId:pedido.orderId,uid:pedido.uid,catalogo,gold,materiais:Object.freeze(entregas),temas:Object.freeze(temas)});
 };
}
