/** Ensaio destrutivo SOMENTE em memória no emulador. NÃO é proposta de regras para implantação.
 * Mantém as demais regras atuais de propósito para demonstrar que o bloqueio parcial é insuficiente.
 */
import {test,before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {initializeTestEnvironment,assertFails,assertSucceeds} from '@firebase/rules-unit-testing';
import {doc,getDoc,setDoc,updateDoc,deleteDoc,deleteField,increment} from 'firebase/firestore';
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8080')throw Error('Somente emulador');
const projectId='demo-good-vibes-rules';let env;
function replaceOnce(text,from,to){if(text.split(from).length!==2)throw Error('Regras mudaram: revisar ensaio');return text.replace(from,to);}
before(async()=>{
 let rules=await readFile(new URL('../../firestore.rules',import.meta.url),'utf8');
 // Regras Firestore combinam permissões com OR: é necessário desativar TODAS
 // as exceções de users para a experiência, não apenas a regra do dono.
 rules=replaceOnce(rules,'allow create, update: if signedIn() && canRestoreUser(userId);','allow create, update: if false;');
 rules=replaceOnce(rules,'allow create, update, delete: if signedIn() && request.auth.uid == userId && !frozen();',`allow create: if signedIn() && request.auth.uid == userId && !frozen()
        && !request.resource.data.keys().hasAny(['gold', 'inv']);
      allow update: if signedIn() && request.auth.uid == userId && !frozen()
        && !request.resource.data.diff(resource.data).affectedKeys().hasAny(['gold', 'inv']);`);
 rules=replaceOnce(rules,`allow update: if signedIn() && canTeleport()
        && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['gold', 'inv']);`,'allow update: if false;');
 env=await initializeTestEnvironment({projectId,firestore:{rules}});
});
after(async()=>{if(env)await env.cleanup();});
beforeEach(async()=>{await env.clearFirestore();await env.withSecurityRulesDisabled(c=>setDoc(doc(c.firestore(),'users','alice'),{gold:100,inv:{madeira:2},displayName:'Alice',buffs:[]}));});
test('ensaio parcial bloqueia alterações diretas e escrita antiga mas mantém perfil',async()=>{
 const db=env.authenticatedContext('alice').firestore(),ref=doc(db,'users','alice');
 for(const patch of [{gold:999},{gold:increment(1)},{inv:{madeira:999}},{'inv.madeira':3},{gold:deleteField()}])await assertFails(updateDoc(ref,patch));
 await assertFails(setDoc(ref,{gold:200,inv:{}},{merge:true}));await assertFails(deleteDoc(ref));
 await assertSucceeds(updateDoc(ref,{displayName:'Novo nome'}));
 await env.withSecurityRulesDisabled(c=>updateDoc(doc(c.firestore(),'users','alice'),{gold:200}));
 await assertFails(updateDoc(ref,{gold:90}));assert.equal((await getDoc(ref)).data().gold,200);
});
test('ensaio parcial também impede inicialização e ações atuais legítimas',async()=>{
 const db=env.authenticatedContext('nova').firestore(),ref=doc(db,'users','nova');
 await assertFails(setDoc(ref,{displayName:'Nova',gold:100,inv:{}}));
 await assertSucceeds(setDoc(ref,{displayName:'Nova'}));
 await assertFails(setDoc(ref,{gold:100,inv:{}},{merge:true}));
});
test('bloquear apenas saldo e inventário NÃO impede criar presente sem débito',async()=>{
 const db=env.authenticatedContext('alice').firestore();
 await assertSucceeds(setDoc(doc(db,'gifts','presente_sem_debito'),{from:'alice',fromName:'Alice',to:'bob',status:'pending',gold:100000}));
 assert.equal((await getDoc(doc(db,'users','alice'))).data().gold,100);
});
test('bloquear apenas saldo e inventário NÃO protege buffs que influenciam ganhos',async()=>{
 const db=env.authenticatedContext('alice').firestore(),ref=doc(db,'users','alice');
 await assertSucceeds(updateDoc(ref,{buffs:[{effectId:'work_pay',value:999,expiresAt:4102444800000}]}));
 assert.equal((await getDoc(ref)).data().buffs[0].value,999);
});
