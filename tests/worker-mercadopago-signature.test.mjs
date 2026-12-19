import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verifyOrderNotification } from '../worker-pagamentos/mercadopago-signature.mjs';
const secret = 'chave-de-teste-ficticia';
const dataId = 'ORD123ABC', requestId = 'request-123', ts = '1700000000';
const key = await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
const mac = await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(`id:ord123abc;request-id:${requestId};ts:${ts};`));
const signature = `ts=${ts},v1=${Buffer.from(mac).toString('hex')}`;
test('aceita assinatura válida e normaliza ID alfanumérico',async()=>{
 assert.equal(await verifyOrderNotification({secret,signature,requestId,dataId}),true);
});
test('rejeita assinatura falsa, dados trocados e cabeçalhos ambíguos',async()=>{
 for (const change of [{secret:'outra'}, {dataId:'ORD999'}, {requestId:'outro'}, {signature:signature+',ts=42'}, {signature:'ts=1,v1=123'}, {signature:''}, {requestId:''}])
  assert.equal(await verifyOrderNotification({secret,signature,requestId,dataId,...change}),false);
});
