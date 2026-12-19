/** Experimento isolado: não conectar a contas reais nem expor como rota.
 * Autorização e congelamento são fictícios; não implementa bônus de presentes,
 * Mercado, freela, cancelamento ou as armas especiais.
 */
const PROJECT=/^demo-[a-z0-9][a-z0-9-]{0,22}[a-z0-9]$/;
const UID=/^[A-Za-z0-9_-]{1,128}$/;
const OP=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export function criarTransferenciaGoldLaboratorio({projectId,db,doc,runTransaction,autorizar}){
 if(typeof projectId!=='string'||!PROJECT.test(projectId)||db?.app?.options?.projectId!==projectId||typeof doc!=='function'||typeof runTransaction!=='function'||typeof autorizar!=='function')throw Error('Configuração inválida');
 return async function transferir({token,origem,destino,quantidade,operacaoId}){
  if(typeof origem!=='string'||!UID.test(origem)||typeof destino!=='string'||!UID.test(destino)||origem===destino||!Number.isSafeInteger(quantidade)||quantidade<1||typeof operacaoId!=='string'||!OP.test(operacaoId))throw Error('Solicitação inválida');
  if((await autorizar(token))?.uid!==origem)throw Error('Não autorizado');
  const from=doc(db,'laboratorio_transferencia_contas',origem),to=doc(db,'laboratorio_transferencia_contas',destino),receipt=doc(db,'laboratorio_transferencia_recibos',operacaoId);
  return runTransaction(db,async tx=>{
   const existing=await tx.get(receipt);
   if(existing.exists()){
    const saved=existing.data();
    if(saved.origem!==origem||saved.destino!==destino||saved.quantidade!==quantidade||saved.operacaoId!==operacaoId)throw Error('Operação inconsistente');
    return saved;
   }
   const source=await tx.get(from),target=await tx.get(to);
   if(!source.exists()||!target.exists())throw Error('Conta indisponível');
   const a=source.data(),b=target.data();
   if(a.congelado!==false||b.congelado!==false)throw Error('Conta indisponível');
   if(!Number.isSafeInteger(a.gold)||a.gold<quantidade||!Number.isSafeInteger(b.gold)||b.gold<0||!Number.isSafeInteger(b.gold+quantidade))throw Error('Saldo inválido ou insuficiente');
   const result={origem,destino,quantidade,operacaoId};
   tx.update(from,{gold:a.gold-quantidade});tx.update(to,{gold:b.gold+quantidade});tx.set(receipt,result);
   return result;
  });
 };
}
