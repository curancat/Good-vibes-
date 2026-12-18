/** Caracterização local de doJob; não comprova segurança ou equivalência total. */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {criarPlanejadorTrabalhoLaboratorio} from '../worker-pagamentos/trabalho-laboratorio.mjs';
const window={};for(const file of ['js/economy-data.js','js/kitchen-data.js'])vm.runInNewContext(readFileSync(file,'utf8'),{window});
const src=readFileSync('js/app.js','utf8'),start=src.indexOf('async function doJob(id, silent = false) {'),end=src.indexOf('/* ============ MINIGAME DE COLETA',start);
assert.ok(start>=0&&end>start);
const functionSource=src.slice(start,end),now=1700000000000,jobs=window.GV_ECO.JOBS,caps=window.GV_KITCHEN.EFFECT_CAPS;
const plain=x=>JSON.parse(JSON.stringify(x));
test('planejador acompanha doJob do app em todos os trabalhos, sem empréstimo, para sorteios e efeitos selecionados',async()=>{
 for(const job of jobs)for(const random of [0,0.4,0.999999])for(const active of [false,true]){
  const buffs=active?['work_pay','work_cd','work_bonus','work_double'].map(effectId=>({effectId,value:0.2,expiresAt:now+1000})):[];
  const state={gold:300,inv:{'lingote_enfeitiçado':2,arma_presilha:1,peixe_dourado:3},jobCd:{},buffs,wateringCan:{water:3,max:8}};
  const math=Object.create(Math);math.random=()=>random;
  const context={ECO:window.GV_ECO,economyState:plain(state),Date:{now:()=>now},Math:math,
   buffValue:id=>{const sum=buffs.filter(b=>b.effectId===id&&b.expiresAt>now).reduce((n,b)=>n+b.value,0);const cap=Number(caps[id]?.cap)||0;return cap>0?Math.min(cap,sum):sum;},
   collectGain:async n=>n,addLedger:()=>{},saveEconomy:async patch=>{Object.assign(context.economyState,patch);},refillWateringCan:n=>({wateringCan:{water:Math.min(state.wateringCan.max,state.wateringCan.water+n),max:state.wateringCan.max},added:n}),
   vibrate:()=>{},showToast:()=>{},fmtGold:String};
  vm.runInNewContext(functionSource+'\nthis.runJob=doJob;',context);await context.runJob(job.id,true);
  const plan=criarPlanejadorTrabalhoLaboratorio({jobs,effectCaps:caps,sortear:()=>random})({estado:state,id:job.id,agora:now,congelado:false,emprestimo:null});
  for(const key of ['gold','inv','jobCd','wateringCan'])assert.deepEqual(plain(plan[key]),plain(context.economyState[key]),`${job.id} ${key} sorteio ${random} buff ${active}`);
 }
});
