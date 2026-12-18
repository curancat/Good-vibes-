/** Ambiente e contas fictícios. Não exercita serviços ou saldos reais. */
import {test,before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {initializeTestEnvironment,assertFails} from '@firebase/rules-unit-testing';
import {doc,setDoc,getDoc,updateDoc} from 'firebase/firestore';
import {criarPlanejadorCosmeticoLaboratorio} from '../../worker-pagamentos/compra-cosmetico-laboratorio.mjs';
import {criarCompraCosmeticoLaboratorio} from '../../worker-pagamentos/firestore-compra-cosmetico-laboratorio.mjs';
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8080')throw Error('Emulador obrigatório');
const projectId='demo-good-vibes-rules',ids=['93d092db-33bd-4cd9-92f8-9da1b9b10f7d','70d092db-33bd-4cd9-92f8-9da1b9b10f7d'];
const fakeWindow={};for(const path of ['../../js/economy-data.js','../../js/kitchen-data.js'])vm.runInNewContext(readFileSync(new URL(path,import.meta.url),'utf8'),{window:fakeWindow});
const eco=fakeWindow.GV_ECO,items=eco.COSMETICS,plan=criarPlanejadorCosmeticoLaboratorio({cosmeticos:items,molduras:eco.CARD_COSMETICS,limiteDesconto:fakeWindow.GV_KITCHEN.EFFECT_CAPS.shop_discount.cap});
const fetcher=(url,opts)=>{const u=new URL(url);if(u.origin!=='https://firestore.googleapis.com'||!u.pathname.startsWith(`/v1/projects/${projectId}/databases/(default)/documents`))throw Error('Rede externa bloqueada');return fetch(`http://127.0.0.1:8080${u.pathname}${u.search}`,opts);};
const now=1700000000000,config={projectId,fetcher,now:()=>now,getAccessToken:async()=> 'owner',autenticar:async token=>{if(!['alice','bob'].includes(token))throw Error('sessão inválida');return {uid:token};},planejar:plan};
const args=(op=ids[0],id=items[0].id,token='alice')=>({token,operacaoId:op,id});
let env;
before(async()=>{env=await initializeTestEnvironment({projectId,firestore:{rules:readFileSync(new URL('../../firestore.rules',import.meta.url),'utf8')}});});
after(async()=>{if(env)await env.cleanup();});
beforeEach(async()=>{
 await env.clearFirestore();await env.withSecurityRulesDisabled(async ctx=>{
  for(const uid of ['alice','bob'])await setDoc(doc(ctx.firestore(),'laboratorio_cosmetico_estados',uid),{gold:1000,cosmetics:[],buffs:[],congelado:false});
 });
});
async function get(col,id){let data;await env.withSecurityRulesDisabled(async ctx=>{data=(await getDoc(doc(ctx.firestore(),col,id))).data();});return data;}
test('compra com preço do catálogo é atômica e idempotente',async()=>{
 const buy=criarCompraCosmeticoLaboratorio(config);
 assert.equal(await buy({...args(),price:1,uid:'bob'}),'aplicado');assert.equal(await buy(args()),'ja_aplicado');
 const state=await get('laboratorio_cosmetico_estados','alice');assert.equal(state.gold,1000-items[0].price);assert.deepEqual(state.cosmetics,[items[0].id]);
 assert.equal((await get('laboratorio_cosmetico_extrato',ids[0])).delta,-items[0].price);
 await assert.rejects(buy(args(ids[0],items[1].id)));await assert.rejects(buy(args(ids[0],items[0].id,'bob')));
});
test('compras concorrentes para a mesma conta não perdem atualizações',async()=>{
 const buy=criarCompraCosmeticoLaboratorio(config),a=args(ids[0],items[0].id),b=args(ids[1],items[1].id);
 const results=await Promise.allSettled([buy(a),buy(b)]);assert.ok(results.some(x=>x.status==='fulfilled'));
 await buy(a);await buy(b);const state=await get('laboratorio_cosmetico_estados','alice');
 assert.equal(state.gold,1000-items[0].price-items[1].price);assert.deepEqual(new Set(state.cosmetics),new Set([items[0].id,items[1].id]));
});
test('resposta perdida é reconciliada com extrato e recibo',async()=>{
 let lost=false;const buy=criarCompraCosmeticoLaboratorio({...config,fetcher:async(url,opts)=>{
  const response=await fetcher(url,opts);if(url.endsWith('/documents:commit')&&!lost){lost=true;throw Error('resposta perdida');}return response;
 }});
 assert.equal(await buy(args()),'ja_aplicado');assert.equal((await get('laboratorio_cosmetico_estados','alice')).gold,1000-items[0].price);
 await env.withSecurityRulesDisabled(ctx=>updateDoc(doc(ctx.firestore(),'laboratorio_cosmetico_extrato',ids[0]),{delta:0}));
 await assert.rejects(buy(args()));
});
test('conta congelada, saldo insuficiente e sessão inválida não gravam',async()=>{
 const buy=criarCompraCosmeticoLaboratorio(config);
 await assert.rejects(buy(args(ids[0],items[0].id,'outro')));
 await env.withSecurityRulesDisabled(ctx=>updateDoc(doc(ctx.firestore(),'laboratorio_cosmetico_estados','alice'),{congelado:true}));await assert.rejects(buy(args()));
 await env.withSecurityRulesDisabled(ctx=>updateDoc(doc(ctx.firestore(),'laboratorio_cosmetico_estados','alice'),{congelado:false,gold:0}));await assert.rejects(buy(args()));
 assert.equal(await get('laboratorio_cosmetico_operacoes',ids[0]),undefined);
});
test('cliente não pode escrever estados, recibos nem extrato de laboratório',async()=>{
 const db=env.authenticatedContext('alice').firestore();
 for(const c of ['laboratorio_cosmetico_estados','laboratorio_cosmetico_operacoes','laboratorio_cosmetico_extrato'])await assertFails(setDoc(doc(db,c,'alice'),{gold:999999}));
});

test('desconto de comida ativo é aplicado e vencido não interfere',async()=>{
 await env.withSecurityRulesDisabled(ctx=>updateDoc(doc(ctx.firestore(),'laboratorio_cosmetico_estados','alice'),{buffs:[
  {effectId:'shop_discount',value:0.2,expiresAt:now+1},
  {effectId:'shop_discount',value:0.3,expiresAt:now}
 ]}));
 const buy=criarCompraCosmeticoLaboratorio(config);await buy(args());
 assert.equal((await get('laboratorio_cosmetico_estados','alice')).gold,1000-Math.floor(items[0].price*0.8));
});
test('requisições concorrentes do mesmo item não cobram duas vezes',async()=>{
 const buy=criarCompraCosmeticoLaboratorio(config);
 const results=await Promise.allSettled([buy(args(ids[0])),buy(args(ids[1]))]);
 assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
 const state=await get('laboratorio_cosmetico_estados','alice');
 assert.equal(state.gold,1000-items[0].price);assert.deepEqual(state.cosmetics,[items[0].id]);
});
