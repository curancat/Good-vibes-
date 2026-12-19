/** Cotação de laboratório para revisão, NÃO exposta por rotas nem usada para entrega.
 * O catálogo deve ser um artefato confiável do servidor, nunca enviado pelo cliente.
 * Valores e elegibilidade ainda precisam de revisão; não autoriza venda ou pagamento.
 */
import {criarCotadorEconomiaExperimental} from './carrinho-economia-experimental.mjs';
const ID=/^[\p{L}\p{N}_-]{1,64}$/u;
const GOLD_POR_CENTAVO=10;
const VERSAO=3;
const preco=gold=>gold<=20?5:gold<=75?10:gold<=200?15:20;
export function criarCotacaoMateriaisPreparacao(catalogo) {
 if(!catalogo||typeof catalogo!=='object'||Array.isArray(catalogo)||catalogo.versao!==VERSAO||catalogo.disponivelParaCompra!==false||!Array.isArray(catalogo.materiais)||catalogo.materiais.length<1||catalogo.materiais.length>1000)throw Error('Catálogo indisponível');
 const precos=Object.create(null);
 for(const item of catalogo.materiais){
  if(!item||typeof item!=='object'||Array.isArray(item)||typeof item.id!=='string'||!ID.test(item.id)||typeof item.nome!=='string'||!item.nome.trim()||!Number.isSafeInteger(item.referenciaGold)||item.referenciaGold<1||!Number.isSafeInteger(item.valorCentavos)||item.valorCentavos!==preco(item.referenciaGold)||Object.hasOwn(precos,item.id))throw Error('Catálogo inválido');
  // A cotação existente representa centavos como unidades equivalentes de gold.
  precos[item.id]=item.valorCentavos*GOLD_POR_CENTAVO;
 }
 const cotar=criarCotadorEconomiaExperimental({goldPorCentavo:GOLD_POR_CENTAVO,materiais:precos});
 return function cotarMateriaisPreparacao(linhas){
  const resultado=cotar(linhas);
  return Object.freeze({...resultado,versaoCatalogo:VERSAO,disponivelParaCompra:false});
 };
}
