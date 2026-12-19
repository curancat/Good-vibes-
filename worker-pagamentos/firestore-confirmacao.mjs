/** Adaptador EXPERIMENTAL Firestore REST: não ligado ao Worker publicado.
 * Testado com emulador e dados fictícios, não com Firestore real ou IAM.
 * Chamadas com OAuth de serviço ignoram regras de segurança; IAM requer revisão.
 */
import {decodeOrder} from './firestore-pedidos.mjs';
import {planejarDireitos} from './direitos.mjs';
const PROJECT=/^[a-z0-9][a-z0-9-]{4,28}[a-z0-9]$/;
const ORDER_ID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const PROVIDER_ID=/^ORD[A-Za-z0-9_-]{1,125}$/;
const encodeGrant=(order,providerId)=>({uid:{stringValue:order.uid},orderId:{stringValue:order.orderId},providerId:{stringValue:providerId},produto:{stringValue:order.produto},signos:{arrayValue:{values:order.signos.map(s=>({stringValue:s}))}},tema:{booleanValue:true},trilha:{booleanValue:order.produto!=='tema'}});

export function firestoreConfirmationStore({projectId,getAccessToken,fetcher=fetch}) {
  if (!PROJECT.test(projectId || '') || typeof getAccessToken !== 'function' || typeof fetcher !== 'function') throw new Error('Configuração inválida');
  const root=`projects/${projectId}/databases/(default)/documents`;
  const base=`https://firestore.googleapis.com/v1/${root}`;
  async function headers() {
    const token=await getAccessToken();
    if(typeof token!=='string' || !token || /[\r\n]/.test(token)) throw new Error('Autorização indisponível');
    return {Authorization:`Bearer ${token}`,'Content-Type':'application/json',Accept:'application/json'};
  }
  async function readDocument(collection,id,h) {
    const response=await fetcher(`${base}/${collection}/${id}`,{method:'GET',headers:h,redirect:'error'});
    if(response.status===404) return null;
    if(!response.ok) throw new Error('Erro de leitura');
    return response.json();
  }
  function sameOrder(a,b) {
    return a && b && ['uid','orderId','produto','valorCentavos','moeda'].every(k=>a[k]===b[k]) && JSON.stringify(a.signos)===JSON.stringify(b.signos);
  }
  async function loadOrder(id,h) {
    const document=await readDocument('store_orders',id,h);
    if(!document) return null;
    if(typeof document.updateTime!=='string' || !document.updateTime) throw new Error('Versão de pedido ausente');
    const order=decodeOrder(document);
    if(order.orderId!==id) throw new Error('Pedido inválido');
    return {order,updateTime:document.updateTime};
  }
  function checkGrant(grant,order,providerId) {
    const f=grant?.fields;
    if(!f || f.uid?.stringValue!==order.uid || f.orderId?.stringValue!==order.orderId || f.providerId?.stringValue!==providerId ||
       f.produto?.stringValue!==order.produto || f.tema?.booleanValue!==true || f.trilha?.booleanValue!==(order.produto!=='tema') ||
       !Array.isArray(f.signos?.arrayValue?.values) || JSON.stringify(f.signos.arrayValue.values.map(v=>v.stringValue))!==JSON.stringify(order.signos)) throw new Error('Concessão inconsistente');
  }
  async function alreadyApplied(order,providerId,h) {
    checkGrant(await readDocument('store_grants',order.orderId,h),order,providerId);
    return 'already_applied';
  }
  return {
    async getOrder(id) {
      if(!ORDER_ID.test(id || '')) throw new Error('ID inválido');
      const loaded=await loadOrder(id,await headers());
      return loaded?.order || null;
    },
    async applyReviewOnce({order,providerId}) {
      if(!order || !ORDER_ID.test(order.orderId || '') || typeof providerId!=='string' || !PROVIDER_ID.test(providerId)) throw new Error('Pedido inválido');
      const h=await headers();
      const loaded=await loadOrder(order.orderId,h);
      if(!loaded || !sameOrder(loaded.order,order)) throw new Error('Pedido alterado');
      const grant=await readDocument('store_grants',order.orderId,h);
      if(loaded.order.status==='revisao') {
        if(grant) throw new Error('Concessão inconsistente');
        return 'already_reviewed';
      }
      if(!['reservado','confirmado'].includes(loaded.order.status)) throw new Error('Estado inválido');
      if(loaded.order.status==='confirmado' && !grant) throw new Error('Concessão ausente');
      if(grant) {
        checkGrant(grant,loaded.order,providerId);
        if(typeof grant.updateTime!=='string' || !grant.updateTime) throw new Error('Versão da concessão ausente');
      }
      const body={writes:[{update:{name:`${root}/store_orders/${order.orderId}`,fields:{status:{stringValue:'revisao'}}},updateMask:{fieldPaths:['status']},currentDocument:{updateTime:loaded.updateTime}}]};
      if(grant) body.writes.push({delete:`${root}/store_grants/${order.orderId}`,currentDocument:{updateTime:grant.updateTime}});
      const response=await fetcher(`https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents:commit`,{method:'POST',headers:h,body:JSON.stringify(body),redirect:'error'});
      if(response.ok) return 'reviewed';
      const reread=await loadOrder(order.orderId,h);
      if(reread && sameOrder(reread.order,order) && reread.order.status==='revisao' && !await readDocument('store_grants',order.orderId,h)) return 'already_reviewed';
      throw new Error('Revisão não gravada');
    },
    async applyConfirmedOnce({order,providerId,rights}) {
      if(!order || !ORDER_ID.test(order.orderId || '') || typeof providerId!=='string' || !PROVIDER_ID.test(providerId)) throw new Error('Pedido inválido');
      const expected=planejarDireitos(order,{resultado:'confirmado',uid:order.uid,orderId:order.orderId});
      if(JSON.stringify(expected)!==JSON.stringify(rights)) throw new Error('Concessão inválida');
      const h=await headers();
      const loaded=await loadOrder(order.orderId,h);
      if(!loaded || !sameOrder(loaded.order,order)) throw new Error('Pedido alterado');
      if(loaded.order.status==='confirmado') return alreadyApplied(loaded.order,providerId,h);
      if(loaded.order.status!=='reservado') throw new Error('Estado do pedido inválido');
      const orderName=`${root}/store_orders/${order.orderId}`;
      const grantName=`${root}/store_grants/${order.orderId}`;
      const body={writes:[
        {update:{name:orderName,fields:{status:{stringValue:'confirmado'}}},updateMask:{fieldPaths:['status']},currentDocument:{updateTime:loaded.updateTime}},
        {update:{name:grantName,fields:encodeGrant(order,providerId)},currentDocument:{exists:false}}
      ]};
      const response=await fetcher(`https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents:commit`,{method:'POST',headers:h,body:JSON.stringify(body),redirect:'error'});
      if(response.ok) return 'applied';
      // Corrida ou resposta perdida: só aceitar se o estado inteiro já corresponde.
      const reread=await loadOrder(order.orderId,h);
      if(reread && reread.order.status==='confirmado' && sameOrder(reread.order,order)) return alreadyApplied(reread.order,providerId,h);
      throw new Error('Confirmação não gravada');
    }
  };
}
