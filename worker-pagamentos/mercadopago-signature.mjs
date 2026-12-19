/** Validador isolado; ainda não é um endpoint nem autoriza liberar produtos.
 * https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-orders/notifications
 */
export async function verifyOrderNotification({ secret, signature, requestId, dataId }) {
  if (typeof secret !== 'string' || !secret || typeof signature !== 'string' || signature.length > 1024 ||
      typeof requestId !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(requestId) ||
      typeof dataId !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(dataId)) return false;
  const entries = signature.split(',').map(part => part.trim().split('='));
  if (entries.some(part => part.length !== 2) || entries.filter(([k]) => k === 'ts').length !== 1 || entries.filter(([k]) => k === 'v1').length !== 1) return false;
  const fields = Object.fromEntries(entries);
  if (!/^\d{1,16}$/.test(fields.ts || '') || !/^[0-9a-f]{64}$/i.test(fields.v1 || '')) return false;
  const id = /^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId;
  const manifest = `id:${id};request-id:${requestId};ts:${fields.ts};`;
  const key = await crypto.subtle.importKey('raw',new TextEncoder().encode(secret), {name:'HMAC',hash:'SHA-256'},false,['verify']);
  const bytes = Uint8Array.from(fields.v1.match(/../g), hex => parseInt(hex,16));
  return crypto.subtle.verify('HMAC',key,bytes,new TextEncoder().encode(manifest));
}
