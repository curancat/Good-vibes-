import {test} from 'node:test';
import assert from 'node:assert/strict';
import {avaliarOrder,consultarOrder} from '../worker-pagamentos/confirmacao.mjs';
const saved={uid:'u123',orderId:'93d092db-33bd-4cd9-92f8-9da1b9b10f7d',valorCentavos:400,moeda:'BRL'};
const provider={id:'ORDTST123',external_reference:saved.orderId,user_id:'12345',integration_data:{application_id:'67890'},live_mode:false,currency:'BRL',type:'online',processing_mode:'manual',total_amount:'4.00',total_paid_amount:'4.00',status:'processed',status_detail:'accredited',transactions:{payments:[{status:'processed',status_detail:'accredited',paid_amount:'4.00'}]}};
const params={provider,saved,expectedProviderId:'ORDTST123',expectedSellerId:'12345',expectedApplicationId:'67890',expectedLiveMode:false};
test('reconhece apenas valor integral efetivamente creditado',()=>{
 assert.deepEqual(avaliarOrder(params),{resultado:'confirmado',uid:'u123',orderId:saved.orderId});
 for (const change of [{status:'action_required',status_detail:'waiting_transfer'}, {status:'processing',status_detail:'in_process'}]) assert.equal(avaliarOrder({...params,provider:{...provider,...change}}).resultado,'pendente');
 for (const change of [{status:'refunded',status_detail:'refunded'}, {status:'processed',status_detail:'partially_refunded'}, {status:'charged_back'}]) assert.equal(avaliarOrder({...params,provider:{...provider,...change}}).resultado,'revisao');
});
test('rejeita valores, conta, ambiente, referência e transações divergentes',()=>{
 const cases=[{total_amount:'0.04'},{total_amount:'4.001'},{total_paid_amount:'3.99'},{user_id:'222'},{integration_data:{application_id:'99999'}},{integration_data:{}},{integration_data:{application_id:67890}},{external_reference:'errada'},{live_mode:true},{currency:'USD'},{transactions:{payments:[]}},{transactions:{payments:[{status:'action_required',status_detail:'waiting_transfer',paid_amount:'4.00'}]}}];
 for (const change of cases) assert.equal(avaliarOrder({...params,provider:{...provider,...change}}).resultado,'inconsistente');
});
test('consulta somente endpoint oficial e não aceita ID devolvido diferente',async()=>{
 let called=0;
 const fetcher=async(url,options)=>{called++; assert.equal(url,'https://api.mercadopago.com/v1/orders/ORDTST123'); assert.equal(options.headers.Authorization,'Bearer ficticio'); assert.equal(options.redirect,'error'); return Response.json(provider);};
 assert.equal((await consultarOrder({providerId:'ORDTST123',accessToken:'ficticio'},fetcher)).id,'ORDTST123');
 await assert.rejects(consultarOrder({providerId:'../rota',accessToken:'ficticio'},fetcher));
 await assert.rejects(consultarOrder({providerId:'ORDTST123',accessToken:'ficticio'},async()=>Response.json({...provider,id:'ORDOUTRO'})));
 assert.equal(called,1);
});

test('exemplo sem informação confiável de ambiente não libera compra',()=>{
 // Campos ilustrativos da documentação não provam se a resposta GET identifica
 // de modo confiável o ambiente. A ausência de live_mode precisa falhar fechada.
 const {live_mode, ...documentedShape}=provider;
 assert.equal(avaliarOrder({...params,provider:documentedShape}).resultado,'inconsistente');
});

test('Order automática de Pix não é confundida com Checkout Pro manual',()=>{
 // A simulação direta de Pix documentada pertence ao Checkout Transparente.
 // Mesmo com valor e status fictícios válidos, não deve habilitar o fluxo Pro.
 const automatic={...provider,processing_mode:'automatic',transactions:{payments:[{status:'processed',status_detail:'accredited',paid_amount:'4.00',payment_method:{id:'pix',type:'bank_transfer'}}]}};
 assert.equal(avaliarOrder({...params,provider:automatic}).resultado,'inconsistente');
});

test('identificador da aplicação deve estar configurado e corresponder ao retorno consultado',()=>{
 assert.equal(avaliarOrder({...params,expectedApplicationId:undefined}).resultado,'inconsistente');
 assert.equal(avaliarOrder({...params,expectedApplicationId:'abc'}).resultado,'inconsistente');
 assert.equal(avaliarOrder({...params,provider:{...provider,integration_data:{application_id:'99999'}}}).resultado,'inconsistente');
});

test('reembolsos e contestações exigem revisão mesmo com status creditado',()=>{
 for(const field of ['refunds','chargebacks']) {
  assert.equal(avaliarOrder({...params,provider:{...provider,transactions:{...provider.transactions,[field]:[{status:'in_process'}]}}}).resultado,'revisao');
  assert.equal(avaliarOrder({...params,provider:{...provider,transactions:{...provider.transactions,[field]:[]}}}).resultado,'confirmado');
  assert.equal(avaliarOrder({...params,provider:{...provider,transactions:{...provider.transactions,[field]:{}}}}).resultado,'inconsistente');
 }
});
