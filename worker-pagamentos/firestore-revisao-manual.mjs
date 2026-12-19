/** Somente laboratório: suspensão atômica, não realiza nem prova reembolso.
 * Conta de serviço ignora regras Firestore. NÃO publicar nem usar dados reais.
 */
import {decodeOrder} from './firestore-pedidos.mjs';
import {quote} from './worker.mjs';
const PROJECT=/^[a-z0-9][a-z0-9-]{4,28}[a-z0-9]$/;
const ID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const UID=/^[A-Za-z0-9_-]{1,128}$/;
const MOTIVOS=new Set(['reembolso_integral','contestacao','erro']);
const same=(a,b)=>a&&b&&['uid','orderId','produto','valorCentavos','moeda'].every(k=>a[k]===b[k])&&JSON.stringify(a.signos)===JSON.stringify(b.signos);
export function firestoreRevisaoManual({projectId,getAccessToken,fetcher=fetch}) {
 if(!PROJECT.test(projectId||'')||typeof getAccessToken!=='function'||typeof fetcher!=='function')throw Error('Configuração inválida');
 const root=`projects/${projectId}/databases/(default)/documents`,base=`https://firestore.googleapis.com/v1/${root}`;
 async function read(col,id,headers){
  const response=await fetcher(`${base}/${col}/${id}`,{method:'GET',headers,redirect:'error'});
  if(response.status===404)return null;
  if(!response.ok)throw Error('Leitura indisponível');
  return response.json();
 }
 async function load(id,h){
  const doc=await read('manual_store_orders',id,h);
  if(!doc||!doc.updateTime)throw Error('Pedido indisponível');
  const order=decodeOrder(doc),q=quote({produto:order.produto,signos:order.signos});
  if(order.orderId!==id||order.providerOrderId||order.valorCentavos!==q.valorCentavos||order.moeda!==q.moeda)throw Error('Pedido inconsistente');
  return {order,version:doc.updateTime};
 }
 function checkGrant(doc,p){
  const f=doc?.fields;
  if(!doc?.updateTime||f?.uid?.stringValue!==p.uid||f.orderId?.stringValue!==p.orderId||f.produto?.stringValue!==p.produto||f.origem?.stringValue!=='pix_manual'||f.tema?.booleanValue!==true||f.trilha?.booleanValue!==(p.produto!=='tema')||JSON.stringify(f.signos?.arrayValue?.values?.map(x=>x.stringValue))!==JSON.stringify(p.signos))throw Error('Concessão inconsistente');
 }
 async function already(p,motivo,h){
  const [grant,audit]=await Promise.all([read('store_grants',p.orderId,h),read('manual_store_reviews',p.orderId,h)]);
  if(grant||audit?.fields?.orderId?.stringValue!==p.orderId||audit?.fields?.uid?.stringValue!==p.uid||audit?.fields?.motivo?.stringValue!==motivo||!UID.test(audit?.fields?.operador?.stringValue||''))throw Error('Revisão inconsistente');
  return 'ja_revisado';
 }
 return Object.freeze({
  async revisar({pedido,operador,motivo}) {
   if(!pedido||!ID.test(pedido.orderId||'')||!UID.test(operador||'')||!MOTIVOS.has(motivo))throw Error('Solicitação inválida');
   const token=await getAccessToken();
   if(typeof token!=='string'||!token||/[\r\n]/.test(token))throw Error('Autorização indisponível');
   const h={Authorization:`Bearer ${token}`,'Content-Type':'application/json',Accept:'application/json'};
   const current=await load(pedido.orderId,h);
   if(!same(current.order,pedido))throw Error('Pedido alterado');
   if(current.order.status==='revisao')return already(current.order,motivo,h);
   if(current.order.status!=='confirmado')throw Error('Pedido indisponível');
   const grant=await read('store_grants',pedido.orderId,h);checkGrant(grant,current.order);
   const body={writes:[
    {update:{name:`${root}/manual_store_orders/${pedido.orderId}`,fields:{status:{stringValue:'revisao'}}},updateMask:{fieldPaths:['status']},currentDocument:{updateTime:current.version}},
    {delete:`${root}/store_grants/${pedido.orderId}`,currentDocument:{updateTime:grant.updateTime}},
    {update:{name:`${root}/manual_store_reviews/${pedido.orderId}`,fields:{uid:{stringValue:pedido.uid},orderId:{stringValue:pedido.orderId},operador:{stringValue:operador},motivo:{stringValue:motivo}}},currentDocument:{exists:false}}
   ]};
   let response;try {response=await fetcher(`${base}:commit`,{method:'POST',headers:h,body:JSON.stringify(body),redirect:'error'});}catch{/* resposta pode ter sido perdida */}
   if(response?.ok)return 'revisado';
   const after=await load(pedido.orderId,h);
   if(same(after.order,pedido)&&after.order.status==='revisao')return already(after.order,motivo,h);
   throw Error('Revisão não gravada');
  }
 });
}
