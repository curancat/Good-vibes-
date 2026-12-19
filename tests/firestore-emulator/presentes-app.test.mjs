/** Caracterização da lógica atual do app em emulador, não é prova de segurança. */
import {test,before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {initializeTestEnvironment} from '@firebase/rules-unit-testing';
import {doc,collection,getDoc,getDocs,setDoc,runTransaction,query,where,limit} from 'firebase/firestore';
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8080')throw Error('Somente emulador');
let env,code;
before(async()=>{
 env=await initializeTestEnvironment({projectId:'demo-good-vibes-rules',firestore:{rules:await readFile(new URL('../../firestore.rules',import.meta.url),'utf8')}});
 const src=await readFile(new URL('../../js/app.js',import.meta.url),'utf8');const start=src.indexOf('async function sendGift(toUid, toName) {'),end=src.indexOf('/* ---------- wiring dos botões ---------- */',start);assert.ok(start>=0&&end>start);code=src.slice(start,end)+'\nthis.send=sendGift;this.claim=claimGifts;';
});
after(async()=>{if(env)await env.cleanup();});
beforeEach(async()=>{await env.clearFirestore();await env.withSecurityRulesDisabled(async c=>{const db=c.firestore();await setDoc(doc(db,'users','alice'),{gold:100,inv:{quartzo:3},nome:'Alice'});await setDoc(doc(db,'users','bob'),{gold:10,inv:{quartzo:1},nome:'Bob'});});});
function app(uid,mode='gold',values={}){
 const db=env.authenticatedContext(uid).firestore(),messages=[],errors=[];
 const ctx={db,doc,collection,getDoc,getDocs,query,where,limit,currentUser:{uid},currentUserProfile:{name:uid},economyState:{gold:100,inv:{quartzo:3}},giftState:{mode},
  $:selector=>({value:values[selector]??''}),OBV:{WEAPON_ID:'arma_relogio_de_bolso',CLIP_ID:'arma_presilha',isUnique:()=>false},ECO:{MATERIAL_BY_ID:{quartzo:{name:'Quartzo'}}},
  ecoUserRef:()=>doc(db,'users',uid),serverTimestamp:()=>new Date(),normalizeEconomy:x=>x,fmtGold:String,buffValue:()=>0,
  addLedger:()=>{},refreshEconomyUI:()=>{},closeModal:()=>{},vibrate:()=>{},showToast:t=>messages.push(t),console:{warn:(...e)=>errors.push(e)},
  obvRunTransaction:(database,fn)=>runTransaction(database,tx=>fn({get:ref=>tx.get(ref),set:(ref,data,opts)=>tx.set(ref,structuredClone(data),opts?structuredClone(opts):undefined)}))};
 vm.runInNewContext(code,ctx);return {ctx,db,messages,errors};
}
async function gifts(){let found;await env.withSecurityRulesDisabled(async c=>{found=(await getDocs(collection(c.firestore(),'gifts'))).docs.map(d=>d.data());});return found;}
test('funções do app enviam e resgatam gold uma só vez',async()=>{
 const a=app('alice','gold',{'#gift-gold-amount':'30'}),b=app('bob');await a.ctx.send('bob','Bob');
 assert.equal((await getDoc(doc(a.db,'users','alice'))).data().gold,70);assert.equal((await gifts())[0]?.gold,30);
 await b.ctx.claim();await b.ctx.claim();assert.deepEqual(b.errors,[]);assert.equal((await getDoc(doc(b.db,'users','bob'))).data().gold,40);assert.equal((await gifts())[0]?.status,'claimed');
});
test('funções do app enviam e resgatam material comum',async()=>{
 const a=app('alice','material',{'#gift-material-select':'quartzo','#gift-material-qty':'2'}),b=app('bob');await a.ctx.send('bob','Bob');
 assert.equal((await getDoc(doc(a.db,'users','alice'))).data().inv.quartzo,1);assert.equal((await gifts())[0]?.materialQty,2);
 await b.ctx.claim();await b.ctx.claim();assert.deepEqual(b.errors,[]);assert.equal((await getDoc(doc(b.db,'users','bob'))).data().inv.quartzo,3);
});
test('função do app recusa envio sem saldo e não cria presente',async()=>{
 const a=app('alice','gold',{'#gift-gold-amount':'101'});await a.ctx.send('bob','Bob');assert.equal((await getDoc(doc(a.db,'users','alice'))).data().gold,100);assert.equal((await gifts()).length,0);assert.ok(a.messages.some(x=>x.includes('só tem')));
});
