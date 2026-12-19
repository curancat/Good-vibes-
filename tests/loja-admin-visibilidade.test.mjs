import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {criarControleVisibilidadeAdmin} from '../js/loja-admin-visibilidade.mjs';
test('prévia só aparece com claim booleana em sessão atual',async()=>{
 let current=null;const seen=[],controle=criarControleVisibilidadeAdmin({usuarioAtual:()=>current,onChange:value=>seen.push(value)});
 await controle.atualizar(null);assert.equal(seen.at(-1),false);
 for(const claim of [undefined,false,'true',1]){current={getIdTokenResult:async()=>({claims:{gv_store_operator:claim}})};await controle.atualizar(current);assert.equal(seen.at(-1),false);}
 current={getIdTokenResult:async()=>({claims:{gv_store_operator:true}})};await controle.atualizar(current);assert.equal(seen.at(-1),true);
 await controle.atualizar(null);assert.equal(seen.at(-1),false);
});
test('falha, troca de usuário e respostas atrasadas fecham o acesso visual',async()=>{
 let current;const seen=[],controle=criarControleVisibilidadeAdmin({usuarioAtual:()=>current,onChange:value=>seen.push(value)});
 current={getIdTokenResult:async()=>{throw Error('offline');}};await controle.atualizar(current);assert.equal(seen.at(-1),false);
 let resolve;const a={getIdTokenResult:()=>new Promise(r=>{resolve=r;})},b={getIdTokenResult:async()=>({claims:{}})};
 current=a;const pending=controle.atualizar(a);current=b;await controle.atualizar(b);resolve({claims:{gv_store_operator:true}});await pending;assert.equal(seen.at(-1),false);
 current=a;const pending2=controle.atualizar(a);current=null;await controle.atualizar(null);resolve({claims:{gv_store_operator:true}});await pending2;assert.equal(seen.at(-1),false);
});
test('filtro e navegação exigem a permissão e usuário atual; apenas exibição',()=>{
 const app=readFileSync('js/app.js','utf8'),sw=readFileSync('sw.js','utf8');
 assert.match(app,/a\.id !== 'admin-preview' \|\| \(adminPreviewPermitido && currentUser && auth\.currentUser === currentUser\)/);
 assert.match(app,/appId === 'admin-preview' && \(!adminPreviewPermitido \|\| !currentUser \|\| auth\.currentUser !== currentUser\)/);
 assert.match(app,/onIdTokenChanged\(auth/);assert.ok(sw.includes("'./js/loja-admin-visibilidade.mjs'"));
});
