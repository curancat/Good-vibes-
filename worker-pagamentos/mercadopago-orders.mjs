/** Cliente isolado da Orders API; ainda NÃO está ligado ao Worker publicado.
 * https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-orders/create-order
 * A seleção/valor deve ser persistida ANTES da chamada, com idempotência estável.
 */
import { quote } from './worker.mjs';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const titles = Object.freeze({tema:'Tema do Zodíaco',tema_trilha:'Tema do Zodíaco + trilha',pacote:'Pacote do Zodíaco (3 a 7 signos)'});

export async function createCheckoutOrder({selection, orderId, accessToken}, fetcher = fetch) {
  if (!UUID.test(orderId || '') || typeof accessToken !== 'string' || !accessToken || /[\r\n]/.test(accessToken)) throw new Error('Configuração inválida');
  const priced = quote(selection);
  const value = (priced.valorCentavos / 100).toFixed(2);
  const payload = {
    type: 'online', processing_mode: 'manual', total_amount: value,
    external_reference: orderId,
    items: [{title: titles[priced.produto], unit_price:value, quantity:1}]
  };
  const response = await fetcher('https://api.mercadopago.com/v1/orders', {
    method:'POST', redirect:'error', headers:{ 'Content-Type':'application/json', Accept:'application/json', Authorization:`Bearer ${accessToken}`, 'X-Idempotency-Key':orderId },
    body:JSON.stringify(payload)
  });
  if (!response.ok) throw new Error('Falha ao criar pedido no Mercado Pago');
  const result = await response.json();
  if (typeof result.id !== 'string' || !/^ORD[A-Za-z0-9_-]{1,125}$/.test(result.id) || typeof result.checkout_url !== 'string') throw new Error('Resposta de checkout inválida');
  let url;
  try { url = new URL(result.checkout_url); } catch { throw new Error('Resposta de checkout inválida'); }
  if (url.protocol !== 'https:' || url.hostname !== 'www.mercadopago.com.br' || url.username || url.password || url.port) throw new Error('Resposta de checkout inválida');
  return { orderId: result.id, checkoutUrl: url.href };
}
