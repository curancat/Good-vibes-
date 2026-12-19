/** Executa a função real do app somente contra o emulador demo. */
import {test,before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {initializeTestEnvironment} from '@firebase/rules-unit-testing';
import {doc,collection,getDoc,getDocs,setDoc,runTransaction} from 'firebase/firestore';
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8080')throw Error('Somente emulador');
const projectId='demo-good-vibes-rules';let env,script;
before(async()=>{
 env=await initializeTestEnvironment({projectId,firestore:{rules:await readFile(new URL('../../firestore.rules',import.meta.url),'utf8')}});
 const src=await readFile(new URL('../../js/app.js',import.meta.url),'utf8'),start=src.indexOf('async function publishMarketListing() {'),end=src.indexOf('async function buyMarketListing(',start);assert.ok(start>=0&&end>start);script=src.slice(start,end)+'\nthis.executar=publishMarketListing;';
});
after(async()=>{if(env)await env.cleanup();});
beforeEach(async()=>{await env.clearFirestore();await env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),'users','alice'),{gold:10,inv:{madeira_pinho:2,quartzo:9},nome:'preservado'}));});
test('anúncio remove a última unidade e preserva alterações do baú e outros campos',async()=>{
 const db=env.authenticatedContext('alice').firestore(),fields={'#market-item-select':{value:'madeira_pinho'},'#market-qty':{value:'2'},'#market-price':{value:'4'}},messages=[];
 const ctx={db,doc,collection,serverTimestamp:()=>new Date(),currentUser:{uid:'alice'},currentUserProfile:{name:'Alice'},economyState:{inv:{madeira_pinho:2}},ECO:{MATERIAL_BY_ID:{madeira_pinho:{name:'Madeira'}}},OBV:{WEAPON_ID:'arma_relogio_de_bolso',CLIP_ID:'arma_presilha'},$:s=>fields[s],matQty:id=>ctx.economyState.inv[id]||0,showToast:t=>messages.push(t),fmtGold:String,vibrate:()=>{},refreshMarket:async()=>{},refreshEconomyUI:()=>{},addLedger:()=>{},saveEconomy:async()=>{throw Error('salvamento indevido');},obvRunTransaction:(database,fn)=>runTransaction(database,tx=>fn({get:ref=>tx.get(ref),set:(ref,data,opts)=>tx.set(ref,structuredClone(data),opts?structuredClone(opts):undefined)}))};
 vm.runInNewContext(script,ctx);await ctx.executar();
 const user=(await getDoc(doc(db,'users','alice'))).data(),list=(await getDocs(collection(db,'market'))).docs;
 assert.deepEqual(user.inv,{quartzo:9});assert.equal(user.gold,10);assert.equal(user.nome,'preservado');assert.equal(list.length,1);assert.equal(list[0].data().qty,2);assert.equal(list[0].data().price,8);assert.ok(messages.some(x=>x.includes('no Mercado')));
});
