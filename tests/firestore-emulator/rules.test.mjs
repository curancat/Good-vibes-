import { before, after, beforeEach, test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, collection, getDoc, getDocs, setDoc, updateDoc, deleteDoc, query, where } from 'firebase/firestore';

// Executar SOMENTE com o emulador local. Nunca conectar estes testes a um projeto real.
if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error('Emulador obrigatório');
const projectId = 'demo-good-vibes-rules';
let env;
before(async () => {
  env = await initializeTestEnvironment({projectId, firestore: {rules: await readFile(new URL('../../firestore.rules', import.meta.url), 'utf8')}});
});
after(async () => { if (env) await env.cleanup(); });
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await Promise.all(['store_orders', 'store_grants'].flatMap(c => [
      setDoc(doc(db,c,'pedido-alice'), {uid:'alice', produto:'tema', signos:['aries']}),
      setDoc(doc(db,c,'pedido-bob'), {uid:'bob', produto:'tema_trilha', signos:['touro']})
    ]));
  });
});
for (const c of ['store_orders', 'store_grants']) {
  test(`${c}: dono lê; terceiro e visitante não`, async () => {
    const alice=env.authenticatedContext('alice').firestore();
    const bob=env.authenticatedContext('bob').firestore();
    const anon=env.unauthenticatedContext().firestore();
    await assertSucceeds(getDoc(doc(alice,c,'pedido-alice')));
    await assertSucceeds(getDoc(doc(bob,c,'pedido-bob')));
    await assertFails(getDoc(doc(bob,c,'pedido-alice')));
    await assertFails(getDoc(doc(anon,c,'pedido-alice')));
  });
  test(`${c}: consulta deve restringir ao próprio uid`, async () => {
    const db=env.authenticatedContext('alice').firestore();
    const own=await assertSucceeds(getDocs(query(collection(db,c),where('uid','==','alice'))));
    if (own.size !== 1 || own.docs[0].id !== 'pedido-alice') throw new Error('Consulta retornou documentos inesperados');
    await assertFails(getDocs(collection(db,c)));
    await assertFails(getDocs(query(collection(db,c),where('uid','==','bob'))));
  });
  test(`${c}: cliente não cria, altera, troca dono ou apaga`, async () => {
    const db=env.authenticatedContext('alice').firestore();
    await assertFails(setDoc(doc(db,c,'inventado'), {uid:'alice',produto:'pacote',signos:['aries']}));
    await assertFails(updateDoc(doc(db,c,'pedido-alice'),{produto:'pacote'}));
    await assertFails(setDoc(doc(db,c,'pedido-bob'),{uid:'alice'}));
    await assertFails(deleteDoc(doc(db,c,'pedido-alice')));
    await assertFails(deleteDoc(doc(db,c,'pedido-bob')));
  });
}
