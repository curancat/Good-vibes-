/** Ambiente sintético apenas. Não conecta ao app, não prova IAM ou segurança real.
 * Estados fictícios em coleção separada; saldo/buffs/congelamento reais ainda
 * podem ser escritos pelo cliente. Não usar credenciais ou dados de produção.
 */
const PROJECT=/^demo-[a-z0-9][a-z0-9-]{0,22}[a-z0-9]$/;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const UID=/^[A-Za-z0-9_-]{1,128}$/;
const str=v=>{if(typeof v?.stringValue!=='string')throw Error('Registro inválido');return v.stringValue;};
const num=v=>{const n=v?.integerValue!==undefined?Number(v.integerValue):v?.doubleValue;if(typeof n!=='number'||!Number.isFinite(n))throw Error('Registro inválido');return n;};
function array(v) {if(!v?.arrayValue||typeof v.arrayValue!=='object')throw Error('Estado indisponível');const values=v.arrayValue.values??[];if(!Array.isArray(values))throw Error('Estado indisponível');return values;}
function decode(doc) {
 const f=doc?.fields;if(!f||typeof doc.updateTime!=='string'||!doc.updateTime||typeof f.congelado?.booleanValue!=='boolean')throw Error('Estado indisponível');
 return {estado:{gold:num(f.gold),cosmetics:array(f.cosmetics).map(str),buffs:array(f.buffs).map(v=>{
  const b=v?.mapValue?.fields;if(!b)throw Error('Efeito inválido');
  return {effectId:str(b.effectId),value:num(b.value),expiresAt:num(b.expiresAt)};
 })},congelado:f.congelado.booleanValue,version:doc.updateTime};
}
export function criarCompraCosmeticoLaboratorio({projectId,fetcher,getAccessToken,autenticar,planejar,now}) {
 if(typeof projectId!=='string'||!PROJECT.test(projectId)||![fetcher,getAccessToken,autenticar,planejar,now].every(x=>typeof x==='function'))throw Error('Configuração inválida');
 const root=`projects/${projectId}/databases/(default)/documents`,base=`https://firestore.googleapis.com/v1/${root}`;
 async function read(col,id,h){const r=await fetcher(`${base}/${col}/${id}`,{method:'GET',headers:h,redirect:'error'});if(r.status===404)return null;if(!r.ok)throw Error('Leitura indisponível');return r.json();}
 async function existing(opId,uid,id,h){
  const [receipt,ledger]=await Promise.all([read('laboratorio_cosmetico_operacoes',opId,h),read('laboratorio_cosmetico_extrato',opId,h)]);
  if(!receipt&&!ledger)return false;
  const r=receipt?.fields,l=ledger?.fields;
  if(!r||!l||str(r.uid)!==uid||str(r.itemId)!==id||str(l.uid)!==uid||str(l.itemId)!==id||str(r.label)!==str(l.label)||num(r.delta)!==num(l.delta)||num(r.delta)>=0||!Number.isSafeInteger(num(r.delta)))throw Error('Operação inconsistente');
  return true;
 }
 return async function executar({token,operacaoId,id}) {
  if(typeof operacaoId!=='string'||!UUID.test(operacaoId)||typeof id!=='string'||!id||id.length>160)throw Error('Solicitação inválida');
  const identity=await autenticar(token);
  if(typeof identity?.uid!=='string'||!UID.test(identity.uid))throw Error('Não autorizado');
  const auth=await getAccessToken();if(typeof auth!=='string'||!auth||/[\r\n]/.test(auth))throw Error('Autorização indisponível');
  const uid=identity.uid,h={Authorization:`Bearer ${auth}`,'Content-Type':'application/json',Accept:'application/json'};
  if(await existing(operacaoId,uid,id,h))return 'ja_aplicado';
  const loaded=decode(await read('laboratorio_cosmetico_estados',uid,h));
  const result=planejar({estado:loaded.estado,id,congelado:loaded.congelado,agora:now()});
  const patch={gold:{integerValue:String(result.gold)},cosmetics:{arrayValue:{values:result.cosmetics.map(x=>({stringValue:x}))}}};
  const fields={uid:{stringValue:uid},itemId:{stringValue:id},label:{stringValue:result.ledger.label},delta:{integerValue:String(result.ledger.delta)}};
  const body={writes:[
   {update:{name:`${root}/laboratorio_cosmetico_estados/${uid}`,fields:patch},updateMask:{fieldPaths:['gold','cosmetics']},currentDocument:{updateTime:loaded.version}},
   {update:{name:`${root}/laboratorio_cosmetico_operacoes/${operacaoId}`,fields},currentDocument:{exists:false}},
   {update:{name:`${root}/laboratorio_cosmetico_extrato/${operacaoId}`,fields},currentDocument:{exists:false}}
  ]};
  let response;try{response=await fetcher(`${base}:commit`,{method:'POST',headers:h,body:JSON.stringify(body),redirect:'error'});}catch{/* pode ter aplicado antes da resposta se perder */}
  if(response?.ok)return 'aplicado';
  if(await existing(operacaoId,uid,id,h))return 'ja_aplicado';
  throw Error('Operação não confirmada');
 };
}
