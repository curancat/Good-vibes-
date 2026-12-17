/** Domínio de reservas. O armazenamento real e transações Firestore ainda NÃO existem. */
import { quote } from './worker.mjs';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * store.createIfAbsent(id, record): operação atômica que devolve o registro
 * efetivamente existente (novo ou anterior). Deve lançar em caso de falha.
 * O uid deve ser obtido exclusivamente de autenticação verificada, nunca do body.
 */
export async function reserveOrder(store, { uid, orderId, selection }) {
  if (typeof uid !== 'string' || !uid || uid.length > 128 || typeof orderId !== 'string' || !UUID.test(orderId) || !store || typeof store.createIfAbsent !== 'function') throw new Error('Pedido inválido');
  const q = quote(selection);
  const signs = [...q.signos].sort();
  const record = { uid, orderId: orderId.toLowerCase(), produto:q.produto, signos:signs, valorCentavos:q.valorCentavos, moeda:q.moeda, status:'reservado' };
  const existing = await store.createIfAbsent(record.orderId, record);
  // A mesma tentativa não pode ser reutilizada com outra conta ou seleção.
  if (!existing || existing.uid !== uid || existing.orderId !== record.orderId || existing.produto !== record.produto || existing.valorCentavos !== record.valorCentavos || existing.moeda !== record.moeda || !Array.isArray(existing.signos) || JSON.stringify(existing.signos) !== JSON.stringify(signs)) throw new Error('Identificador de pedido já utilizado');
  return existing;
}
