import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync('index.html','utf8'),app=readFileSync('js/app.js','utf8'),sw=readFileSync('sw.js','utf8');
test('prévia administrativa é uma janela dentro do GV, claramente fictícia',()=>{
 assert.match(app,/id: 'admin-preview'.*Admin · prévia/);assert.match(html,/id="app-admin-preview" data-app="admin-preview"/);
 assert.match(html,/A administração real exigirá autorização no servidor/);assert.match(html,/não faz login, não consulta pagamentos nem acessa contas reais/);
 for(const id of ['admin-tab-pedido','admin-tab-conferencia','admin-tab-historico','admin-confirm','admin-history'])assert.equal((html.match(new RegExp(`id="${id}"`,'g'))||[]).length,1);
 for(const path of ['css/admin-loja-laboratorio.css','js/admin-loja-laboratorio.mjs','js/loja-admin-carrinho-laboratorio.mjs','js/loja-admin-visibilidade.mjs'])assert.ok(sw.includes(`'./${path}'`));
 assert.match(html,/src="js\/admin-loja-laboratorio.mjs"/);
});
test('navegar à página auxiliar não substitui a página inicial offline',async()=>{
 const handlers={},puts=[],matchCalls=[];let shouldFail=false,networkOk=true;
 const fakeCache={put:async(key,value)=>{puts.push([key,value]);}};
 const self={registration:{scope:'https://exemplo.test/Good-vibes-/'},addEventListener:(name,handler)=>{handlers[name]=handler;}};
 const caches={open:async()=>fakeCache,match:async key=>{matchCalls.push(key);return key==='./index.html'?{fallback:true}:undefined;}};
 const response=()=>({ok:networkOk,clone(){return {cloned:true};}});
 vm.runInNewContext(sw,{self,caches,URL,Response,fetch:async()=>{if(shouldFail)throw Error('offline');return response();}});
 async function visit(path){const waits=[];let result;const request={method:'GET',mode:'navigate',url:`https://exemplo.test/Good-vibes-/${path}`};handlers.fetch({request,waitUntil:p=>waits.push(p),respondWith:p=>{result=p;}});const res=await result;await Promise.all(waits);return res;}
 await visit('tools/admin-loja-laboratorio.html');assert.equal(puts.length,0);
 await visit('index.html');assert.equal(puts.length,1);assert.equal(puts[0][0],'./index.html');
 networkOk=false;await visit('');assert.equal(puts.length,1);
 shouldFail=true;const root=await visit('');assert.equal(root.fallback,true);const other=await visit('tools/admin-loja-laboratorio.html');assert.equal(other.type,'error');assert.notEqual(matchCalls.at(-1),'./index.html');
});
