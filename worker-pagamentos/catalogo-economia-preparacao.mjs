/** Catálogo de preparação, NÃO publicado e sem venda habilitada.
 * Taxa aprovada pelo responsável: 100 gold por R$ 0,10 (10 gold/centavo).
 * Nenhum material é permitido até haver revisão explícita de preço e elegibilidade.
 * Preços são calculados no servidor; nunca confiar na escolha ou total do cliente.
 */
import {criarCotadorEconomiaExperimental} from './carrinho-economia-experimental.mjs';
export const GOLD_POR_CENTAVO=10;
const cotar=criarCotadorEconomiaExperimental({goldPorCentavo:GOLD_POR_CENTAVO,materiais:Object.freeze({})});
export function cotarEconomiaPreparacao(linhas) {
 return cotar(linhas);
}
