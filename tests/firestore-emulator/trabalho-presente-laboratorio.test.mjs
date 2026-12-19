/** Experimento isolado com conta compartilhada, apenas emulador. */
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readFileSync} from 'node:fs';
import vm from 'node:vm';
import {initializeTestEnvironment} from '@firebase/rules-unit-testing';
import {doc,getDoc,setDoc,runTransaction} from 'firebase/firestore';
import {criarTrabalhoTransacaoLaboratorio} from '../../worker-pagamentos/trabalho-transacao-laboratorio.mjs';
import {criarReservaTrabalhoLaboratorio} from '../../worker-pagamentos/reserva-trabalho-laboratorio.mjs';
import {criarPresenteGoldLaboratorio} from '../../worker-pagamentos/presente-gold-laboratorio.mjs';
import {criarPresenteMaterialLaboratorio} from '../../worker-pagamentos/presente-material-laboratorio.mjs';
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8080')throw Error('Somente emulador');
const projectId='demo-good-vibes-rules',now=1700000000000,workId='93d092db-33bd-4cd9-92f8-9da1b9b10f7d',goldId='70d092db-33bd-4cd9-92f8-9da1b9b10f7d',materialId='80d092db-33bd-4cd9-92f8-9da1b9b10f7d';let env;
const window={};for(const f of ['js/economy-data.js','js/kitchen-data.js'])vm.runInNewContext(readFileSync(new URL(`../../${f}`,import.meta.url),'utf8'),{window});
const jobs=window.GV_ECO.JOBS,job=jobs[0];
before(async()=>{env=await initializeTestEnvironment({projectId,firestore:{rules:await new Promise((resolve,reject)=>readFile(new URL('../../firestore.rules',import.meta.url),'utf8',(e,s)=>e?reject(e):resolve(s)))}});});
after(async()=>{if(env)await env.cleanup();});
test('trabalho e presentes simultâneos compartilham e preservam saldo e inventário',async()=>{
 await env.clearFirestore();await env.withSecurityRulesDisabled(async c=>{
  const db=c.firestore(),auth=async token=>['alice','bob'].includes(token)?{uid:token}:null,config={projectId,db,doc,runTransaction,autorizar:auth};
  await setDoc(doc(db,'laboratorio_presentes_contas','alice'),{gold:100,inv:{material_fictício:3,arma_presilha:1},jobCd:{},buffs:[],wateringCan:{water:3,max:8},congelado:false,emprestimo:null});
  await setDoc(doc(db,'laboratorio_presentes_contas','bob'),{gold:10,inv:{},buffs:[],congelado:false});
  const reserve=criarReservaTrabalhoLaboratorio({...config,now:()=>now,gerarId:()=>workId,jobs});await reserve({token:'alice',uid:'alice',jobId:job.id});
  const work=criarTrabalhoTransacaoLaboratorio({...config,now:()=>now,segredoSorteio:new Uint8Array(32).fill(42),jobs,effectCaps:window.GV_KITCHEN.EFFECT_CAPS});
  const gold=criarPresenteGoldLaboratorio({...config,now:()=>now}),material=criarPresenteMaterialLaboratorio({...config,materiais:['material_fictício']});
  const [result]=await Promise.all([work({token:'alice',uid:'alice',jobId:job.id,operacaoId:workId}),gold.enviar({token:'alice',origem:'alice',destino:'bob',quantidade:40,id:goldId}),material.enviar({token:'alice',origem:'alice',destino:'bob',materialId:'material_fictício',quantidade:3,id:materialId})]);
  const alice=(await getDoc(doc(db,'laboratorio_presentes_contas','alice'))).data();assert.equal(alice.gold,60+result.ganho);assert.equal(alice.inv.material_fictício,undefined);assert.equal(alice.inv.arma_presilha,1);
  for(const bonus of result.bonus)assert.equal(alice.inv[bonus.id],bonus.qty);
  await Promise.all([gold.resgatar({token:'bob',uid:'bob',id:goldId}),material.resgatar({token:'bob',uid:'bob',id:materialId})]);
  const bob=(await getDoc(doc(db,'laboratorio_presentes_contas','bob'))).data();assert.equal(bob.gold,50);assert.equal(bob.inv.material_fictício,3);
 });
});
