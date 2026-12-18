import {test} from 'node:test';
import assert from 'node:assert/strict';
import {criarClienteAdminPreparacao} from '../js/loja-admin-cliente-preparacao.mjs';
const id='93d092db-33bd-4cd9-92f8-9da1b9b10f7d';
const order=()=>({orderId:id,uid:'conta-ficticia',status:'reservado',moeda:'BRL',valorCentavos:321,itens:[{produto:'gold',quantidade:100},{produto:'material',materialId:'madeira_ficticia',quantidade:10},{produto:'tema',signos:['aries']}]});
const user=()=>({uid:'operador-ficticio',getIdToken:async()=> 'jwt.ficticio.assinatura'});
const json=value=>new Response(JSON.stringify(value),{status:200,headers:{'Content-Type':'application/json'}});
test('consultar e liberar usam caminhos relativos fixos, token no cabeçalho e resposta validada',async()=>{
 let current=user();const calls=[];const client=criarClienteAdminPreparacao({getCurrentUser:()=>current,transport:async(path,opts)=>{calls.push([path,opts]);return json(path.endsWith('/pedido')?order():{resultado:'aplicado'});}});
 const result=await client.consultar(id);assert.ok(Object.isFrozen(result.itens));assert.equal(result.uid,'conta-ficticia');
 assert.equal(await client.liberar({orderId:id,referencia:'pix-ficticio-123',uid:'outra',gold:99999}),'aplicado');
 assert.deepEqual(calls.map(c=>c[0]),['/api/loja-admin/pedido','/api/loja-admin/liberar']);
 for(const [,opts] of calls){assert.equal(opts.headers.authorization,'Bearer jwt.ficticio.assinatura');assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');assert.equal(opts.cache,'no-store');assert.ok(!opts.body.includes('jwt.ficticio'));}
 assert.deepEqual(JSON.parse(calls[1][1].body),{orderId:id,referencia:'pix-ficticio-123'});
});
test('falha fechada para usuário ou token inválidos e dados adulterados',async()=>{
 let current=null,calls=0;const client=criarClienteAdminPreparacao({getCurrentUser:()=>current,transport:async()=>{calls++;return json({...order(),uid:'../outra'});}});
 await assert.rejects(client.consultar(id));current={...user(),getIdToken:async()=> 'token\nforjado'};await assert.rejects(client.consultar(id));assert.equal(calls,0);
 current=user();await assert.rejects(client.consultar(id));assert.equal(calls,1);await assert.rejects(client.consultar('../x'));await assert.rejects(client.liberar({orderId:id,referencia:'x'}));assert.equal(calls,1);
});
test('rejeita conteúdo inesperado, erro HTTP e corpo grande',async()=>{
 const responses=[new Response('erro',{status:403}),new Response('<html>erro</html>',{headers:{'content-type':'text/html'}}),new Response('{"x":1}',{headers:{'content-type':'application/json','content-length':'999999'}}),new Response('x'.repeat(32769),{headers:{'content-type':'application/json'}}),new Response('{', {headers:{'content-type':'application/json'}})];
 // Mesma referência de usuário é necessária ao longo de uma chamada.
 const current=user(),stable=criarClienteAdminPreparacao({getCurrentUser:()=>current,transport:async()=>responses.shift()});
 for(let i=0;i<5;i++)await assert.rejects(stable.consultar(id));
});
test('troca de usuário antes da resposta ou durante leitura não apresenta dados',async()=>{
 let current=user(),resolve;const client=criarClienteAdminPreparacao({getCurrentUser:()=>current,transport:()=>new Promise(r=>{resolve=r;})});
 const pending=client.consultar(id);await new Promise(r=>setImmediate(r));current=user();resolve(json(order()));await assert.rejects(pending);
});
test('timeout aborta requisição e não envia nada se obtenção do token terminar tarde',async()=>{
 let resolve,calls=0;const current={uid:'operador-ficticio',getIdToken:()=>new Promise(r=>{resolve=r;})};
 const client=criarClienteAdminPreparacao({getCurrentUser:()=>current,timeoutMs:10,transport:async()=>{calls++;return json(order());}});
 const pending=client.consultar(id);await assert.rejects(pending);resolve('jwt.ficticio.assinatura');await new Promise(r=>setImmediate(r));assert.equal(calls,0);
});
test('não interpreta resposta desconhecida como entrega e não tenta novamente',async()=>{
 const current=user();let calls=0;const client=criarClienteAdminPreparacao({getCurrentUser:()=>current,transport:async()=>{calls++;return json({resultado:'aplicado',outro:true});}});
 await assert.rejects(client.liberar({orderId:id,referencia:'pix-ficticio-123'}));assert.equal(calls,1);
});
test('troca de conta durante leitura do corpo invalida a resposta',async()=>{
 let current=user(),release;const started=new Promise(r=>{release=r;});let streamController;
 const stream=new ReadableStream({start(c){streamController=c;release();}});
 const client=criarClienteAdminPreparacao({getCurrentUser:()=>current,transport:async()=>new Response(stream,{headers:{'content-type':'application/json'}})});
 const pending=client.consultar(id);await started;await new Promise(r=>setImmediate(r));current=user();streamController.enqueue(new TextEncoder().encode(JSON.stringify(order())));streamController.close();await assert.rejects(pending);
});
test('timeout de liberação cancela rede e nunca repete operação automaticamente',async()=>{
 const current=user();let count=0,signal;const client=criarClienteAdminPreparacao({getCurrentUser:()=>current,timeoutMs:10,transport:async(_path,opts)=>{count++;signal=opts.signal;return new Promise(()=>{});}});
 await assert.rejects(client.liberar({orderId:id,referencia:'pix-ficticio-123'}));assert.equal(count,1);assert.equal(signal.aborted,true);
});
