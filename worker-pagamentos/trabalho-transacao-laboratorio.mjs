/** Experimento demo isolado; NÃO usar em produção nem com contas reais.
 * `autorizar`, tempo, sorteio, dados e transação são dependências fictícias.
 * Não prova identidade, IAM, segurança de aleatoriedade nem integridade de buffs.
 */
import {criarPlanejadorTrabalhoLaboratorio} from './trabalho-laboratorio.mjs';
import {criarSorteioTrabalhoLaboratorio} from './sorteio-trabalho-laboratorio.mjs';
const PROJECT=/^demo-[a-z0-9][a-z0-9-]{0,22}[a-z0-9]$/;
const UID=/^[A-Za-z0-9_-]{1,128}$/;
const JOB=/^[a-z0-9_]{1,100}$/;
const OP=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export function criarTrabalhoTransacaoLaboratorio({projectId,db,doc,runTransaction,autorizar,now,segredoSorteio,jobs,effectCaps}) {
 if(typeof projectId!=='string'||!PROJECT.test(projectId)||!db||db.app?.options?.projectId!==projectId||typeof doc!=='function'||typeof runTransaction!=='function'||typeof autorizar!=='function'||typeof now!=='function')throw Error('Configuração inválida');
 const sorteiosDaOperacao=criarSorteioTrabalhoLaboratorio(segredoSorteio);
 return async function trabalhar({token,uid,jobId,operacaoId}) {
  if(typeof uid!=='string'||!UID.test(uid)||typeof jobId!=='string'||!JOB.test(jobId)||typeof operacaoId!=='string'||!OP.test(operacaoId))throw Error('Solicitação inválida');
  const identity=await autorizar(token);
  if(identity?.uid!==uid)throw Error('Não autorizado');
  const agora=now();if(!Number.isSafeInteger(agora)||agora<0)throw Error('Tempo inválido');
  // A mesma operação mantém os sorteios em retentativas internas e externas.
  const sorteios=await sorteiosDaOperacao({uid,jobId,operacaoId});
  const accountRef=doc(db,'laboratorio_presentes_contas',uid),receiptRef=doc(db,'laboratorio_trabalho_recibos',operacaoId),reservationRef=doc(db,'laboratorio_trabalho_reservas',uid),indexRef=doc(db,'laboratorio_trabalho_ids',operacaoId);
  return runTransaction(db,async tx=>{
   const receipt=await tx.get(receiptRef);
   if(receipt.exists()){
    const saved=receipt.data();
    if(saved.uid!==uid||saved.jobId!==jobId||!saved.resultado||typeof saved.resultado!=='object'||saved.resultado.uid!==uid||saved.resultado.jobId!==jobId||saved.resultado.operacaoId!==operacaoId)throw Error('Operação inconsistente');
    return saved.resultado;
   }
   const reservation=await tx.get(reservationRef),index=await tx.get(indexRef);
   const held=reservation.exists()?reservation.data():null,registered=index.exists()?index.data():null;
   if(!held||held.uid!==uid||held.jobId!==jobId||held.operacaoId!==operacaoId||held.status!=='pendente'||!Number.isSafeInteger(held.criadoEm)||held.criadoEm<0||!registered||registered.uid!==uid||registered.jobId!==jobId)throw Error('Reserva indisponível');
   const account=await tx.get(accountRef);if(!account.exists())throw Error('Conta indisponível');
   const data=account.data();let i=0;
   const planejar=criarPlanejadorTrabalhoLaboratorio({jobs,effectCaps,sortear:()=>sorteios[i++]});
   const plan=planejar({estado:data,id:jobId,agora,congelado:data.congelado,emprestimo:data.emprestimo});
   const resultado={uid,jobId,operacaoId,ganho:plan.ganho,bruto:plan.bruto,penhora:plan.penhora,bonus:plan.bonus};
   tx.update(accountRef,{gold:plan.gold,inv:plan.inv,jobCd:plan.jobCd,wateringCan:plan.wateringCan,emprestimo:plan.emprestimo});
   tx.set(receiptRef,{uid,jobId,resultado,ledger:plan.ledger});
   tx.delete(reservationRef); // Mesmo commit; índice permanece para evitar reuso do ID.
   return resultado;
  });
 };
}
