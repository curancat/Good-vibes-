/** Laboratório isolado: presente pendente de gold, sem integração com o jogo.
 * Autorização, efeitos, relógio e congelamento fictícios; não cobre materiais, Mercado,
 * freela, cancelamento ou mecânicas especiais. NÃO usar em produção.
 */
import {calcularBonusPresenteLaboratorio} from './bonus-presente-laboratorio.mjs';
const PROJECT=/^demo-[a-z0-9][a-z0-9-]{0,22}[a-z0-9]$/;
const UID=/^[A-Za-z0-9_-]{1,128}$/;
const ID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export function criarPresenteGoldLaboratorio({projectId,db,doc,runTransaction,autorizar,now}){
 if(typeof projectId!=='string'||!PROJECT.test(projectId)||db?.app?.options?.projectId!==projectId||typeof doc!=='function'||typeof runTransaction!=='function'||typeof autorizar!=='function'||typeof now!=='function')throw Error('Configuração inválida');
 const conta=uid=>doc(db,'laboratorio_presentes_contas',uid),presente=id=>doc(db,'laboratorio_presentes',id);
 async function enviar({token,origem,destino,quantidade,id}){
  if(typeof origem!=='string'||!UID.test(origem)||typeof destino!=='string'||!UID.test(destino)||origem===destino||!Number.isSafeInteger(quantidade)||quantidade<1||typeof id!=='string'||!ID.test(id))throw Error('Solicitação inválida');
  if((await autorizar(token))?.uid!==origem)throw Error('Não autorizado');
  return runTransaction(db,async tx=>{
   const ref=presente(id),old=await tx.get(ref);
   if(old.exists()){
    const p=old.data();if(p.origem!==origem||p.destino!==destino||p.quantidade!==quantidade||p.id!==id||!['pendente','resgatado'].includes(p.status))throw Error('Operação inconsistente');
    return {id,origem,destino,quantidade};
   }
   const from=conta(origem),to=conta(destino),a=await tx.get(from),b=await tx.get(to);
   if(!a.exists()||!b.exists()||a.data().congelado!==false||b.data().congelado!==false)throw Error('Conta indisponível');
   const gold=a.data().gold;if(!Number.isSafeInteger(gold)||gold<quantidade)throw Error('Saldo inválido ou insuficiente');
   tx.update(from,{gold:gold-quantidade});tx.set(ref,{id,origem,destino,quantidade,status:'pendente'});
   return {id,origem,destino,quantidade};
  });
 }
 async function resgatar({token,uid,id}){
  if(typeof uid!=='string'||!UID.test(uid)||typeof id!=='string'||!ID.test(id))throw Error('Solicitação inválida');
  if((await autorizar(token))?.uid!==uid)throw Error('Não autorizado');
  const agora=now();if(!Number.isSafeInteger(agora)||agora<0)throw Error('Tempo inválido');
  return runTransaction(db,async tx=>{
   const ref=presente(id),snap=await tx.get(ref);if(!snap.exists())throw Error('Presente indisponível');
   const p=snap.data();if(p.id!==id||p.destino!==uid||typeof p.origem!=='string'||!UID.test(p.origem)||p.origem===uid||!Number.isSafeInteger(p.quantidade)||p.quantidade<1)throw Error('Presente inválido');
   if(p.status==='resgatado'){if(!Number.isSafeInteger(p.bonus)||p.bonus<0||!Number.isSafeInteger(p.quantidade+p.bonus))throw Error('Presente inválido');return {id,quantidade:p.quantidade,bonus:p.bonus};}
   if(p.status!=='pendente')throw Error('Presente indisponível');
   const to=conta(uid),target=await tx.get(to);if(!target.exists()||target.data().congelado!==false)throw Error('Conta indisponível');
   const state=target.data(),gold=state.gold;
   const {bonus,total}=calcularBonusPresenteLaboratorio({quantidade:p.quantidade,tipo:'normal',buffs:state.buffs,agora});
   if(!Number.isSafeInteger(gold)||gold<0||!Number.isSafeInteger(gold+total))throw Error('Saldo inválido');
   tx.update(to,{gold:gold+total});tx.update(ref,{status:'resgatado',bonus});return {id,quantidade:p.quantidade,bonus};
  });
 }
 return {enviar,resgatar};
}
