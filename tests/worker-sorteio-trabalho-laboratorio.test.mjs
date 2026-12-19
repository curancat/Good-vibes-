import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {criarSorteioTrabalhoLaboratorio} from '../worker-pagamentos/sorteio-trabalho-laboratorio.mjs';
const input={uid:'alice',jobId:'freelancer',operacaoId:'93d092db-33bd-4cd9-92f8-9da1b9b10f7d'};
test('sorteio é reproduzível, separado por domínio e corresponde ao HMAC esperado',async()=>{
 const key=new Uint8Array(32).fill(42),sorteio=criarSorteioTrabalhoLaboratorio(key);
 const a=await sorteio(input),bytes=createHmac('sha256',key).update(JSON.stringify(['gv-trabalho-laboratorio-v1',input.uid,input.jobId,input.operacaoId])).digest();
 assert.deepEqual(a,[0,4,8,12].map(i=>bytes.readUInt32BE(i)/0x100000000));
 assert.deepEqual(a,await sorteio(input));assert.ok(Object.isFrozen(a));assert.ok(a.every(x=>x>=0&&x<1));
 for(const patch of [{uid:'bob'},{jobId:'minerador'},{operacaoId:'70d092db-33bd-4cd9-92f8-9da1b9b10f7d'}])assert.notDeepEqual(a,await sorteio({...input,...patch}));
 key.fill(0);assert.deepEqual(a,await sorteio(input));
});
test('não aceita segredo ausente ou muito curto',()=>{
 for(const key of [undefined,'não é chave',new Uint8Array(31),new Uint8Array(65)])assert.throws(()=>criarSorteioTrabalhoLaboratorio(key));
});
