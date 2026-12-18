/** Orquestração experimental, sem rota pública nem persistência real. */
import { verifyOrderNotification } from './mercadopago-signature.mjs';
import { consultarOrder, avaliarOrder } from './confirmacao.mjs';
import { planejarDireitos } from './direitos.mjs';
const ORDER_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * As dependências são injetadas deliberadamente. O adaptador Firestore existe
 * em separado, com cenários testados no emulador, mas não no Firestore real.
 * A integração precisa proteger contra reembolsos e revalidação antiga e
 * manter a origem de cada direito para não desfazer outras compras.
 * Não usar em produção sem testes reais, reconciliação e revisão.
 */
export async function processTestWebhook({request, secret, accessToken, sellerId, applicationId, store, fetcher = fetch}) {
  if (!(request instanceof Request) || request.method !== 'POST' || (typeof applicationId !== 'string' || !/^\d{1,32}$/.test(applicationId)) || !store || typeof store.getOrder !== 'function' || typeof store.applyConfirmedOnce !== 'function') return {status:400, code:'invalid_request'};
  const url = new URL(request.url);
  const ids = url.searchParams.getAll('data.id');
  const types = url.searchParams.getAll('type');
  if (ids.length !== 1 || types.length !== 1 || types[0] !== 'order') return {status:400, code:'invalid_event'};
  const providerId = ids[0];
  const valid = await verifyOrderNotification({secret, signature:request.headers.get('x-signature'), requestId:request.headers.get('x-request-id'), dataId:providerId});
  if (!valid) return {status:401, code:'invalid_signature'};
  return processProviderOrder({providerId,accessToken,sellerId,applicationId,store,fetcher});
}

/** Uso interno em laboratório. Não expor diretamente a clientes nem aceitar UID/ID arbitrário
 * sem autorização; agendamento, isolamento, auditoria e limites ainda não existem. */
export async function reconcileTestOrder({orderId,accessToken,sellerId,applicationId,store,fetcher = fetch}) {
  if(typeof orderId !== 'string' || !ORDER_ID.test(orderId) || typeof applicationId !== 'string' || !/^\d{1,32}$/.test(applicationId) || !store || typeof store.getOrder !== 'function' || typeof store.applyConfirmedOnce !== 'function') return {status:400,code:'invalid_request'};
  const normalized=orderId.toLowerCase();
  try {
    const saved=await store.getOrder(normalized);
    if(!saved) return {status:404,code:'order_not_found'};
    if(!saved.providerOrderId) return {status:503,code:'awaiting_link'};
    return await processProviderOrder({providerId:saved.providerOrderId,expectedOrderId:normalized,accessToken,sellerId,applicationId,store,fetcher});
  } catch { return {status:503,code:'retry_later'}; }
}

async function processProviderOrder({providerId,expectedOrderId,accessToken,sellerId,applicationId,store,fetcher}) {
  try {
    const provider = await consultarOrder({providerId, accessToken}, fetcher);
    if (typeof provider.external_reference !== 'string' || !ORDER_ID.test(provider.external_reference)) return {status:422, code:'invalid_reference'};
    if (expectedOrderId && provider.external_reference.toLowerCase() !== expectedOrderId) return {status:422, code:'invalid_reference'};
    const saved = await store.getOrder(provider.external_reference.toLowerCase());
    if (!saved) return {status:404, code:'order_not_found'};
    // O webhook pode chegar antes do vínculo. Retentar, nunca liberar prematuramente.
    if (!saved.providerOrderId) return {status:503, code:'awaiting_link'};
    if (saved.providerOrderId !== providerId) return {status:422, code:'provider_mismatch'};
    const verdict = avaliarOrder({provider, saved, expectedProviderId:providerId, expectedSellerId:sellerId, expectedApplicationId:applicationId, expectedLiveMode:false});
    if (verdict.resultado === 'inconsistente') return {status:422, code:'inconsistent'};
    if (verdict.resultado === 'revisao') {
      // Suspende somente a concessão deste pedido até revisão; não afeta outras compras.
      if (typeof store.applyReviewOnce !== 'function') return {status:503, code:'manual_review_required'};
      const result = await store.applyReviewOnce({order:saved,providerId});
      if (!['reviewed','already_reviewed'].includes(result)) throw new Error('Resultado não reconhecido');
      return {status:200, code:result};
    }
    if (verdict.resultado === 'pendente') return {status:200, code:'pending'};
    const rights = planejarDireitos(saved,verdict);
    const result = await store.applyConfirmedOnce({order:saved, providerId, rights});
    if (result !== 'applied' && result !== 'already_applied') throw new Error('Resultado não reconhecido');
    return {status:200, code:result};
  } catch {
    // Falhas não devem ser reconhecidas como sucesso: Mercado Pago pode reenviar.
    return {status:503, code:'retry_later'};
  }
}
