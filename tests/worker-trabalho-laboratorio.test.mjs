import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {criarPlanejadorTrabalhoLaboratorio} from '../worker-pagamentos/trabalho-laboratorio.mjs';
const window={};for(const f of ['js/economy-data.js','js/kitchen-data.js'])vm.runInNewContext(readFileSync(f,'utf8'),{window});
const jobs=window.GV_ECO.JOBS,caps=window.GV_KITCHEN.EFFECT_CAPS,now=1700000000000;
const state=()=>({gold:10,jobCd:{},inv:{},buffs:[],wateringCan:{water:3,max:8}});
const create=rolls=>criarPlanejadorTrabalhoLaboratorio({jobs,effectCaps:caps,sortear:()=>rolls.shift()});
const call=(plan,job,estado=state(),extra={})=>plan({id:job.id,estado,agora:now,congelado:false,emprestimo:null,...extra});
test('todos os trabalhos usam faixa, espera e bônus do catálogo e recarregam água',()=>{
 for(const job of jobs){
  for(const r of [0,0.999999]){
   const original=state(),plan=create([r,r,r,r]);const res=call(plan,job,original);
   const gross=Math.floor(job.goldMin+r*(job.goldMax-job.goldMin+1));
   assert.equal(res.bruto,gross,job.id);assert.equal(res.gold,10+gross);assert.equal(res.jobCd[job.id],now+job.cdMinutes*60000);
   assert.equal(res.wateringCan.water,5);assert.deepEqual(original,state());
   for(const b of [job.bonus,job.bonus2].filter(Boolean))assert.equal(res.inv[b.id]??0,r<b.chance?b.qty:0);
  }
 }
});
test('efeitos somados respeitam teto, expiração, sorteio e quantidade dos dois bônus',()=>{
 const job=jobs.find(x=>x.id==='pescador'),e=state();
 e.buffs=['work_pay','work_cd','work_bonus','work_double'].flatMap(effectId=>[
  {effectId,value:0.9,expiresAt:now+1},{effectId,value:0.9,expiresAt:now}]);
 const r=call(create([0,0,0.8,0.8]),job,e);
 assert.equal(r.bruto,Math.floor(job.goldMin*(1+caps.work_pay.cap))*2);
 assert.equal(r.jobCd[job.id],now+job.cdMinutes*60000*(1-caps.work_cd.cap));
 assert.deepEqual(r.inv,{peixe_dourado:1,camarao:2});assert.equal(r.doubled,true);
});
test('penhora reproduz percentuais e desconto, inclusive limites de tempo',()=>{
 const job=jobs[0];
 for(const [days,cut,expected] of [[0,0,0.7],[59,0,0.7],[60,0,1],[60,0.5,0.5],[1,0.5,0.7-0.5]]){
  const e=state();if(cut)e.buffs=[{effectId:'garnish_cut',value:cut,expiresAt:now+1}];
  const loan={status:'active',dueAt:now-days*86400000-1,repaid:10};
  const r=call(create([0,0.99]),job,e,{emprestimo:loan});
  assert.equal(r.penhora,Math.floor(job.goldMin*expected));assert.equal(r.emprestimo.repaid,10+r.penhora);assert.equal(r.gold,10+job.goldMin-r.penhora);
 }
 const r=call(create([0,0.99]),job,state(),{emprestimo:{status:'active',dueAt:now,repaid:10}});assert.equal(r.penhora,0);
});
test('recusa congelamento, cooldown, ausência de confirmação do empréstimo, estado e sorteio inválidos',()=>{
 const job=jobs[0];for(const extra of [{congelado:true},{emprestimo:undefined},{emprestimo:{status:'active'}},{estado:{...state(),jobCd:{[job.id]:now+1}}},{estado:{...state(),gold:-1}},{estado:{...state(),inv:{madeira:Infinity}}}])assert.throws(()=>call(create([0,0]),job,state(),extra));
 for(const n of [-1,1,Infinity,NaN])assert.throws(()=>call(create([n,0]),job));
});
test('catálogo é copiado e regador cheio não ultrapassa o máximo',()=>{
 const copy=JSON.parse(JSON.stringify(jobs));const p=criarPlanejadorTrabalhoLaboratorio({jobs:copy,effectCaps:caps,sortear:()=>0.99});const first=copy[0],old=first.goldMin;first.goldMin=99999;
 const e=state();e.wateringCan={water:8,max:8};const r=call(p,first,e);assert.ok(r.bruto>=old&&r.bruto<99999);assert.equal(r.wateringCan.water,8);
});

test('trabalho preserva todos os IDs atuais do inventário, inclusive acentos e itens únicos',()=>{
 const e=state();e.inv=Object.fromEntries(window.GV_ECO.ALL_MATERIALS.map((item,i)=>[item.id,i+1]));
 const original=structuredClone(e.inv),job=jobs.find(j=>j.id==='freelancer');
 const result=call(create([0,0.99]),job,e);
 assert.deepEqual(result.inv,original);assert.deepEqual(e.inv,original);
 assert.equal(result.inv['lingote_enfeitiçado'],original['lingote_enfeitiçado']);
 assert.equal(result.inv.arma_presilha,original.arma_presilha);assert.equal(result.inv.arma_relogio_de_bolso,original.arma_relogio_de_bolso);
});
test('inventário com IDs perigosos e quantidades inválidas continua bloqueado',()=>{
 const job=jobs[0];
 for(const inv of [JSON.parse('{"__proto__":1}'),{constructor:1},{prototype:1},{'id/com/barra':1},{quartzo:-1},{quartzo:1.5}]){
  const e=state();e.inv=inv;assert.throws(()=>call(create([0,0.99]),job,e),/Inventário inválido/);
 }
});
