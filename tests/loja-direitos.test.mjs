import {test} from 'node:test';
import assert from 'node:assert/strict';
import {criarModeloDireitosExperimental,textoDireitosExperimental} from '../js/loja-direitos-experimental.mjs';
const alice={uid:'alice'},bob={uid:'bob'};
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};

test('apresenta apenas direitos consultados e limpa na saída',async()=>{
 const states=[];const model=criarModeloDireitosExperimental({consultar:async()=>({aries:{tema:true,trilha:false},touro:{tema:true,trilha:true}}),onChange:s=>states.push(s)});
 assert.match(textoDireitosExperimental(model.estado()),/Entre na conta/);
 model.definirConta(alice);await model.atualizar();
 assert.equal(textoDireitosExperimental(model.estado()),'Itens adquiridos: Áries: tema · Touro: tema e trilha.');
 assert.ok(Object.isFrozen(model.estado().direitos.aries));
 model.definirConta(null);assert.deepEqual(Object.keys(model.estado().direitos),[]);assert.equal(model.estado().status,'desconectado');
 assert.equal(states.at(-1).status,'desconectado');
});
test('troca de conta invalida resposta tardia, inclusive novo login com mesmo uid',async()=>{
 const pending=deferred(), model=criarModeloDireitosExperimental({consultar:()=>pending.promise,onChange:()=>{}});
 model.definirConta(alice);const running=model.atualizar();model.definirConta({uid:'alice'});
 pending.resolve({aries:{tema:true,trilha:true}});await running;
 assert.equal(model.estado().status,'nao_carregado');assert.deepEqual(Object.keys(model.estado().direitos),[]);
});
test('segunda consulta prevalece mesmo quando primeira termina depois',async()=>{
 const first=deferred(),second=deferred();let n=0;
 const model=criarModeloDireitosExperimental({consultar:()=>++n===1?first.promise:second.promise,onChange:()=>{}});
 model.definirConta(alice);const a=model.atualizar(),b=model.atualizar();second.resolve({touro:{tema:true,trilha:true}});await b;first.resolve({aries:{tema:true,trilha:false}});await a;
 assert.deepEqual(Object.keys(model.estado().direitos),['touro']);
});
test('falhas e resposta de reembolso removem estado anterior',async()=>{
 let fail=false;const model=criarModeloDireitosExperimental({consultar:async()=>{if(fail)throw Error('offline');return {aries:{tema:true,trilha:true}};},onChange:()=>{}});
 model.definirConta(alice);await model.atualizar();fail=true;await model.atualizar();
 assert.equal(model.estado().status,'erro');assert.deepEqual(Object.keys(model.estado().direitos),[]);
 model.definirConta(bob);assert.equal(model.estado().status,'nao_carregado');
});
test('retorno vazio mostra ausência de itens e entradas inválidas falham fechado',async()=>{
 let rights={};const model=criarModeloDireitosExperimental({consultar:async()=>rights,onChange:()=>{}});
 model.definirConta(alice);await model.atualizar();assert.match(textoDireitosExperimental(model.estado()),/Nenhum item/);
 rights={aries:{tema:false,trilha:true}};await model.atualizar();assert.equal(model.estado().status,'erro');assert.deepEqual(Object.keys(model.estado().direitos),[]);
 rights={inexistente:{tema:true,trilha:true}};await model.atualizar();assert.equal(model.estado().status,'erro');
});

test('nova consulta sem concessão remove item que antes aparecia',async()=>{
 let rights={aries:{tema:true,trilha:true}};
 const model=criarModeloDireitosExperimental({consultar:async()=>rights,onChange:()=>{}});
 model.definirConta(alice);await model.atualizar();assert.match(textoDireitosExperimental(model.estado()),/Áries/);
 rights={};await model.atualizar();
 assert.equal(textoDireitosExperimental(model.estado()),'Nenhum item adquirido nesta conta.');
 assert.deepEqual(Object.keys(model.estado().direitos),[]);
});
