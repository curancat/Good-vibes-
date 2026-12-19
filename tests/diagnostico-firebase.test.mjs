import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../tools/teste-firebase-sessao.html',import.meta.url),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
async function run(authTime,validSince) {
 const elements=Object.fromEntries(['key','email','password','result','login','lookup','clear'].map(id=>[id,{value:'',disabled:false,textContent:'',addEventListener(type,cb){this.callback=cb;}}]));
 elements.key.value='chave-ficticia';elements.email.value='teste@example.invalid';elements.password.value='senha-ficticia';
 const payload=Buffer.from(JSON.stringify({aud:'fanfic-283fd',auth_time:authTime})).toString('base64url');
 const idToken=`a.${payload}.b`;
 const fetch=async url=>({ok:true,json:async()=>url.includes('signInWithPassword')?{idToken}:{users:[{disabled:false,validSince}]}});
 vm.runInNewContext(source,{document:{getElementById:id=>elements[id]},fetch,TextDecoder,Uint8Array,atob,Set,Number,Object,JSON,Error,encodeURIComponent});
 await elements.login.callback();
 return elements.result.textContent;
}
test('diagnóstico compara horários sem expor token nem dados da conta',async()=>{
 for(const [auth,since,expected] of [[100,'101','anterior'],[100,'100','igual'],[101,'100','posterior'],[100,'x','não foi possível comparar']]) {
  const output=await run(auth,since);
  assert.ok(output.includes(expected));
  assert.doesNotMatch(output,/teste@example|senha-ficticia|chave-ficticia|\.ey/);
 }
});
