/** Apenas laboratório demo, não integrado ao jogo. Não implementa bônus de colheita,
 * expansão, efeitos de aceleração, mecânicas especiais ou migração real.
 */
import {criarSorteioFazendaLaboratorio} from './sorteio-fazenda-laboratorio.mjs';
const PROJECT=/^demo-[a-z0-9][a-z0-9-]{0,22}[a-z0-9]$/;
const UID=/^[A-Za-z0-9_-]{1,128}$/;
const OP=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export function criarPlantioFazendaLaboratorio({projectId,db,doc,runTransaction,autorizar,now,culturas,gerarId,segredoSorteio}){
 if(typeof projectId!=='string'||!PROJECT.test(projectId)||db?.app?.options?.projectId!==projectId||typeof doc!=='function'||typeof runTransaction!=='function'||typeof autorizar!=='function'||typeof now!=='function'||typeof gerarId!=='function'||!Array.isArray(culturas))throw Error('Configuração inválida');
 const sortear=criarSorteioFazendaLaboratorio(segredoSorteio);
 const catalog=new Map();for(const c of culturas){if(typeof c?.id!=='string'||!/^[\p{L}\p{N}_-]{1,100}$/u.test(c.id)||!Number.isSafeInteger(c.growSec)||c.growSec<1||catalog.has(c.id))throw Error('Catálogo inválido');catalog.set(c.id,c.growSec);}
 async function executar({token,uid,operacaoId,acao,indice,cultura}){
  if(typeof uid!=='string'||!UID.test(uid)||typeof operacaoId!=='string'||!OP.test(operacaoId)||!['plantar','regar','colher'].includes(acao)||!Number.isInteger(indice)||indice<0||indice>=24||(acao==='plantar'&&(typeof cultura!=='string'||!catalog.has(cultura)))||(acao!=='plantar'&&cultura!==undefined))throw Error('Solicitação inválida');
  if((await autorizar(token))?.uid!==uid)throw Error('Não autorizado');
  const ref=doc(db,'laboratorio_presentes_contas',uid),rec=doc(db,'laboratorio_fazenda_recibos',operacaoId);
  return runTransaction(db,async tx=>{
   const previous=await tx.get(rec);if(previous.exists()){const p=previous.data();if(p.uid!==uid||p.acao!==acao||p.indice!==indice||p.operacaoId!==operacaoId||(acao==='plantar'&&p.cultura!==cultura))throw Error('Operação inconsistente');return p;}
   const agora=now();if(!Number.isSafeInteger(agora)||agora<0)throw Error('Tempo inválido');
   const account=await tx.get(ref);if(!account.exists()||account.data().congelado!==false)throw Error('Conta indisponível');
   const {farm,wateringCan,buffs}=account.data();if(!farm||!Number.isInteger(farm.unlocked)||farm.unlocked<6||farm.unlocked>24||!Array.isArray(farm.plots)||farm.plots.length!==24||indice>=farm.unlocked||!Array.isArray(buffs))throw Error('Fazenda indisponível');
   for(const b of buffs){if(!b||typeof b!=='object'||!Number.isSafeInteger(b.expiresAt)||b.expiresAt<0)throw Error('Efeito inválido');if(acao==='colher'&&['farm_quality','farm_yield'].includes(b.effectId)){if(typeof b.value!=='number'||!Number.isFinite(b.value)||b.value<0)throw Error('Efeito inválido');if(b.expiresAt>agora&&b.value!==0)throw Error('Bônus de colheita não implementado');}if(b.effectId==='farm_grow'){if(typeof b.value!=='number'||!Number.isFinite(b.value)||b.value<0)throw Error('Efeito inválido');if(b.expiresAt>agora&&b.value!==0)throw Error('Aceleração não implementada');}}
   const plots=[...farm.plots];let patch,plantioId,resultadoColheita;
   if(acao==='plantar'){
    if(plots[indice]!==null)throw Error('Canteiro ocupado');plantioId=gerarId();if(typeof plantioId!=='string'||!OP.test(plantioId))throw Error('Identificador inválido');const registered=await tx.get(doc(db,'laboratorio_fazenda_plantios',plantioId));if(registered.exists())throw Error('Identificador indisponível');plots[indice]={crop:cultura,plantedAt:agora,water:0,plantioId};patch={farm:{...farm,plots}};
   }else if(acao==='regar'){
    const p=plots[indice];if(!p||!catalog.has(p.crop)||!Number.isSafeInteger(p.plantedAt)||p.plantedAt<0||!Number.isInteger(p.water)||p.water<0||p.water>=4||agora>=p.plantedAt+catalog.get(p.crop)*1000)throw Error('Rega indisponível');
    if(!wateringCan||!Number.isSafeInteger(wateringCan.water)||!Number.isSafeInteger(wateringCan.max)||wateringCan.max<1||wateringCan.max>99||wateringCan.water<1||wateringCan.water>wateringCan.max)throw Error('Regador indisponível');
    plots[indice]={...p,water:p.water+1};patch={farm:{...farm,plots},wateringCan:{...wateringCan,water:wateringCan.water-1}};
   }else{
    const p=plots[indice],food=account.data().food;if(!p||!catalog.has(p.crop)||!Number.isSafeInteger(p.plantedAt)||p.plantedAt<0||!Number.isInteger(p.water)||p.water<0||p.water>4||typeof p.plantioId!=='string'||!OP.test(p.plantioId)||agora<p.plantedAt+catalog.get(p.crop)*1000)throw Error('Colheita indisponível');
    const index=await tx.get(doc(db,'laboratorio_fazenda_plantios',p.plantioId));if(!index.exists()||index.data().uid!==uid||index.data().indice!==indice||index.data().cultura!==p.crop)throw Error('Plantio inconsistente');
    const r=await sortear({uid,plantioId:p.plantioId}),qualidade=p.water>=4?3:p.water>=2?(r<0.35?3:2):p.water>=1?(r<0.5?2:1):1,quantidade=2+qualidade;
    if(!food||typeof food!=='object'||Array.isArray(food))throw Error('Despensa indisponível');const key=`${p.crop}@${qualidade}`,old=Object.hasOwn(food,key)?food[key]:0;if(!Number.isSafeInteger(old)||old<0||!Number.isSafeInteger(old+quantidade))throw Error('Despensa inválida');
    resultadoColheita={cultura:p.crop,qualidade,quantidade,plantioId:p.plantioId};plots[indice]=null;patch={farm:{...farm,plots},food:{...food,[key]:old+quantidade}};
   }
   const result={uid,operacaoId,acao,indice,...(acao==='plantar'?{cultura}:{}),...(resultadoColheita||{}),realizadoEm:agora};tx.update(ref,patch);tx.set(rec,result);if(acao==='plantar')tx.set(doc(db,'laboratorio_fazenda_plantios',plantioId),{uid,indice,cultura,operacaoId});return result;
  });
 }
 return {plantar:args=>executar({...args,acao:'plantar'}),regar:args=>executar({...args,acao:'regar'}),colher:args=>executar({...args,acao:'colher'})};
}
