/** Cliente de laboratório sem rotas reais; não importar no app de produção.
 * O servidor verifica identidade, preço e autorizações. A mensagem é editável
 * e jamais comprova pagamento ou controle da conta; comprovantes não são enviados aqui.
 */
import {quote} from '../worker-pagamentos/worker.mjs';
import {prepararPedidoManual} from './loja-pedido-manual-experimental.mjs';
const ID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const validToken=token=>typeof token==='string'&&/^[A-Za-z0-9_.-]{1,16384}$/.test(token);
function validarPedido(p,{orderId,uid,selecao}) {
 const q=quote(selecao);
 if(!p||typeof p!=='object'||Array.isArray(p)||p.orderId!==orderId||p.uid!==uid||p.produto!==q.produto||!Array.isArray(p.signos)||JSON.stringify([...p.signos].sort())!==JSON.stringify([...q.signos].sort())||p.valorCentavos!==q.valorCentavos||p.moeda!==q.moeda||!['reservado','confirmado','revisao'].includes(p.status))throw Error('Resposta de pedido inválida');
 return Object.freeze({orderId:p.orderId,uid:p.uid,produto:p.produto,signos:Object.freeze([...p.signos]),valorCentavos:p.valorCentavos,moeda:p.moeda,status:p.status});
}
export function criarClienteManualExperimental({getCurrentUser,transport}) {
 if(typeof getCurrentUser!=='function'||typeof transport!=='function')throw Error('Configuração inválida');
 async function reservar({orderId,selecao}) {
  if(typeof orderId!=='string'||!ID.test(orderId))throw Error('Pedido inválido');
  const q=quote(selecao),user=getCurrentUser();
  if(!user||typeof user.uid!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(user.uid)||typeof user.getIdToken!=='function')throw Error('Entre na conta');
  const token=await user.getIdToken();
  if(getCurrentUser()!==user||!validToken(token))throw Error('Sessão alterada ou inválida');
  const response=await transport('/manual-test/orders',{method:'POST',headers:{authorization:`Bearer ${token}`,'content-type':'application/json',accept:'application/json'},body:JSON.stringify({orderId,selection:{produto:q.produto,signos:q.signos}}),credentials:'omit',cache:'no-store',redirect:'error'});
  if(getCurrentUser()!==user)throw Error('Sessão alterada');
  if(!response?.ok)throw Error('Não foi possível reservar');
  const pedido=validarPedido(await response.json(),{orderId,uid:user.uid,selecao:{produto:q.produto,signos:q.signos}});
  if(getCurrentUser()!==user)throw Error('Sessão alterada');
  // Uma repetição após confirmação ou revisão nunca deve induzir outro pagamento.
  if(pedido.status!=='reservado')return Object.freeze({pedido,pixChave:null,whatsappUrl:null});
  // Apenas constrói o texto: não abre WhatsApp nem compartilha dados.
  const detalhes=prepararPedidoManual({selecao:{produto:q.produto,signos:q.signos},uid:user.uid,pedidoId:orderId});
  return Object.freeze({pedido,pixChave:detalhes.pixChave,whatsappUrl:detalhes.whatsappUrl});
 }
 return Object.freeze({reservar});
}
