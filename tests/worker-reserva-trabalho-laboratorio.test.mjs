import {test} from 'node:test';
import assert from 'node:assert/strict';
import {criarReservaTrabalhoLaboratorio} from '../worker-pagamentos/reserva-trabalho-laboratorio.mjs';
const base={projectId:'demo-good-vibes-rules',db:{app:{options:{projectId:'demo-good-vibes-rules'}}},doc:()=>{throw Error('não deve ler');},runTransaction:()=>{throw Error('não deve gravar');},autorizar:async()=>({uid:'alice'}),now:()=>1700000000000,gerarId:()=> '93d092db-33bd-4cd9-92f8-9da1b9b10f7d',jobs:[{id:'freelancer'}]};
test('bloqueia configuração incompatível com laboratório',()=>{
 for(const patch of [{projectId:'good-vibes-8a13d'},{db:{}},{jobs:[]},{jobs:[{id:'a'},{id:'a'}]},{gerarId:null}])assert.throws(()=>criarReservaTrabalhoLaboratorio({...base,...patch}));
});
test('usuário, trabalho e autenticação inválidos não acessam persistência',async()=>{
 const reservar=criarReservaTrabalhoLaboratorio(base);
 for(const patch of [{uid:'bob'},{uid:'../alice'},{jobId:'fora'}])await assert.rejects(reservar({token:'ficticio',uid:'alice',jobId:'freelancer',...patch}));
});
