/** Orquestração isolada, sem rota e sem conexão automática com serviços. */
import { reserveOrder } from './pedidos.mjs';
import { createCheckoutOrder } from './mercadopago-orders.mjs';

/** A identidade deve ser verificada antes da chamada; o pedido deve ser salvo
 * atomicamente antes do provedor. Um ID idêntico em retries impede duplicação.
 * Não confirma pagamento, não concede direitos e não deve ser usado em produção.
 */
export async function prepareCheckout({store,uid,orderId,selection,accessToken,fetcher,linkOrder}) {
  if (typeof linkOrder !== 'function') throw new Error('Persistência indisponível');
  const record = await reserveOrder(store,{uid,orderId,selection});
  if (record.status !== 'reservado') throw new Error('Pedido indisponível');
  const checkout = await createCheckoutOrder({
    selection:{produto:record.produto,signos:record.signos},
    orderId:record.orderId,accessToken
  }, fetcher);
  const linked=await linkOrder({order:record,providerId:checkout.orderId});
  if (!['linked','already_linked'].includes(linked)) throw new Error('Vínculo não confirmado');
  return {orderId:record.orderId,providerOrderId:checkout.orderId,checkoutUrl:checkout.checkoutUrl};
}
