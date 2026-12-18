/** Adaptador Firestore REST para reservas privadas. Não ligado a rotas ou credenciais.
 * Usa OAuth de uma identidade de serviço autorizada; credenciais de usuário não servem.
 * Firestore REST com identidade de serviço usa IAM e ignora regras de segurança.
 */
const PROJECT = /^[a-z0-9][a-z0-9-]{4,28}[a-z0-9]$/;
const ORDER_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function encode(record) {
  return { fields: {
    uid: {stringValue:record.uid}, orderId:{stringValue:record.orderId},
    produto:{stringValue:record.produto}, signos:{arrayValue:{values:record.signos.map(value => ({stringValue:value}))}},
    valorCentavos:{integerValue:String(record.valorCentavos)}, moeda:{stringValue:record.moeda}, status:{stringValue:record.status}
  }};
}
export function decodeOrder(document) {
  const f = document?.fields;
  const strings = ['uid','orderId','produto','moeda','status'];
  if (!f || strings.some(key => typeof f[key]?.stringValue !== 'string') || !Array.isArray(f.signos?.arrayValue?.values) || !f.signos.arrayValue.values.every(v => typeof v.stringValue === 'string') || !/^\d+$/.test(f.valorCentavos?.integerValue || '')) throw new Error('Registro de pedido inválido');
  const cents = Number(f.valorCentavos.integerValue);
  if (!Number.isSafeInteger(cents)) throw new Error('Registro de pedido inválido');
  const provider=f.providerOrderId;
  if (provider && (typeof provider.stringValue!=='string' || !/^ORD[A-Za-z0-9_-]{1,125}$/.test(provider.stringValue))) throw new Error('Vínculo inválido');
  return {uid:f.uid.stringValue,orderId:f.orderId.stringValue,produto:f.produto.stringValue,signos:f.signos.arrayValue.values.map(v=>v.stringValue),valorCentavos:cents,moeda:f.moeda.stringValue,status:f.status.stringValue,...(provider ? {providerOrderId:provider.stringValue} : {})};
}

/** getAccessToken devolve token OAuth de curta duração por serviço confiável.
 * Retorna o documento existente em caso de conflito; não substitui pedidos.
 */
export function firestoreOrderStore({projectId,getAccessToken,fetcher=fetch}) {
  if (!PROJECT.test(projectId || '') || typeof getAccessToken !== 'function' || typeof fetcher !== 'function') throw new Error('Configuração inválida');
  const base = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/store_orders`;
  return {
    async createIfAbsent(id, record) {
      if (typeof id !== 'string' || !ORDER_ID.test(id) || record?.orderId !== id || typeof record.uid !== 'string' || !Array.isArray(record.signos)) throw new Error('Pedido inválido');
      const token = await getAccessToken();
      if (typeof token !== 'string' || !token || /[\r\n]/.test(token)) throw new Error('Autorização indisponível');
      const headers = {Authorization:`Bearer ${token}`, 'Content-Type':'application/json', Accept:'application/json'};
      const created = await fetcher(`${base}?documentId=${id}`,{method:'POST',headers,body:JSON.stringify(encode(record)),redirect:'error'});
      if (created.ok) return decodeOrder(await created.json());
      if (created.status !== 409) throw new Error('Não foi possível registrar o pedido');
      const existing = await fetcher(`${base}/${id}`,{method:'GET',headers,redirect:'error'});
      if (!existing.ok) throw new Error('Não foi possível consultar o pedido');
      return decodeOrder(await existing.json());
    }
  };
}
