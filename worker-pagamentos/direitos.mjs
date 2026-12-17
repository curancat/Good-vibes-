/** Gera um plano de direitos em memória. Não grava, não libera acesso.
 * Futuramente cada concessão terá origem num pedido imutável e gravação atômica.
 */
import {quote} from './worker.mjs';
export function planejarDireitos(saved, parecer) {
  if (!saved || parecer?.resultado !== 'confirmado' || parecer.uid !== saved.uid || parecer.orderId !== saved.orderId || !['reservado','confirmado'].includes(saved.status)) throw new Error('Pedido não confirmado');
  const q = quote({produto:saved.produto,signos:saved.signos});
  if (saved.valorCentavos !== q.valorCentavos || saved.moeda !== q.moeda) throw new Error('Pedido inconsistente');
  const comTrilha = q.produto !== 'tema';
  return q.signos.map(signo => ({uid:saved.uid, orderId:saved.orderId, signo, tema:true, trilha:comTrilha}));
}
