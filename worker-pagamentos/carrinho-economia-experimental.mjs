/** SOMENTE simulação. Sem catálogo real, rota, cobrança ou concessão.
 * A configuração é exclusiva do servidor e deve ser revisada pelo responsável.
 * Os preços em gold de jogo não provam raridade e não autorizam venda.
 * Todos os cálculos são inteiros: preços fracionários agregam antes de arredondar.
 */
import {quote} from './worker.mjs';
const MAX_QTD=1000000,MAX_LINES=24,MAX_TOTAL=100000000000;
const MATERIAL=/^[\p{L}\p{N}_-]{1,64}$/u;
export function criarCotadorEconomiaExperimental({goldPorCentavo,materiais}) {
 if(!Number.isSafeInteger(goldPorCentavo)||goldPorCentavo<1||goldPorCentavo>1000000||!materiais||typeof materiais!=='object'||Array.isArray(materiais))throw Error('Catálogo inválido');
 const catalog=new Map();
 for(const [id,valor] of Object.entries(materiais)) {
  if(!MATERIAL.test(id)||!Number.isSafeInteger(valor)||valor<1||valor>1000000)throw Error('Catálogo inválido');
  catalog.set(id,valor);
 }
 return function cotar(linhas) {
  if(!Array.isArray(linhas)||linhas.length<1||linhas.length>MAX_LINES)throw Error('Carrinho inválido');
  let totalGoldEquivalente=0;const items=[],vistos=new Set(),signos=new Set();
  for(const line of linhas) {
   if(!line||typeof line!=='object'||Array.isArray(line))throw Error('Linha inválida');
   let item,value,key;
   if(line.produto==='gold') {
    if(Object.keys(line).sort().join(',')!=='produto,quantidade'||!Number.isSafeInteger(line.quantidade)||line.quantidade<1||line.quantidade>MAX_QTD)throw Error('Quantidade inválida');
    key='gold';value=line.quantidade;item={produto:'gold',quantidade:line.quantidade};
   } else if(line.produto==='material') {
    if(Object.keys(line).sort().join(',')!=='materialId,produto,quantidade'||typeof line.materialId!=='string'||!catalog.has(line.materialId)||!Number.isSafeInteger(line.quantidade)||line.quantidade<1||line.quantidade>MAX_QTD)throw Error('Material inválido');
    key=`material:${line.materialId}`;value=catalog.get(line.materialId)*line.quantidade;
    item={produto:'material',materialId:line.materialId,quantidade:line.quantidade};
   } else {
    const q=quote(line);
    for(const signo of q.signos){if(signos.has(signo))throw Error('Signo repetido');signos.add(signo);}
    key=`zodiaco:${q.produto}:${[...q.signos].sort().join(',')}`;
    value=q.valorCentavos*goldPorCentavo;item={produto:q.produto,signos:Object.freeze([...q.signos].sort())};
   }
   if(vistos.has(key))throw Error('Linha repetida');vistos.add(key);
   if(!Number.isSafeInteger(value)||!Number.isSafeInteger(totalGoldEquivalente+value)||totalGoldEquivalente+value>MAX_TOTAL)throw Error('Total inválido');
   totalGoldEquivalente+=value;
   items.push(Object.freeze(item));
  }
  const valorCentavos=Math.ceil(totalGoldEquivalente/goldPorCentavo);
  return Object.freeze({itens:Object.freeze(items),valorCentavos,moeda:'BRL',disponivelParaCompra:false});
 };
}
