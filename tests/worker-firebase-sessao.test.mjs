import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SessaoInvalida} from '../worker-pagamentos/firebase-auth.mjs';
import {verificarSessaoFirebase} from '../worker-pagamentos/firebase-sessao.mjs';
const now=1700000000,projectId='demo-good-vibes-lab',apiKey='chave-ficticia';
const pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk={...await crypto.subtle.exportKey('jwk',pair.publicKey),kid:'sessao-test-key',alg:'RS256'};
const enc=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
async function token(claims={}) {
 const message=`${enc({alg:'RS256',kid:jwk.kid})}.${enc({aud:projectId,iss:`https://securetoken.google.com/${projectId}`,sub:'alice',iat:now-1,exp:now+600,auth_time:now-100,...claims})}`;
 const sig=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,new TextEncoder().encode(message));
 return `${message}.${Buffer.from(sig).toString('base64url')}`;
}
function mock(user, observed=[]) {return async(url,options)=>{
 observed.push(url);
 if(url.startsWith('https://www.googleapis.com/service_accounts/')) return Response.json({keys:[jwk]});
 assert.equal(url,`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${apiKey}`);
 assert.equal(options.method,'POST');assert.equal(options.redirect,'error');assert.ok(JSON.parse(options.body).idToken);
 return Response.json({users:[user]});
};}
const good={localId:'alice',disabled:false,validSince:String(now-100)};
test('verifica assinatura e sessão ativa sem expor ID token na URL',async()=>{
 const observed=[],idToken=await token();
 assert.deepEqual(await verificarSessaoFirebase({idToken,projectId,apiKey,fetcher:mock(good,observed),now}),{uid:'alice',authTime:now-100});
 assert.ok(observed.every(url=>!url.includes(idToken)));
});
test('rejeita contas desativadas, revogadas, de outro UID ou com campos ausentes',async()=>{
 for(const user of [{...good,disabled:true},{...good,validSince:String(now-99)},{...good,localId:'bob'},{localId:'alice',disabled:false},{...good,disabled:undefined},{...good,validSince:'abc'}]) {
  await assert.rejects(verificarSessaoFirebase({idToken:await token(),projectId,apiKey,fetcher:mock(user),now}));
 }
});
test('não consulta a conta se a assinatura ou o projeto forem inválidos',async()=>{
 let lookup=0;
 const fetcher=async(url)=>{if(url.includes('accounts:lookup'))lookup++;return Response.json({keys:[jwk]});};
 await assert.rejects(verificarSessaoFirebase({idToken:await token({aud:'outro-projeto'}),projectId,apiKey,fetcher,now}));
 assert.equal(lookup,0);
});
test('serviço indisponível não permite acesso',async()=>{
 const fetcher=async url=>url.includes('accounts:lookup')?new Response('',{status:503}):Response.json({keys:[jwk]});
 await assert.rejects(verificarSessaoFirebase({idToken:await token(),projectId,apiKey,fetcher,now}),{message:'Verificação de sessão indisponível'});
});

test('classifica revogação e conta desativada sem confundir falhas de serviço ou dados incompletos',async()=>{
 const idToken=await token();
 for(const user of [{localId:'alice',disabled:true},{...good,validSince:String(now-99)}])
  await assert.rejects(verificarSessaoFirebase({idToken,projectId,apiKey,fetcher:mock(user),now}),SessaoInvalida);
 for(const user of [{...good,disabled:undefined},{...good,validSince:undefined},{...good,localId:'outro'}])
  await assert.rejects(verificarSessaoFirebase({idToken,projectId,apiKey,fetcher:mock(user),now}),err=>!(err instanceof SessaoInvalida));
});

test('lookup 400 USER_DISABLED ou TOKEN_EXPIRED invalida sessão; outros erros continuam indisponíveis',async()=>{
 const idToken=await token();
 const fake=(status,body)=>async url=>url.includes('accounts:lookup')?new Response(body,{status,headers:{'content-type':'application/json'}}):Response.json({keys:[jwk]});
 const input={idToken,projectId,apiKey,now};
 for(const message of ['USER_DISABLED','TOKEN_EXPIRED'])
  await assert.rejects(verificarSessaoFirebase({...input,fetcher:fake(400,JSON.stringify({error:{message}}))}),SessaoInvalida);
 for(const [status,body] of [[400,JSON.stringify({error:{message:'QUOTA_EXCEEDED'}})],[503,JSON.stringify({error:{message:'USER_DISABLED'}})],[503,JSON.stringify({error:{message:'TOKEN_EXPIRED'}})],[400,'{'],[400,JSON.stringify({error:{message:'USER_DISABLED detalhes privados'}})]])
  await assert.rejects(verificarSessaoFirebase({...input,fetcher:fake(status,body)}),error=>!(error instanceof SessaoInvalida) && error.message==='Verificação de sessão indisponível');
});
