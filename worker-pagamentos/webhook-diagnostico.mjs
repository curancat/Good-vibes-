/** Receptor de LABORATÓRIO isolado: NÃO é o Worker da loja.
 * Não implantar nem configurar URL antes de revisão de isolamento e segurança.
 * Verifica apenas o manifesto da assinatura; não autentica o corpo nem comprova
 * pagamento. Não grava, não chama APIs, não libera itens e não processa Order.
 * Um HTTP 200 encerra a entrega do provedor: NUNCA apontar webhook produtivo aqui.
 */
import {verifyOrderNotification} from './mercadopago-signature.mjs';

const json=(body,status)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
export async function diagnosticarWebhook(request,{enabled,secret}={}) {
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
  // Não ler ou confiar no corpo; a assinatura verificada não o cobre.
  return json({resultado:'assinatura_verificada_sem_processar'},200);
 } catch {return json({resultado:'indisponivel'},503);}
}

// Mantido separado da composição publicada e sem arquivo de implantação.
export default {fetch(request,env){return diagnosticarWebhook(request,{enabled:env?.LAB_DIAGNOSTICO,secret:env?.MP_WEBHOOK_SECRET});}};
