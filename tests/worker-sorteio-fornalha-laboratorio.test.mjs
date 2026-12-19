import {test} from 'node:test';
import assert from 'node:assert/strict';
import {criarSorteioFornalhaLaboratorio as criar} from '../worker-pagamentos/sorteio-fornalha-laboratorio.mjs';
const id='93d092db-33bd-4cd9-92f8-9da1b9b10f7d';
test('sorteio do mesmo cozimento é estável entre chamadas e instâncias',async()=>{
 const key=new Uint8Array(32).fill(42),a=criar(key),b=criar(key);const n=await a({uid:'alice',cozimentoId:id});assert.ok(n>=0&&n<1);assert.equal(await a({uid:'alice',cozimentoId:id}),n);assert.equal(await b({uid:'alice',cozimentoId:id}),n);
});
test('valida chave, usuário e identificador do cozimento',async()=>{
 assert.throws(()=>criar(new Uint8Array(31)));const roll=criar(new Uint8Array(32));await assert.rejects(roll({uid:'alice',cozimentoId:'id-controlado'}));await assert.rejects(roll({uid:'../bob',cozimentoId:id}));
});
