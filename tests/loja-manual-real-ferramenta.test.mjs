import {test} from 'node:test';
import assert from 'node:assert/strict';
import {executarDiagnostico,transporteTesteManual} from '../tools/testar-loja-manual-real.mjs';
const root='/v1/projects/fanfic-283fd/databases/(default)/documents';
test('transporte restringe destinos e projetos e impede redirecionamento',async()=>{
 const seen=[],fetcher=transporteTesteManual(async(url,opts)=>{seen.push({url,opts});return new Response('{}');});
 await fetcher('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=ficticia',{method:'POST'});
 await fetcher(`https://firestore.googleapis.com${root}/manual_store_orders/93d092db-33bd-4cd9-92f8-9da1b9b10f7d`,{method:'GET'});
 assert.ok(seen.every(x=>x.opts.redirect==='error'));
 for(const url of ['https://example.test/','https://firestore.googleapis.com/v1/projects/good-vibes-8a13d/databases/(default)/documents:commit',`https://firestore.googleapis.com${root}/users/alice`,'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=x&token=secreto']) await assert.rejects(fetcher(url,{method:'GET'}));
});
test('sem confirmação explícita não faz autenticação ou escrita',async()=>{
 let calls=0;
 await assert.rejects(executarDiagnostico({confirmado:false,fetcher:async()=>{calls++;},getAccessToken:async()=>{calls++;}}));
 assert.equal(calls,0);
});
test('ciclo fictício não retorna token nem identificador e usa somente contas distintas',async()=>{
 const now=Math.floor(Date.now()/1000),pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
 const jwk={...await crypto.subtle.exportKey('jwk',pair.publicKey),kid:'ficticia',alg:'RS256'};
 const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
 async function token(uid){const input=`${enc({alg:'RS256',kid:'ficticia'})}.${enc({aud:'fanfic-283fd',iss:'https://securetoken.google.com/fanfic-283fd',sub:uid,iat:now-1,exp:now+600,auth_time:now-1})}`;return `${input}.${Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,new TextEncoder().encode(input))).toString('base64url')}`;}
 const tokens={alice:await token('alice'),admin:await token('admin')},documents=new Map();let version=0;
 const fetcher=transporteTesteManual(async(url,opts)=>{
  const u=new URL(url),path=u.pathname,body=opts.body?JSON.parse(opts.body):{};
  if(path.startsWith('/service_accounts/'))return Response.json({keys:[jwk]});
  if(path.endsWith('/accounts:signInWithPassword'))return Response.json({idToken:tokens[body.email]});
  if(path.endsWith('/accounts:lookup')){const uid=Object.keys(tokens).find(k=>tokens[k]===body.idToken);return Response.json({users:[{localId:uid,disabled:false,validSince:String(now-2)}]});}
  const suffix=path.slice(root.length);
  if(opts.method==='GET'){const found=documents.get(suffix);return found?Response.json(found):new Response('',{status:404});}
  if(suffix==='/manual_store_orders'){const key=`/manual_store_orders/${u.searchParams.get('documentId')}`,doc={...body,updateTime:`v${++version}`};documents.set(key,doc);return Response.json(doc);}
  if(suffix===':runQuery'){
   const uid=body.structuredQuery.where.fieldFilter.value.stringValue;
   return Response.json([...documents.entries()].filter(([key,d])=>key.startsWith('/store_grants/')&&d.fields.uid.stringValue===uid).map(([,document])=>({document})));
  }
  if(suffix===':commit'){
   for(const write of body.writes){
    if(write.delete){documents.delete(write.delete.split('/documents')[1]);continue;}
    const key=write.update.name.split('/documents')[1],existing=documents.get(key);
    const fields=write.updateMask?{...existing.fields,...write.update.fields}:write.update.fields;
    documents.set(key,{fields,updateTime:`v${++version}`});
   }
   return Response.json({writeResults:[]});
  }
  throw Error('Rota imprevista');
 });
 const args={apiKey:'ficticia',comprador:{email:'alice',password:'ficticia'},operador:{email:'admin',password:'ficticia'},getAccessToken:async()=> 'servico-ficticio',fetcher,confirmado:true};
 assert.equal(await executarDiagnostico(args),'diagnostico_aprovado');
 assert.equal([...documents.keys()].filter(k=>k.startsWith('/manual_store_reviews/')).length,1);
 await assert.rejects(executarDiagnostico({...args,operador:args.comprador}));
});
