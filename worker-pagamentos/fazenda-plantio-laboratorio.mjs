/** Apenas laboratório demo, não integrado ao jogo. Não implementa expansão, restauração, mecanismos especiais ou migração real.
 */
import {criarSorteioFazendaLaboratorio} from './sorteio-fazenda-laboratorio.mjs';
const PROJECT=/^demo-[a-z0-9][a-z0-9-]{0,22}[a-z0-9]$/;
const UID=/^[A-Za-z0-9_-]{1,128}$/;
const OP=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export function criarPlantioFazendaLaboratorio({projectId,db,doc,runTransaction,autorizar,now,culturas,gerarId,segredoSorteio,tetos}){
 if(typeof projectId!=='string'||!PROJECT.test(projectId)||db?.app?.options?.projectId!==projectId||typeof doc!=='function'||typeof runTransaction!=='function'||typeof autorizar!=='function'||typeof now!=='function'||typeof gerarId!=='function'||!Array.isArray(culturas))throw Error('Configuração inválida');
 const caps={};for(const [name,max] of [['farm_grow',0.6],['farm_quality',1],['farm_yield',100]]){const value=tetos?.[name]?.cap;if(typeof value!=='number'||!Number.isFinite(value)||value<=0||value>max)throw Error('Teto inválido');caps[name]=value;}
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
   const efeitos={farm_grow:0,farm_quality:0,farm_yield:0};for(const b of buffs){if(!b||typeof b!=='object'||!Number.isSafeInteger(b.expiresAt)||b.expiresAt<0)throw Error('Efeito inválido');if(Object.hasOwn(efeitos,b.effectId)){if(typeof b.value!=='number'||!Number.isFinite(b.value)||b.value<0)throw Error('Efeito inválido');if(b.expiresAt>agora)efeitos[b.effectId]+=b.value;}}
   for(const id of Object.keys(efeitos))efeitos[id]=Math.min(caps[id],efeitos[id]);
   const growMs=crop=>Math.max(5000,catalog.get(crop)*1000*(1-Math.min(0.6,efeitos.farm_grow)));
   const plots=[...farm.plots];let patch,plantioId,resultadoColheita;
   if(acao==='plantar'){
    if(plots[indice]!==null)throw Error('Canteiro ocupado');plantioId=gerarId();if(typeof plantioId!=='string'||!OP.test(plantioId))throw Error('Identificador inválido');const registered=await tx.get(doc(db,'laboratorio_fazenda_plantios',plantioId));if(registered.exists())throw Error('Identificador indisponível');plots[indice]={crop:cultura,plantedAt:agora,water:0,plantioId};patch={farm:{...farm,plots}};
   }else if(acao==='regar'){
    const p=plots[indice];if(!p||!catalog.has(p.crop)||!Number.isSafeInteger(p.plantedAt)||p.plantedAt<0||!Number.isInteger(p.water)||p.water<0||p.water>=4||agora>=p.plantedAt+growMs(p.crop))throw Error('Rega indisponível');
    if(!wateringCan||!Number.isSafeInteger(wateringCan.water)||!Number.isSafeInteger(wateringCan.max)||wateringCan.max<1||wateringCan.max>99||wateringCan.water<1||wateringCan.water>wateringCan.max)throw Error('Regador indisponível');
    plots[indice]={...p,water:p.water+1};patch={farm:{...farm,plots},wateringCan:{...wateringCan,water:wateringCan.water-1}};
   }else{
    const p=plots[indice],food=account.data().food;if(!p||!catalog.has(p.crop)||!Number.isSafeInteger(p.plantedAt)||p.plantedAt<0||!Number.isInteger(p.water)||p.water<0||p.water>4||typeof p.plantioId!=='string'||!OP.test(p.plantioId)||agora<p.plantedAt+growMs(p.crop))throw Error('Colheita indisponível');
    const index=await tx.get(doc(db,'laboratorio_fazenda_plantios',p.plantioId));if(!index.exists()||index.data().uid!==uid||index.data().indice!==indice||index.data().cultura!==p.crop)throw Error('Plantio inconsistente');
    const r=await sortear({uid,plantioId:p.plantioId}),bonusRoll=await sortear({uid,plantioId:p.plantioId,tipo:'qualidade'});let qualidade=p.water>=4?3:p.water>=2?(r<0.35?3:2):p.water>=1?(r<0.5?2:1):1;if(bonusRoll<efeitos.farm_quality)qualidade=Math.min(3,qualidade+1);const quantidade=2+qualidade+Math.round(efeitos.farm_yield);
    if(!food||typeof food!=='object'||Array.isArray(food))throw Error('Despensa indisponível');const key=`${p.crop}@${qualidade}`,old=Object.hasOwn(food,key)?food[key]:0;if(!Number.isSafeInteger(old)||old<0||!Number.isSafeInteger(old+quantidade))throw Error('Despensa inválida');
    resultadoColheita={cultura:p.crop,qualidade,quantidade,plantioId:p.plantioId};plots[indice]=null;patch={farm:{...farm,plots},food:{...food,[key]:old+quantidade}};
   }
   const result={uid,operacaoId,acao,indice,...(acao==='plantar'?{cultura}:{}),...(resultadoColheita||{}),realizadoEm:agora};tx.update(ref,patch);tx.set(rec,result);if(acao==='plantar')tx.set(doc(db,'laboratorio_fazenda_plantios',plantioId),{uid,indice,cultura,operacaoId});return result;
  });
 }
 return {plantar:args=>executar({...args,acao:'plantar'}),regar:args=>executar({...args,acao:'regar'}),colher:args=>executar({...args,acao:'colher'})};
}
