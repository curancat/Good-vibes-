/** Somente emulador e dados fictícios. Não habilita vendas. */
import {test,before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {initializeTestEnvironment,assertFails} from '@firebase/rules-unit-testing';
import {doc,setDoc,getDoc,updateDoc} from 'firebase/firestore';
import {criarEntregaMateriaisLaboratorio} from '../../worker-pagamentos/firestore-materiais-laboratorio.mjs';
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8080')throw Error('Emulador local obrigatório');
const projectId='demo-good-vibes-rules',ids=['93d092db-33bd-4cd9-92f8-9da1b9b10f7d','70d092db-33bd-4cd9-92f8-9da1b9b10f7d'];
const fetcher=(url,opts)=>{const u=new URL(url);if(u.origin!=='https://firestore.googleapis.com'||!u.pathname.startsWith(`/v1/projects/${projectId}/databases/(default)/documents`))throw Error('Rede externa proibida');return fetch(`http://127.0.0.1:8080${u.pathname}${u.search}`,opts);};
const config={projectId,fetcher,getAccessToken:async()=> 'owner',autorizar:async token=>{if(token!=='sessao-ficticia')throw Error('Não autorizado');return {uid:'operador-ficticio'};},catalogo:'laboratorio-1',materiais:{madeira_ficticia:8,lingote_fictício:25},goldPorCentavo:10};
const args=(id=ids[0])=>({credencialOperador:'sessao-ficticia',orderId:id,referencia:'pix-ficticio-123'});
const order=id=>({orderId:id,uid:'alice',catalogo:'laboratorio-1',status:'reservado',moeda:'BRL',valorCentavos:21,itens:[{produto:'gold',quantidade:100},{produto:'material',materialId:'madeira_ficticia',quantidade:10},{produto:'material',materialId:'lingote_fictício',quantidade:1}]});
let env;
before(async()=>{env=await initializeTestEnvironment({projectId,firestore:{rules:await readFile(new URL('../../firestore.rules',import.meta.url),'utf8')}});});
after(async()=>{if(env)await env.cleanup();});
beforeEach(async()=>{await env.clearFirestore();await env.withSecurityRulesDisabled(async ctx=>{
 const db=ctx.firestore();await setDoc(doc(db,'laboratorio_presentes_contas','alice'),{gold:50,inv:{madeira_ficticia:2,outro_item:4},perfil:'preservado',congelado:false});
 for(const id of ids)await setDoc(doc(db,'laboratorio_materiais_pedidos',id),order(id));
});});
async function get(col,id){let data;await env.withSecurityRulesDisabled(async ctx=>{data=(await getDoc(doc(ctx.firestore(),col,id))).data();});return data;}
test('concede quantidades salvas e gold de modo atômico com recibo, sem duplicar',async()=>{
 const entregar=criarEntregaMateriaisLaboratorio(config);
 assert.equal(await entregar({...args(),uid:'outra',materiais:{madeira_ficticia:999}}),'aplicado');assert.equal(await entregar(args()),'ja_aplicado');
 const account=await get('laboratorio_presentes_contas','alice');assert.equal(account.gold,150);assert.deepEqual(account.inv,{madeira_ficticia:12,lingote_fictício:1,outro_item:4});assert.equal(account.perfil,'preservado');
 const receipt=await get('laboratorio_materiais_recibos',ids[0]);assert.equal(receipt.operador,'operador-ficticio');assert.ok(receipt.at);assert.doesNotMatch(JSON.stringify(receipt),/sessao-ficticia|pix-ficticio-123/);
 await assert.rejects(entregar(args(ids[1])));assert.equal((await get('laboratorio_materiais_pedidos',ids[1])).status,'reservado');
});
test('entregas concorrentes não perdem materiais, nem repetem o pedido',async()=>{
 const entregar=criarEntregaMateriaisLaboratorio(config),a=args(),b={...args(ids[1]),referencia:'pix-ficticio-456'};
 const settled=await Promise.allSettled([entregar(a),entregar(b)]);assert.ok(settled.some(x=>x.status==='fulfilled'));
 await entregar(a);await entregar(b);const account=await get('laboratorio_presentes_contas','alice');assert.equal(account.gold,250);assert.equal(account.inv.madeira_ficticia,22);assert.equal(account.inv.lingote_fictício,2);
});
test('resposta perdida e chamadas simultâneas do mesmo pedido não duplicam',async()=>{
 let lost=false;const entregar=criarEntregaMateriaisLaboratorio({...config,fetcher:async(url,opts)=>{const res=await fetcher(url,opts);if(url.endsWith('/documents:commit')&&!lost){lost=true;throw Error('resposta perdida');}return res;}});
 const r=await Promise.allSettled([entregar(args()),entregar(args())]);assert.ok(r.some(x=>x.status==='fulfilled'));assert.equal(await entregar(args()),'ja_aplicado');
 assert.equal((await get('laboratorio_presentes_contas','alice')).inv.madeira_ficticia,12);
});
test('pedido adulterado, operador não autorizado e inventário inválido falham sem entrega',async()=>{
 const entregar=criarEntregaMateriaisLaboratorio(config);await assert.rejects(entregar({...args(),credencialOperador:'outro'}));
 await env.withSecurityRulesDisabled(ctx=>updateDoc(doc(ctx.firestore(),'laboratorio_materiais_pedidos',ids[0]),{valorCentavos:1}));await assert.rejects(entregar(args()));
 await env.withSecurityRulesDisabled(async ctx=>{await setDoc(doc(ctx.firestore(),'laboratorio_materiais_pedidos',ids[0]),order(ids[0]));await updateDoc(doc(ctx.firestore(),'laboratorio_presentes_contas','alice'),{inv:{madeira_ficticia:-10}});});
 await assert.rejects(entregar(args()));assert.equal((await get('laboratorio_materiais_pedidos',ids[0])).status,'reservado');
});
test('repetição detecta adulteração no pedido, recibo e referência',async()=>{
 const entregar=criarEntregaMateriaisLaboratorio(config);await entregar(args());
 await env.withSecurityRulesDisabled(ctx=>updateDoc(doc(ctx.firestore(),'laboratorio_materiais_recibos',ids[0]),{operador:''}));await assert.rejects(entregar(args()));
 await env.withSecurityRulesDisabled(ctx=>updateDoc(doc(ctx.firestore(),'laboratorio_materiais_recibos',ids[0]),{operador:'operador-ficticio'}));
 await env.withSecurityRulesDisabled(ctx=>updateDoc(doc(ctx.firestore(),'laboratorio_materiais_pedidos',ids[0]),{itens:[{produto:'gold',quantidade:101},{produto:'material',materialId:'madeira_ficticia',quantidade:10},{produto:'material',materialId:'lingote_fictício',quantidade:1}]}));
 await assert.rejects(entregar(args()));assert.equal((await get('laboratorio_presentes_contas','alice')).gold,150);
});
test('referências diferentes para mesmo pedido só permitem uma entrega',async()=>{
 const entregar=criarEntregaMateriaisLaboratorio(config);const r=await Promise.allSettled([entregar(args()),entregar({...args(),referencia:'pix-ficticio-789'})]);assert.equal(r.filter(x=>x.status==='fulfilled').length,1);
 assert.equal((await get('laboratorio_presentes_contas','alice')).inv.madeira_ficticia,12);
});
test('clientes não escrevem coleções de laboratório',async()=>{
 const db=env.authenticatedContext('alice').firestore();for(const col of ['laboratorio_materiais_pedidos','laboratorio_presentes_contas','laboratorio_materiais_recibos','laboratorio_materiais_referencias'])await assertFails(setDoc(doc(db,col,'alice'),{gold:999999}));
});
test('itens não aprovados, temas e quantidades inválidas não são entregues',async()=>{
 const entregar=criarEntregaMateriaisLaboratorio(config);
 for(const itens of [
  [{produto:'material',materialId:'arma_presilha',quantidade:1}],
  [{produto:'material',materialId:'madeira_ficticia',quantidade:0}],
  [{produto:'tema',signos:['aries']},{produto:'material',materialId:'madeira_ficticia',quantidade:10}]
 ]){
  await env.withSecurityRulesDisabled(ctx=>updateDoc(doc(ctx.firestore(),'laboratorio_materiais_pedidos',ids[0]),{itens}));
  await assert.rejects(entregar(args()));
 }
 assert.equal((await get('laboratorio_presentes_contas','alice')).inv.madeira_ficticia,2);
 assert.equal(await get('laboratorio_materiais_recibos',ids[0]),undefined);
});
test('inventário alterado antes do commit não é sobrescrito por estado antigo',async()=>{
 let raced=false;
 const entregar=criarEntregaMateriaisLaboratorio({...config,fetcher:async(url,opts)=>{
  if(url.endsWith('/documents:commit')&&!raced){raced=true;await env.withSecurityRulesDisabled(ctx=>updateDoc(doc(ctx.firestore(),'laboratorio_presentes_contas','alice'),{inv:{madeira_ficticia:99,outro_item:4}}));}
  return fetcher(url,opts);
 }});
 await assert.rejects(entregar(args()));
 assert.equal((await get('laboratorio_presentes_contas','alice')).inv.madeira_ficticia,99);
 assert.equal((await get('laboratorio_materiais_pedidos',ids[0])).status,'reservado');
 assert.equal(await entregar(args()),'aplicado');
 assert.equal((await get('laboratorio_presentes_contas','alice')).inv.madeira_ficticia,109);
});

test('pedido misto grava gold, materiais e direitos de temas e trilhas juntos',async()=>{
 const pedido={...order(ids[0]),valorCentavos:1421,itens:[...order(ids[0]).itens,{produto:'tema_trilha',signos:['aries']},{produto:'pacote',signos:['touro','gemeos','leao']}]};
 await env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),'laboratorio_materiais_pedidos',ids[0]),pedido));
 const entregar=criarEntregaMateriaisLaboratorio(config);assert.equal(await entregar(args()),'aplicado');assert.equal(await entregar(args()),'ja_aplicado');
 const account=await get('laboratorio_presentes_contas','alice');assert.equal(account.gold,150);assert.equal(account.inv.madeira_ficticia,12);
 const grant=await get('laboratorio_materiais_direitos',ids[0]);assert.equal(grant.uid,'alice');assert.deepEqual(grant.direitos,[
  {signo:'aries',tema:true,trilha:true},{signo:'gemeos',tema:true,trilha:true},{signo:'leao',tema:true,trilha:true},{signo:'touro',tema:true,trilha:true}
 ]);
});
test('tema sem trilha não concede trilha e adulteração do direito impede reconciliação',async()=>{
 const pedido={...order(ids[0]),valorCentavos:321,itens:[...order(ids[0]).itens,{produto:'tema',signos:['aries']}]};
 await env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),'laboratorio_materiais_pedidos',ids[0]),pedido));
 const entregar=criarEntregaMateriaisLaboratorio(config);await entregar(args());
 assert.deepEqual((await get('laboratorio_materiais_direitos',ids[0])).direitos,[{signo:'aries',tema:true,trilha:false}]);
 await env.withSecurityRulesDisabled(ctx=>updateDoc(doc(ctx.firestore(),'laboratorio_materiais_direitos',ids[0]),{direitos:[{signo:'aries',tema:true,trilha:true}]}));
 await assert.rejects(entregar(args()));assert.equal((await get('laboratorio_presentes_contas','alice')).gold,150);
});
test('direito previamente existente impede toda a transação e protege conta',async()=>{
 const pedido={...order(ids[0]),valorCentavos:321,itens:[...order(ids[0]).itens,{produto:'tema',signos:['aries']}]};
 await env.withSecurityRulesDisabled(async ctx=>{await setDoc(doc(ctx.firestore(),'laboratorio_materiais_pedidos',ids[0]),pedido);await setDoc(doc(ctx.firestore(),'laboratorio_materiais_direitos',ids[0]),{uid:'outro'});});
 const entregar=criarEntregaMateriaisLaboratorio(config);await assert.rejects(entregar(args()));
 assert.equal((await get('laboratorio_presentes_contas','alice')).gold,50);assert.equal((await get('laboratorio_materiais_pedidos',ids[0])).status,'reservado');assert.equal(await get('laboratorio_materiais_recibos',ids[0]),undefined);
});
test('cliente não cria nem altera direitos do laboratório',async()=>{
 const db=env.authenticatedContext('alice').firestore();await assertFails(setDoc(doc(db,'laboratorio_materiais_direitos',ids[0]),{uid:'alice',direitos:[{signo:'aries',tema:true,trilha:true}]}));
});

test('pedido alterado antes do commit, mesmo com total igual, não entrega plano antigo',async()=>{
 let raced=false;
 const changed={...order(ids[0]),itens:[{produto:'gold',quantidade:92},{produto:'material',materialId:'madeira_ficticia',quantidade:11},{produto:'material',materialId:'lingote_fictício',quantidade:1}]};
 const entregar=criarEntregaMateriaisLaboratorio({...config,fetcher:async(url,opts)=>{
  if(url.endsWith('/documents:commit')&&!raced){raced=true;await env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),'laboratorio_materiais_pedidos',ids[0]),changed));}
  return fetcher(url,opts);
 }});
 await assert.rejects(entregar(args()));
 const before=await get('laboratorio_presentes_contas','alice');assert.equal(before.gold,50);assert.equal(before.inv.madeira_ficticia,2);
 assert.equal((await get('laboratorio_materiais_pedidos',ids[0])).status,'reservado');assert.equal(await get('laboratorio_materiais_recibos',ids[0]),undefined);
 assert.equal(await entregar(args()),'aplicado');
 const after=await get('laboratorio_presentes_contas','alice');assert.equal(after.gold,142);assert.equal(after.inv.madeira_ficticia,13);
});

test('conta congelada ou sem confirmação explícita de descongelamento não recebe entrega',async()=>{
 const entregar=criarEntregaMateriaisLaboratorio(config);
 await env.withSecurityRulesDisabled(ctx=>updateDoc(doc(ctx.firestore(),'laboratorio_presentes_contas','alice'),{congelado:true}));await assert.rejects(entregar(args()),/Conta indisponível/);
 await env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),'laboratorio_presentes_contas','alice'),{gold:50,inv:{madeira_ficticia:2}}));await assert.rejects(entregar(args()),/Conta indisponível/);
 assert.equal((await get('laboratorio_presentes_contas','alice')).gold,50);assert.equal((await get('laboratorio_materiais_pedidos',ids[0])).status,'reservado');assert.equal(await get('laboratorio_materiais_recibos',ids[0]),undefined);
});
test('congelamento após leitura impede commit; só entrega após descongelar',async()=>{
 let raced=false;const entregar=criarEntregaMateriaisLaboratorio({...config,fetcher:async(url,opts)=>{
  if(url.endsWith('/documents:commit')&&!raced){raced=true;await env.withSecurityRulesDisabled(ctx=>updateDoc(doc(ctx.firestore(),'laboratorio_presentes_contas','alice'),{congelado:true}));}return fetcher(url,opts);
 }});
 await assert.rejects(entregar(args()));assert.equal((await get('laboratorio_presentes_contas','alice')).gold,50);assert.equal((await get('laboratorio_materiais_pedidos',ids[0])).status,'reservado');assert.equal(await get('laboratorio_materiais_recibos',ids[0]),undefined);
 await assert.rejects(entregar(args()),/Conta indisponível/);await env.withSecurityRulesDisabled(ctx=>updateDoc(doc(ctx.firestore(),'laboratorio_presentes_contas','alice'),{congelado:false}));assert.equal(await entregar(args()),'aplicado');assert.equal((await get('laboratorio_presentes_contas','alice')).gold,150);
});
