import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {cotarEconomiaPreparacao} from '../worker-pagamentos/catalogo-economia-preparacao.mjs';
const candidate=JSON.parse(readFileSync('worker-pagamentos/catalogo-materiais-candidato.json','utf8'));
const window={};vm.runInNewContext(readFileSync('js/economy-data.js','utf8'),{window});
const eligible=[...window.GV_ECO.RAW_MATERIALS,...window.GV_ECO.REFINED_MATERIALS].filter(x=>x&&typeof x.id==='string'&&/^[\p{L}\p{N}_-]{1,64}$/u.test(x.id)&&typeof x.name==='string'&&!x.weapon&&!x.unique&&Number.isSafeInteger(x.price)&&x.price>0);
const faixa=n=>n<=20?5:n<=75?10:n<=200?15:20;
test('catálogo candidato reproduz itens e faixas de referência, sem armas ou duplicatas',()=>{
 assert.equal(candidate.disponivelParaCompra,false);
 assert.equal(candidate.materiais.length,eligible.length);
 assert.equal(new Set(candidate.materiais.map(x=>x.id)).size,eligible.length);
 for(const [i,item] of eligible.entries()) assert.deepEqual(candidate.materiais[i],{id:item.id,nome:item.name,referenciaGold:item.price,valorCentavos:faixa(item.price)});
 assert.deepEqual([20,21,75,76,200,201].map(faixa),[5,10,10,15,15,20]);
});
test('nenhum material candidato habilita a cotação de preparação',()=>{
 for(const item of candidate.materiais) assert.throws(()=>cotarEconomiaPreparacao([{produto:'material',materialId:item.id,quantidade:1}]),/Material inválido/);
});
