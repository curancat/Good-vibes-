import {test} from 'node:test';
import assert from 'node:assert/strict';
import {consultarCredencial} from '../tools/testar-credencial-mercadopago.mjs';

test('faz apenas consulta de leitura com token no cabeçalho e bloqueia redirecionamento',async()=>{
 let count=0;
 const result=await consultarCredencial('token-ficticio',async(url,options)=>{
  count++;assert.equal(url,'https://api.mercadolibre.com/users/me');
  assert.equal(options.method,'GET');assert.equal(options.redirect,'error');
  assert.equal(options.headers.Authorization,'Bearer token-ficticio');
  assert.ok(!url.includes('token-ficticio'));
  return new Response('dados sensíveis fictícios',{status:200});
 });
 assert.equal(result,'consulta_permitida');assert.equal(count,1);
});
test('erros são genéricos e não expõem token nem resposta',async()=>{
 for(const [status,expected] of [[401,'consulta_recusada'],[403,'consulta_recusada'],[500,'consulta_indisponivel']])
  assert.equal(await consultarCredencial('token-ficticio',async()=>new Response('segredo',{status})),expected);
 assert.equal(await consultarCredencial('token-ficticio',async()=>{throw Error('token-ficticio');}),'consulta_indisponivel');
 let called=false;
 assert.equal(await consultarCredencial('invalido\n',async()=>{called=true;}),'credencial_invalida');
 assert.equal(called,false);
});
