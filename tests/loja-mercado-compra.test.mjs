/** Testa a função real do app com armazenamento simulado. */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync('js/app.js','utf8'),start=source.indexOf('async function buyMarketListing(id) {'),end=source.indexOf('async function cancelMarketListing(',start);assert.ok(start>=0&&end>start);
const original={id:'listing1',seller:'seller',sellerName:'Vendedor',itemId:'quartzo',qty:2,price:40,status:'open'};
function setup({remote=original,local=original,gold=100,changeAccount=false,discount=0}={}){
 const state={remote:structuredClone(remote),buyer:{gold,inv:{quartzo:3,outro:4}},gifts:[],errors:[],ledger:[],writes:[],refresh:0};
 const ctx={currentUser:{uid:'buyer'},currentUserProfile:{name:'Comprador'},economyState:{gold,inv:{quartzo:3}},ECO:{},marketListings:[structuredClone(local)],db:{},
  doc:(_db,col,id)=>_db?.collection?{path:'gifts/new'}:{path:`${col}/${id}`},collection:(_db,name)=>({collection:name}),buffValue:()=>discount,marketItemOf:()=>({name:'Quartzo'}),fmtGold:String,serverTimestamp:()=> 'tempo-ficticio',
  showToast:msg=>state.errors.push(msg),refreshMarket:async()=>{state.refresh++;},refreshEconomyUI:()=>{},vibrate:()=>{},addLedger:(...x)=>state.ledger.push(x),normalizeEconomy:x=>x,getDoc:async()=>({data:()=>structuredClone(state.buyer)}),
  obvRunTransaction:async(_db,fn)=>{
   const staged=[],tx={get:async ref=>({data:()=>structuredClone(ref.path==='market/listing1'?state.remote:state.buyer)}),set:(ref,data,opts)=>staged.push({ref,data:structuredClone(data),opts:opts?structuredClone(opts):undefined})};
   const result=await fn(tx);for(const w of staged){state.writes.push(w);if(w.ref.path==='users/buyer')Object.assign(state.buyer,w.data);else if(w.ref.path==='market/listing1')Object.assign(state.remote,w.data);else state.gifts.push(w.data);}
   if(changeAccount){ctx.currentUser={uid:'outra'};ctx.economyState={gold:999,inv:{nova:1}};}return result;
  }};
 vm.runInNewContext(source.slice(start,end)+'\nthis.executar=buyMarketListing;',ctx);return {ctx,state};
}
test('compra dados confirmados e respeita desconto, saldo e destinatário',async()=>{
 const {ctx,state}=setup({discount:0.25});await ctx.executar('listing1');
 assert.equal(state.buyer.gold,70);assert.deepEqual(state.buyer.inv,{quartzo:5,outro:4});assert.equal(state.remote.status,'sold');assert.equal(state.remote.buyerId,'buyer');assert.equal(state.gifts[0].gold,30);assert.equal(state.gifts[0].to,'seller');assert.equal(state.ledger[0][2],-30);
});
test('recusa anúncios alterados antes da transação, sem saldo ou presente',async()=>{
 for(const patch of [{price:41},{qty:3},{seller:'outro'},{itemId:'rubi'},{price:1.5},{qty:0}]){
  const {ctx,state}=setup({remote:{...original,...patch}});await ctx.executar('listing1');assert.equal(state.writes.length,0);assert.equal(state.buyer.gold,100);assert.equal(state.gifts.length,0);assert.match(state.errors[0],/anúncio mudou/);assert.equal(state.refresh,1);
 }
});
test('recusa anúncio já vendido e saldo insuficiente',async()=>{
 for(const options of [{remote:{...original,status:'sold'}},{gold:39}]){const {ctx,state}=setup(options);await ctx.executar('listing1');assert.equal(state.writes.length,0);assert.equal(state.gifts.length,0);}
});
test('troca de conta após a compra não atualiza a interface da conta nova',async()=>{
 const {ctx,state}=setup({changeAccount:true});await ctx.executar('listing1');assert.equal(state.buyer.gold,60);assert.equal(state.gifts[0].from,'buyer');assert.equal(ctx.economyState.gold,999);assert.equal(state.ledger.length,0);
});
