import {test} from 'node:test';
import assert from 'node:assert/strict';
import {testarSessao,iniciarSessao,transporteRestrito} from '../tools/testar-sessao-real.mjs';

const project='fanfic-283fd', now=Math.floor(Date.now()/1000);
const pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk={...await crypto.subtle.exportKey('jwk',pair.publicKey),kid:'test-real-cli',alg:'RS256'};
const enc=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
async function token() {
 const message=`${enc({alg:'RS256',kid:jwk.kid})}.${enc({aud:project,iss:`https://securetoken.google.com/${project}`,sub:'conta-ficticia',iat:now-5,auth_time:now-5,exp:now+3600})}`;
 const sig=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,new TextEncoder().encode(message));
 return `${message}.${Buffer.from(sig).toString('base64url')}`;
}
const data={apiKey:'chave-ficticia',email:'ficticio@example.invalid',password:'senha-ficticia'};
test('usa o verificador real com dependências de rede simuladas e não retorna dados da conta',async()=>{
 const idToken=await token(),seen=[];
 const fetcher=transporteRestrito(async(url,opts)=>{
  seen.push({url,opts});assert.equal(opts.redirect,'error');
  if(url.includes('signInWithPassword')) return Response.json({idToken});
  if(url.includes('accounts:lookup')) return Response.json({users:[{localId:'conta-ficticia',disabled:false,validSince:String(now-10)}]});
  return Response.json({keys:[jwk]});
 });
 assert.equal(await testarSessao({...data,fetcher}),'verificacao_aprovada');
 assert.equal(seen.length,3);assert.ok(seen.every(({url})=>!url.includes(idToken)&&!url.includes(data.password)&&!url.includes(data.email)));
});
test('falha sem divulgar detalhes em erro de entrada ou verificação',async()=>{
 assert.equal(await testarSessao({...data,fetcher:async()=>new Response('',{status:400})}),'entrada_recusada');
 assert.equal(await testarSessao({...data,fetcher:async()=>{throw Error('senha-ficticia');}}),'entrada_indisponivel');
 assert.equal(await testarSessao({...data,fetcher:async()=>Response.json({idToken:'invalido'})}),'sessao_invalida');
});
test('restringe rede a endpoints autorizados e proíbe redirecionamentos',async()=>{
 let calls=0;const fetcher=transporteRestrito(async()=>{calls++;return new Response();});
 for(const url of ['https://example.invalid/v1/accounts:lookup?key=x','https://identitytoolkit.googleapis.com/v1/accounts:delete?key=x','https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=x&extra=1']) await assert.rejects(fetcher(url,{method:'POST'}));
 assert.equal(calls,0);
});

test('reutiliza a mesma sessão e rejeita conta desativada sem expor o token',async()=>{
 const idToken=await token();let disabled=false;
 const fetcher=transporteRestrito(async(url)=>{
  if(url.includes('signInWithPassword')) return Response.json({idToken});
  if(url.includes('accounts:lookup')) return disabled?Response.json({error:{message:'USER_DISABLED'}},{status:400}):Response.json({users:[{localId:'conta-ficticia',disabled:false,validSince:String(now-10)}]});
  return Response.json({keys:[jwk]});
 });
 const session=await iniciarSessao({...data,fetcher});
 assert.equal(session.resultado,'verificacao_aprovada');
 assert.deepEqual(Object.keys(session).sort(),['resultado','verificar']);
 disabled=true;
 assert.equal(await session.verificar(),'sessao_invalida');
});
