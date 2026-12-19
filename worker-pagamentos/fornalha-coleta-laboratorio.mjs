/** SOMENTE projeto e identidade demo. Não é o forno de produção.
 * Apenas coleta sem bônus de dose dupla; não cria receitas nem valida produção.
 */
const PROJECT=/^demo-[a-z0-9][a-z0-9-]{0,22}[a-z0-9]$/;
const UID=/^[A-Za-z0-9_-]{1,128}$/;
const OP=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export function criarColetaFornalhaLaboratorio({projectId,db,doc,runTransaction,autorizar,now,pratos}){
 if(typeof projectId!=='string'||!PROJECT.test(projectId)||db?.app?.options?.projectId!==projectId||typeof doc!=='function'||typeof runTransaction!=='function'||typeof autorizar!=='function'||typeof now!=='function'||!Array.isArray(pratos))throw Error('Configuração inválida');
 const ids=new Set();for(const p of pratos){if(typeof p?.id!=='string'||!/^[\p{L}\p{N}_-]{1,100}$/u.test(p.id)||ids.has(p.id))throw Error('Catálogo inválido');ids.add(p.id);}
 return async function coletar({token,uid,operacaoId}){
  if(typeof uid!=='string'||!UID.test(uid)||typeof operacaoId!=='string'||!OP.test(operacaoId))throw Error('Solicitação inválida');
  if((await autorizar(token))?.uid!==uid)throw Error('Não autorizado');
  const agora=now();if(!Number.isSafeInteger(agora)||agora<0)throw Error('Tempo inválido');
  const account=doc(db,'laboratorio_presentes_contas',uid),receipt=doc(db,'laboratorio_fornalha_recibos',operacaoId);
  return runTransaction(db,async tx=>{
   const old=await tx.get(receipt);if(old.exists()){const r=old.data();if(r.uid!==uid||r.operacaoId!==operacaoId||!Array.isArray(r.coletados))throw Error('Operação inconsistente');return r;}
   const snap=await tx.get(account);if(!snap.exists()||snap.data().congelado!==false)throw Error('Conta indisponível');
   const {oven,dishes,buffs}=snap.data();if(!Array.isArray(oven)||oven.length>6||!dishes||typeof dishes!=='object'||Array.isArray(dishes)||!Array.isArray(buffs))throw Error('Estado indisponível');
   for(const buff of buffs){if(!buff||typeof buff!=='object'||!Number.isSafeInteger(buff.expiresAt)||buff.expiresAt<0)throw Error('Efeito inválido');if(buff.effectId==='kitchen_crit'&&buff.expiresAt>agora){if(typeof buff.value!=='number'||!Number.isFinite(buff.value)||buff.value!==0)throw Error('Dose dupla não implementada');}}
   const ready=[],waiting=[];for(const o of oven){if(!o||!ids.has(o.dishId)||![1,2,3].includes(o.quality)||!Number.isSafeInteger(o.readyAt)||o.readyAt<0)throw Error('Fornalha inválida');(o.readyAt<=agora?ready:waiting).push(o);}
   if(!ready.length)throw Error('Nenhum prato pronto');
   const next={...dishes},collected=[];for(const o of ready){const key=`${o.dishId}@${o.quality}`,oldCount=Object.hasOwn(next,key)?next[key]:0;if(!Number.isSafeInteger(oldCount)||oldCount<0||!Number.isSafeInteger(oldCount+1))throw Error('Despensa inválida');next[key]=oldCount+1;collected.push({pratoId:o.dishId,qualidade:o.quality});}
   const result={uid,operacaoId,coletados:collected};tx.update(account,{dishes:next,oven:waiting});tx.set(receipt,result);return result;
  });
 };
}
