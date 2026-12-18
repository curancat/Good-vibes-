/** Leitura experimental de concessões, NÃO ligada ao aplicativo ou a rotas.
 * Uma concessão deve ser criada apenas por backend autorizado. Reembolsos,
 * fraudes e sincronização ainda não estão implementados: não usar em produção.
 */
import {SIGNS} from './worker.mjs';
const ID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const PROJECT=/^[a-z0-9][a-z0-9-]{4,28}[a-z0-9]$/;

export function resumirDireitos(uid, documents) {
 if(typeof uid!=='string' || !uid || uid.length>128 || !Array.isArray(documents) || documents.length>500) throw new Error('Consulta inválida');
 const result=Object.create(null), seen=new Set();
 for(const doc of documents) {
  const f=doc?.fields, id=f?.orderId?.stringValue, signs=f?.signos?.arrayValue?.values;
  if(f?.uid?.stringValue!==uid || typeof id!=='string' || !ID.test(id) || seen.has(id) ||
     !Array.isArray(signs) || !signs.length || signs.length>7 || !signs.every(s=>typeof s.stringValue==='string' && SIGNS.includes(s.stringValue)) ||
     new Set(signs.map(s=>s.stringValue)).size!==signs.length || f.tema?.booleanValue!==true || typeof f.trilha?.booleanValue!=='boolean') throw new Error('Concessão inválida');
  const product=f.produto?.stringValue;
  if(!['tema','tema_trilha','pacote'].includes(product) || (product==='pacote' ? signs.length<3 : signs.length!==1) || f.trilha.booleanValue!==(product!=='tema')) throw new Error('Concessão inválida');
  seen.add(id);
  for(const sign of signs) {
   const existing=result[sign.stringValue] || {tema:false,trilha:false};
   result[sign.stringValue]={tema:true,trilha:existing.trilha || f.trilha.booleanValue};
  }
 }
 return result;
}

/** Uso futuro apenas após autenticação verificada; uid jamais vem do cliente. */
export async function consultarDireitos({projectId,uid,getAccessToken,fetcher=fetch}) {
 if(!PROJECT.test(projectId || '') || typeof uid!=='string' || !uid || uid.length>128 || typeof getAccessToken!=='function') throw new Error('Configuração inválida');
 const token=await getAccessToken();
 if(typeof token!=='string' || !token || /[\r\n]/.test(token)) throw new Error('Autorização indisponível');
 const url=`https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents:runQuery`;
 const structuredQuery={from:[{collectionId:'store_grants'}],where:{fieldFilter:{field:{fieldPath:'uid'},op:'EQUAL',value:{stringValue:uid}}},limit:501};
 const response=await fetcher(url,{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({structuredQuery}),redirect:'error'});
 if(!response.ok) throw new Error('Consulta indisponível');
 const rows=await response.json();
 if(!Array.isArray(rows) || rows.some(row=>!row || typeof row!=='object' || row.error)) throw new Error('Resposta inválida');
 const documents=rows.filter(row=>row.document).map(row=>row.document);
 return resumirDireitos(uid,documents);
}
