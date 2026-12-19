import {test} from 'node:test';
import assert from 'node:assert/strict';
import {firestoreConfirmationStore} from '../worker-pagamentos/firestore-confirmacao.mjs';
import {planejarDireitos} from '../worker-pagamentos/direitos.mjs';
const orderId='93d092db-33bd-4cd9-92f8-9da1b9b10f7d';
const saved={uid:'u123',orderId,produto:'tema_trilha',signos:['aries'],valorCentavos:400,moeda:'BRL',status:'reservado'};
const fields={uid:{stringValue:saved.uid},orderId:{stringValue:orderId},produto:{stringValue:'tema_trilha'},signos:{arrayValue:{values:[{stringValue:'aries'}]}},valorCentavos:{integerValue:'400'},moeda:{stringValue:'BRL'},status:{stringValue:'reservado'}};
const rights=planejarDireitos(saved,{resultado:'confirmado',uid:saved.uid,orderId});
function createMock() {
 let current=structuredClone(fields), grant=null, version='2025-01-01T00:00:00.000000Z', commits=0, fail=false, lostResponse=false;
 const fetcher=async (url,req)=>{
  assert.equal(req.redirect,'error'); // Nunca seguir redirecionamentos com autorização de serviço.
  if(req.method==='GET' && url.includes('/store_orders/')) return Response.json({fields:current,updateTime:version});
  if(req.method==='GET' && url.includes('/store_grants/')) return grant?Response.json({fields:grant,updateTime:'2025-01-01T00:00:01.000000Z'}):new Response('',{status:404});
  if(req.method==='POST' && url.endsWith('/documents:commit')) {
   commits++; const body=JSON.parse(req.body);
   assert.equal(body.writes[0].currentDocument.updateTime,version);
   assert.deepEqual(body.writes[0].updateMask.fieldPaths,['status']);
   if(fail) return new Response('',{status:409});
   const state=body.writes[0].update.fields.status.stringValue;
   if(state==='confirmado') {
    assert.equal(body.writes.length,2); assert.equal(body.writes[1].currentDocument.exists,false);
    if(grant) return new Response('',{status:409});
    grant=body.writes[1].update.fields;
   } else if(state==='revisao') {
    if(grant) { assert.ok(body.writes[1].delete.endsWith(`/store_grants/${orderId}`)); assert.equal(body.writes[1].currentDocument.updateTime,'2025-01-01T00:00:01.000000Z'); }
    grant=null;
   } else throw Error('estado inesperado');
   current.status={stringValue:state}; version='2025-01-01T00:00:01.000000Z';
   return lostResponse ? new Response('',{status:503}) : Response.json({writeResults:[{},{}]});
  }
  throw Error('requisição inesperada');
 };
 const store=firestoreConfirmationStore({projectId:'good-vibes-8a13d',getAccessToken:async()=> 'ficticio',fetcher});
 return {store, get commits(){return commits;}, get grant(){return grant;}, fail(){fail=true;}, loseResponse(){lostResponse=true;}, change(fn){fn(current);}};
}
test('escreve status e concessão no mesmo commit e ignora duplicata',async()=>{
 const m=createMock(); const loaded=await m.store.getOrder(orderId); assert.deepEqual(loaded,saved);
 assert.equal(await m.store.applyConfirmedOnce({order:saved,providerId:'ORDTST123',rights}),'applied');
 assert.equal(m.grant.uid.stringValue,'u123'); assert.equal(m.grant.trilha.booleanValue,true);
 const confirmed=await m.store.getOrder(orderId);
 assert.equal(await m.store.applyConfirmedOnce({order:confirmed,providerId:'ORDTST123',rights}),'already_applied');
 assert.equal(m.commits,1);
 await assert.rejects(m.store.applyConfirmedOnce({order:confirmed,providerId:'ORDTSTOUTRO',rights}));
});
test('rejeita alterações, direitos inconsistentes e erro de commit',async()=>{
 const a=createMock();
 await assert.rejects(a.store.applyConfirmedOnce({order:saved,providerId:'ORDTST123',rights:[]}));
 a.change(fields=>{fields.valorCentavos.integerValue='1';});
 await assert.rejects(a.store.applyConfirmedOnce({order:saved,providerId:'ORDTST123',rights}));
 assert.equal(a.commits,0);
 const b=createMock(); b.fail();
 await assert.rejects(b.store.applyConfirmedOnce({order:saved,providerId:'ORDTST123',rights}));
 assert.equal(b.grant,null);
});

test('resposta perdida é reconciliada somente após confirmar pedido e concessão',async()=>{
 const m=createMock(); m.loseResponse();
 assert.equal(await m.store.applyConfirmedOnce({order:saved,providerId:'ORDTST123',rights}),'already_applied');
 assert.equal(m.commits,1); assert.equal(m.grant.orderId.stringValue,orderId);
});

test('reembolso suspende apenas a concessão deste pedido e impede nova liberação',async()=>{
 const m=createMock();
 await m.store.applyConfirmedOnce({order:saved,providerId:'ORDTST123',rights});
 const confirmed=await m.store.getOrder(orderId);
 assert.equal(await m.store.applyReviewOnce({order:confirmed,providerId:'ORDTST123'}),'reviewed');
 assert.equal(m.grant,null);
 const revised=await m.store.getOrder(orderId); assert.equal(revised.status,'revisao');
 assert.equal(await m.store.applyReviewOnce({order:revised,providerId:'ORDTST123'}),'already_reviewed');
 await assert.rejects(m.store.applyConfirmedOnce({order:confirmed,providerId:'ORDTST123',rights}));
});
