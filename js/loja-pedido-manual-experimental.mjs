/** Protótipo local; NÃO integrado ao site nem habilitado para receber pedidos.
 * Não envia mensagens, armazena dados, comprova pagamento ou concede direitos.
 * O uid deve vir de sessão autenticada, jamais de campo preenchido pelo comprador;
 * mesmo assim, o texto no WhatsApp não comprova quem controla essa conta.
 */
import {quote} from '../worker-pagamentos/worker.mjs';

export const NOMES=Object.freeze({aries:'Áries',touro:'Touro',gemeos:'Gêmeos',cancer:'Câncer',leao:'Leão',virgem:'Virgem',libra:'Libra',escorpiao:'Escorpião',sagitario:'Sagitário',capricornio:'Capricórnio',aquario:'Aquário',peixes:'Peixes'});
export const PRODUTOS=Object.freeze({tema:'Tema',tema_trilha:'Tema + trilha',pacote:'Pacote de temas + trilhas'});
const WHATSAPP='5584999528925';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function prepararPedidoManual({selecao,uid,pedidoId}) {
 if(typeof uid!=='string' || !/^[A-Za-z0-9_-]{1,128}$/.test(uid) || typeof pedidoId!=='string' || !UUID.test(pedidoId)) throw new Error('Pedido inválido');
 const item=quote(selecao);
 const valor=`R$ ${(item.valorCentavos/100).toFixed(2).replace('.',',')}`;
 const mensagem=[
  'Olá! Quero solicitar um pedido do Good Vibes.',
  `Pedido: ${pedidoId.toLowerCase()}`,
  `Conta no Good Vibes: ${uid}`,
  `Produto: ${PRODUTOS[item.produto]}`,
  `Signos: ${item.signos.map(id=>NOMES[id]).join(', ')}`,
  `Valor informado: ${valor}`,
  'Vou anexar o comprovante nesta conversa. Aguardo a conferência e a liberação manual.'
 ].join('\n');
 return Object.freeze({pedidoId:pedidoId.toLowerCase(),produto:item.produto,signos:Object.freeze([...item.signos]),valorCentavos:item.valorCentavos,moeda:'BRL',pixChave:'84999528925',whatsappUrl:`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(mensagem)}`});
}
