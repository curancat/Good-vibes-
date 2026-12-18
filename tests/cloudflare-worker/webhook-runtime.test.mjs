/** Executa o Worker de diagnóstico no runtime local workerd/Miniflare.
 * Rede do Mercado Pago, segredos reais e loja NÃO são usados.
 */
import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {Miniflare} from 'miniflare';

const secret='simulado-segredo-local', id='ORD123ABC', reqId='teste-123', ts='1700000000';
const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
const mac=await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(`id:ord123abc;request-id:${reqId};ts:${ts};`));
const signature=`ts=${ts},v1=${Buffer.from(mac).toString('hex')}`;
const worker=new Miniflare({
 modules:true,
 modulesRoot:fileURLToPath(new URL('../../worker-pagamentos/',import.meta.url)),
 scriptPath:fileURLToPath(new URL('../../worker-pagamentos/webhook-diagnostico.mjs',import.meta.url)),
 compatibilityDate:'2025-10-08',
 bindings:{LAB_DIAGNOSTICO:'SIM',MP_WEBHOOK_SECRET:secret},
});
after(async()=>{await worker.dispose();});
const url=`http://local.test/webhook-diagnostico?type=order&data.id=${id}`;
function send({body='{}',signatureValue=signature,urlValue=url}={}) {
 return worker.dispatchFetch(urlValue,{method:'POST',headers:{'x-signature':signatureValue,'x-request-id':reqId},body});
}
test('runtime do Cloudflare verifica assinatura sintética sem processar a Order',async()=>{
 const response=await send();
 assert.equal(response.status,503);
 assert.deepEqual(await response.json(),{resultado:'assinatura_verificada_sem_processar'});
 assert.equal(response.headers.get('cache-control'),'no-store');
});
test('runtime rejeita assinatura falsa, parâmetros repetidos e corpo grande',async()=>{
 assert.equal((await send({signatureValue:'ts=1,v1=123'})).status,401);
 assert.equal((await send({urlValue:url+'&data.id=outro'})).status,400);
 assert.equal((await send({body:'x'.repeat(8192)})).status,503);
 assert.ok([400,413].includes((await send({body:'x'.repeat(8193)})).status));
});
test('não aceita caminhos de pagamento e não usa corpo como evidência',async()=>{
 assert.equal((await send({urlValue:'http://local.test/webhook?type=order&data.id=ORD123ABC'})).status,404);
 for(const body of ['{"status":"processed"}','{"status":"fraudulento"}']) {
  const response=await send({body});assert.equal(response.status,503);
  assert.deepEqual(await response.json(),{resultado:'assinatura_verificada_sem_processar'});
 }
});

test('runtime sem ativação e segredo recusa o webhook',async()=>{
 const isolated=new Miniflare({
  modules:true,
  modulesRoot:fileURLToPath(new URL('../../worker-pagamentos/',import.meta.url)),
  scriptPath:fileURLToPath(new URL('../../worker-pagamentos/webhook-diagnostico.mjs',import.meta.url)),
  compatibilityDate:'2025-10-08',
 });
 try {
  const response=await isolated.dispatchFetch(url,{method:'POST',headers:{'x-signature':signature,'x-request-id':reqId},body:'{}'});
  assert.equal(response.status,503);
  assert.deepEqual(await response.json(),{resultado:'indisponivel'});
 } finally {await isolated.dispose();}
});
