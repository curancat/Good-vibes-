/** Comparação offline com o SDK oficial; nenhum segredo ou API real é usado. */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {WebhookSignatureValidator} from 'mercadopago';
import {verifyOrderNotification} from '../../worker-pagamentos/mercadopago-signature.mjs';

const secret='segredo-ficticio-de-teste',requestId='request-123',ts='1700000000';
function sign(dataId,request=requestId,time=ts) {
 const manifest=`id:${dataId};request-id:${request};ts:${time};`;
 return `ts=${time},v1=${createHmac('sha256',secret).update(manifest).digest('hex')}`;
}
function sdkAccepts({signature,dataId,request=requestId,key=secret}) {
 try {WebhookSignatureValidator.validate({xSignature:signature,xRequestId:request,dataId,secret:key});return true;}
 catch {return false;}
}
test('SDK e Worker concordam com assinatura válida após normalização alfanumérica documentada',async()=>{
 const rawId='ORD123ABC', normalized=rawId.toLowerCase(),signature=sign(normalized);
 // A versão fixada do SDK usa o valor fornecido; o chamador normaliza o ID.
 assert.equal(sdkAccepts({signature,dataId:normalized}),true);
 assert.equal(await verifyOrderNotification({secret,signature,requestId,dataId:rawId}),true);
 assert.equal(sdkAccepts({signature,dataId:rawId}),false);
});
test('SDK e Worker rejeitam assinatura trocada; Worker é conservador em cabeçalhos duplicados',async()=>{
 const dataId='ord123abc',signature=sign(dataId);
 assert.equal(sdkAccepts({signature,dataId,key:'segredo-incorreto'}),false);
 assert.equal(await verifyOrderNotification({secret:'segredo-incorreto',signature,requestId,dataId}),false);
 const duplicated=`ts=1,${signature}`;
 assert.equal(sdkAccepts({signature:duplicated,dataId}),true);
 assert.equal(await verifyOrderNotification({secret,signature:duplicated,requestId,dataId}),false);
});
test('para ID com hífen preserva exatamente o valor',async()=>{
 const dataId='ORD-ABC',signature=sign(dataId);
 assert.equal(sdkAccepts({signature,dataId}),true);
 assert.equal(await verifyOrderNotification({secret,signature,requestId,dataId}),true);
});
test('não presume unidade do timestamp: diferença entre documentação e tolerância opcional do SDK',async()=>{
 const dataId='ord123abc', seconds='1700000000', milliseconds='1700000000000', now=()=>1700000000000;
 for(const time of [seconds,milliseconds]) {
  const signature=sign(dataId,requestId,time);
  assert.equal(await verifyOrderNotification({secret,signature,requestId,dataId}),true);
  assert.equal(sdkAccepts({signature,dataId}),true);
 }
 const options={xRequestId:requestId,dataId,secret,toleranceSeconds:300,now};
 assert.doesNotThrow(()=>WebhookSignatureValidator.validate({...options,xSignature:sign(dataId,requestId,seconds)}));
 assert.throws(()=>WebhookSignatureValidator.validate({...options,xSignature:sign(dataId,requestId,milliseconds)}));
});
