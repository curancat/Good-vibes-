import {test} from 'node:test';
import assert from 'node:assert/strict';
import {criarAplicacaoDireitosExperimental} from '../js/loja-aplicacao-direitos-experimental.mjs';
import {criarPreferenciaExperimental} from '../js/loja-preferencia-experimental.mjs';
function setup(){
 let current={uid:'alice'},saved=null,rights={aries:{tema:true,trilha:true}};const applied=[];
 const storage={getItem:()=>saved,setItem:(_,v)=>{saved=v;},removeItem:()=>{saved=null;}};
 const app=criarAplicacaoDireitosExperimental({consultar:async()=>rights,aplicar:x=>applied.push(x),limpar:()=>applied.push(null),onChange:()=>{}});
 app.definirConta(current);
 return {app,applied,storage,pref:criarPreferenciaExperimental({storage,aplicacao:app,getCurrentUser:()=>current}),setUser:u=>{current=u;app.definirConta(u);},setRights:r=>{rights=r;},setSaved:v=>{saved=v;},getSaved:()=>saved};
}
test('restaura preferência somente após consultar direitos da mesma conta',async()=>{
 const x=setup();await x.app.atualizar();x.pref.selecionar('aries',{trilha:true});
 x.setUser(null);x.setUser({uid:'alice'});assert.equal(x.pref.restaurar(),false);
 await x.app.atualizar();assert.equal(x.pref.restaurar(),true);assert.deepEqual(x.applied.at(-1),{signo:'aries',trilha:true});
 x.setUser({uid:'bob'});await x.app.atualizar();assert.equal(x.pref.restaurar(),false);
});
test('dados locais adulterados e direitos removidos não aplicam itens',async()=>{
 const x=setup();await x.app.atualizar();x.pref.selecionar('aries',{trilha:true});
 x.setRights({aries:{tema:true,trilha:false}});await x.app.atualizar();assert.equal(x.pref.restaurar(),false);
 for(const data of ['{',JSON.stringify({uid:'alice',signo:'inexistente',trilha:true}),JSON.stringify({uid:'alice',signo:'aries',trilha:true,admin:true})]){x.setSaved(data);assert.equal(x.pref.restaurar(),false);}
});
test('falha de armazenamento não concede direito e não impede uso válido',async()=>{
 const x=setup();await x.app.atualizar();x.storage.setItem=()=>{throw Error('indisponível');};
 x.pref.selecionar('aries');assert.deepEqual(x.applied.at(-1),{signo:'aries',trilha:false});assert.equal(x.getSaved(),null);
 x.pref.esquecer();assert.equal(x.applied.at(-1),null);
});

test('não restaura com modelo de direitos de uma sessão diferente',async()=>{
 const x=setup();await x.app.atualizar();x.pref.selecionar('aries');
 x.app.definirConta({uid:'alice'});await x.app.atualizar();
 assert.equal(x.pref.restaurar(),false);assert.throws(()=>x.pref.selecionar('aries'));
});
