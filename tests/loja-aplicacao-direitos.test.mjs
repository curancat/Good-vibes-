import {test} from 'node:test';
import assert from 'node:assert/strict';
import {criarAplicacaoDireitosExperimental} from '../js/loja-aplicacao-direitos-experimental.mjs';
const alice={uid:'alice'},bob={uid:'bob'};
function setup(consultar){const events=[];return {events,app:criarAplicacaoDireitosExperimental({consultar,aplicar:x=>events.push(['aplicar',x]),limpar:()=>events.push(['limpar']),onChange:()=>{}})};}
test('aplica somente tema concedido e não libera trilha separadamente',async()=>{
 const {app,events}=setup(async()=>({aries:{tema:true,trilha:false},touro:{tema:true,trilha:true}}));
 app.definirConta(alice);assert.throws(()=>app.selecionar('aries'));
 await app.atualizar();assert.throws(()=>app.selecionar('aries',{trilha:true}));assert.throws(()=>app.selecionar('peixes'));
 app.selecionar('aries');app.selecionar('touro',{trilha:true});
 assert.deepEqual(events,[['aplicar',{signo:'aries',trilha:false}],['limpar'],['aplicar',{signo:'touro',trilha:true}]]);
});
test('saída, troca de conta e falha de consulta removem apresentação',async()=>{
 let fail=false;const {app,events}=setup(async()=>{if(fail)throw Error('indisponível');return {aries:{tema:true,trilha:true}};});
 app.definirConta(alice);await app.atualizar();app.selecionar('aries',{trilha:true});app.definirConta(bob);
 assert.deepEqual(events.at(-1),['limpar']);assert.throws(()=>app.selecionar('aries'));
 await app.atualizar();app.selecionar('aries');fail=true;await app.atualizar();assert.deepEqual(events.at(-1),['limpar']);assert.equal(app.estado().status,'erro');
 assert.throws(()=>app.selecionar('aries'));app.definirConta(null);
});
test('consulta antiga não restaura item após troca de conta',async()=>{
 let resolve;const pending=new Promise(r=>resolve=r);const {app,events}=setup(()=>pending);
 app.definirConta(alice);const update=app.atualizar();app.definirConta(bob);resolve({aries:{tema:true,trilha:true}});await update;
 assert.equal(app.estado().status,'nao_carregado');assert.throws(()=>app.selecionar('aries'));assert.deepEqual(events,[]);
});
test('aplicação com falha é limpa, inclusive quando uma trilha já estava ativa',async()=>{
 const events=[];let fail=false;
 const app=criarAplicacaoDireitosExperimental({consultar:async()=>({aries:{tema:true,trilha:true}}),aplicar:()=>{events.push('aplicar');if(fail)throw Error('falha');},limpar:()=>events.push('limpar'),onChange:()=>{}});
 app.definirConta(alice);await app.atualizar();app.selecionar('aries',{trilha:true});fail=true;assert.throws(()=>app.selecionar('aries'));
 assert.deepEqual(events,['aplicar','limpar','aplicar','limpar']);
});
