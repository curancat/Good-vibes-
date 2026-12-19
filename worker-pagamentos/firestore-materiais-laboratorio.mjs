/** Ambiente demo SOMENTE: não usar com dados/credenciais reais ou no app.
 * Catálogo fictício e autorização fictícia injetados em servidor de testes.
 * Não comprova pagamento, isolamento IAM nem protege a economia atual.
 * Nenhuma venda é habilitada aqui. Clientes antigos ainda sobrescrevem saldos.
 */
import {criarPlanejadorMateriaisLaboratorio} from './plano-materiais-laboratorio.mjs';
const PROJECT=/^demo-[a-z0-9][a-z0-9-]{0,22}[a-z0-9]$/;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const UID=/^[A-Za-z0-9_-]{1,128}$/,REF=/^[A-Za-z0-9_-]{8,128}$/,MAT=/^[\p{L}\p{N}_-]{1,64}$/u;
const MAX=999999999999;
const str=v=>{if(typeof v?.stringValue!=='string')throw Error('Registro inválido');return v.stringValue;};
function integer(v){if(typeof v?.integerValue!=='string'||!/^\d+$/.test(v.integerValue))throw Error('Registro inválido');const n=Number(v.integerValue);if(!Number.isSafeInteger(n)||n>MAX)throw Error('Registro inválido');return n;}
function decodeOrder(doc,id,planear){
 const f=doc?.fields;if(!f||typeof doc.updateTime!=='string'||!Array.isArray(f.itens?.arrayValue?.values))throw Error('Pedido indisponível');
 const itens=f.itens.arrayValue.values.map(v=>{
  const fields=v?.mapValue?.fields;if(!fields)throw Error('Item inválido');
  const tipo=str(fields.produto);
  if(tipo==='gold'&&Object.keys(fields).sort().join(',')==='produto,quantidade')return {produto:tipo,quantidade:integer(fields.quantidade)};
  if(tipo==='material'&&Object.keys(fields).sort().join(',')==='materialId,produto,quantidade')return {produto:tipo,materialId:str(fields.materialId),quantidade:integer(fields.quantidade)};
  if(['tema','tema_trilha','pacote'].includes(tipo)&&Object.keys(fields).sort().join(',')==='produto,signos'&&Array.isArray(fields.signos?.arrayValue?.values))return {produto:tipo,signos:fields.signos.arrayValue.values.map(str)};
  throw Error('Item indisponível');
 });
 const pedido={orderId:str(f.orderId),uid:str(f.uid),status:str(f.status),catalogo:str(f.catalogo),moeda:str(f.moeda),valorCentavos:integer(f.valorCentavos),itens};
 if(pedido.orderId!==id||!['reservado','confirmado'].includes(pedido.status))throw Error('Pedido indisponível');
 const normalized={...pedido,status:'reservado'},plan=planear(normalized);
 if(!plan.materiais.length)throw Error('Pedido indisponível');
 return {pedido,normalized,plan,version:doc.updateTime};
}
export function criarEntregaMateriaisLaboratorio({projectId,getAccessToken,fetcher,autorizar,catalogo,materiais,goldPorCentavo}){
 if(typeof projectId!=='string'||!PROJECT.test(projectId)||typeof getAccessToken!=='function'||typeof fetcher!=='function'||typeof autorizar!=='function')throw Error('Configuração inválida');
 const planear=criarPlanejadorMateriaisLaboratorio({catalogo,materiais,goldPorCentavo});
 const root=`projects/${projectId}/databases/(default)/documents`,base=`https://firestore.googleapis.com/v1/${root}`;
 async function read(col,id,h){const r=await fetcher(`${base}/${col}/${id}`,{method:'GET',headers:h,redirect:'error'});if(r.status===404)return null;if(!r.ok)throw Error('Leitura indisponível');return r.json();}
 async function digest(value){const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');}
 async function completed(loaded,refHash,h){
  const [receipt,reference,grant]=await Promise.all([read('laboratorio_materiais_recibos',loaded.plan.orderId,h),read('laboratorio_materiais_referencias',refHash,h),loaded.plan.temas.length?read('laboratorio_materiais_direitos',loaded.plan.orderId,h):Promise.resolve(null)]);
  const r=receipt?.fields,f=reference?.fields,planHash=await digest(JSON.stringify(loaded.normalized));
  if(!r||!f||typeof r.at?.timestampValue!=='string'||str(r.orderId)!==loaded.plan.orderId||str(r.uid)!==loaded.plan.uid||str(r.planoHash)!==planHash||str(r.referenciaHash)!==refHash||!UID.test(str(r.operador))||str(f.orderId)!==loaded.plan.orderId||str(f.uid)!==loaded.plan.uid)throw Error('Registro inconsistente');
  if(loaded.plan.temas.length){
   const g=grant?.fields,values=g?.direitos?.arrayValue?.values;
   if(!g||str(g.uid)!==loaded.plan.uid||str(g.orderId)!==loaded.plan.orderId||str(g.planoHash)!==planHash||!Array.isArray(values))throw Error('Direitos inconsistentes');
   const direitos=values.map(v=>{const d=v?.mapValue?.fields;if(!d||Object.keys(d).sort().join(',')!=='signo,tema,trilha'||typeof d.tema?.booleanValue!=='boolean'||typeof d.trilha?.booleanValue!=='boolean')throw Error('Direitos inconsistentes');return {signo:str(d.signo),tema:d.tema.booleanValue,trilha:d.trilha.booleanValue};});
   if(JSON.stringify(direitos)!==JSON.stringify(loaded.plan.temas))throw Error('Direitos inconsistentes');
  }
  return 'ja_aplicado';
 }
 return async function entregar({credencialOperador,orderId,referencia}){
  if(typeof orderId!=='string'||!UUID.test(orderId)||typeof referencia!=='string'||!REF.test(referencia))throw Error('Solicitação inválida');
  const identity=await autorizar(credencialOperador);
  if(typeof identity?.uid!=='string'||!UID.test(identity.uid))throw Error('Não autorizado');
  const token=await getAccessToken();if(typeof token!=='string'||!token||/[\r\n]/.test(token))throw Error('Autorização indisponível');
  const h={Authorization:`Bearer ${token}`,'Content-Type':'application/json',Accept:'application/json'};
  const load=async()=>decodeOrder(await read('laboratorio_materiais_pedidos',orderId,h),orderId,planear);
  const loaded=await load(),refHash=await digest(referencia),planHash=await digest(JSON.stringify(loaded.normalized)),plan=loaded.plan;
  if(loaded.pedido.status==='confirmado')return completed(loaded,refHash,h);
  const user=await read('laboratorio_presentes_contas',plan.uid,h);
  if(!user?.fields||typeof user.updateTime!=='string'||!user.updateTime||!user.fields.inv?.mapValue||user.fields.congelado?.booleanValue!==false)throw Error('Conta indisponível');
  const oldFields=user.fields.inv.mapValue.fields??{};
  if(typeof oldFields!=='object'||Array.isArray(oldFields))throw Error('Inventário inválido');
  const inv=Object.create(null);
  for(const [id,v] of Object.entries(oldFields)){if(!MAT.test(id))throw Error('Inventário inválido');inv[id]=integer(v);}
  for(const item of plan.materiais){const n=(inv[item.id]??0)+item.quantidade;if(!Number.isSafeInteger(n)||n>MAX)throw Error('Quantidade inválida');inv[item.id]=n;}
  const balance=integer(user.fields.gold),gold=balance+plan.gold;
  if(!Number.isSafeInteger(gold)||gold>MAX)throw Error('Saldo inválido');
  const invFields=Object.fromEntries(Object.entries(inv).map(([id,n])=>[id,{integerValue:String(n)}]));
  const body={writes:[
   {update:{name:`${root}/laboratorio_materiais_pedidos/${orderId}`,fields:{status:{stringValue:'confirmado'}}},updateMask:{fieldPaths:['status']},currentDocument:{updateTime:loaded.version}},
   {update:{name:`${root}/laboratorio_presentes_contas/${plan.uid}`,fields:{gold:{integerValue:String(gold)},inv:{mapValue:{fields:invFields}}}},updateMask:{fieldPaths:['gold','inv']},currentDocument:{updateTime:user.updateTime}},
   {update:{name:`${root}/laboratorio_materiais_recibos/${orderId}`,fields:{orderId:{stringValue:orderId},uid:{stringValue:plan.uid},planoHash:{stringValue:planHash},referenciaHash:{stringValue:refHash},operador:{stringValue:identity.uid}}},updateTransforms:[{fieldPath:'at',setToServerValue:'REQUEST_TIME'}],currentDocument:{exists:false}},
   {update:{name:`${root}/laboratorio_materiais_referencias/${refHash}`,fields:{orderId:{stringValue:orderId},uid:{stringValue:plan.uid}}},currentDocument:{exists:false}}
  ]};
  if(plan.temas.length)body.writes.push({update:{name:`${root}/laboratorio_materiais_direitos/${orderId}`,fields:{uid:{stringValue:plan.uid},orderId:{stringValue:orderId},planoHash:{stringValue:planHash},direitos:{arrayValue:{values:plan.temas.map(t=>({mapValue:{fields:{signo:{stringValue:t.signo},tema:{booleanValue:t.tema},trilha:{booleanValue:t.trilha}}}}))}}}},currentDocument:{exists:false}});
  let response;try{response=await fetcher(`${base}:commit`,{method:'POST',headers:h,body:JSON.stringify(body),redirect:'error'});}catch{/* commit pode ter sido aplicado */}
  if(response?.ok)return 'aplicado';
  const after=await load();
  if(after.pedido.status==='confirmado'&&await digest(JSON.stringify(after.normalized))===planHash)return completed(after,refHash,h);
  throw Error('Entrega não confirmada; consulte novamente');
 };
}
