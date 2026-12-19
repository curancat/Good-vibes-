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

test('compra no emulador grava saldo, anúncio e pagamento ao vendedor',async()=>{
 await env.withSecurityRulesDisabled(async ctx=>{const db=ctx.firestore();await setDoc(doc(db,'users','alice'),{gold:100,inv:{quartzo:3}});await setDoc(doc(db,'market','oferta'),{seller:'bob',sellerName:'Bob',itemId:'quartzo',qty:2,priceEach:20,price:40,status:'open'});});
 const source=await readFile(new URL('../../js/app.js',import.meta.url),'utf8'),start=source.indexOf('async function buyMarketListing(id) {'),end=source.indexOf('async function cancelMarketListing(',start);assert.ok(start>=0&&end>start);
 const db=env.authenticatedContext('alice').firestore(),listing={id:'oferta',seller:'bob',sellerName:'Bob',itemId:'quartzo',qty:2,price:40,status:'open'},messages=[];
 const ctx={db,doc,collection,ecoUserRef:()=>doc(db,'users','alice'),currentUser:{uid:'alice'},currentUserProfile:{name:'Alice'},economyState:{gold:100,inv:{quartzo:3}},ECO:{},marketListings:[listing],buffValue:()=>0,marketItemOf:()=>({name:'Quartzo'}),fmtGold:String,serverTimestamp:()=>new Date(),
  showToast:t=>messages.push(t),refreshMarket:async()=>{},refreshEconomyUI:()=>{},vibrate:()=>{},addLedger:()=>{},normalizeEconomy:x=>x,getDoc,
  obvRunTransaction:(database,fn)=>runTransaction(database,tx=>fn({get:ref=>tx.get(ref),set:(ref,data,opts)=>tx.set(ref,structuredClone(data),opts?structuredClone(opts):undefined)}))};
 vm.runInNewContext(source.slice(start,end)+'\nthis.executar=buyMarketListing;',ctx);await ctx.executar('oferta');
 const buyer=(await getDoc(doc(db,'users','alice'))).data(),market=(await getDoc(doc(db,'market','oferta'))).data();
 let gifts;await env.withSecurityRulesDisabled(async c=>{gifts=(await getDocs(collection(c.firestore(),'gifts'))).docs.map(d=>d.data());});
 if(buyer.gold!==60)throw Error(`Compra não concluída: ${JSON.stringify(messages)}`);
 assert.equal(buyer.gold,60);assert.equal(buyer.inv.quartzo,5);assert.equal(market.status,'sold');assert.equal(market.buyerId,'alice');assert.equal(gifts.length,1);assert.equal(gifts[0].gold,40);assert.equal(gifts[0].to,'bob');assert.ok(messages.some(m=>m.includes('é seu')));
});

test('regras versionadas aceitam presente de gold e mantêm proteção dos itens especiais',async()=>{
 const {assertFails,assertSucceeds}=await import('@firebase/rules-unit-testing');const db=env.authenticatedContext('alice').firestore();
 const base={from:'alice',fromName:'Alice',to:'bob',status:'pending'};
 await assertSucceeds(setDoc(doc(db,'gifts','gold'),{...base,gold:5}));
 await assertSucceeds(setDoc(doc(db,'gifts','material'),{...base,materialId:'quartzo',materialQty:2}));
 for(const id of ['arma_relogio_de_bolso','arma_presilha'])await assertFails(setDoc(doc(db,'gifts',id),{...base,materialId:id,materialQty:1}));
});
