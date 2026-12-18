/** Teste de entrega em ambiente demo, sem rota e sem pagamentos.
 * Não protege a economia atual: clientes ainda podem sobrescrever o saldo depois.
 * Prefixo demo e fetch injetado não provam isolamento de projeto ou IAM.
 * Nunca apontar a serviços reais, credenciais reais ou dados reais.
 */
import {planejarCarrinhoExperimental} from './plano-carrinho-experimental.mjs';
const PROJECT=/^demo-[a-z0-9][a-z0-9-]{0,22}[a-z0-9]$/;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const UID=/^[A-Za-z0-9_-]{1,128}$/;
const REF=/^[A-Za-z0-9_-]{8,128}$/;
const MAX_GOLD=999999999999;
function str(v) {if(typeof v?.stringValue!=='string')throw Error('Registro inválido');return v.stringValue;}
function integer(v) {
 if(typeof v?.integerValue!=='string'||!/^\d+$/.test(v.integerValue))throw Error('Registro inválido');
 const n=Number(v.integerValue);if(!Number.isSafeInteger(n))throw Error('Registro inválido');return n;
}
function decode(doc,id) {
 const f=doc?.fields;
 if(!f||typeof doc.updateTime!=='string'||!doc.updateTime||!Array.isArray(f.itens?.arrayValue?.values))throw Error('Pedido indisponível');
 const itens=f.itens.arrayValue.values.map(v=>{
  const fields=v?.mapValue?.fields;
  if(!fields||Object.keys(fields).sort().join(',')!=='produto,quantidade'||str(fields.produto)!=='gold')throw Error('Item indisponível');
  return {produto:'gold',quantidade:integer(fields.quantidade)};
 });
 const pedido={orderId:str(f.orderId),uid:str(f.uid),catalogo:str(f.catalogo),status:str(f.status),moeda:str(f.moeda),valorCentavos:integer(f.valorCentavos),itens};
 if(pedido.orderId!==id||!['reservado','confirmado'].includes(pedido.status))throw Error('Pedido indisponível');
 const plan=planejarCarrinhoExperimental({...pedido,status:'reservado'});
 if(plan.gold<1||plan.temas.length)throw Error('Pedido indisponível');
 return {pedido,plan,version:doc.updateTime};
}
export function criarEntregaGoldLaboratorio({projectId,getAccessToken,fetcher,autorizar}) {
 if(typeof projectId!=='string'||!PROJECT.test(projectId)||typeof getAccessToken!=='function'||typeof fetcher!=='function'||typeof autorizar!=='function')throw Error('Configuração inválida');
 const root=`projects/${projectId}/databases/(default)/documents`,base=`https://firestore.googleapis.com/v1/${root}`;
 async function read(col,id,h) {
  const r=await fetcher(`${base}/${col}/${id}`,{method:'GET',headers:h,redirect:'error'});
  if(r.status===404)return null;if(!r.ok)throw Error('Leitura indisponível');return r.json();
 }
 async function hash(ref) {
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(ref));
  return Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('');
 }
 async function completed(plan,hashId,h) {
  const [receipt,reference]=await Promise.all([read('laboratorio_gold_receipts',plan.orderId,h),read('laboratorio_gold_referencias',hashId,h)]);
  const f=receipt?.fields,r=reference?.fields;
  if(!f||!r||str(f.orderId)!==plan.orderId||str(f.uid)!==plan.uid||integer(f.gold)!==plan.gold||!UID.test(str(f.operador))||str(f.referenciaHash)!==hashId||str(r.orderId)!==plan.orderId||str(r.uid)!==plan.uid)throw Error('Registro inconsistente');
  return 'ja_aplicado';
 }
 return async function entregar({credencialOperador,orderId,referencia}) {
  if(typeof orderId!=='string'||!UUID.test(orderId)||typeof referencia!=='string'||!REF.test(referencia))throw Error('Solicitação inválida');
  const identity=await autorizar(credencialOperador);
  if(typeof identity?.uid!=='string'||!UID.test(identity.uid))throw Error('Não autorizado');
  const token=await getAccessToken();
  if(typeof token!=='string'||!token||/[\r\n]/.test(token))throw Error('Autorização indisponível');
  const h={Authorization:`Bearer ${token}`,'Content-Type':'application/json',Accept:'application/json'};
  const load=async()=>decode(await read('laboratorio_gold_orders',orderId,h),orderId);
  const loaded=await load(),hashId=await hash(referencia),{plan}=loaded;
  if(loaded.pedido.status==='confirmado')return completed(plan,hashId,h);
  const user=await read('users',plan.uid,h);
  if(typeof user?.updateTime!=='string'||!user.updateTime)throw Error('Conta indisponível');
  const balance=integer(user.fields?.gold),newBalance=balance+plan.gold;
  if(!Number.isSafeInteger(newBalance)||newBalance>MAX_GOLD)throw Error('Saldo inválido');
  const body={writes:[
   {update:{name:`${root}/laboratorio_gold_orders/${orderId}`,fields:{status:{stringValue:'confirmado'}}},updateMask:{fieldPaths:['status']},currentDocument:{updateTime:loaded.version}},
   {update:{name:`${root}/users/${plan.uid}`,fields:{gold:{integerValue:String(newBalance)}}},updateMask:{fieldPaths:['gold']},currentDocument:{updateTime:user.updateTime}},
   {update:{name:`${root}/laboratorio_gold_receipts/${orderId}`,fields:{orderId:{stringValue:orderId},uid:{stringValue:plan.uid},gold:{integerValue:String(plan.gold)},operador:{stringValue:identity.uid},referenciaHash:{stringValue:hashId}}},currentDocument:{exists:false}},
   {update:{name:`${root}/laboratorio_gold_referencias/${hashId}`,fields:{orderId:{stringValue:orderId},uid:{stringValue:plan.uid}}},currentDocument:{exists:false}}
  ]};
  let response;try{response=await fetcher(`${base}:commit`,{method:'POST',headers:h,body:JSON.stringify(body),redirect:'error'});}catch{/* resposta pode ter se perdido */}
  if(response?.ok)return 'aplicado';
  const after=await load();
  if(after.pedido.status==='confirmado'&&after.plan.uid===plan.uid&&after.plan.gold===plan.gold&&after.pedido.valorCentavos===loaded.pedido.valorCentavos)return completed(after.plan,hashId,h);
  throw Error('Entrega não gravada; consulte novamente');
 };
}
