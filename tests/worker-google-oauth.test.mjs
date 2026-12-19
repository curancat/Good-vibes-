import {test} from 'node:test';
import assert from 'node:assert/strict';
import {criarTokenServico} from '../worker-pagamentos/google-oauth.mjs';
const email='service@demo-project.iam.gserviceaccount.com';
async function generateKeys() {
 const pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
 const bytes=await crypto.subtle.exportKey('pkcs8',pair.privateKey);
 return {publicKey:pair.publicKey,pem:`-----BEGIN PRIVATE KEY-----\n${Buffer.from(bytes).toString('base64').match(/.{1,64}/g).join('\n')}\n-----END PRIVATE KEY-----`};
}
const decode=s=>JSON.parse(Buffer.from(s,'base64url').toString('utf8'));
test('assina JWT de curta duração, limita escopo e compartilha cache entre chamadas',async()=>{
 const {publicKey,pem}=await generateKeys();let timestamp=1700000000,calls=0;
 const getToken=criarTokenServico({clientEmail:email,privateKey:pem,now:()=>timestamp,fetcher:async(url,request)=>{
  calls++;assert.equal(url,'https://oauth2.googleapis.com/token');assert.equal(request.method,'POST');assert.equal(request.redirect,'error');
  const form=new URLSearchParams(request.body);assert.equal(form.get('grant_type'),'urn:ietf:params:oauth:grant-type:jwt-bearer');
  const [head,body,sig]=form.get('assertion').split('.');
  assert.deepEqual(decode(head),{alg:'RS256',typ:'JWT'});
  assert.deepEqual(decode(body),{iss:email,scope:'https://www.googleapis.com/auth/datastore',aud:url,iat:timestamp,exp:timestamp+3600});
  assert.equal(await crypto.subtle.verify('RSASSA-PKCS1-v1_5',publicKey,Buffer.from(sig,'base64url'),new TextEncoder().encode(`${head}.${body}`)),true);
  return Response.json({access_token:`fake-token-${calls}`,token_type:'Bearer',expires_in:3600});
 }});
 assert.deepEqual(await Promise.all([getToken(),getToken(),getToken()]),['fake-token-1','fake-token-1','fake-token-1']);
 timestamp+=3539;assert.equal(await getToken(),'fake-token-1');
 timestamp++;assert.equal(await getToken(),'fake-token-2');assert.equal(calls,2);
});
test('falha fechada em erro de serviço e aceita repetição sem expor resposta',async()=>{
 const {pem}=await generateKeys();let calls=0;
 const getToken=criarTokenServico({clientEmail:email,privateKey:pem,now:()=>1700000000,fetcher:async()=>{calls++;return calls===1?Response.json({error:'segredo'}, {status:400}):Response.json({access_token:'fake',token_type:'Bearer',expires_in:120});}});
 await assert.rejects(getToken(),{message:'Autorização indisponível'});assert.equal(await getToken(),'fake');
});
test('recusa configuração e respostas inseguras',async()=>{
 const {pem}=await generateKeys();
 assert.throws(()=>criarTokenServico({clientEmail:'evil@example.com',privateKey:pem}));
 assert.throws(()=>criarTokenServico({clientEmail:email,privateKey:'invalid'}));
 for(const response of [{access_token:'x\nabc',token_type:'Bearer',expires_in:3600},{access_token:'x',token_type:'other',expires_in:3600},{access_token:'x',token_type:'Bearer',expires_in:60}]) {
  const token=criarTokenServico({clientEmail:email,privateKey:pem,now:()=>1700000000,fetcher:async()=>Response.json(response)});
  await assert.rejects(token(),{message:'Resposta de autorização inválida'});
 }
});
