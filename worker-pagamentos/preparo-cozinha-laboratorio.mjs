/** SOMENTE laboratório: simula preparo bem-sucedido sem minijogo ou bônus.
 * O app real não usa isto. Não demonstra integridade de ingredientes ou sessão.
 */
import {planejarIngredientesCozinhaLaboratorio} from './ingredientes-cozinha-laboratorio.mjs';
const PROJECT=/^demo-[a-z0-9][a-z0-9-]{0,22}[a-z0-9]$/;
const UID=/^[A-Za-z0-9_-]{1,128}$/;
const ID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export function criarPreparoCozinhaLaboratorio({projectId,db,doc,runTransaction,autorizar,now,gerarId,pratos}){
 if(typeof projectId!=='string'||!PROJECT.test(projectId)||db?.app?.options?.projectId!==projectId||typeof doc!=='function'||typeof runTransaction!=='function'||typeof autorizar!=='function'||typeof now!=='function'||typeof gerarId!=='function'||!Array.isArray(pratos))throw Error('Configuração inválida');
 const catalog=new Map();for(const dish of pratos){if(typeof dish?.id!=='string'||!/^[\p{L}\p{N}_-]{1,100}$/u.test(dish.id)||![1,2,3].includes(dish.tier)||catalog.has(dish.id))throw Error('Catálogo inválido');catalog.set(dish.id,dish);}
 return async function preparar({token,uid,pratoId,operacaoId}){
  if(typeof uid!=='string'||!UID.test(uid)||typeof pratoId!=='string'||!catalog.has(pratoId)||typeof operacaoId!=='string'||!ID.test(operacaoId))throw Error('Solicitação inválida');
  if((await autorizar(token))?.uid!==uid)throw Error('Não autorizado');
  const ref=doc(db,'laboratorio_presentes_contas',uid),receipt=doc(db,'laboratorio_preparo_recibos',operacaoId);
  return runTransaction(db,async tx=>{
   const saved=await tx.get(receipt);if(saved.exists()){const r=saved.data();if(r.uid!==uid||r.pratoId!==pratoId||r.operacaoId!==operacaoId||typeof r.cozimentoId!=='string'||!ID.test(r.cozimentoId))throw Error('Operação inconsistente');return r;}
   const agora=now(),cozimentoId=gerarId();if(!Number.isSafeInteger(agora)||agora<0||typeof cozimentoId!=='string'||!ID.test(cozimentoId))throw Error('Configuração inválida');
   const account=await tx.get(ref),index=doc(db,'laboratorio_cozimentos_ids',cozimentoId),used=await tx.get(index);
   if(used.exists())throw Error('Identificador indisponível');if(!account.exists()||account.data().congelado!==false)throw Error('Conta indisponível');
   const {food,oven,buffs}=account.data();if(!Array.isArray(oven)||oven.length>=6||!Array.isArray(buffs))throw Error('Fornalha indisponível');
   for(const b of buffs){if(!b||typeof b!=='object'||!Number.isSafeInteger(b.expiresAt)||b.expiresAt<0)throw Error('Efeito inválido');if(['kitchen_quality','oven_speed'].includes(b.effectId)){if(typeof b.value!=='number'||!Number.isFinite(b.value)||b.value<0)throw Error('Efeito inválido');if(b.expiresAt>agora&&b.value!==0)throw Error('Bônus de preparo não implementado');}}
   const dish=catalog.get(pratoId),plan=planejarIngredientesCozinhaLaboratorio({dish,food,bonusQualidade:0,sorteio:0}),totalMs={1:30000,2:90000,3:180000}[dish.tier],readyAt=agora+totalMs;
   if(!Number.isSafeInteger(readyAt))throw Error('Tempo inválido');
   const result={uid,pratoId,operacaoId,cozimentoId,qualidade:plan.qualidade,readyAt,totalMs};
   tx.update(ref,{food:plan.food,oven:[...oven,{dishId:pratoId,quality:plan.qualidade,readyAt,totalMs,cozimentoId}]});tx.set(receipt,result);tx.set(index,{uid,pratoId,operacaoId});return result;
  });
 };
}
