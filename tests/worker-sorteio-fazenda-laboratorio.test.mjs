import {test} from 'node:test';import assert from 'node:assert/strict';
import {criarSorteioFazendaLaboratorio as criar} from '../worker-pagamentos/sorteio-fazenda-laboratorio.mjs';
const plantioId='93d092db-33bd-4cd9-92f8-9da1b9b10f7d';
test('sorteio do mesmo plantio é estável e limitado',async()=>{const key=new Uint8Array(32).fill(42),a=criar(key),b=criar(key),x=await a({uid:'alice',plantioId});assert.ok(x>=0&&x<1);assert.equal(await b({uid:'alice',plantioId}),x);});
test('rejeita chave e identidade inválidas',async()=>{assert.throws(()=>criar(new Uint8Array(4)));const a=criar(new Uint8Array(32));await assert.rejects(a({uid:'../alice',plantioId}));await assert.rejects(a({uid:'alice',plantioId:'externo'}));});
