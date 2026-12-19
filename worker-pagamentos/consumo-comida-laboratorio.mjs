/** SOMENTE laboratório. Catálogo, relógio, autorização e pratos são fictícios.
 * Restrito a efeitos de presente; não substitui a cozinha nem a fazenda real.
 */
const PROJECT=/^demo-[a-z0-9][a-z0-9-]{0,22}[a-z0-9]$/;
const UID=/^[A-Za-z0-9_-]{1,128}$/;
const ID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export function criarConsumoComidaLaboratorio({projectId,db,doc,runTransaction,autorizar,now,pratos,effectForDish}){
 if(typeof projectId!=='string'||!PROJECT.test(projectId)||db?.app?.options?.projectId!==projectId||typeof doc!=='function'||typeof runTransaction!=='function'||typeof autorizar!=='function'||typeof now!=='function'||!Array.isArray(pratos)||typeof effectForDish!=='function')throw Error('Configuração inválida');
 const catalog=new Map();for(const p of pratos){if(typeof p?.id!=='string'||!/^[\p{L}\p{N}_-]{1,100}$/u.test(p.id)||catalog.has(p.id))throw Error('Catálogo inválido');catalog.set(p.id,p);}
 return async function consumir({token,uid,pratoId,qualidade,operacaoId}){
  if(typeof uid!=='string'||!UID.test(uid)||typeof pratoId!=='string'||!catalog.has(pratoId)||![1,2,3].includes(qualidade)||typeof operacaoId!=='string'||!ID.test(operacaoId))throw Error('Solicitação inválida');
  if((await autorizar(token))?.uid!==uid)throw Error('Não autorizado');
  const agora=now(),eff=effectForDish(catalog.get(pratoId),qualidade);
  if(!Number.isSafeInteger(agora)||agora<0||eff?.effectId!=='gift_gold'||typeof eff.value!=='number'||!Number.isFinite(eff.value)||eff.value<0||!Number.isSafeInteger(eff.durMin)||eff.durMin<1||!Number.isSafeInteger(agora+eff.durMin*60000))throw Error('Efeito indisponível');
  const account=doc(db,'laboratorio_presentes_contas',uid),receipt=doc(db,'laboratorio_comida_recibos',operacaoId),key=`${pratoId}@${qualidade}`;
  return runTransaction(db,async tx=>{
   const old=await tx.get(receipt);
   if(old.exists()){
    const r=old.data();if(r.uid!==uid||r.pratoId!==pratoId||r.qualidade!==qualidade||r.operacaoId!==operacaoId||!r.efeito||r.efeito.effectId!=='gift_gold')throw Error('Operação inconsistente');return r;
   }
   const snap=await tx.get(account);if(!snap.exists()||snap.data().congelado!==false)throw Error('Conta indisponível');
   const {dishes,buffs}=snap.data();if(!dishes||typeof dishes!=='object'||Array.isArray(dishes)||!Number.isSafeInteger(dishes[key])||dishes[key]<1||!Array.isArray(buffs)||buffs.some(b=>!b||typeof b!=='object'||!Number.isSafeInteger(b.expiresAt)||b.expiresAt<0))throw Error('Prato ou efeitos indisponíveis');
   const next={...dishes};next[key]--;if(next[key]===0)delete next[key];
   const efeito={effectId:eff.effectId,value:eff.value,expiresAt:agora+eff.durMin*60000,quality:qualidade};
   const result={uid,pratoId,qualidade,operacaoId,efeito};
   tx.update(account,{dishes:next,buffs:[...buffs.filter(b=>b.expiresAt>agora),efeito]});tx.set(receipt,result);return result;
  });
 };
}
