import {test} from 'node:test';
import assert from 'node:assert/strict';
import {criarTrabalhoTransacaoLaboratorio} from '../worker-pagamentos/trabalho-transacao-laboratorio.mjs';
const opts={projectId:'demo-good-vibes-rules',db:{app:{options:{projectId:'demo-good-vibes-rules'}}},doc:()=>{throw Error('não deve acessar');},runTransaction:()=>{throw Error('não deve gravar');},autorizar:async()=>({uid:'alice'}),now:()=>1700000000000,segredoSorteio:new Uint8Array(32).fill(42),jobs:[],effectCaps:{}};
test('rejeita projeto real e dependências incorretas',()=>{
 for(const config of [{...opts,projectId:'good-vibes-8a13d'},{...opts,projectId:'demo-'},{...opts,autorizar:null},{...opts,segredoSorteio:new Uint8Array(10)},{...opts,db:{app:{options:{projectId:'good-vibes-8a13d'}}}},{...opts,db:{}}])assert.throws(()=>criarTrabalhoTransacaoLaboratorio(config));
});
test('rejeita identidade e parâmetros inválidos antes de acessar armazenamento',async()=>{
 const work=criarTrabalhoTransacaoLaboratorio(opts),base={token:'ficticio',uid:'alice',jobId:'freelancer',operacaoId:'93d092db-33bd-4cd9-92f8-9da1b9b10f7d'};
 for(const patch of [{uid:'bob'},{uid:'../alice'},{jobId:'../x'},{operacaoId:'outro'}])await assert.rejects(work({...base,...patch}));
});

test('retentativas internas preservam sorteios e plano, sem permitir novo sorteio',async()=>{
 const caps=Object.fromEntries(['work_pay','work_cd','work_bonus','work_double','garnish_cut'].map(x=>[x,{cap:1}]));
 const account={gold:10,inv:{},jobCd:{},buffs:[],wateringCan:{water:3,max:8},congelado:false,emprestimo:null};
 const results=[],writes=[];
 const work=criarTrabalhoTransacaoLaboratorio({...opts,jobs:[{id:'freelancer',name:'Trabalho fictício',goldMin:10,goldMax:20,cdMinutes:5}],effectCaps:caps,
  doc:(_db,col)=>col,runTransaction:async(_db,fn)=>{
   for(let attempt=0;attempt<2;attempt++){
    const staged=[];const tx={get:async ref=>ref==='laboratorio_trabalho_recibos'?{exists:()=>false}:{exists:()=>true,data:()=>structuredClone(ref==='laboratorio_trabalho_reservas'?{uid:'alice',jobId:'freelancer',operacaoId:'93d092db-33bd-4cd9-92f8-9da1b9b10f7d',status:'pendente',criadoEm:1}:ref==='laboratorio_trabalho_ids'?{uid:'alice',jobId:'freelancer'}:account)},update:(_ref,data)=>staged.push(data),set:(_ref,data)=>staged.push(data),delete:ref=>staged.push(ref)};
    results.push(await fn(tx));writes.push(staged);
   }
   return results[1];
  }});
 const result=await work({token:'ficticio',uid:'alice',jobId:'freelancer',operacaoId:'93d092db-33bd-4cd9-92f8-9da1b9b10f7d'});
 assert.deepEqual(results[0],results[1]);assert.deepEqual(writes[0],writes[1]);assert.ok(result.ganho>=10&&result.ganho<=20);
});

test('falha antes de gravar não altera o sorteio da mesma operação reenviada',async()=>{
 const caps=Object.fromEntries(['work_pay','work_cd','work_bonus','work_double','garnish_cut'].map(x=>[x,{cap:1}]));
 const account={gold:10,inv:{},jobCd:{},buffs:[],wateringCan:{water:3,max:8},congelado:false,emprestimo:null};
 const proposals=[];let first=true;
 const work=criarTrabalhoTransacaoLaboratorio({...opts,jobs:[{id:'freelancer',name:'Fictício',goldMin:10,goldMax:100,cdMinutes:5}],effectCaps:caps,doc:(_db,col)=>col,runTransaction:async(_db,fn)=>{
  const tx={get:async ref=>ref==='laboratorio_trabalho_recibos'?{exists:()=>false}:{exists:()=>true,data:()=>structuredClone(ref==='laboratorio_trabalho_reservas'?{uid:'alice',jobId:'freelancer',operacaoId:'93d092db-33bd-4cd9-92f8-9da1b9b10f7d',status:'pendente',criadoEm:1}:ref==='laboratorio_trabalho_ids'?{uid:'alice',jobId:'freelancer'}:account)},update:()=>{},set:()=>{},delete:()=>{}};
  const value=await fn(tx);proposals.push(value);if(first){first=false;throw Error('falha antes do commit');}return value;
 }});
 const args={token:'ficticio',uid:'alice',jobId:'freelancer',operacaoId:'93d092db-33bd-4cd9-92f8-9da1b9b10f7d'};
 await assert.rejects(work(args),/falha antes do commit/);assert.deepEqual(await work(args),proposals[0]);
});
