/** Apresentação de laboratório: não reserva pedido nem envia WhatsApp.
 * O servidor deverá recalcular o valor e vincular o pedido à sessão verificada.
 */
import {cotarCarrinhoZodiacal} from '../worker-pagamentos/carrinho-zodiacal-experimental.mjs';
import {NOMES,PRODUTOS} from './loja-pedido-manual-experimental.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const formatar=centavos=>`R$ ${(centavos/100).toFixed(2).replace('.',',')}`;
export function prepararCarrinhoExperimental({linhas,uid,pedidoId}) {
 if(typeof uid!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(uid)||typeof pedidoId!=='string'||!UUID.test(pedidoId))throw Error('Pedido inválido');
 const cotacao=cotarCarrinhoZodiacal(linhas);
 const mensagem=['Olá! Quero solicitar um pedido do Good Vibes.',`Pedido: ${pedidoId.toLowerCase()}`,`Conta no Good Vibes: ${uid}`,'Carrinho:',
  ...cotacao.itens.map(item=>`- ${PRODUTOS[item.produto]}: ${item.signos.map(id=>NOMES[id]).join(', ')} — ${formatar(item.valorCentavos)}`),
  `Total informado: ${formatar(cotacao.valorCentavos)}`,'Vou anexar o comprovante nesta conversa. Aguardo a conferência e a liberação manual.'
 ].join('\n');
 return Object.freeze({cotacao,pixChave:'84999528925',whatsappUrl:`https://wa.me/5584999528925?text=${encodeURIComponent(mensagem)}`});
}
