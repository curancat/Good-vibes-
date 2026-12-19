/** SOMENTE laboratório; sem rota, sem integração com trabalho nem contas reais.
 * Criador de ID, autenticação e relógio são injetados em testes. Não usar em produção.
 * Reserva não confirma pagamento de trabalho nem realiza qualquer sorteio.
 */
const PROJECT=/^demo-[a-z0-9][a-z0-9-]{0,22}[a-z0-9]$/;
const UID=/^[A-Za-z0-9_-]{1,128}$/;
const JOB=/^[a-z0-9_]{1,100}$/;
const OP=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const inteiro=n=>Number.isSafeInteger(n)&&n>=0;
export function criarReservaTrabalhoLaboratorio({projectId,db,doc,runTransaction,autorizar,now,gerarId,jobs}){
 if(typeof projectId!=='string'||!PROJECT.test(projectId)||!db||db.app?.options?.projectId!==projectId||typeof doc!=='function'||typeof runTransaction!=='function'||typeof autorizar!=='function'||typeof now!=='function'||typeof gerarId!=='function'||!Array.isArray(jobs)||!jobs.length)throw Error('Configuração inválida');
 const ids=new Set();
 for(const job of jobs){if(typeof job?.id!=='string'||!JOB.test(job.id)||ids.has(job.id))throw Error('Trabalho inválido');ids.add(job.id);}
 return async function reservar({token,uid,jobId}){
  if(typeof uid!=='string'||!UID.test(uid)||typeof jobId!=='string'||!ids.has(jobId))throw Error('Solicitação inválida');
  const identity=await autorizar(token);if(identity?.uid!==uid)throw Error('Não autorizado');
  const agora=now(),operacaoId=gerarId();if(!inteiro(agora)||typeof operacaoId!=='string'||!OP.test(operacaoId))throw Error('Configuração inválida');
  const conta=doc(db,'laboratorio_presentes_contas',uid),reserva=doc(db,'laboratorio_trabalho_reservas',uid);
  return runTransaction(db,async tx=>{
   const contaSnap=await tx.get(conta),reservaSnap=await tx.get(reserva);
   if(!contaSnap.exists())throw Error('Conta indisponível');
   const data=contaSnap.data();
   if(typeof data?.congelado!=='boolean'||data.congelado||!data.jobCd||typeof data.jobCd!=='object'||Array.isArray(data.jobCd))throw Error('Conta indisponível');
   const cd=data.jobCd[jobId]??0;if(typeof cd!=='number'||!Number.isFinite(cd)||cd<0||cd>agora)throw Error('Trabalho indisponível');
   if(reservaSnap.exists()){
    const saved=reservaSnap.data();
    if(saved.uid!==uid||saved.status!=='pendente'||!ids.has(saved.jobId)||typeof saved.operacaoId!=='string'||!OP.test(saved.operacaoId)||!inteiro(saved.criadoEm))throw Error('Reserva inconsistente');
    if(saved.jobId!==jobId)throw Error('Já existe trabalho pendente');
    const ix=await tx.get(doc(db,'laboratorio_trabalho_ids',saved.operacaoId));
    if(!ix.exists()||ix.data()?.uid!==uid||ix.data()?.jobId!==jobId)throw Error('Reserva inconsistente');
    return Object.freeze({operacaoId:saved.operacaoId,jobId:saved.jobId});
   }
   const refId=doc(db,'laboratorio_trabalho_ids',operacaoId),ix=await tx.get(refId);
   if(ix.exists())throw Error('Identificador indisponível');
   tx.set(reserva,{uid,jobId,operacaoId,status:'pendente',criadoEm:agora});
   tx.set(refId,{uid,jobId});
   return Object.freeze({operacaoId,jobId});
  });
 };
}
