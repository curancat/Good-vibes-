/** Experimento isolado com conta compartilhada, apenas emulador. */
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readFileSync} from 'node:fs';
import vm from 'node:vm';
import {initializeTestEnvironment} from '@firebase/rules-unit-testing';
import {doc,getDoc,setDoc,runTransaction} from 'firebase/firestore';
import {criarPlantioFazendaLaboratorio} from '../../worker-pagamentos/fazenda-plantio-laboratorio.mjs';
import {criarTrabalhoTransacaoLaboratorio} from '../../worker-pagamentos/trabalho-transacao-laboratorio.mjs';
import {criarReservaTrabalhoLaboratorio} from '../../worker-pagamentos/reserva-trabalho-laboratorio.mjs';
import {criarPresenteGoldLaboratorio} from '../../worker-pagamentos/presente-gold-laboratorio.mjs';
import {criarEntregaMateriaisLaboratorio} from '../../worker-pagamentos/firestore-materiais-laboratorio.mjs';
import {criarCompraCosmeticoLaboratorio} from '../../worker-pagamentos/firestore-compra-cosmetico-laboratorio.mjs';
import {criarPlanejadorCosmeticoLaboratorio} from '../../worker-pagamentos/compra-cosmetico-laboratorio.mjs';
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

test('compra de cosmético e trabalho concorrentes preservam saldo e inventário',async()=>{
 await env.clearFirestore();await env.withSecurityRulesDisabled(async c=>{
  const db=c.firestore(),auth=async token=>token==='alice'?{uid:'alice'}:null,config={projectId,db,doc,runTransaction,autorizar:auth};
  await setDoc(doc(db,'laboratorio_presentes_contas','alice'),{gold:1000,inv:{arma_presilha:1},cosmetics:[],jobCd:{},buffs:[],wateringCan:{water:3,max:8},congelado:false,emprestimo:null});
  await criarReservaTrabalhoLaboratorio({...config,now:()=>now,gerarId:()=>workId,jobs})({token:'alice',uid:'alice',jobId:job.id});
  const work=criarTrabalhoTransacaoLaboratorio({...config,now:()=>now,segredoSorteio:new Uint8Array(32).fill(42),jobs,effectCaps:window.GV_KITCHEN.EFFECT_CAPS});
  const item=window.GV_ECO.COSMETICS[0],plan=criarPlanejadorCosmeticoLaboratorio({cosmeticos:window.GV_ECO.COSMETICS,molduras:window.GV_ECO.CARD_COSMETICS,limiteDesconto:window.GV_KITCHEN.EFFECT_CAPS.shop_discount.cap});
  const fetcher=(url,opts)=>{const u=new URL(url);if(u.origin!=='https://firestore.googleapis.com'||!u.pathname.startsWith(`/v1/projects/${projectId}/databases/(default)/documents`))throw Error('Rede externa bloqueada');return fetch(`http://127.0.0.1:8080${u.pathname}${u.search}`,opts);};
  const buy=criarCompraCosmeticoLaboratorio({projectId,fetcher,getAccessToken:async()=> 'owner',autenticar:auth,planejar:plan,now:()=>now}),args={token:'alice',operacaoId:goldId,id:item.id};
  const [w,b]=await Promise.allSettled([work({token:'alice',uid:'alice',jobId:job.id,operacaoId:workId}),buy(args)]);
  assert.equal(w.status,'fulfilled');if(b.status==='rejected')await buy(args);
  const a=(await getDoc(doc(db,'laboratorio_presentes_contas','alice'))).data();assert.equal(a.gold,1000+w.value.ganho-item.price);assert.deepEqual(a.cosmetics,[item.id]);assert.equal(a.inv.arma_presilha,1);
  for(const bonus of w.value.bonus)assert.equal(a.inv[bonus.id],bonus.qty);
 });
});

test('entrega de loja fictícia e trabalho concorrentes preservam as duas alterações',async()=>{
 await env.clearFirestore();await env.withSecurityRulesDisabled(async c=>{
  const db=c.firestore(),auth=async token=>token==='alice'?{uid:'alice'}:null,config={projectId,db,doc,runTransaction,autorizar:auth};
  await setDoc(doc(db,'laboratorio_presentes_contas','alice'),{gold:100,inv:{madeira_ficticia:2,arma_presilha:1},jobCd:{},buffs:[],wateringCan:{water:3,max:8},congelado:false,emprestimo:null});
  await setDoc(doc(db,'laboratorio_materiais_pedidos',goldId),{orderId:goldId,uid:'alice',catalogo:'laboratorio-1',status:'reservado',moeda:'BRL',valorCentavos:21,itens:[{produto:'gold',quantidade:100},{produto:'material',materialId:'madeira_ficticia',quantidade:10},{produto:'material',materialId:'lingote_fictício',quantidade:1}]});
  await criarReservaTrabalhoLaboratorio({...config,now:()=>now,gerarId:()=>workId,jobs})({token:'alice',uid:'alice',jobId:job.id});
  const work=criarTrabalhoTransacaoLaboratorio({...config,now:()=>now,segredoSorteio:new Uint8Array(32).fill(42),jobs,effectCaps:window.GV_KITCHEN.EFFECT_CAPS});
  const fetcher=(url,opts)=>{const u=new URL(url);if(u.origin!=='https://firestore.googleapis.com'||!u.pathname.startsWith(`/v1/projects/${projectId}/databases/(default)/documents`))throw Error('Rede externa bloqueada');return fetch(`http://127.0.0.1:8080${u.pathname}${u.search}`,opts);};
  const deliver=criarEntregaMateriaisLaboratorio({projectId,fetcher,getAccessToken:async()=> 'owner',autorizar:async token=>token==='operador-ficticio'?{uid:'operador-ficticio'}:null,catalogo:'laboratorio-1',materiais:{madeira_ficticia:8,lingote_fictício:25},goldPorCentavo:10});
  const args={credencialOperador:'operador-ficticio',orderId:goldId,referencia:'pix-ficticio-123'};
  const [w,d]=await Promise.allSettled([work({token:'alice',uid:'alice',jobId:job.id,operacaoId:workId}),deliver(args)]);
  assert.equal(w.status,'fulfilled');if(d.status==='rejected')await deliver(args);assert.equal(await deliver(args),'ja_aplicado');
  const a=(await getDoc(doc(db,'laboratorio_presentes_contas','alice'))).data();assert.equal(a.gold,200+w.value.ganho);assert.equal(a.inv.madeira_ficticia,12);assert.equal(a.inv.lingote_fictício,1);assert.equal(a.inv.arma_presilha,1);
  for(const bonus of w.value.bonus)assert.equal(a.inv[bonus.id],bonus.qty);
 });
});


test('rega e trabalho concorrentes preservam a água, a plantação e o ganho',async()=>{
 await env.clearFirestore();await env.withSecurityRulesDisabled(async c=>{
  const db=c.firestore(),config={projectId,db,doc,runTransaction,autorizar:async token=>token==='alice'?{uid:'alice'}:null},clock=()=>now;
  const ref=doc(db,'laboratorio_presentes_contas','alice');
  await setDoc(ref,{gold:100,inv:{arma_presilha:1},jobCd:{},buffs:[],wateringCan:{water:3,max:8},farm:{unlocked:6,plots:Array(24).fill(null)},food:{},congelado:false,emprestimo:null});
  const farm=criarPlantioFazendaLaboratorio({...config,now:clock,culturas:window.GV_KITCHEN.FARM_CROPS,tetos:window.GV_KITCHEN.EFFECT_CAPS,gerarId:()=> '90d092db-33bd-4cd9-92f8-9da1b9b10f7d',segredoSorteio:new Uint8Array(32).fill(42)});
  await farm.plantar({token:'alice',uid:'alice',operacaoId:materialId,indice:0,cultura:'tomate'});
  await criarReservaTrabalhoLaboratorio({...config,now:clock,gerarId:()=>workId,jobs})({token:'alice',uid:'alice',jobId:job.id});
  const work=criarTrabalhoTransacaoLaboratorio({...config,now:clock,segredoSorteio:new Uint8Array(32).fill(42),jobs,effectCaps:window.GV_KITCHEN.EFFECT_CAPS});
  const workArgs={token:'alice',uid:'alice',jobId:job.id,operacaoId:workId},waterArgs={token:'alice',uid:'alice',operacaoId:goldId,indice:0};
  const [w,r]=await Promise.all([work(workArgs),farm.regar(waterArgs)]);
  assert.deepEqual(await work(workArgs),w);assert.deepEqual(await farm.regar(waterArgs),r);
  const a=(await getDoc(ref)).data();assert.equal(a.wateringCan.water,4);assert.equal(a.farm.plots[0].water,1);assert.equal(a.gold,100+w.ganho);assert.equal(a.inv.arma_presilha,1);
  for(const bonus of w.bonus)assert.equal(a.inv[bonus.id],bonus.qty);
 });
});
