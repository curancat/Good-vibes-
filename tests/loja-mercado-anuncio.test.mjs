/** Caracterização isolada da função real do app; não valida todas as regras ou mecânicas. */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync('js/app.js','utf8'),start=source.indexOf('async function publishMarketListing() {'),end=source.indexOf('async function buyMarketListing(',start);
assert.ok(start>=0&&end>start);
function setup({remote={madeira_pinho:5,quartzo:9},local={madeira_pinho:5},qty='2',changeAccount=false}={}){
 const state={remote:structuredClone(remote),listings:[],writes:[],ui:0,errors:[],ledger:0},fields={'#market-item-select':{value:'madeira_pinho'},'#market-qty':{value:qty},'#market-price':{value:'4'}};
 const ctx={currentUser:{uid:'alice'},currentUserProfile:{name:'Alice'},economyState:{inv:structuredClone(local)},ECO:{MATERIAL_BY_ID:{madeira_pinho:{id:'madeira_pinho',name:'Madeira'},arma_presilha:{name:'Presilha'}}},OBV:{WEAPON_ID:'arma_relogio_de_bolso',CLIP_ID:'arma_presilha'},db:{},
  $:id=>fields[id],matQty:id=>ctx.economyState.inv[id]||0,showToast:msg=>state.errors.push(msg),fmtGold:String,vibrate:()=>{},refreshMarket:async()=>{},refreshEconomyUI:()=>state.ui++,addLedger:()=>state.ledger++,serverTimestamp:()=> 'tempo-ficticio',
  doc:(_db,col,id)=>typeof _db==='object'&&_db.collection?{path:`market/novo`}:{path:`${col}/${id}`},collection:(_db,name)=>({collection:name}),
  saveEconomy:async()=>{throw Error('não deve gravar após transação');},
  obvRunTransaction:async(_db,fn)=>{
   const staged=[];const result=await fn({get:async()=>({data:()=>({inv:structuredClone(state.remote)})}),set:(ref,data,opts)=>staged.push({ref,data:structuredClone(data),opts:opts?structuredClone(opts):undefined})});
   for(const w of staged){state.writes.push(w);if(w.ref.path==='users/alice'){assert.deepEqual(w.opts,{mergeFields:['inv']});state.remote=w.data.inv;}else state.listings.push(w.data);}
   if(changeAccount){ctx.currentUser={uid:'bob'};ctx.economyState={inv:{conta_nova:3}};}
   return result;
  }};
 vm.runInNewContext(source.slice(start,end)+'\nthis.executar=publishMarketListing;',ctx);
 return {ctx,state,fields};
}
test('usa inventário lido na transação e preserva materiais adicionados após o estado local',async()=>{
 const {ctx,state}=setup();await ctx.executar();
 assert.deepEqual(state.remote,{madeira_pinho:3,quartzo:9});assert.equal(state.listings.length,1);assert.equal(state.listings[0].qty,2);assert.equal(state.listings[0].seller,'alice');
 assert.deepEqual(JSON.parse(JSON.stringify(ctx.economyState.inv)),state.remote);assert.equal(state.ui,1);assert.equal(state.ledger,1);assert.deepEqual(state.errors,['📢 2× Madeira no Mercado por 8!']);
});
test('remoção da última unidade elimina a chave e conserva os demais itens',async()=>{
 const {ctx,state}=setup({remote:{madeira_pinho:2,quartzo:9},local:{madeira_pinho:2},qty:'2'});await ctx.executar();assert.deepEqual(state.remote,{quartzo:9});assert.equal(state.listings.length,1);
});
test('baú alterado sem quantidade suficiente não cria anúncio nem altera estado',async()=>{
 const {ctx,state}=setup({remote:{madeira_pinho:1,quartzo:9},local:{madeira_pinho:5},qty:'2'});await ctx.executar();assert.deepEqual(state.remote,{madeira_pinho:1,quartzo:9});assert.equal(state.listings.length,0);assert.match(state.errors[0],/baú mudou/i);assert.equal(state.ui,0);
});
test('troca de conta durante transação não substitui o inventário da nova conta',async()=>{
 const {ctx,state}=setup({changeAccount:true});await ctx.executar();assert.equal(state.listings.length,1);assert.deepEqual(JSON.parse(JSON.stringify(ctx.economyState.inv)),{conta_nova:3});assert.equal(state.ui,0);assert.equal(state.ledger,0);
});
test('itens especiais não são anunciados',async()=>{
 const {ctx,state,fields}=setup({local:{arma_presilha:1}});fields['#market-item-select'].value='arma_presilha';fields['#market-qty'].value='1';await ctx.executar();assert.equal(state.listings.length,0);assert.match(state.errors[0],/Presilha/);
});
