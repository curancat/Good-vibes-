import {test} from 'node:test';
import assert from 'node:assert/strict';
import {verifyFirebaseIdToken} from '../worker-pagamentos/firebase-auth.mjs';

const pair = await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk = {...await crypto.subtle.exportKey('jwk',pair.publicKey),kid:'test-key',alg:'RS256'};
const fetcher = async () => new Response(JSON.stringify({keys:[jwk]}),{headers:{'cache-control':'public, max-age=3600'}});
const now=1700000000, project='good-vibes-8a13d';
const base = {aud:project,iss:`https://securetoken.google.com/${project}`,sub:'user-123',iat:now-1,exp:now+3600,auth_time:now-10};
const encode = o => Buffer.from(JSON.stringify(o)).toString('base64url');
async function token(claims=base, header={alg:'RS256',kid:'test-key'}, signer=pair.privateKey) {
 const message=encode(header)+'.'+encode(claims);
 const sig=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',signer,new TextEncoder().encode(message));
 return message+'.'+Buffer.from(sig).toString('base64url');
}
test('verifica assinatura e extrai UID de um ID token válido',async()=>{
 assert.deepEqual(await verifyFirebaseIdToken(await token(),project,{fetcher,now}),{uid:'user-123',authTime:now-10});
});
test('rejeita token expirado, de outro projeto e claims ausentes',async()=>{
 for (const claims of [{...base,exp:now},{...base,aud:'outro'},{...base,iss:'https://evil.example'}, {...base,sub:''}, {...base,auth_time:now+600}])
  await assert.rejects(verifyFirebaseIdToken(await token(claims),project,{fetcher,now}));
});
test('rejeita algoritmo inseguro e assinatura adulterada',async()=>{
 await assert.rejects(verifyFirebaseIdToken(await token(base,{alg:'none',kid:'test-key'}),project,{fetcher,now}));
 const other = await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
 await assert.rejects(verifyFirebaseIdToken(await token(base,undefined,other.privateKey),project,{fetcher,now}));
});
