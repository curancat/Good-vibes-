/** Receptor de LABORATÓRIO isolado: NÃO é o Worker da loja.
 * Não implantar nem configurar URL antes de revisão de isolamento e segurança.
 * Verifica apenas o manifesto da assinatura; não autentica o corpo nem comprova
 * pagamento. Não grava, não chama APIs, não libera itens e não processa Order.
 * Sempre retorna falha para o webhook: não processa a Order. Um 503 pode
 * gerar retentativas; NUNCA direcionar notificações produtivas para cá.
 */
import {verifyOrderNotification} from './mercadopago-signature.mjs';

const json=(body,status)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});

// Descarta o corpo sem guardar ou interpretar conteúdo. O limite declarado no
// cabeçalho não é confiável; mede os bytes efetivamente recebidos.
async function descartarCorpo(body,tempoLimiteMs) {
 if(!body) return 'ok';
 const reader=body.getReader();let bytes=0,timer,completed=false;
 const timeout=new Promise(resolve=>{timer=setTimeout(()=>resolve({timeout:true}),tempoLimiteMs);});
 try {
  while(true) {
   const part=await Promise.race([reader.read(),timeout]);
   if(part.timeout) return 'timeout';
   if(part.done) {completed=true;return 'ok';}
   const size=part.value?.byteLength;
   if(!Number.isSafeInteger(size) || size<0) return 'erro';
   bytes+=size;
   if(bytes>8192) return 'grande';
  }
 } catch {return 'erro';}
 finally {
  clearTimeout(timer);
  // Não aguarda a origem cancelar: um remetente pode prender essa promessa.
  if(!completed) reader.cancel().catch(()=>{});
  try {reader.releaseLock();} catch {}
 }
}
export async function diagnosticarWebhook(request,{enabled,secret}={}, {tempoLimiteMs=5000}={}) {
 const url=new URL(request.url);
 if(url.pathname==='/health' && request.method==='GET') return json({status:'diagnostico_sem_pagamentos'},200);
 if(url.pathname!=='/webhook-diagnostico' || request.method!=='POST') return json({resultado:'nao_encontrado'},404);
 if(enabled!=='SIM' || typeof secret!=='string' || !secret || secret.length>1024) return json({resultado:'indisponivel'},503);
 if(request.url.length>2048) return json({resultado:'requisicao_invalida'},400);
 const length=request.headers.get('content-length');
 if(length!==null && (!/^\d+$/.test(length) || Number(length)>8192)) return json({resultado:'requisicao_invalida'},400);
 const ids=url.searchParams.getAll('data.id'),types=url.searchParams.getAll('type');
 if(ids.length!==1 || types.length!==1 || types[0]!=='order') return json({resultado:'requisicao_invalida'},400);
 try {
  const valid=await verifyOrderNotification({secret,signature:request.headers.get('x-signature'),requestId:request.headers.get('x-request-id'),dataId:ids[0]});
  if(!valid) return json({resultado:'assinatura_invalida'},401);
  // O corpo é apenas descartado, não autenticado ou usado em decisões.
  const bodyStatus=await descartarCorpo(request.body,tempoLimiteMs);
  if(bodyStatus==='grande') return json({resultado:'requisicao_invalida'},413);
  if(bodyStatus==='timeout') return json({resultado:'tempo_esgotado'},408);
  if(bodyStatus!=='ok') return json({resultado:'requisicao_invalida'},400);
  // Nunca confirma o recebimento: isto não armazena nem processa uma Order.
  return json({resultado:'assinatura_verificada_sem_processar'},503);
 } catch {return json({resultado:'indisponivel'},503);}
}

// Mantido separado da composição publicada e sem arquivo de implantação.
export default {fetch(request,env){return diagnosticarWebhook(request,{enabled:env?.LAB_DIAGNOSTICO,secret:env?.MP_WEBHOOK_SECRET});}};
