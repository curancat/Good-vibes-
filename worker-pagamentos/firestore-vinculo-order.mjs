/** Vínculo experimental, NÃO conectado ao Worker publicado.
 * Persiste somente o ID da Order, não URL de checkout nem credenciais.
 * Chamadas de serviço ignoram regras Firestore; IAM exige revisão.
 */
import {decodeOrder} from './firestore-pedidos.mjs';
const PROJECT=/^[a-z0-9][a-z0-9-]{4,28}[a-z0-9]$/;
const ORDER=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const PROVIDER=/^ORD[A-Za-z0-9_-]{1,125}$/;
const same=(a,b)=>a&&b&&['uid','orderId','produto','valorCentavos','moeda'].every(k=>a[k]===b[k])&&JSON.stringify(a.signos)===JSON.stringify(b.signos);
export function firestoreVinculoOrder({projectId,getAccessToken,fetcher=fetch}) {
 if(!PROJECT.test(projectId||'') || typeof getAccessToken!=='function' || typeof fetcher!=='function') throw new Error('Configuração inválida');
 const root=`projects/${projectId}/databases/(default)/documents`;
 const base=`https://firestore.googleapis.com/v1/${root}`;
 return async function vincular({order,providerId}) {
  if(!order || !ORDER.test(order.orderId||'') || typeof providerId!=='string' || !PROVIDER.test(providerId)) throw new Error('Pedido inválido');
  const token=await getAccessToken();
  if(typeof token!=='string' || !token || /[\r\n]/.test(token)) throw new Error('Autorização indisponível');
  const headers={Authorization:`Bearer ${token}`,'Content-Type':'application/json',Accept:'application/json'};
  async function read() {
   const response=await fetcher(`${base}/store_orders/${order.orderId}`,{method:'GET',headers,redirect:'error'});
   if(!response.ok) throw new Error('Pedido indisponível');
   const doc=await response.json(), current=decodeOrder(doc);
   if(!same(current,order) || current.orderId!==order.orderId || typeof doc.updateTime!=='string' || !doc.updateTime) throw new Error('Pedido inconsistente');
   const field=doc.fields.providerOrderId;
   if(field && (typeof field.stringValue!=='string' || !PROVIDER.test(field.stringValue))) throw new Error('Vínculo inválido');
   return {current,updateTime:doc.updateTime,existing:field?.stringValue};
  }
  const loaded=await read();
  if(loaded.existing) {
   if(loaded.existing!==providerId) throw new Error('Order divergente');
   return 'already_linked';
  }
  if(loaded.current.status!=='reservado') throw new Error('Pedido indisponível');
  const body={writes:[{update:{name:`${root}/store_orders/${order.orderId}`,fields:{providerOrderId:{stringValue:providerId}}},updateMask:{fieldPaths:['providerOrderId']},currentDocument:{updateTime:loaded.updateTime}}]};
  let result;
  try {result=await fetcher(`https://firestore.googleapis.com/v1/${root}:commit`,{method:'POST',headers,body:JSON.stringify(body),redirect:'error'});} catch { /* Releitura abaixo para resposta perdida. */ }
  if(result?.ok) return 'linked';
  const reread=await read();
  if(reread.existing===providerId) return 'already_linked';
  throw new Error('Vínculo não gravado');
 };
}
