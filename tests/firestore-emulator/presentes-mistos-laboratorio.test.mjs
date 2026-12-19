/** Contas compartilhadas apenas no projeto fictício do emulador. */
import {test,before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {initializeTestEnvironment} from '@firebase/rules-unit-testing';
import {doc,getDoc,setDoc,runTransaction} from 'firebase/firestore';
import {criarPresenteGoldLaboratorio} from '../../worker-pagamentos/presente-gold-laboratorio.mjs';
import {criarPresenteMaterialLaboratorio} from '../../worker-pagamentos/presente-material-laboratorio.mjs';
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8080')throw Error('Somente emulador');
const projectId='demo-good-vibes-rules',goldId='93d092db-33bd-4cd9-92f8-9da1b9b10f7d',materialId='70d092db-33bd-4cd9-92f8-9da1b9b10f7d';let env;
before(async()=>{env=await initializeTestEnvironment({projectId,firestore:{rules:await readFile(new URL('../../firestore.rules',import.meta.url),'utf8')}});});
after(async()=>{if(env)await env.cleanup();});
beforeEach(async()=>{await env.clearFirestore();await env.withSecurityRulesDisabled(async c=>{const db=c.firestore();await setDoc(doc(db,'laboratorio_presentes_contas','alice'),{gold:100,inv:{material_fictício:3,outro:4},buffs:[],congelado:false});await setDoc(doc(db,'laboratorio_presentes_contas','bob'),{gold:10,inv:{material_fictício:1,arma_presilha:1},buffs:[{effectId:'gift_gold',value:0.25,expiresAt:1700000000001}],congelado:false});});});
const auth=async token=>['alice','bob'].includes(token)?{uid:token}:null;
const config=db=>({projectId,db,doc,runTransaction,autorizar:auth});
async function read(uid){let data;await env.withSecurityRulesDisabled(async c=>{data=(await getDoc(doc(c.firestore(),'laboratorio_presentes_contas',uid))).data();});return data;}
test('envio e resgate concorrentes de gold e material preservam ambos os campos',async()=>{
 await env.withSecurityRulesDisabled(async c=>{
  const db=c.firestore(),gold=criarPresenteGoldLaboratorio({...config(db),now:()=>1700000000000}),material=criarPresenteMaterialLaboratorio({...config(db),materiais:['material_fictício']});
  await Promise.all([gold.enviar({token:'alice',origem:'alice',destino:'bob',quantidade:40,id:goldId}),material.enviar({token:'alice',origem:'alice',destino:'bob',materialId:'material_fictício',quantidade:3,id:materialId})]);
  await Promise.all([gold.resgatar({token:'bob',uid:'bob',id:goldId}),material.resgatar({token:'bob',uid:'bob',id:materialId})]);
 });
 const a=await read('alice'),b=await read('bob');assert.equal(a.gold,60);assert.deepEqual(a.inv,{outro:4});assert.equal(b.gold,60);assert.deepEqual(b.inv,{material_fictício:4,arma_presilha:1});assert.equal(b.buffs.length,1);
});
