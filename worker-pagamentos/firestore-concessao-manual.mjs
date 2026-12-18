/** Protótipo de laboratório: não expor como rota nem usar com dados reais.
 * IAM de serviço ignora regras Firestore. Não implementa autenticação do
 * operador, verificação bancária, criação de pedido ou revisão/reembolso.
 */
import {decodeOrder} from './firestore-pedidos.mjs';
import {planejarDireitos} from './direitos.mjs';
const PROJECT=/^[a-z0-9][a-z0-9-]{4,28}[a-z0-9]$/;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const REF=/^[A-Za-z0-9_-]{8,128}$/;
const OP=/^[A-Za-z0-9_-]{1,128}$/;
const same=(a,b)=>a&&b&&['orderId','uid','produto','valorCentavos','moeda'].every(k=>a[k]===b[k])&&JSON.stringify(a.signos)===JSON.stringify(b.signos);

export function firestoreConcessaoManual({projectId,getAccessToken,fetcher=fetch}) {
 if(!PROJECT.test(projectId||'') || typeof getAccessToken!=='function' || typeof fetcher!=='function') throw Error('Configuração inválida');
 const root=`projects/${projectId}/databases/(default)/documents`;
 const base=`https://firestore.googleapis.com/v1/${root}`;
 async function headers() {
  const token=await getAccessToken();
  if(typeof token!=='string'||!token||/[\r\n]/.test(token)) throw Error('Autorização indisponível');
  return {Authorization:`Bearer ${token}`,'Content-Type':'application/json',Accept:'application/json'};
 }
 async function read(collection,id,h) {
  const r=await fetcher(`${base}/${collection}/${id}`,{method:'GET',headers:h,redirect:'error'});
  if(r.status===404) return null;
  if(!r.ok) throw Error('Leitura indisponível');
  return r.json();
 }
 async function load(id,h) {
  const doc=await read('manual_store_orders',id,h);
  if(!doc) return null;
  if(typeof doc.updateTime!=='string'||!doc.updateTime) throw Error('Versão ausente');
  const order=decodeOrder(doc);
  if(order.orderId!==id || order.providerOrderId) throw Error('Pedido inválido');
  return {order,updateTime:doc.updateTime};
 }
 async function hash(ref) {
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(ref));
  return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
 }
 function grantFields(pedido) {
  return {uid:{stringValue:pedido.uid},orderId:{stringValue:pedido.orderId},produto:{stringValue:pedido.produto},signos:{arrayValue:{values:pedido.signos.map(s=>({stringValue:s}))}},tema:{booleanValue:true},trilha:{booleanValue:pedido.produto!=='tema'},origem:{stringValue:'pix_manual'}};
 }
 function grantMatches(doc,pedido) {
  const f=doc?.fields, expected=grantFields(pedido);
  return !!f && f.uid?.stringValue===expected.uid.stringValue && f.orderId?.stringValue===expected.orderId.stringValue && f.produto?.stringValue===expected.produto.stringValue && f.tema?.booleanValue===true && f.trilha?.booleanValue===expected.trilha.booleanValue && f.origem?.stringValue==='pix_manual' && JSON.stringify(f.signos?.arrayValue?.values)===JSON.stringify(expected.signos.arrayValue.values);
 }
 async function alreadyApplied(id,refHash,pedido,h) {
  const [transfer,grant]=await Promise.all([read('manual_pix_references',refHash,h),read('store_grants',id,h)]);
  if(transfer?.fields?.orderId?.stringValue!==id || transfer?.fields?.uid?.stringValue!==pedido.uid || !grantMatches(grant,pedido)) throw Error('Confirmação inconsistente');
  return 'ja_aplicado';
 }
 return {
  async getOrder(id) {
   if(typeof id!=='string'||!UUID.test(id)) throw Error('Pedido inválido');
   return (await load(id,await headers()))?.order || null;
  },
  async confirmarManualAtomico({pedido,direitos,referencia,operador}) {
   if(!pedido || typeof pedido.orderId!=='string'||!UUID.test(pedido.orderId)||typeof referencia!=='string'||!REF.test(referencia)||typeof operador!=='string'||!OP.test(operador)) throw Error('Solicitação inválida');
   const expected=planejarDireitos(pedido,{resultado:'confirmado',uid:pedido.uid,orderId:pedido.orderId});
   if(JSON.stringify(direitos)!==JSON.stringify(expected)) throw Error('Direitos inconsistentes');
   const h=await headers(), refHash=await hash(referencia), loaded=await load(pedido.orderId,h);
   if(!loaded||!same(loaded.order,pedido)) throw Error('Pedido alterado');
   if(loaded.order.status==='confirmado') return alreadyApplied(pedido.orderId,refHash,loaded.order,h);
   if(loaded.order.status!=='reservado') throw Error('Pedido indisponível');
   const body={writes:[
    {update:{name:`${root}/manual_store_orders/${pedido.orderId}`,fields:{status:{stringValue:'confirmado'}}},updateMask:{fieldPaths:['status']},currentDocument:{updateTime:loaded.updateTime}},
    {update:{name:`${root}/store_grants/${pedido.orderId}`,fields:grantFields(loaded.order)},currentDocument:{exists:false}},
    {update:{name:`${root}/manual_pix_references/${refHash}`,fields:{orderId:{stringValue:pedido.orderId},uid:{stringValue:pedido.uid},operador:{stringValue:operador}}},currentDocument:{exists:false}}
   ]};
   let committed;
   try {committed=await fetcher(`${base}:commit`,{method:'POST',headers:h,body:JSON.stringify(body),redirect:'error'});} catch { /* releitura segura após resposta perdida */ }
   if(committed?.ok) return 'aplicado';
   const after=await load(pedido.orderId,h);
   if(after && after.order.status==='confirmado' && same(after.order,pedido)) return alreadyApplied(pedido.orderId,refHash,after.order,h);
   throw Error('Confirmação não gravada');
  }
 };
}
