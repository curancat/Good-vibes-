import {test} from 'node:test';
import assert from 'node:assert/strict';
import {criarAutorizadorOperadorExperimental} from '../worker-pagamentos/autorizacao-operador-experimental.mjs';
test('somente sessão verificada do operador configurado é autorizada',async()=>{
 const authorize=criarAutorizadorOperadorExperimental({uidAutorizado:'operador-ficticio',now:()=>1000,verificarSessao:async token=>{
  if(token==='valido')return {uid:'operador-ficticio',authTime:900,extra:'não propagar'};
  if(token==='outro')return {uid:'outro'};
  throw Error('sessão inválida');
 }});
 assert.deepEqual(await authorize('valido'),{uid:'operador-ficticio'});
 for(const token of ['outro','inválido','']) await assert.rejects(authorize(token));
});
test('não aceita operador fornecido em entrada nem configuração inválida',()=>{
 assert.throws(()=>criarAutorizadorOperadorExperimental({uidAutorizado:'',verificarSessao:async()=>({uid:'operador-ficticio'})}));
 assert.throws(()=>criarAutorizadorOperadorExperimental({uidAutorizado:'operador-ficticio'}));
});

test('operador precisa de autenticação recente, não basta renovar token antigo',async()=>{
 let authTime=700;
 const auth=criarAutorizadorOperadorExperimental({uidAutorizado:'operador-ficticio',verificarSessao:async()=>({uid:'operador-ficticio',authTime}),now:()=>1000});
 assert.deepEqual(await auth('ficticio'),{uid:'operador-ficticio'});
 for(const time of [699,1061,undefined,'900']){authTime=time;await assert.rejects(auth('ficticio'));}
});
