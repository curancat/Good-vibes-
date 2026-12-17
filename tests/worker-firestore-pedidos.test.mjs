import {test} from 'node:test';
import assert from 'node:assert/strict';
import {firestoreOrderStore} from '../worker-pagamentos/firestore-pedidos.mjs';
import {reserveOrder} from '../worker-pagamentos/pedidos.mjs';
const id='93d092db-33bd-4cd9-92f8-9da1b9b10f7d';
const input={uid:'user-a',orderId:id,selection:{produto:'tema_trilha',signos:['aries']}};
const opts={projectId:'good-vibes-8a13d',getAccessToken:async()=> 'token-ficticio'};
test('cria uma vez e lê pedido existente ao repetir, sem sobrescrever',async()=>{
 let stored, writes=0;
 const fetcher=async (url, req)=>{
  assert.ok(url.startsWith('https://firestore.googleapis.com/v1/projects/good-vibes-8a13d/'));
  assert.equal(req.headers.Authorization,'Bearer token-ficticio');
  if (req.method==='POST') {
   writes++; if (stored) return new Response('',{status:409});
   stored=JSON.parse(req.body); return Response.json(stored);
  }
  assert.equal(req.method,'GET'); return Response.json(stored);
 };
 const store=firestoreOrderStore({...opts,fetcher});
 const first=await reserveOrder(store,input); assert.equal(first.valorCentavos,400);
 assert.deepEqual(await reserveOrder(store,input),first);
 await assert.rejects(reserveOrder(store,{...input,uid:'user-b'}));
 assert.equal(writes,3); assert.equal(stored.fields.uid.stringValue,'user-a');
});
test('rejeita falha de acesso, documento incorreto e id malformado',async()=>{
 let calls=0;
 const store=firestoreOrderStore({...opts,fetcher:async()=>{calls++; return new Response('',{status:403});}});
 await assert.rejects(reserveOrder(store,input),/registrar/);
 await assert.rejects(store.createIfAbsent('../outro',{}));
 assert.equal(calls,1);
 const bad=firestoreOrderStore({...opts,fetcher:async()=>Response.json({fields:{uid:{stringValue:'user-a'}}})});
 await assert.rejects(reserveOrder(bad,input),/inválido/);
});
