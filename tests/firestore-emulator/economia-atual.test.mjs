/** Demonstração do estado INSEGURO das regras versionadas, só em emulador.
 * Não prova quais regras estão implantadas. Inverter/remover estes testes ao
 * migrar para backend autoritativo e substituir por testes de bloqueio.
 */
import {test,before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {initializeTestEnvironment,assertFails,assertSucceeds} from '@firebase/rules-unit-testing';
import {doc,getDoc,setDoc,updateDoc} from 'firebase/firestore';
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8080')throw Error('Somente emulador');
let env;
before(async()=>{env=await initializeTestEnvironment({projectId:'demo-good-vibes-rules',firestore:{rules:await readFile(new URL('../../firestore.rules',import.meta.url),'utf8')}});});
after(async()=>{if(env)await env.cleanup();});
beforeEach(async()=>{
 await env.clearFirestore();
 await env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),'users','alice'),{gold:100,inv:{madeira_pinho:2}}));
});
test('situação atual: dono consegue alterar o próprio saldo e inventário diretamente',async()=>{
 const alice=env.authenticatedContext('alice').firestore(),ref=doc(alice,'users','alice');
 await assertSucceeds(updateDoc(ref,{gold:999999,inv:{madeira_pinho:999999}}));
 const data=(await getDoc(ref)).data();assert.equal(data.gold,999999);assert.equal(data.inv.madeira_pinho,999999);
});
test('situação atual: terceiros comuns não podem alterar conta alheia',async()=>{
 const bob=env.authenticatedContext('bob').firestore();
 await assertFails(updateDoc(doc(bob,'users','alice'),{gold:999999}));
});
test('situação atual: escrita antiga do cliente pode sobrescrever crédito administrativo',async()=>{
 const alice=env.authenticatedContext('alice').firestore(),ref=doc(alice,'users','alice');
 const stale=(await getDoc(ref)).data().gold;
 await env.withSecurityRulesDisabled(ctx=>updateDoc(doc(ctx.firestore(),'users','alice'),{gold:200}));
 await assertSucceeds(updateDoc(ref,{gold:stale-10}));
 assert.equal((await getDoc(ref)).data().gold,90);
});

test('situação atual: presente de gold pode ser criado sem débito do remetente',async()=>{
 const alice=env.authenticatedContext('alice').firestore();
 const gift=doc(alice,'gifts','presente_sem_debito');
 await assertSucceeds(setDoc(gift,{from:'alice',fromName:'Alice',to:'bob',status:'pending',gold:100000}));
 assert.equal((await getDoc(doc(alice,'users','alice'))).data().gold,100);
 const bob=env.authenticatedContext('bob').firestore();
 assert.equal((await getDoc(doc(bob,'gifts','presente_sem_debito'))).data().gold,100000);
});
