/** Simulador puro e isolado, NÃO conectado ao jogo. Estado, tempo, empréstimo,
 * sorteio e catálogo devem vir de fontes confiáveis do servidor. Buffs e demais
 * campos do app atual são alteráveis pelo cliente; nunca usar em produção.
 * Não grava nem fornece atomicidade ou idempotência.
 */
const jobIdPattern=/^[a-z0-9_]{1,100}$/;
// O catálogo real contém IDs acentuados, como lingote_enfeitiçado.
const materialIdPattern=/^[\p{L}\p{N}_-]{1,100}$/u;
const materialId=id=>typeof id==='string'&&materialIdPattern.test(id)&&!['__proto__','constructor','prototype'].includes(id);
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const effects=['work_pay','work_cd','work_bonus','work_double','garnish_cut'];
export function criarPlanejadorTrabalhoLaboratorio({jobs,effectCaps,sortear}) {
 if(!Array.isArray(jobs)||!record(effectCaps)||typeof sortear!=='function')throw Error('Configuração inválida');
 const caps=Object.fromEntries(effects.map(id=>{
  const cap=effectCaps[id]?.cap;
  if(typeof cap!=='number'||!Number.isFinite(cap)||cap<0||cap>1)throw Error('Teto inválido');
  return [id,cap];
 }));
 const catalog=new Map();
 for(const job of jobs) {
  if(!record(job)||(typeof job.id!=='string'||!jobIdPattern.test(job.id))||typeof job.name!=='string'||!job.name||job.name.length>100||!integer(job.goldMin)||!integer(job.goldMax)||job.goldMax<job.goldMin||!integer(job.cdMinutes)||job.cdMinutes<1||catalog.has(job.id))throw Error('Trabalho inválido');
  const bonuses=['bonus','bonus2'].map(key=>{
   const b=job[key];if(b===undefined)return null;
   if(!record(b)||!materialId(b.id)||typeof b.chance!=='number'||!Number.isFinite(b.chance)||b.chance<0||b.chance>1||!integer(b.qty)||!b.qty)throw Error('Bônus inválido');
   return Object.freeze({id:b.id,chance:b.chance,qty:b.qty});
  });
  catalog.set(job.id,Object.freeze({id:job.id,name:job.name,goldMin:job.goldMin,goldMax:job.goldMax,cdMinutes:job.cdMinutes,bonuses}));
 }
 const roll=()=>{const n=sortear();if(typeof n!=='number'||!Number.isFinite(n)||n<0||n>=1)throw Error('Sorteio inválido');return n;};
 return function planejar({estado,id,agora,congelado,emprestimo}) {
  if(!record(estado)||typeof id!=='string'||!catalog.has(id)||!integer(agora)||typeof congelado!=='boolean'||!integer(estado.gold)||!record(estado.jobCd)||!record(estado.inv)||!Array.isArray(estado.buffs)||emprestimo===undefined)throw Error('Dados inválidos');
  if(congelado)throw Error('Conta congelada');
  const job=catalog.get(id),cooldown=estado.jobCd[id]??0;
  if(typeof cooldown!=='number'||!Number.isFinite(cooldown)||cooldown<0)throw Error('Espera inválida');
  if(cooldown>agora)throw Error('Trabalho em espera');
  const totals=Object.fromEntries(effects.map(key=>[key,0]));
  for(const buff of estado.buffs){
   if(!record(buff)||typeof buff.effectId!=='string')throw Error('Efeito inválido');
   if(!Object.hasOwn(totals,buff.effectId))continue;
   if(typeof buff.value!=='number'||!Number.isFinite(buff.value)||buff.value<0||!integer(buff.expiresAt))throw Error('Efeito inválido');
   if(buff.expiresAt>agora)totals[buff.effectId]+=buff.value;
  }
  for(const key of effects)totals[key]=Math.min(caps[key],totals[key]);
  if(emprestimo!==null&&(!record(emprestimo)||emprestimo.status!=='active'||!integer(emprestimo.dueAt)||!integer(emprestimo.repaid)))throw Error('Empréstimo inválido');
  const can=estado.wateringCan;
  if(can!==undefined&&(!record(can)||typeof can.water!=='number'||!Number.isFinite(can.water)||typeof can.max!=='number'||!Number.isFinite(can.max)||can.max<1||can.max>99||can.water<0||can.water>can.max))throw Error('Regador inválido');
  const oldCan=can??{water:8,max:8};
  const inv={...estado.inv};
  for(const [key,value] of Object.entries(inv))if(!materialId(key)||!integer(value))throw Error('Inventário inválido');
  let bruto=Math.floor((job.goldMin+roll()*(job.goldMax-job.goldMin+1))*(1+totals.work_pay));
  const doubled=roll()<totals.work_double;if(doubled)bruto*=2;
  let penhora=0;
  if(emprestimo&&agora>emprestimo.dueAt){
   const dias=Math.min(90,Math.floor((agora-emprestimo.dueAt)/86400000));
   penhora=Math.floor(bruto*Math.max(0.15,(dias>=60?1:0.7)-Math.min(0.5,totals.garnish_cut)));
  }
  const ganho=bruto-penhora;
  if(!integer(estado.gold+ganho)||!integer((emprestimo?.repaid??0)+penhora))throw Error('Limite excedido');
  const bonus=[];
  for(const b of job.bonuses)if(b&&roll()<Math.min(0.95,b.chance+totals.work_bonus)){
   const value=(inv[b.id]??0)+b.qty;if(!integer(value))throw Error('Limite excedido');
   inv[b.id]=value;bonus.push(Object.freeze({id:b.id,qty:b.qty}));
  }
  const next=agora+job.cdMinutes*60000*(1-Math.min(0.75,totals.work_cd));
  if(!Number.isFinite(next)||next>Number.MAX_SAFE_INTEGER)throw Error('Limite excedido');
  return {gold:estado.gold+ganho,jobCd:{...estado.jobCd,[id]:next},inv,wateringCan:{water:Math.min(oldCan.max,oldCan.water+2),max:oldCan.max},
   emprestimo:emprestimo?{...emprestimo,repaid:emprestimo.repaid+penhora}:null,bruto,ganho,penhora,doubled,bonus,
   ledger:[...(penhora?[{type:'penhora',label:`Penhora — ${job.name}`.slice(0,120),delta:-penhora}]:[]),{type:'trabalho',label:`Trabalho: ${job.name}`.slice(0,120),delta:ganho}]};
 };
}
