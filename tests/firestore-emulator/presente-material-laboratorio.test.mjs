/** Apenas contas e materiais fictícios do emulador. */
import {test,before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {initializeTestEnvironment,assertFails} from '@firebase/rules-unit-testing';
import {doc,getDoc,setDoc,updateDoc,runTransaction} from 'firebase/firestore';
import {criarPresenteMaterialLaboratorio} from '../../worker-pagamentos/presente-material-laboratorio.mjs';
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8080')throw Error('Somente emulador');
const projectId='demo-good-vibes-rules',id='93d092db-33bd-4cd9-92f8-9da1b9b10f7d',id2='70d092db-33bd-4cd9-92f8-9da1b9b10f7d';let env;
before(async()=>{env=await initializeTestEnvironment({projectId,firestore:{rules:await readFile(new URL('../../firestore.rules',import.meta.url),'utf8')}});});
after(async()=>{if(env)await env.cleanup();});
beforeEach(async()=>{await env.clearFirestore();await env.withSecurityRulesDisabled(async c=>{const db=c.firestore();await setDoc(doc(db,'laboratorio_presente_material_contas','alice'),{inv:{material_fictício:3,outro:9},congelado:false});await setDoc(doc(db,'laboratorio_presente_material_contas','bob'),{inv:{material_fictício:1},congelado:false});});});
const criar=db=>criarPresenteMaterialLaboratorio({projectId,db,doc,runTransaction,autorizar:async token=>['alice','bob'].includes(token)?{uid:token}:null,materiais:['material_fictício']});
const send=(gift=id)=>({token:'alice',origem:'alice',destino:'bob',materialId:'material_fictício',quantidade:3,id:gift});const claim={token:'bob',uid:'bob',id};
async function read(col,key){let value;await env.withSecurityRulesDisabled(async c=>{value=(await getDoc(doc(c.firestore(),col,key))).data();});return value;}
test('envia última unidade, preserva outros materiais e resgata uma vez',async()=>{
 await env.withSecurityRulesDisabled(async c=>{const api=criar(c.firestore());await api.enviar(send());await api.enviar(send());await api.resgatar(claim);await api.resgatar(claim);await assert.rejects(api.enviar({...send(),quantidade:2}),/inconsistente/);});
 assert.deepEqual((await read('laboratorio_presente_material_contas','alice')).inv,{outro:9});assert.equal((await read('laboratorio_presente_material_contas','bob')).inv.material_fictício,4);assert.equal((await read('laboratorio_presentes_materiais',id)).status,'resgatado');
});
test('envios e resgates simultâneos não duplicam itens',async()=>{
 await env.withSecurityRulesDisabled(async c=>{const api=criar(c.firestore());const r=await Promise.allSettled([api.enviar(send()),api.enviar(send(id2))]);assert.equal(r.filter(x=>x.status==='fulfilled').length,1);const selected=r[0].status==='fulfilled'?id:id2;await Promise.all([api.resgatar({...claim,id:selected}),api.resgatar({...claim,id:selected})]);});
 assert.equal((await read('laboratorio_presente_material_contas','bob')).inv.material_fictício,4);
});
test('rejeita item não permitido, conta errada e item especial',async()=>{
 await env.withSecurityRulesDisabled(async c=>{const db=c.firestore(),api=criar(db);for(const change of [{materialId:'arma_presilha'},{materialId:'outro'},{token:'bob'},{quantidade:4}])await assert.rejects(api.enviar({...send(),...change}));assert.throws(()=>criarPresenteMaterialLaboratorio({projectId,db,doc,runTransaction,autorizar:async()=>null,materiais:['arma_presilha']}));});
 assert.equal(await read('laboratorio_presentes_materiais',id),undefined);
});
test('cliente comum não grava presente nem inventário fictício',async()=>{const db=env.authenticatedContext('alice').firestore();await assertFails(setDoc(doc(db,'laboratorio_presentes_materiais',id),send()));await assertFails(setDoc(doc(db,'laboratorio_presente_material_contas','alice'),{inv:{material_fictício:999}}));});

test('preserva itens especiais existentes ao enviar e resgatar material comum',async()=>{
 await env.withSecurityRulesDisabled(async c=>{const db=c.firestore();await updateDoc(doc(db,'laboratorio_presente_material_contas','alice'),{inv:{material_fictício:3,arma_presilha:1}});await updateDoc(doc(db,'laboratorio_presente_material_contas','bob'),{inv:{material_fictício:1,arma_relogio_de_bolso:1}});const api=criar(db);await api.enviar(send());await api.resgatar(claim);});
 assert.deepEqual((await read('laboratorio_presente_material_contas','alice')).inv,{arma_presilha:1});assert.deepEqual((await read('laboratorio_presente_material_contas','bob')).inv,{material_fictício:4,arma_relogio_de_bolso:1});
});
