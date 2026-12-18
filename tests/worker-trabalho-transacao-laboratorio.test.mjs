import {test} from 'node:test';
import assert from 'node:assert/strict';
import {criarTrabalhoTransacaoLaboratorio} from '../worker-pagamentos/trabalho-transacao-laboratorio.mjs';
const opts={projectId:'demo-good-vibes-rules',db:{},doc:()=>{throw Error('não deve acessar');},runTransaction:()=>{throw Error('não deve gravar');},autorizar:async()=>({uid:'alice'}),now:()=>1700000000000,sortear:()=>0.5,jobs:[],effectCaps:{}};
test('rejeita projeto real e dependências incorretas',()=>{
 for(const config of [{...opts,projectId:'good-vibes-8a13d'},{...opts,projectId:'demo-'},{...opts,autorizar:null}])assert.throws(()=>criarTrabalhoTransacaoLaboratorio(config));
});
test('rejeita identidade e parâmetros inválidos antes de acessar armazenamento',async()=>{
 const work=criarTrabalhoTransacaoLaboratorio(opts),base={token:'ficticio',uid:'alice',jobId:'freelancer',operacaoId:'93d092db-33bd-4cd9-92f8-9da1b9b10f7d'};
 for(const patch of [{uid:'bob'},{uid:'../alice'},{jobId:'../x'},{operacaoId:'outro'}])await assert.rejects(work({...base,...patch}));
});
