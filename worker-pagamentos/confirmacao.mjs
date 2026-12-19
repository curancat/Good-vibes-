/** Verificação de pedido consultado DIRETAMENTE no Mercado Pago.
 * Não concede produtos nem processa webhook. Não enviar dados do navegador aqui.
 * https://www.mercadopago.com.br/developers/en/docs/checkout-pro-orders/payment-management/status/order-status
 */
function cents(value) {
  if (typeof value !== 'string' || !/^(0|[1-9]\d{0,8})(?:\.\d{1,2})?$/.test(value)) return null;
  const [whole, fraction=''] = value.split('.');
  return Number(whole)*100 + Number(fraction.padEnd(2,'0'));
}

/** Devolve apenas um parecer. Falta armazenamento transacional, webhook e reconciliação. */
export function avaliarOrder({provider, saved, expectedProviderId, expectedSellerId, expectedApplicationId, expectedLiveMode}) {
  if (!provider || !saved || typeof expectedProviderId !== 'string' || !/^ORD[A-Za-z0-9_-]{1,125}$/.test(expectedProviderId) ||
      typeof expectedSellerId !== 'string' || !/^\d+$/.test(expectedSellerId) ||
      typeof expectedApplicationId !== 'string' || !/^\d{1,32}$/.test(expectedApplicationId) || typeof expectedLiveMode !== 'boolean' ||
      typeof saved.uid !== 'string' || !saved.uid || typeof saved.orderId !== 'string' ||
      !Number.isSafeInteger(saved.valorCentavos) || saved.valorCentavos <= 0 || saved.moeda !== 'BRL') return {resultado:'inconsistente'};
  if (provider.id !== expectedProviderId || provider.external_reference !== saved.orderId ||
      String(provider.user_id ?? '') !== expectedSellerId || provider.integration_data?.application_id !== expectedApplicationId || provider.live_mode !== expectedLiveMode ||
      provider.currency !== 'BRL' || cents(provider.total_amount) !== saved.valorCentavos ||
      provider.type !== 'online' || provider.processing_mode !== 'manual') return {resultado:'inconsistente'};
  // Reembolsos e chargebacks exigem reconciliação; nunca presumir uma nova venda.
  if (['refunded','partially_refunded','charged_back'].includes(provider.status_detail) || ['refunded','charged_back'].includes(provider.status)) return {resultado:'revisao'};
  // Mesmo com status principal creditado, listas de reembolsos/contestações
  // requerem revisão. É uma suspensão conservadora, não decisão definitiva.
  const tx=provider.transactions;
  if (tx !== undefined && (tx === null || typeof tx !== 'object' || Array.isArray(tx))) return {resultado:'inconsistente'};
  for (const field of ['refunds','chargebacks']) {
    if (tx?.[field] !== undefined && !Array.isArray(tx[field])) return {resultado:'inconsistente'};
    if (tx?.[field]?.length) return {resultado:'revisao'};
  }
  if (provider.status !== 'processed' || provider.status_detail !== 'accredited') return {resultado:'pendente'};
  if (cents(provider.total_paid_amount) !== saved.valorCentavos) return {resultado:'inconsistente'};
  const payments = provider.transactions?.payments;
  if (!Array.isArray(payments) || payments.length !== 1 || payments[0].status !== 'processed' || payments[0].status_detail !== 'accredited' || cents(payments[0].paid_amount) !== saved.valorCentavos) return {resultado:'inconsistente'};
  return {resultado:'confirmado', uid:saved.uid, orderId:saved.orderId};
}

export async function consultarOrder({providerId,accessToken}, fetcher = fetch) {
  if (typeof providerId !== 'string' || !/^ORD[A-Za-z0-9_-]{1,125}$/.test(providerId) || typeof accessToken !== 'string' || !accessToken || /[\r\n]/.test(accessToken)) throw new Error('Consulta inválida');
  const response = await fetcher(`https://api.mercadopago.com/v1/orders/${providerId}`, {redirect:'error',headers:{Accept:'application/json',Authorization:`Bearer ${accessToken}`}});
  if (!response.ok) throw new Error('Falha ao consultar pedido');
  const result = await response.json();
  if (!result || result.id !== providerId) throw new Error('Resposta inválida');
  return result;
}
