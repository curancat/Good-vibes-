import {test} from 'node:test';
import assert from 'node:assert/strict';
import {consultarDireitos,resumirDireitos} from '../worker-pagamentos/consulta-direitos.mjs';
const id1='93d092db-33bd-4cd9-92f8-9da1b9b10f7d',id2='93d092db-33bd-4cd9-92f8-9da1b9b10f7e';
const grant=(id,uid,produto,signos)=>({fields:{uid:{stringValue:uid},orderId:{stringValue:id},produto:{stringValue:produto},signos:{arrayValue:{values:signos.map(stringValue=>({stringValue}))}},tema:{booleanValue:true},trilha:{booleanValue:produto!=='tema'}}});
test('combina direitos sem remover trilha de outra compra',()=>{
 const rights=resumirDireitos('u',[grant(id1,'u','tema_trilha',['aries']),grant(id2,'u','tema',['aries'])]);
 assert.deepEqual(rights.aries,{tema:true,trilha:true});
});
test('rejeita documentos de terceiros, duplicados e produtos inválidos',()=>{
 const one=grant(id1,'u','tema',['aries']);
 for(const docs of [[grant(id1,'other','tema',['aries'])],[one,one],[grant(id1,'u','tema',['aries','leao'])],[grant(id1,'u','pacote',['aries'])]]) assert.throws(()=>resumirDireitos('u',docs));
});
test('consulta somente UID autenticado e limita a leitura; não usa rede real',async()=>{
 let calls=0;
 const fetcher=async(url,opts)=>{calls++; assert.equal(opts.redirect,'error'); assert.ok(url.endsWith('/documents:runQuery')); const q=JSON.parse(opts.body).structuredQuery; assert.equal(q.where.fieldFilter.value.stringValue,'u'); assert.equal(q.limit,501); return Response.json([{document:grant(id1,'u','tema',['aries'])}]);};
 const result=await consultarDireitos({projectId:'good-vibes-8a13d',uid:'u',getAccessToken:async()=> 'token-falso',fetcher});
 assert.deepEqual(result.aries,{tema:true,trilha:false}); assert.equal(calls,1);
 await assert.rejects(consultarDireitos({projectId:'wrong/route',uid:'u',getAccessToken:async()=> 'x',fetcher}));
 assert.throws(()=>resumirDireitos('u',Array(501).fill(grant(id1,'u','tema',['aries']))));
});

test('redirecionamento na consulta não retorna direitos',async()=>{
 let calls=0;
 const fetcher=async (_url,opts)=>{calls++;assert.equal(opts.redirect,'error');return new Response('',{status:302,headers:{location:'https://example.test/'}});};
 await assert.rejects(consultarDireitos({projectId:'good-vibes-8a13d',uid:'u',getAccessToken:async()=> 'token-falso',fetcher}));
 assert.equal(calls,1);
});
