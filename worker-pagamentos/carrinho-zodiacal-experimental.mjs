/** Simulação isolada: nunca recebe preço do cliente, não grava ou vende itens.
 * Gold e materiais não têm catálogo/preço confirmado e são rejeitados aqui.
 */
import {quote} from './worker.mjs';
export function cotarCarrinhoZodiacal(linhas) {
 if(!Array.isArray(linhas)||linhas.length<1||linhas.length>12)throw Error('Carrinho inválido');
 const vistos=new Set(),items=[];let total=0;
 for(const linha of linhas) {
  const q=quote(linha);
  // Evita cobrar duas vezes pelo mesmo signo, inclusive pacote + individual.
  for(const signo of q.signos) {if(vistos.has(signo))throw Error('Signo repetido no carrinho');vistos.add(signo);}
  total+=q.valorCentavos;
  items.push(Object.freeze({produto:q.produto,signos:Object.freeze([...q.signos].sort()),valorCentavos:q.valorCentavos}));
 }
 return Object.freeze({itens:Object.freeze(items),valorCentavos:total,moeda:'BRL',disponivelParaCompra:false});
}
