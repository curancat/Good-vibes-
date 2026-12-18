import {test} from 'node:test';
import assert from 'node:assert/strict';
import {lerJsonLimitado} from '../worker-pagamentos/leitura-json-limitada.mjs';
test('interrompe leitura lenta mesmo se cancelamento não resolver',async()=>{
 let cancelado=false;const body=new ReadableStream({pull(){return new Promise(()=>{});},cancel(){cancelado=true;return new Promise(()=>{});}});
 const request=new Request('https://example.test/',{method:'POST',headers:{'content-type':'application/json'},body,duplex:'half'});
 await assert.rejects(lerJsonLimitado(request,20),/body_timeout/);assert.equal(cancelado,true);
});
test('conta bytes, recusa UTF-8 inválido e aceita JSON em fragmentos',async()=>{
 const stream=parts=>new ReadableStream({start(c){for(const p of parts)c.enqueue(p);c.close();}}),enc=new TextEncoder();
 const make=body=>new Request('https://example.test/',{method:'POST',headers:{'content-type':'application/json; charset=utf-8'},body,duplex:'half'});
 assert.deepEqual(await lerJsonLimitado(make(stream([enc.encode('{"nome":'),enc.encode('"Áries"}')])),100),{nome:'Áries'});
 await assert.rejects(lerJsonLimitado(make(stream([new Uint8Array([0xc3,0x28])])),100));
 await assert.rejects(lerJsonLimitado(make(stream([enc.encode('é'.repeat(2049))])),100),/body_size/);
});
