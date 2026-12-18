/** Somente laboratório: NÃO é endpoint, não configura operador e não consulta Pix.
 * O autorizador precisa verificar identidade e permissão em servidor confiável.
 * O armazenamento precisa atomizar estado, direitos e exclusividade da referência
 * da transferência; esta função não prova pagamento nem implementa essa transação.
 */
import {planejarDireitos} from './direitos.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const REFERENCIA=/^[A-Za-z0-9_-]{8,128}$/;

export async function concederManualExperimental({operador,orderId,referencia,autorizar,store}) {
 if(typeof orderId!=='string' || !UUID.test(orderId) || typeof referencia!=='string' || !REFERENCIA.test(referencia) || typeof autorizar!=='function' || !store || typeof store.getOrder!=='function' || typeof store.confirmarManualAtomico!=='function') throw new Error('Solicitação inválida');
 // Operador e referência são recebidos por canal confiável do servidor, jamais
 // de uma mensagem, do comprovante ou de uma rota aberta ao comprador.
 if(await autorizar(operador)!==true) throw new Error('Não autorizado');
 const pedido=await store.getOrder(orderId);
 if(!pedido || pedido.orderId!==orderId || !['reservado','confirmado'].includes(pedido.status)) throw new Error('Pedido indisponível');
 const direitos=planejarDireitos(pedido,{resultado:'confirmado',uid:pedido.uid,orderId:pedido.orderId});
 const resultado=await store.confirmarManualAtomico({pedido,direitos,referencia,operador});
 if(!['aplicado','ja_aplicado'].includes(resultado)) throw new Error('Confirmação não gravada');
 return resultado;
}
