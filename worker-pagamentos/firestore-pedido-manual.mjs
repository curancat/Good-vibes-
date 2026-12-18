/** Armazenamento de laboratório para pedidos manuais, sem rota pública.
 * IAM de serviço ignora regras Firestore. O uid deve vir de autenticação verificada.
 */
import {decodeOrder} from './firestore-pedidos.mjs';
const PROJECT=/^[a-z0-9][a-z0-9-]{4,28}[a-z0-9]$/;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function firestorePedidoManual({projectId,getAccessToken,fetcher=fetch}) {
 if(!PROJECT.test(projectId||'')||typeof getAccessToken!=='function'||typeof fetcher!=='function') throw Error('Configuração inválida');
 const base=`https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/manual_store_orders`;
 return {
  async createIfAbsent(id,record) {
   if(typeof id!=='string'||!UUID.test(id)||record?.orderId!==id||typeof record.uid!=='string'||!record.uid||!Array.isArray(record.signos)||record.status!=='reservado') throw Error('Pedido inválido');
   const token=await getAccessToken();
   if(typeof token!=='string'||!token||/[\r\n]/.test(token)) throw Error('Autorização indisponível');
   const headers={Authorization:`Bearer ${token}`,'Content-Type':'application/json',Accept:'application/json'};
   const fields={uid:{stringValue:record.uid},orderId:{stringValue:id},produto:{stringValue:record.produto},signos:{arrayValue:{values:record.signos.map(s=>({stringValue:s}))}},valorCentavos:{integerValue:String(record.valorCentavos)},moeda:{stringValue:record.moeda},status:{stringValue:'reservado'}};
   const response=await fetcher(`${base}?documentId=${id}`,{method:'POST',headers,body:JSON.stringify({fields}),redirect:'error'});
   if(response.ok) return decodeOrder(await response.json());
   if(response.status!==409) throw Error('Pedido não registrado');
   const previous=await fetcher(`${base}/${id}`,{method:'GET',headers,redirect:'error'});
   if(!previous.ok) throw Error('Pedido indisponível');
   return decodeOrder(await previous.json());
  }
 };
}
