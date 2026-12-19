import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync('index.html','utf8'),app=readFileSync('js/app.js','utf8'),sw=readFileSync('sw.js','utf8');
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
