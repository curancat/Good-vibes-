import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {consultarOrderTeste} from '../tools/consultar-order-teste.mjs';
const id='93d092db-33bd-4cd9-92f8-9da1b9b10f7d',providerId='ORDficticio';
async function fixture(fn){const dir=await mkdtemp(join(tmpdir(),'gv-order-consulta-'));try{await fn(join(dir,'estado.jsonl'));}finally{await rm(dir,{recursive:true,force:true});}}
async function save(path){await writeFile(path,JSON.stringify({fase:'iniciada',orderId:id,produto:'tema',valorCentavos:300})+'\n'+JSON.stringify({fase:'criada',providerOrderId:providerId,checkoutUrl:'https://www.mercadopago.com.br/checkout/ficticio'})+'\n');}
test('consulta apenas Order registrada e retorna resumo sem informações privadas',()=>fixture(async statePath=>{
 await save(statePath);let calls=0;
 const fetcher=async(url,opts)=>{calls++;assert.equal(url,`https://api.mercadopago.com/v1/orders/${providerId}`);assert.equal(opts.redirect,'error');assert.equal(opts.method,'GET');assert.equal(opts.headers.Authorization,'Bearer token-ficticio');return Response.json({id:providerId,external_reference:id,status:'action_required',total_amount:'3.00',currency:'BRL',processing_mode:'manual',integration_data:{application_id:'555'},secret:'informacao-privada'});};
 const result=await consultarOrderTeste({statePath,token:'token-ficticio',fetcher});
 assert.deepEqual(result,{resultado:'consulta_concluida',status:'action_required',detalhe_order:'ausente',total_pago:'ausente',pagamentos:'ausente',estado_pagamento:'ausente',detalhe_pagamento:'ausente',valor_pago:'ausente',reembolsos:'ausente',contestacoes:'ausente',live_mode:'ausente',application_id:'texto',referencia:'confere',valor:'confere',moeda:'BRL',processamento:'manual'});
 assert.equal(calls,1);assert.doesNotMatch(JSON.stringify(result),/token-ficticio|informacao-privada|555|ORDficticio/);
}));
test('rejeita registro inválido e falhas sem fazer alterações ou expor detalhes',()=>fixture(async statePath=>{
 let calls=0;const fetcher=async()=>{calls++;throw Error('dado-privado');};
 assert.deepEqual(await consultarOrderTeste({statePath,token:'token-ficticio',fetcher}),{resultado:'registro_indisponivel'});
 await writeFile(statePath,'{}\n');assert.deepEqual(await consultarOrderTeste({statePath,token:'token-ficticio',fetcher}),{resultado:'registro_invalido'});assert.equal(calls,0);
 await save(statePath);assert.deepEqual(await consultarOrderTeste({statePath,token:'token-ficticio',fetcher}),{resultado:'consulta_nao_concluida'});assert.equal(calls,1);
}));

test('sinaliza detalhes de crédito sem presumir aprovação ou revelar dados',()=>fixture(async statePath=>{
 await save(statePath);
 const fetcher=async()=>Response.json({id:providerId,external_reference:id,status:'processed',status_detail:'accredited',total_paid_amount:'3.00',transactions:{payments:[{status:'processed',status_detail:'accredited',paid_amount:'3.00',personal:'privado'}],refunds:[],chargebacks:[]}});
 const result=await consultarOrderTeste({statePath,token:'token-ficticio',fetcher});
 assert.equal(result.detalhe_order,'accredited');assert.equal(result.total_pago,'confere');assert.equal(result.pagamentos,'um');
 assert.equal(result.estado_pagamento,'processed');assert.equal(result.detalhe_pagamento,'accredited');assert.equal(result.valor_pago,'confere');
 assert.equal(result.reembolsos,'vazia');assert.equal(result.contestacoes,'vazia');assert.doesNotMatch(JSON.stringify(result),/privado|token-ficticio/);
}));
