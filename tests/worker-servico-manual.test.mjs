import {test} from 'node:test';
import assert from 'node:assert/strict';
import {criarServicoManualExperimental} from '../worker-pagamentos/servico-manual-experimental.mjs';
const now=1700000000,projectId='demo-good-vibes-lab',apiKey='chave-ficticia',id='93d092db-33bd-4cd9-92f8-9da1b9b10f7d';
const keys=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk={...await crypto.subtle.exportKey('jwk',keys.publicKey),kid:'manual-ficticia',alg:'RS256'};
const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
async function token(sub,claims={}) {
 const msg=`${enc({alg:'RS256',kid:jwk.kid})}.${enc({aud:projectId,iss:`https://securetoken.google.com/${projectId}`,sub,iat:now-1,exp:now+600,auth_time:now-100,...claims})}`;
 return `${msg}.${Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',keys.privateKey,new TextEncoder().encode(msg))).toString('base64url')}`;
}
function setup(){
 let order,commits=0,lookupUser;
 const fetcher=async(url,opts)=>{
  if(url.startsWith('https://www.googleapis.com/service_accounts/'))return Response.json({keys:[jwk]});
  assert.equal(url,`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${apiKey}`);
  const sub=JSON.parse(Buffer.from(JSON.parse(opts.body).idToken.split('.')[1],'base64url')).sub;
  return Response.json({users:[lookupUser||{localId:sub,disabled:false,validSince:String(now-100)}]});
 };
 const storePedido={async createIfAbsent(_,record){order??=structuredClone(record);return structuredClone(order);}};
 const storeConcessao={async getOrder(){return structuredClone(order);},async confirmarManualAtomico({operador}){assert.equal(operador,'responsavel-ficticio');commits++;return 'aplicado';}};
 const consultarDireitos=async uid=>uid==='alice'?{aries:{tema:true,trilha:false}}:{};
 const service=criarServicoManualExperimental({projectId,apiKey,uidOperador:'responsavel-ficticio',storePedido,storeConcessao,storeRevisao:{revisar:async({operador})=>{assert.equal(operador,'responsavel-ficticio');return 'revisado';}},consultarDireitos,fetcher,now});
 return {service,get commits(){return commits;},setUser(user){lookupUser=user;}};
}
test('sessão assinada define comprador; apenas responsável autorizado concede',async()=>{
 const x=setup(), buyer=await token('alice'),admin=await token('responsavel-ficticio');
 const order=await x.service.reservar({token:buyer,orderId:id,uid:'bob',selection:{produto:'tema',signos:['aries']}});
 assert.equal(order.uid,'alice');assert.equal(order.valorCentavos,300);
 await assert.rejects(x.service.conceder({token:buyer,orderId:id,referencia:'pix-ficticio-123',uidOperador:'alice'}));
 assert.equal(x.commits,0);
 assert.equal(await x.service.conceder({token:admin,orderId:id,referencia:'pix-ficticio-123'}),'aplicado');
 assert.equal(x.commits,1);
});
test('sessões expiradas, revogadas, desativadas ou de projeto errado não concedem',async()=>{
 const x=setup(),admin=await token('responsavel-ficticio');
 await x.service.reservar({token:await token('alice'),orderId:id,selection:{produto:'tema',signos:['aries']}});
 for(const bad of [await token('responsavel-ficticio',{exp:now-1}),await token('responsavel-ficticio',{aud:'outro-projeto'})]) await assert.rejects(x.service.conceder({token:bad,orderId:id,referencia:'pix-ficticio-123'}));
 for(const user of [{localId:'responsavel-ficticio',disabled:true,validSince:String(now-100)},{localId:'responsavel-ficticio',disabled:false,validSince:String(now-99)},{localId:'responsavel-ficticio',validSince:String(now-100)}]){
  x.setUser(user);await assert.rejects(x.service.conceder({token:admin,orderId:id,referencia:'pix-ficticio-123'}));
 }
 assert.equal(x.commits,0);
});


test('consulta de direitos usa apenas conta autenticada e bloqueia sessão inválida',async()=>{
 const x=setup(),alice=await token('alice'),bob=await token('bob');
 assert.deepEqual(await x.service.direitos({token:alice,uid:'bob'}),{aries:{tema:true,trilha:false}});
 assert.deepEqual(await x.service.direitos({token:bob,uid:'alice'}),{});
 x.setUser({localId:'alice',disabled:true,validSince:String(now-100)});
 await assert.rejects(x.service.direitos({token:alice}));
});


test('pedido só pode ser consultado pela própria conta ou operador verificado',async()=>{
 const x=setup(),alice=await token('alice'),bob=await token('bob'),admin=await token('responsavel-ficticio');
 await x.service.reservar({token:alice,orderId:id,selection:{produto:'tema',signos:['aries']}});
 assert.equal((await x.service.meuPedido({token:alice,orderId:id})).uid,'alice');
 assert.equal((await x.service.pedidoOperador({token:admin,orderId:id})).valorCentavos,300);
 await assert.rejects(x.service.meuPedido({token:bob,orderId:id,uid:'alice'}));
 await assert.rejects(x.service.pedidoOperador({token:alice,orderId:id,uidOperador:'responsavel-ficticio'}));
 await assert.rejects(x.service.pedidoOperador({token:admin,orderId:'../invalido'}));
});

test('revisão exige operador, e nunca aceita identidade por argumento',async()=>{
 const x=setup(),alice=await token('alice'),admin=await token('responsavel-ficticio');
 await x.service.reservar({token:alice,orderId:id,selection:{produto:'tema',signos:['aries']}});
 await assert.rejects(x.service.revisar({token:alice,orderId:id,motivo:'erro',operador:'responsavel-ficticio'}));
 assert.equal(await x.service.revisar({token:admin,orderId:id,motivo:'erro'}),'revisado');
});

test('operador com autenticação antiga não pode consultar nem alterar pedidos',async()=>{
 const x=setup(),alice=await token('alice'),stale=await token('responsavel-ficticio',{auth_time:now-301});
 await x.service.reservar({token:alice,orderId:id,selection:{produto:'tema',signos:['aries']}});
 for(const op of [()=>x.service.pedidoOperador({token:stale,orderId:id}),()=>x.service.conceder({token:stale,orderId:id,referencia:'pix-ficticio-123'}),()=>x.service.revisar({token:stale,orderId:id,motivo:'erro'})]) await assert.rejects(op());
 assert.equal(x.commits,0);
});
